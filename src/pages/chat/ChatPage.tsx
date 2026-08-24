import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react'
import {
  ArrowUp,
  Books,
  ChatsCircle,
  FileMagnifyingGlass,
  ListChecks,
  List,
  Plus,
  Quotes,
  ShieldCheck,
  Square,
} from '@phosphor-icons/react'
import { Button, IconButton, TextArea } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { ConversationRail } from '../../components/chat/ConversationRail'
import { ApprovalCard } from '../../components/chat/ApprovalCard'
import { MessageBubble } from '../../components/chat/MessageBubble'
import { ModelSelector } from '../../components/chat/ModelSelector'
import { SourcePanel } from '../../components/chat/SourcePanel'
import { ChatMessageSkeleton, InlineError } from '../../components/common/States'
import { ResizeHandle, usePersistentPanelWidth } from '../../components/common/ResizeHandle'
import { api, ApiError } from '../../lib/api'
import { createClientId } from '../../lib/clientId'
import {
  resumeAgentRun,
  streamRagAnswer,
  type ProjectApproval,
  type StreamSource,
} from '../../lib/ragStream'
import type {
  RagConversation,
  RagConversationList,
  ChatModelDescriptor,
  RagMessage,
  RagMessageAsset,
  RagMessageList,
  RagSource,
} from '../../types/api'

const OPTIMISTIC_IMAGE_PREFIX = 'optimistic-image:'

function temporaryMessage(
  role: 'user' | 'assistant',
  content: string,
  modelId: string | null = null,
): RagMessage {
  return {
    id: createClientId(),
    conversation_id: '',
    role,
    content,
    status: role === 'assistant' ? 'generating' : 'completed',
    rewritten_query: null,
    model: role === 'assistant' ? modelId : null,
    prompt_tokens: null,
    completion_tokens: null,
    total_tokens: null,
    latency_ms: null,
    error_message: null,
    sources: [],
    assets: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function looksLikeImageRequest(question: string) {
  return [
    /(?:生成|画|绘制|创作|制作|创建).{0,16}(?:图|图片|插画|海报|头像|壁纸|风景)/i,
    /(?:图|图片|插画|海报|头像|壁纸|风景).{0,10}(?:生成|画|绘制|创作|制作|创建)/i,
    /\b(?:generate|create|draw|make)\b.{0,40}\b(?:image|picture|illustration|poster|wallpaper)\b/i,
  ].some((pattern) => pattern.test(question))
}

function temporaryImageAsset(messageId: string, prompt: string): RagMessageAsset {
  const now = new Date().toISOString()
  return {
    id: `${OPTIMISTIC_IMAGE_PREFIX}${messageId}`,
    message_id: messageId,
    asset_type: 'image',
    status: 'generating',
    provider: 'pending',
    model: '',
    prompt,
    actual_prompt: null,
    negative_prompt: null,
    width: null,
    height: null,
    seed: null,
    mime_type: null,
    file_size: null,
    error_message: null,
    created_at: now,
    updated_at: now,
  }
}

function isOptimisticImage(asset: RagMessageAsset) {
  return asset.id.startsWith(OPTIMISTIC_IMAGE_PREFIX)
}

function streamSourceToRag(source: StreamSource): RagSource {
  return {
    citation_index: source.citation_index,
    chunk_id: source.chunk_id,
    document_id: source.document_id,
    filename: source.filename,
    source_path: source.source_path,
    chunk_index: source.chunk_index,
    score: source.score,
    content_excerpt: '回答完成后可查看完整引用摘要。',
    source_metadata: source.metadata,
  }
}

function upsertAsset(
  assets: RagMessageAsset[],
  nextAsset: RagMessageAsset,
): RagMessageAsset[] {
  const persistedAssets = assets.filter((asset) => !isOptimisticImage(asset))
  const existingIndex = persistedAssets.findIndex((asset) => asset.id === nextAsset.id)
  if (existingIndex === -1) return [...persistedAssets, nextAsset]
  return persistedAssets.map((asset) => asset.id === nextAsset.id ? nextAsset : asset)
}

function finishGeneratingAssets(
  assets: RagMessageAsset[],
  status: 'failed' | 'cancelled',
  errorMessage: string | null,
) {
  return assets.map((asset) => asset.status === 'generating'
    ? {
        ...asset,
        status,
        error_message: errorMessage,
        updated_at: new Date().toISOString(),
      }
    : asset)
}

const starterQuestions = [
  {
    icon: FileMagnifyingGlass,
    label: '查找资料',
    question: '帮我查找知识库中与当前项目架构相关的资料',
  },
  {
    icon: ListChecks,
    label: '整理要点',
    question: '请根据知识库资料整理一份核心要点清单',
  },
  {
    icon: Quotes,
    label: '核验出处',
    question: '请回答问题，并标明每个结论对应的资料出处',
  },
]

export function ChatPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('conversation')
  const [archived, setArchived] = useState(false)
  const [draft, setDraft] = useState('')
  const [localMessages, setLocalMessages] = useState<RagMessage[]>([])
  const [selectedSource, setSelectedSource] = useState<RagSource | null>(null)
  const [streaming, setStreaming] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [streamError, setStreamError] = useState('')
  const [pendingApproval, setPendingApproval] = useState<ProjectApproval | null>(null)
  const [approvalBusy, setApprovalBusy] = useState(false)
  const [conversationOpen, setConversationOpen] = useState(false)
  const [selectedModelId, setSelectedModelId] = useState('')
  const [conversationWidth, setConversationWidth] = usePersistentPanelWidth(
    'layout:conversation-width',
    282,
    210,
    460,
  )
  const scrollRef = useRef<HTMLDivElement>(null)
  const composerInputRef = useRef<HTMLTextAreaElement>(null)
  const streamControllerRef = useRef<AbortController | null>(null)
  const workspaceStyle = {
    '--conversation-width': `${conversationWidth}px`,
  } as CSSProperties

  const conversations = useQuery({
    queryKey: ['conversations', archived],
    queryFn: () => api.get<RagConversationList>(`/rag/conversations?page=1&size=100&is_archived=${archived}`),
  })
  const messages = useQuery({
    queryKey: ['messages', selectedId],
    queryFn: () => api.get<RagMessageList>(`/rag/conversations/${selectedId}/messages?page=1&size=100`),
    enabled: Boolean(selectedId),
  })
  const modelCatalog = useQuery({
    queryKey: ['agent-models'],
    queryFn: () => api.get<ChatModelDescriptor[]>('/agents/models'),
    staleTime: 5 * 60 * 1000,
    refetchOnMount: 'always',
  })
  const pendingApprovalQuery = useQuery({
    queryKey: ['pending-approval', selectedId],
    queryFn: () => api.get<ProjectApproval | null>(
      `/agents/approvals/pending?conversation_id=${selectedId}`,
    ),
    enabled: Boolean(selectedId),
  })

  useEffect(() => {
    setLocalMessages(messages.data?.items ?? [])
  }, [messages.data])
  useEffect(() => {
    setPendingApproval(null)
  }, [selectedId])
  useEffect(() => {
    if (pendingApprovalQuery.data !== undefined) {
      setPendingApproval(pendingApprovalQuery.data)
    }
  }, [pendingApprovalQuery.data])
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [localMessages])
  useEffect(() => () => streamControllerRef.current?.abort(), [])
  useLayoutEffect(() => {
    const input = composerInputRef.current
    if (!input) return
    input.style.height = '0px'
    const nextHeight = Math.min(Math.max(input.scrollHeight, 44), 176)
    input.style.height = `${nextHeight}px`
    input.style.overflowY = input.scrollHeight > 176 ? 'auto' : 'hidden'
  }, [draft])
  useEffect(() => {
    if (streaming || pendingApproval) return
    const frame = window.requestAnimationFrame(() => {
      const activeElement = document.activeElement
      if (
        activeElement === null
        || activeElement === document.body
        || activeElement === composerInputRef.current
      ) {
        composerInputRef.current?.focus({ preventScroll: true })
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pendingApproval, selectedId, streaming])
  useEffect(() => {
    const models = modelCatalog.data ?? []
    const selectedIsAvailable = models.some(
      (model) => model.id === selectedModelId && model.available,
    )
    if (selectedIsAvailable) return
    const nextModel = models.find((model) => model.is_default && model.available)
      ?? models.find((model) => model.available)
    if (nextModel) setSelectedModelId(nextModel.id)
  }, [modelCatalog.data, selectedModelId])

  const updateConversation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Pick<RagConversation, 'title' | 'is_archived'>> }) =>
      api.patch<RagConversation>(`/rag/conversations/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
  })
  const deleteConversation = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/rag/conversations/${id}`),
    onSuccess: (_, id) => {
      if (selectedId === id) setParams({})
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
  })
  const createConversation = useMutation({
    mutationFn: () => api.post<RagConversation>('/rag/conversations', { title: '新对话' }),
    onSuccess: (conversation) => {
      setArchived(false)
      setParams({ conversation: conversation.id })
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
  })

  const currentTitle = useMemo(
    () => conversations.data?.items.find((item) => item.id === selectedId)?.title || '新对话',
    [conversations.data, selectedId],
  )

  async function sendQuestion(event: FormEvent) {
    event.preventDefault()
    const question = draft.trim()
    if (!question || streaming || pendingApproval) return
    const answerModelId = selectedModelId || null
    setStreaming(true)
    setStopping(false)
    setStreamError('')
    const streamController = new AbortController()
    streamControllerRef.current = streamController
    let localUserId = ''
    let localAnswerId = ''

    try {
      const userMessage = temporaryMessage('user', question)
      const answerMessage = temporaryMessage('assistant', '', answerModelId)
      if (looksLikeImageRequest(question)) {
        answerMessage.assets = [temporaryImageAsset(answerMessage.id, question)]
      }
      localUserId = userMessage.id
      localAnswerId = answerMessage.id
      setDraft('')
      setLocalMessages((items) => [...items, userMessage, answerMessage])

      await streamRagAnswer({
        question,
        conversationId: selectedId,
        modelId: answerModelId,
      }, {
        onMetadata: (data) => {
          const previousUserId = localUserId
          const previousAnswerId = localAnswerId
          localUserId = data.user_message_id
          localAnswerId = data.answer_message_id
          setLocalMessages((items) => items.map((item) => {
            if (item.id === previousUserId) {
              return { ...item, id: localUserId, conversation_id: data.conversation_id }
            }
            if (item.id === previousAnswerId) {
              return { ...item, id: localAnswerId, conversation_id: data.conversation_id }
            }
            return item
          }))
          if (!selectedId) setParams({ conversation: data.conversation_id })
        },
        onSources: (sources) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? { ...item, sources: sources.map(streamSourceToRag) }
              : item,
          ))
        },
        onDelta: (content) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? { ...item, content: item.content + content }
              : item,
          ))
        },
        onImageStatus: (asset) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? { ...item, assets: upsertAsset(item.assets, asset) }
              : item,
          ))
        },
        onImage: (asset) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? { ...item, assets: upsertAsset(item.assets, asset) }
              : item,
          ))
        },
        onDone: ({ content, model }) => {
          setPendingApproval(null)
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? {
                  ...item,
                  content: content?.trim() || item.content,
                  model: model || item.model,
                  status: 'completed',
                  assets: item.assets.filter((asset) => !isOptimisticImage(asset)),
                }
              : item,
          ))
        },
        onApprovalRequired: (approval) => {
          setPendingApproval(approval)
          setLocalMessages((items) => items.map((item) =>
            item.id === localAnswerId
              ? {
                  ...item,
                  status: 'waiting_approval',
                  assets: item.assets.filter((asset) => !isOptimisticImage(asset)),
                }
              : item,
          ))
        },
      }, streamController.signal)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['messages'] }),
        queryClient.invalidateQueries({ queryKey: ['pending-approval'] }),
      ])
    } catch (reason) {
      if (streamController.signal.aborted) {
        setLocalMessages((items) => items.map((item) =>
          item.id === localAnswerId
            ? {
                ...item,
                status: 'cancelled',
                error_message: null,
                assets: finishGeneratingAssets(item.assets, 'cancelled', '图片生成已停止'),
              }
            : item,
        ))
        return
      }
      const message = reason instanceof ApiError ? reason.message : '回答生成失败，请稍后重试'
      setStreamError(message)
      setLocalMessages((items) => items.map((item) =>
        item.id === localAnswerId
          ? {
              ...item,
              status: 'failed',
              error_message: message,
              assets: finishGeneratingAssets(item.assets, 'failed', message),
            }
          : item,
      ))
    } finally {
      if (streamControllerRef.current === streamController) {
        streamControllerRef.current = null
      }
      setStreaming(false)
      setStopping(false)
    }
  }

  async function resolveApproval(decision: 'approve' | 'reject') {
    const approval = pendingApproval
    if (!approval || streaming || approvalBusy) return
    setPendingApproval(null)
    setApprovalBusy(true)
    setStreaming(true)
    setStopping(false)
    setStreamError('')
    const streamController = new AbortController()
    streamControllerRef.current = streamController
    const answerMessageId = approval.answer_message_id
    setLocalMessages((items) => items.map((item) =>
      item.id === answerMessageId
        ? { ...item, status: 'generating', error_message: null }
        : item,
    ))

    try {
      await resumeAgentRun(approval.run_id, decision, {
        onMetadata: () => undefined,
        onSources: (sources) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === answerMessageId
              ? { ...item, sources: sources.map(streamSourceToRag) }
              : item,
          ))
        },
        onDelta: (content) => {
          setLocalMessages((items) => items.map((item) =>
            item.id === answerMessageId
              ? { ...item, content: item.content + content }
              : item,
          ))
        },
        onImageStatus: () => undefined,
        onImage: () => undefined,
        onDone: ({ content, model }) => {
          setPendingApproval(null)
          setLocalMessages((items) => items.map((item) =>
            item.id === answerMessageId
              ? {
                  ...item,
                  content: content?.trim() || item.content,
                  model: model || item.model,
                  status: 'completed',
                }
              : item,
          ))
        },
        onApprovalRequired: (nextApproval) => {
          setPendingApproval(nextApproval)
          setLocalMessages((items) => items.map((item) =>
            item.id === answerMessageId
              ? { ...item, status: 'waiting_approval' }
              : item,
          ))
        },
      }, streamController.signal)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
        queryClient.invalidateQueries({ queryKey: ['messages'] }),
        queryClient.invalidateQueries({ queryKey: ['pending-approval'] }),
      ])
    } catch (reason) {
      const message = reason instanceof ApiError
        ? reason.message
        : '审批处理失败，请刷新后查看最新状态'
      setStreamError(message)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['messages'] }),
        queryClient.invalidateQueries({ queryKey: ['pending-approval'] }),
      ])
    } finally {
      if (streamControllerRef.current === streamController) {
        streamControllerRef.current = null
      }
      setStreaming(false)
      setStopping(false)
      setApprovalBusy(false)
    }
  }

  function stopGeneration() {
    if (!streaming || stopping || approvalBusy) return
    setStopping(true)
    streamControllerRef.current?.abort()
  }

  return (
    <div
      className={`chat-workspace${selectedSource ? ' with-source' : ''}`}
      style={workspaceStyle}
    >
      <ConversationRail
        conversations={conversations.data?.items ?? []}
        selectedId={selectedId}
        archived={archived}
        loading={conversations.isLoading}
        onSelect={(id) => setParams({ conversation: id })}
        onCreate={() => createConversation.mutate()}
        onRename={(id, title) => updateConversation.mutate({ id, body: { title } })}
        onArchive={(id, value) => updateConversation.mutate({ id, body: { is_archived: value } })}
        onDelete={(id) => deleteConversation.mutate(id)}
        onToggleArchived={() => { setArchived((value) => !value); setParams({}) }}
        mobileOpen={conversationOpen}
        onMobileClose={() => setConversationOpen(false)}
      />
      <button
        type="button"
        aria-label="关闭会话列表"
        className={`conversation-scrim${conversationOpen ? ' visible' : ''}`}
        onClick={() => setConversationOpen(false)}
      />
      <ResizeHandle
        ariaLabel="调整最近会话宽度"
        className="conversation-resizer"
        value={conversationWidth}
        min={210}
        max={460}
        defaultValue={282}
        onChange={setConversationWidth}
      />

      <section className="chat-main">
        <header className="chat-header">
          <div className="chat-header-title">
            <IconButton
              type="button"
              className="conversation-mobile-trigger"
              variant="soft"
              color="gray"
              aria-label="打开会话列表"
              aria-expanded={conversationOpen}
              onClick={() => setConversationOpen(true)}
            >
              <List weight="bold" />
            </IconButton>
            <div className="chat-header-copy">
              <span>知识问答</span>
              <h1>{currentTitle}</h1>
              <small className="chat-trust-state"><ShieldCheck weight="duotone" />企业知识隔离已启用</small>
            </div>
          </div>
          <Button
            aria-label="新对话"
            variant="soft"
            color="gray"
            onClick={() => createConversation.mutate()}
          >
            <Plus /> <span className="chat-new-label">新对话</span>
          </Button>
        </header>
        <div className="message-scroll" ref={scrollRef}>
          {messages.isLoading && selectedId ? (
            <ChatMessageSkeleton />
          ) : localMessages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty-icon"><ChatsCircle weight="duotone" /></div>
              <p className="chat-empty-kicker">可信知识问答</p>
              <h2>从知识库开始提问</h2>
              <p className="chat-empty-description">
                优先检索已入库资料；没有匹配内容时，会明确标注通用模型回答。
              </p>
              <div className="chat-empty-capabilities" aria-label="问答能力">
                <span>来源可追溯</span>
                <span>项目操作需审批</span>
                <span>支持连续对话</span>
              </div>
              <div className="starter-questions" aria-label="推荐问题">
                {starterQuestions.map(({ icon: Icon, label, question }) => (
                  <button type="button" key={label} onClick={() => setDraft(question)}>
                    <Icon weight="duotone" />
                    <span><strong>{label}</strong><small>{question}</small></span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-thread">
              {localMessages.map((message) => (
                <MessageBubble key={message.id} message={message} onSourceSelect={setSelectedSource} />
              ))}
            </div>
          )}
        </div>
        <div className="composer-wrap">
          {streamError && <InlineError message={streamError} />}
          {pendingApproval && (
            <ApprovalCard
              approval={pendingApproval}
              busy={approvalBusy || streaming}
              onDecision={resolveApproval}
            />
          )}
          <form className={`chat-composer${streaming ? ' running' : ''}`} onSubmit={sendQuestion}>
            <Books className="composer-icon" weight="duotone" />
            <TextArea
              ref={composerInputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              placeholder="向知识库提问，Shift + Enter 换行"
              resize="none"
              rows={1}
              disabled={streaming || Boolean(pendingApproval)}
              aria-label="问题"
            />
            <div className="composer-actions">
              <ModelSelector
                models={modelCatalog.data ?? []}
                value={selectedModelId}
                disabled={streaming || Boolean(pendingApproval) || !selectedModelId}
                loading={modelCatalog.isLoading}
                failed={modelCatalog.isError}
                onChange={setSelectedModelId}
              />
              <IconButton
                type={streaming ? 'button' : 'submit'}
                size="3"
                className={streaming ? 'composer-stop' : undefined}
                disabled={streaming ? stopping || approvalBusy : Boolean(pendingApproval) || !draft.trim()}
                aria-label={streaming
                  ? approvalBusy ? '正在处理审批' : stopping ? '正在停止生成' : '停止生成'
                  : '发送问题'}
                title={streaming
                  ? approvalBusy ? '正在处理审批' : stopping ? '正在停止生成' : '停止生成'
                  : '发送问题'}
                onClick={streaming && !approvalBusy ? stopGeneration : undefined}
              >
                {streaming ? <Square weight="fill" /> : <ArrowUp weight="bold" />}
              </IconButton>
            </div>
          </form>
          <p aria-live="polite">
            {streaming
              ? approvalBusy
                ? '正在执行你的审批决定，请稍候。'
                : stopping ? '正在停止生成…' : '正在生成回答，点击方形按钮可以停止。'
              : pendingApproval ? '请先批准或拒绝上方项目变更，再继续对话。'
              : '优先使用知识库；无相关资料时会明确标注通用模型回答。'}
          </p>
        </div>
      </section>
      {selectedSource && <SourcePanel source={selectedSource} onClose={() => setSelectedSource(null)} />}
    </div>
  )
}

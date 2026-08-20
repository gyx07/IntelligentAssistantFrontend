import { API_BASE_URL, ApiError, apiFetch } from './api'
import type { RagMessageAsset } from '../types/api'

export interface ProjectApproval {
  run_id: string
  approval_step_id: string
  answer_message_id: string
  action: {
    tool: string
    arguments: Record<string, unknown>
  }
  target: {
    type: string
    id: string
    title: string
  }
  before: Record<string, unknown>
  after: Record<string, unknown>
  allowed_decisions: Array<'approve' | 'reject'>
}

export interface StreamSource {
  citation_index: number
  document_id: string | null
  chunk_id: string | null
  filename: string
  source_path: string
  chunk_index: number
  score: number
  metadata: Record<string, unknown>
}

export interface StreamHandlers {
  onMetadata: (data: {
    conversation_id: string
    user_message_id: string
    answer_message_id: string
  }) => void
  onSources: (sources: StreamSource[]) => void
  onDelta: (content: string) => void
  onImageStatus: (asset: RagMessageAsset) => void
  onImage: (asset: RagMessageAsset) => void
  onDone: (data: { content?: string; model?: string | null }) => void
  onApprovalRequired: (approval: ProjectApproval) => void
}

interface StreamRequest {
  question: string
  conversationId: string | null
  modelId: string | null
}

function parseEvent(block: string): { event: string; data: unknown } | null {
  const lines = block.split('\n')
  const event = lines.find((line) => line.startsWith('event:'))?.slice(6).trim()
  const data = lines
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('\n')
  if (!event || !data) return null
  return { event, data: JSON.parse(data) as unknown }
}

export async function streamRagAnswer(
  request: StreamRequest,
  handlers: StreamHandlers,
  signal?: AbortSignal,
) {
  const response = await apiFetch('/agents/chat/stream', {
    method: 'POST',
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: request.question,
      conversation_id: request.conversationId,
      agent_name: 'auto',
      model_id: request.modelId,
    }),
    signal,
  })
  await consumeAgentStream(response, handlers, signal)
}

export async function resumeAgentRun(
  runId: string,
  decision: 'approve' | 'reject',
  handlers: StreamHandlers,
  signal?: AbortSignal,
) {
  const response = await apiFetch(`/agents/runs/${runId}/resume/stream`, {
    method: 'POST',
    headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
    signal,
  })
  await consumeAgentStream(response, handlers, signal)
}

async function consumeAgentStream(
  response: Response,
  handlers: StreamHandlers,
  signal?: AbortSignal,
) {
  if (!response.body) throw new ApiError('浏览器不支持流式响应', 500)

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let terminalEventReceived = false

  while (true) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n')
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() || ''

    for (const block of blocks) {
      const parsed = parseEvent(block)
      if (!parsed) continue
      if (parsed.event === 'metadata') {
        handlers.onMetadata(parsed.data as Parameters<StreamHandlers['onMetadata']>[0])
      } else if (parsed.event === 'sources') {
        handlers.onSources((parsed.data as { items: StreamSource[] }).items)
      } else if (parsed.event === 'delta') {
        handlers.onDelta((parsed.data as { content: string }).content)
      } else if (parsed.event === 'image_status') {
        handlers.onImageStatus(parsed.data as RagMessageAsset)
      } else if (parsed.event === 'image') {
        handlers.onImage(parsed.data as RagMessageAsset)
      } else if (parsed.event === 'done') {
        terminalEventReceived = true
        handlers.onDone(parsed.data as Parameters<StreamHandlers['onDone']>[0])
      } else if (parsed.event === 'approval_required') {
        terminalEventReceived = true
        handlers.onApprovalRequired(parsed.data as ProjectApproval)
      } else if (parsed.event === 'error') {
        throw new ApiError((parsed.data as { message: string }).message, 502)
      }
    }
    if (done) break
  }

  if (!terminalEventReceived && !signal?.aborted) {
    throw new ApiError('回答连接意外中断，请重试', 502)
  }
}

export { API_BASE_URL }

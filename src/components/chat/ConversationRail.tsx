import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Archive,
  ArrowCounterClockwise,
  ChatCircle,
  DotsThree,
  NotePencil,
  Plus,
  Trash,
} from '@phosphor-icons/react'
import {
  AlertDialog,
  Button,
  Dialog,
  DropdownMenu,
  IconButton,
  TextField,
} from '@radix-ui/themes'
import type { RagConversation } from '../../types/api'
import { EmptyState, ListSkeleton } from '../common/States'

interface ConversationRailProps {
  conversations: RagConversation[]
  selectedId: string | null
  archived: boolean
  loading: boolean
  onSelect: (id: string) => void
  onCreate: () => void
  onRename: (id: string, title: string) => void
  onArchive: (id: string, archived: boolean) => void
  onDelete: (id: string) => void
  onToggleArchived: () => void
  mobileOpen: boolean
  onMobileClose: () => void
}

function ConversationMenu({
  conversation,
  onRename,
  onArchive,
  onDelete,
}: Pick<ConversationRailProps, 'onRename' | 'onArchive' | 'onDelete'> & {
  conversation: RagConversation
}) {
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [title, setTitle] = useState(conversation.title)
  const [renameOpen, setRenameOpen] = useState(false)

  function closeRenameMenu() {
    setRenameOpen(false)
    setMenuOpen(false)
    window.setTimeout(() => {
      if (document.activeElement === menuTriggerRef.current) menuTriggerRef.current.blur()
    }, 240)
  }

  function saveRename() {
    const nextTitle = title.trim()
    if (!nextTitle) return
    onRename(conversation.id, nextTitle)
    window.setTimeout(closeRenameMenu, 120)
  }

  function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveRename()
  }

  return (
    <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenu.Trigger>
        <IconButton ref={menuTriggerRef} variant="ghost" color="gray" size="1" aria-label="会话操作">
          <DotsThree size={18} weight="bold" />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <Dialog.Root
          open={renameOpen}
          onOpenChange={(open) => {
            setRenameOpen(open)
            if (open) setTitle(conversation.title)
            else closeRenameMenu()
          }}
        >
          <Dialog.Trigger>
            <DropdownMenu.Item onSelect={(event) => {
              event.preventDefault()
              setTitle(conversation.title)
            }}>
              <NotePencil /> 修改标题
            </DropdownMenu.Item>
          </Dialog.Trigger>
          <Dialog.Content maxWidth="420px">
            <Dialog.Title>修改会话标题</Dialog.Title>
            <Dialog.Description>使用容易识别的标题整理问答记录。</Dialog.Description>
            <form
              onSubmit={submitRename}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                event.stopPropagation()
                saveRename()
              }}
            >
              <TextField.Root
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={255}
                mt="4"
                autoFocus
              />
              <div className="dialog-actions">
                <Dialog.Close>
                  <Button type="button" variant="soft" color="gray" onClick={closeRenameMenu}>
                    取消
                  </Button>
                </Dialog.Close>
                <Button type="submit" disabled={!title.trim()}>
                  保存标题
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Root>
        <DropdownMenu.Item
          onSelect={() => onArchive(conversation.id, !conversation.is_archived)}
        >
          {conversation.is_archived ? <ArrowCounterClockwise /> : <Archive />}
          {conversation.is_archived ? '移回会话' : '归档会话'}
        </DropdownMenu.Item>
        <DropdownMenu.Separator />
        <AlertDialog.Root>
          <AlertDialog.Trigger>
            <DropdownMenu.Item color="red" onSelect={(event) => event.preventDefault()}>
              <Trash /> 删除会话
            </DropdownMenu.Item>
          </AlertDialog.Trigger>
          <AlertDialog.Content maxWidth="420px">
            <AlertDialog.Title>删除这个会话？</AlertDialog.Title>
            <AlertDialog.Description>
              会话内的全部提问、回答和引用记录都会被永久删除。
            </AlertDialog.Description>
            <div className="dialog-actions">
              <AlertDialog.Cancel><Button variant="soft" color="gray">保留会话</Button></AlertDialog.Cancel>
              <AlertDialog.Action><Button color="red" onClick={() => onDelete(conversation.id)}>确认删除</Button></AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Root>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  )
}

export function ConversationRail(props: ConversationRailProps) {
  const selectedItemRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: 'nearest' })
  }, [props.selectedId])

  return (
    <aside
      aria-label="会话列表"
      className={`conversation-rail${props.mobileOpen ? ' mobile-open' : ''}`}
    >
      <div className="conversation-rail-head">
        <div><h2>{props.archived ? '已归档' : '最近会话'}</h2><span>{props.conversations.length} 个会话</span></div>
        {!props.archived && (
          <IconButton onClick={props.onCreate} aria-label="新建会话">
            <Plus weight="bold" />
          </IconButton>
        )}
      </div>
      <div className="conversation-list">
        {props.loading ? (
          <ListSkeleton rows={5} />
        ) : props.conversations.length === 0 ? (
          <EmptyState
            icon={<ChatCircle weight="duotone" />}
            title={props.archived ? '没有归档会话' : '还没有会话'}
            description={props.archived ? '归档的问答记录会显示在这里。' : '创建会话，开始向知识库提问。'}
            action={props.archived ? undefined : { label: '新建会话', onClick: props.onCreate }}
          />
        ) : (
          props.conversations.map((conversation) => (
            <div
              className={`conversation-item${props.selectedId === conversation.id ? ' active' : ''}`}
              key={conversation.id}
              ref={props.selectedId === conversation.id ? selectedItemRef : undefined}
            >
              <button
                type="button"
                aria-current={props.selectedId === conversation.id ? 'page' : undefined}
                onClick={() => {
                  props.onSelect(conversation.id)
                  props.onMobileClose()
                }}
              >
                <span>{conversation.title}</span>
                <small>{new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(conversation.last_message_at))}</small>
              </button>
              <ConversationMenu
                conversation={conversation}
                onRename={props.onRename}
                onArchive={props.onArchive}
                onDelete={props.onDelete}
              />
            </div>
          ))
        )}
      </div>
      <button className="archive-toggle" type="button" onClick={props.onToggleArchived}>
        {props.archived ? <ArrowCounterClockwise /> : <Archive />}
        {props.archived ? '返回最近会话' : '查看已归档会话'}
      </button>
    </aside>
  )
}

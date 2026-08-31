import {
  BlockTypeSelect,
  BoldItalicUnderlineToggles,
  ChangeCodeMirrorLanguage,
  CodeToggle,
  ConditionalContents,
  CreateLink,
  InsertCodeBlock,
  InsertTable,
  InsertThematicBreak,
  ListsToggle,
  MDXEditor,
  Separator,
  UndoRedo,
  codeBlockPlugin,
  codeMirrorPlugin,
  headingsPlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
  type MDXEditorMethods,
  type Translation,
} from '@mdxeditor/editor'
import '@mdxeditor/editor/style.css'
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react'

interface SocialRichTextEditorProps {
  value: string
  disabled: boolean
  onChange: (value: string) => void
  onSubmitShortcut: () => void
}

const translations: Record<string, string> = {
  'toolbar.undo': '撤销 {{shortcut}}',
  'toolbar.redo': '重做 {{shortcut}}',
  'toolbar.blockTypeSelect.selectBlockTypeTooltip': '选择文本样式',
  'toolbar.blockTypeSelect.placeholder': '正文',
  'toolbar.blockTypes.paragraph': '正文',
  'toolbar.blockTypes.quote': '引用',
  'toolbar.blockTypes.heading': '标题 {{level}}',
  'toolbar.bold': '加粗',
  'toolbar.removeBold': '取消加粗',
  'toolbar.italic': '斜体',
  'toolbar.removeItalic': '取消斜体',
  'toolbar.inlineCode': '行内代码',
  'toolbar.removeInlineCode': '取消行内代码',
  'toolbar.bulletedList': '无序列表',
  'toolbar.numberedList': '有序列表',
  'toolbar.checkList': '任务列表',
  'toolbar.link': '插入链接',
  'toolbar.table': '插入表格',
  'toolbar.thematicBreak': '插入分隔线',
  'toolbar.codeBlock': '插入代码块',
  'codeBlock.language': '代码语言',
  'codeBlock.inlineLanguage': '语言',
  'codeBlock.selectLanguage': '选择代码语言',
  'codeblock.delete': '删除代码块',
  'createLink.url': '链接地址',
  'createLink.urlPlaceholder': '粘贴 http:// 或 https:// 链接',
  'createLink.text': '显示文字',
  'createLink.textTooltip': '动态正文中显示的链接文字',
  'createLink.title': '链接说明',
  'createLink.titleTooltip': '鼠标悬停时显示的说明',
  'createLink.saveTooltip': '确认链接',
  'createLink.cancelTooltip': '取消修改',
  'dialogControls.save': '确定',
  'dialogControls.cancel': '取消',
  'linkPreview.edit': '修改链接',
  'linkPreview.copyToClipboard': '复制链接',
  'linkPreview.copied': '已复制',
  'linkPreview.remove': '移除链接',
}

const translate: Translation = (key, defaultValue, interpolations) => {
  let text = translations[key] ?? defaultValue
  Object.entries(interpolations ?? {}).forEach(([name, value]) => {
    text = text.replaceAll(`{{${name}}}`, String(value))
  })
  return text
}

const codeBlockLanguages = {
  txt: '纯文本',
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  jsx: 'JSX',
  tsx: 'TSX',
  java: 'Java',
  sql: 'SQL',
  json: 'JSON',
  bash: 'Shell',
  html: 'HTML',
  css: 'CSS',
}

export function SocialRichTextEditor({
  value,
  disabled,
  onChange,
  onSubmitShortcut,
}: SocialRichTextEditorProps) {
  const editorRef = useRef<MDXEditorMethods>(null)
  const plugins = useMemo(() => [
    headingsPlugin({ allowedHeadingLevels: [1, 2, 3] }),
    listsPlugin(),
    quotePlugin(),
    thematicBreakPlugin(),
    linkPlugin(),
    linkDialogPlugin(),
    tablePlugin(),
    codeBlockPlugin({ defaultCodeBlockLanguage: 'txt' }),
    codeMirrorPlugin({ codeBlockLanguages }),
    toolbarPlugin({
      toolbarClassName: 'social-rich-editor-toolbar',
      toolbarContents: () => (
        <ConditionalContents
          options={[
            {
              when: (editor) => editor?.editorType === 'codeblock',
              contents: () => (
                <>
                  <UndoRedo />
                  <Separator />
                  <ChangeCodeMirrorLanguage />
                </>
              ),
            },
            {
              fallback: () => (
                <>
                  <UndoRedo />
                  <Separator />
                  <BlockTypeSelect />
                  <Separator />
                  <BoldItalicUnderlineToggles options={['Bold', 'Italic']} />
                  <CodeToggle />
                  <Separator />
                  <ListsToggle />
                  <Separator />
                  <CreateLink />
                  <InsertTable />
                  <InsertThematicBreak />
                  <InsertCodeBlock />
                </>
              ),
            },
          ]}
        />
      ),
    }),
  ], [])

  useEffect(() => {
    const editor = editorRef.current
    if (editor && editor.getMarkdown() !== value) editor.setMarkdown(value)
  }, [value])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      onSubmitShortcut()
    }
  }

  return (
    <div className="social-rich-editor-shell" onKeyDownCapture={handleKeyDown}>
      <MDXEditor
        ref={editorRef}
        className="social-rich-editor"
        contentEditableClassName="social-rich-editor-content"
        markdown={value}
        placeholder="记录进展、分享想法，或者留下一条值得讨论的内容……"
        plugins={plugins}
        readOnly={disabled}
        translation={translate}
        autoFocus={{ defaultSelection: 'rootEnd', preventScroll: true }}
        onChange={(markdown) => onChange(markdown)}
      />
    </div>
  )
}

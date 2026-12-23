import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import DOMPurify from 'dompurify'
import { Bold, Heading, Italic, List, ListOrdered, Quote, Redo2, Undo2 } from 'lucide-react'
import { cx } from './base'

const clean = (h: string) => DOMPurify.sanitize(h, { ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 's', 'h3', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'hr', 'a'], ALLOWED_ATTR: ['href', 'target', 'rel'] })
export const plain = (h: string) => new DOMParser().parseFromString(h.replace(/<\/(p|h3|li|blockquote)>/g, ' $&'), 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? ''
export const Rich = ({ html }: { html: string }) => <div className="prosa" dangerouslySetInnerHTML={{ __html: clean(html) }} />

export function Editor({ value, onChange, label }: { value: string; onChange: (h: string) => void; label: string }) {
  const ed = useEditor({ extensions: [StarterKit.configure({ heading: { levels: [3] }, link: { openOnClick: false } })], content: clean(value), onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()), editorProps: { attributes: { 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' } } })
  const on = useEditorState({ editor: ed, selector: ({ editor: e }) => ({ b: e.isActive('bold'), i: e.isActive('italic'), h: e.isActive('heading'), u: e.isActive('bulletList'), o: e.isActive('orderedList'), q: e.isActive('blockquote') }) })
  const c = () => ed.chain().focus()
  const tools = [['Negrito', Bold, on.b, () => c().toggleBold().run()], ['Itálico', Italic, on.i, () => c().toggleItalic().run()], ['Título', Heading, on.h, () => c().toggleHeading({ level: 3 }).run()], ['Lista', List, on.u, () => c().toggleBulletList().run()], ['Lista numerada', ListOrdered, on.o, () => c().toggleOrderedList().run()], ['Citação', Quote, on.q, () => c().toggleBlockquote().run()], ['Desfazer', Undo2, false, () => c().undo().run()], ['Refazer', Redo2, false, () => c().redo().run()]] as const
  return (
    <div className="editor">
      <div role="toolbar" aria-label="Formatação" className="flex flex-wrap gap-0.5 rounded-t-xl border border-linha-forte bg-ceu/50 p-1">{tools.map(([l, I, a, f]) => <button key={l} type="button" aria-label={l} title={l} aria-pressed={a} onClick={f} className={cx('flex size-9 items-center justify-center rounded-lg text-tinta hover:bg-ceu-forte', a && 'bg-ceu-forte')}><I size={17} /></button>)}</div>
      <EditorContent editor={ed} />
    </div>
  )
}

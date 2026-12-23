import { ChevronLeft, ChevronRight, Paperclip, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { addMonth, fmtMonth } from '@/lib/date'
import type { Attachment } from '@/lib/schema'
import { act, addFile, errorText, getBackend, remove, toast, useData } from '@/lib/store'
import { download } from '@/lib/backup'
import { Button, IconButton, confirmAsk } from './base'

export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex w-fit items-center gap-1 rounded-full bg-papel p-0.5">
      <IconButton label="Mês anterior" onClick={() => onChange(addMonth(month, -1))}><ChevronLeft size={20} /></IconButton>
      <span aria-live="polite" className="min-w-36 text-center font-medium text-tinta first-letter:uppercase">{fmtMonth(month)}</span>
      <IconButton label="Próximo mês" onClick={() => onChange(addMonth(month, 1))}><ChevronRight size={20} /></IconButton>
    </div>
  )
}
export function useFileUrl(path?: string) {
  const [url, set] = useState<string>()
  useEffect(() => {
    if (!path) return
    let u = '', off = false
    getBackend().getFile(path).then((b) => { if (!off) set((u = URL.createObjectURL(b))) }).catch(() => {})
    return () => { off = true; if (u) URL.revokeObjectURL(u); set(undefined) }
  }, [path])
  return url
}
export function Photo({ att, className }: { att: Attachment; className?: string }) {
  const url = useFileUrl(att.path)
  return url ? <img src={url} alt={att.name} className={className} /> : <div className={`${className} animate-pulse bg-ceu`} />
}
// SVG fica de fora: pode carregar scripts quando aberto diretamente.
export const isPhoto = (a: Attachment) => /^image\/(jpeg|png|gif|webp|avif)$/.test(a.mime)

export function Attachments({ type, id, label }: { type: 'diario' | 'curso'; id: string; label: string }) {
  const list = useData().attachments.filter((a) => a.entity_type === type && a.entity_id === id)
  const input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try { for (const f of files) await addFile(type, id, f) } catch { /* aviso já exibido */ } finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  const open = async (a: Attachment) => { try { download(await getBackend().getFile(a.path), a.name) } catch (e) { toast(errorText(e), 'erro') } }
  const del = async (a: Attachment) => { if (await confirmAsk('Excluir anexo?', `"${a.name}" será apagado definitivamente.`)) act(() => remove('attachments', a.id)) }
  return (
    <div>
      {list.length > 0 && <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{list.map((a) => (
        <li key={a.id} className="min-w-0 rounded-xl border border-linha p-2">
          {isPhoto(a) && <Photo att={a} className="mb-2 h-28 w-full rounded-lg object-cover" />}
          <div className="flex items-center gap-1"><button type="button" onClick={() => open(a)} className="min-w-0 flex-1 truncate text-left text-sm text-ciano underline underline-offset-2" title={`Baixar ${a.name}`}>{a.name}</button><IconButton label={`Excluir ${a.name}`} onClick={() => del(a)}><Trash2 size={16} /></IconButton></div>
        </li>))}</ul>}
      <input ref={input} type="file" multiple hidden onChange={(e) => pick(e.target.files)} data-testid="anexo" />
      <Button kind="soft" busy={busy} onClick={() => input.current?.click()}><Paperclip size={16} />{label}</Button>
      <p className="mt-1 text-sm text-suave">Até 10 MB por arquivo.</p>
    </div>
  )
}
export function ExtLink({ href, children }: { href: string; children: string }) {
  return <a href={/^https?:\/\//i.test(href) ? href : '#'} target="_blank" rel="noreferrer" className="break-all text-ciano underline underline-offset-2">{children}</a>
}

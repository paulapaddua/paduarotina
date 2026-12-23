import { Lock, MailOpen, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fmtDate, fmtLong, fmtMonth, monthOf } from '@/lib/date'
import type { JournalEntry, Letter } from '@/lib/schema'
import { act, addFile, insert, remove, toast, update, useData } from '@/lib/store'
import { Badge, Button, Card, Empty, Menu, Modal, PageHeader, Tabs, confirmAsk, cx, useToday } from '@/ui/base'
import { Editor, Rich, plain } from '@/ui/editor'
import { FormModal } from '@/ui/form'
import { Attachments } from '@/ui/shared'

const MOODS = ['Difícil', 'Cansativo', 'Neutro', 'Bom', 'Ótimo']
function EntryForm({ entry, onClose }: { entry?: JournalEntry; onClose: () => void }) {
  const now = useToday(), [v, setV] = useState({ date: entry?.date ?? now, title: entry?.title ?? '', content: entry?.content ?? '', mood: entry?.mood ?? null as number | null, achievements: entry?.achievements ?? '', gratitude: entry?.gratitude ?? '', learnings: entry?.learnings ?? '' })
  const [files, setFiles] = useState<File[]>([]), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false)
  const set = (p: Partial<typeof v>) => { setV((x) => ({ ...x, ...p })); setDirty(true) }
  const close = async () => { if (!dirty || await confirmAsk('Descartar o que você escreveu?', 'As alterações deste registro ainda não foram salvas.', 'Descartar')) onClose() }
  const save = async () => {
    if (!v.date) return setErr('Informe a data.')
    if (!plain(v.content) && !v.title.trim() && !v.achievements.trim() && !v.gratitude.trim() && !v.learnings.trim() && !v.mood && !files.length) return setErr('Escreva algo antes de salvar.')
    setBusy(true)
    const n = (s: string) => s.trim() || null, row = { ...v, title: n(v.title), achievements: n(v.achievements), gratitude: n(v.gratitude), learnings: n(v.learnings) }
    try {
      let id = entry?.id
      if (id) await update('journal_entries', id, row); else id = (await insert('journal_entries', row)).id
      for (const f of files) await addFile('diario', id, f).catch(() => {}) // o texto já está salvo; a falha do anexo gera aviso
      toast('Registro salvo'); onClose()
    } catch { /* aviso já exibido; o texto continua na tela */ } finally { setBusy(false) }
  }
  const area = (k: 'achievements' | 'gratitude' | 'learnings', l: string) => <label className="block text-sm font-medium text-tinta">{l}<textarea rows={2} className="campo mt-1 font-normal" value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>
  return (
    <Modal open wide onClose={close} title={entry ? 'Editar registro' : 'Novo registro'}><div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[180px_1fr]"><label className="block text-sm font-medium text-tinta">Data<input type="date" className="campo mt-1" value={v.date} onChange={(e) => set({ date: e.target.value })} /></label><label className="block text-sm font-medium text-tinta">Título (opcional)<input className="campo mt-1" maxLength={200} value={v.title} onChange={(e) => set({ title: e.target.value })} /></label></div>
      <Editor label="Texto do diário" value={v.content} onChange={(content) => set({ content })} />
      <div role="group" aria-label="Humor do dia"><p className="mb-1 text-sm font-medium text-tinta">Humor do dia (opcional)</p><div className="flex flex-wrap gap-1.5">{MOODS.map((m, i) => <button key={m} type="button" aria-pressed={v.mood === i + 1} onClick={() => set({ mood: v.mood === i + 1 ? null : i + 1 })} className={cx('min-h-10 rounded-xl px-3.5', v.mood === i + 1 ? 'bg-manteiga-forte font-medium text-tinta' : 'bg-manteiga/60 text-tinta hover:bg-manteiga')}>{m}</button>)}</div></div>
      {area('achievements', 'Conquistas')}{area('gratitude', 'Gratidão')}{area('learnings', 'Aprendizados')}
      {entry ? <Attachments type="diario" id={entry.id} label="Anexar foto ou arquivo" /> : <label className="block text-sm font-medium text-tinta">Fotos e anexos (até 10 MB cada)<input type="file" multiple className="mt-1 block w-full text-base font-normal file:mr-3 file:min-h-10 file:rounded-xl file:border-0 file:bg-ceu file:px-4 file:text-tinta" onChange={(e) => { setFiles([...(e.target.files ?? [])]); setDirty(true) }} /></label>}
      {err && <p role="alert" className="text-erro">{err}</p>}
      <div className="flex justify-end gap-2"><Button kind="ghost" onClick={close}>Cancelar</Button><Button busy={busy} onClick={save}>Salvar</Button></div>
    </div></Modal>
  )
}
function Letters() {
  const d = useData(), now = useToday(), [form, setForm] = useState(false), [open, setOpen] = useState<Letter>()
  const list = [...d.letters].sort((a, b) => a.open_on.localeCompare(b.open_on))
  const read = (l: Letter) => { setOpen(l); if (!l.opened_on) act(() => update('letters', l.id, { opened_on: now })) }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Cartas para meu eu do futuro</h2><Button kind="soft" onClick={() => setForm(true)}><Plus size={16} />Escrever carta</Button></div>
      {!list.length ? <Empty title="O que você gostaria de lembrar daqui a alguns meses?">Escreva agora, escolha uma data e a carta fica fechada até lá.</Empty> : <ul className="grid gap-4 sm:grid-cols-2">{list.map((l) => { const ok = l.open_on <= now; return <li key={l.id} className={cx('relative isolate flex min-h-44 items-end gap-3 overflow-hidden rounded-2xl p-5', ok ? 'bg-manteiga-forte' : 'bg-ceu-forte')}><svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 top-0 -z-10 h-20 w-full"><path d="M0 0H100L54 36Q50 40 46 36Z" fill="var(--color-papel)" fillOpacity=".5" /></svg><div className="min-w-0 flex-1"><p className="font-display text-xl break-words text-tinta">{l.title}</p><p className="text-sm">Escrita em {fmtDate(l.written_on)}. {ok ? (l.opened_on ? `Aberta em ${fmtDate(l.opened_on)}` : 'Pronta para abrir') : `Abre em ${fmtDate(l.open_on)}`}</p></div>
        <Button kind="ghost" disabled={!ok} aria-label={ok ? `Abrir carta ${l.title}` : `Carta fechada até ${fmtDate(l.open_on)}`} onClick={() => read(l)}>{ok ? <MailOpen size={20} /> : <Lock size={20} />}{ok && 'Abrir'}</Button><Menu label={`Opções da carta ${l.title}`} items={[{ label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir carta?', `"${l.title}" será apagada${ok ? '' : ' sem ter sido aberta'}.`)) act(() => remove('letters', l.id)) } }]} /></li> })}</ul>}
      {form && <FormModal<Letter> title="Nova carta" onClose={() => setForm(false)} submit="Fechar carta" values={{}} fields={[{ name: 'title', label: 'Título', required: true }, { name: 'content', label: 'Mensagem', type: 'textarea', required: true }, { name: 'open_on', label: 'Abrir em', type: 'date', required: true, hint: 'Até essa data o texto não aparece no app.' }]} validate={(v) => ({ open_on: v.open_on && v.open_on <= now && 'Escolha uma data no futuro.' })} onSubmit={(v) => insert('letters', { ...v, written_on: now, opened_on: null })} />}
      <Modal open={!!open} onClose={() => setOpen(undefined)} title={open?.title ?? ''} wide>{open && <><p className="mb-4 text-suave">Escrita em {fmtDate(open.written_on)}</p><p className="prosa whitespace-pre-wrap">{open.content}</p></>}</Modal>
    </>
  )
}
export default function Diario() {
  const d = useData(), [tab, setTab] = useState<'diario' | 'cartas'>('diario'), [q, setQ] = useState(''), [form, setForm] = useState<{ e?: JournalEntry }>()
  const index = useMemo(() => d.journal_entries.map((e) => ({ e, text: [e.title, plain(e.content), e.achievements, e.gratitude, e.learnings].join(' ') })), [d.journal_entries])
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const words = norm(q).split(/\s+/).filter(Boolean), list = index.filter((x) => words.every((w) => norm(x.text).includes(w))).map((x) => x.e).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  return (
    <>
      <PageHeader title="Diário" sub="Um espaço só seu para pensamentos, conquistas e aprendizados."><Button onClick={() => setForm({})}><Plus size={18} />Novo registro</Button></PageHeader>
      <Tabs label="Seções do diário" value={tab} onChange={setTab} options={[['diario', 'Registros'], ['cartas', 'Cartas para o futuro']]} />
      {tab === 'cartas' ? <Letters /> : !d.journal_entries.length ? <Empty title="Como foi o seu dia?" action={<Button onClick={() => setForm({})}>Escrever agora</Button>}>Algumas linhas já bastam. A data é preenchida automaticamente.</Empty> : <>
        <input type="search" aria-label="Buscar no diário" className="campo mb-5 sm:max-w-sm" placeholder="Buscar por palavras" value={q} onChange={(e) => setQ(e.target.value)} />
        {!list.length && <p className="text-suave">Nenhum registro com essas palavras.</p>}
        <div className="space-y-7">{[...Map.groupBy(list, (e) => monthOf(e.date))].map(([m, es]) => <section key={m}><h2 className="mb-3 text-2xl first-letter:uppercase">{fmtMonth(m)}</h2><div className="space-y-4">{es.map((e) => (
          <Card key={e.id}><article className="sm:relative sm:pl-24"><p aria-hidden className="mb-3 flex size-16 items-center justify-center rounded-full bg-manteiga-forte font-display text-2xl text-tinta sm:absolute sm:top-0 sm:left-0 sm:size-18 sm:text-3xl">{+e.date.slice(8)}</p><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="text-sm text-suave first-letter:uppercase">{fmtLong(e.date)}</p>{e.title && <h3 className="mt-0.5 font-display text-2xl break-words">{e.title}</h3>}</div>{e.mood && <Badge tone="amarelo">{MOODS[e.mood - 1]}</Badge>}<Menu label={`Opções do registro de ${fmtDate(e.date)}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ e }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir registro?', `O registro de ${fmtDate(e.date)} e seus anexos serão apagados.`)) act(() => remove('journal_entries', e.id)) } }]} /></div>
            {e.content && <div className="mt-2"><Rich html={e.content} /></div>}
            {([['Conquistas', e.achievements], ['Gratidão', e.gratitude], ['Aprendizados', e.learnings]] as const).map(([l, t]) => t && <p key={l} className="mt-3 max-w-[68ch] break-words whitespace-pre-wrap"><strong className="font-semibold text-tinta">{l}:</strong> {t}</p>)}
            {d.attachments.some((a) => a.entity_id === e.id) && <details className="mt-3" open><summary className="mb-2 flex w-fit items-center gap-2 text-suave"><Paperclip size={16} />Fotos e anexos</summary><Attachments type="diario" id={e.id} label="Adicionar" /></details>}</article></Card>))}</div></section>)}</div></>}
      {form && <EntryForm entry={form.e} onClose={() => setForm(undefined)} />}
    </>
  )
}

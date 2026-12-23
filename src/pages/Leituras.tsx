import { Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { YEAR, fmtDate } from '@/lib/date'
import { yearNumbers } from '@/lib/logic'
import type { Book } from '@/lib/schema'
import { act, insert, remove, toast, update, useData } from '@/lib/store'
import { Button, Card, CardTitle, Empty, Menu, PageHeader, Ring, Tile, confirmAsk, useToday } from '@/ui/base'
import { FormModal } from '@/ui/form'

/** Capa ilustrada; a cor sai do título, então cada livro mantém a sua. */
const COVERS = [['#1c4273', '#3f7fc9', 'var(--luz)'], ['var(--capa)', 'var(--capa-morro)', '#ffffff'], ['#8fd0d9', '#3f9fae', 'var(--disco)'], ['#9fc4e8', '#4f86c4', 'var(--lua)'], ['#24405f', '#0f7f93', 'var(--disco)']]
function Cover({ title }: { title: string }) {
  const n = [...title].reduce((a, c) => a + c.charCodeAt(0), 0), [bg, hill, sun] = COVERS[n % COVERS.length], x = 30 + (n % 40)
  return <svg aria-hidden viewBox="0 0 100 145" className="w-24 shrink-0 self-start rounded-r-xl rounded-l-[4px] shadow-md shadow-tinta/25 sm:w-28"><rect width="100" height="145" fill={bg} /><circle cx={x} cy="72" r="24" fill={sun} /><path d={`M0 ${88 + (n % 9)}Q28 ${66 + (n % 13)} 55 90T100 84V145H0Z`} fill={hill} /><path d="M0 116Q35 100 62 115T100 110V145H0Z" fill={bg} fillOpacity=".55" /><rect width="7" height="145" fill="#000" fillOpacity=".14" /></svg>
}
const STATUS = { lendo: 'Lendo', quero_ler: 'Quero ler', concluido: 'Concluído' }
type V = Omit<Book, 'quotes'> & { quotes: string | null }
function BookForm({ book, onClose }: { book?: Book; onClose: () => void }) {
  const now = useToday(), base = { title: '', author: null, genre: null, status: 'quero_ler' as const, start_date: null, end_date: null, rating: null, notes: null, quotes: [] as string[] }
  return <FormModal<V> title={book ? 'Editar livro' : 'Novo livro'} onClose={onClose} values={{ ...base, ...book, quotes: (book?.quotes ?? []).join('\n'), end_date: book?.end_date ?? now }} fields={[
    { name: 'title', label: 'Livro', required: true }, { name: 'author', label: 'Autor ou autora', half: true }, { name: 'genre', label: 'Gênero', half: true },
    { name: 'status', label: 'Status', type: 'select', required: true, options: Object.entries(STATUS) }, { name: 'start_date', label: 'Início da leitura', type: 'date', half: true, show: (v) => v.status !== 'quero_ler' }, { name: 'end_date', label: 'Conclusão', type: 'date', required: true, half: true, show: (v) => v.status === 'concluido' },
    { name: 'rating', label: 'Avaliação', type: 'rating', show: (v) => v.status === 'concluido' }, { name: 'notes', label: 'Anotações', type: 'textarea' }, { name: 'quotes', label: 'Frases favoritas', type: 'textarea', hint: 'Uma por linha.' },
  ]} validate={(v) => ({ end_date: v.status === 'concluido' && v.start_date && v.end_date && v.end_date < v.start_date && 'Deve ser depois do início.' })}
    onSubmit={async (v) => { const x = { ...v, quotes: (v.quotes ?? '').split('\n').map((s) => s.trim()).filter(Boolean), end_date: v.status === 'concluido' ? v.end_date : null }; if (book) await update('books', book.id, x); else await insert('books', { ...base, ...x }); toast('Livro salvo') }} />
}
export default function Leituras() {
  const d = useData(), now = useToday(), [form, setForm] = useState<{ b?: Book }>(), [goal, setGoal] = useState(false), s = d.settings[0], n = yearNumbers(d, YEAR, now).books
  return (
    <>
      <PageHeader title="Leituras" sub="Sua biblioteca pessoal, com notas e frases para guardar."><Button onClick={() => setForm({})}><Plus size={18} />Novo livro</Button></PageHeader>
      <Tile tone="marinho" className="mb-8 flex flex-wrap items-center gap-x-7 gap-y-4 sm:!p-7"><Ring dark size={116} value={Math.min(100, Math.round((n / s.reading_goal) * 100))} label="Meta anual de leitura" /><div className="min-w-0 flex-1"><p className="font-display text-3xl sm:text-4xl">{n} de {s.reading_goal} livros</p><p className="mt-1">na sua meta de leitura para {YEAR}</p></div><Button kind="soft" onClick={() => setGoal(true)}>Mudar meta</Button></Tile>
      {!d.books.length ? <Empty title="Qual livro está na sua cabeceira?" action={<Button onClick={() => setForm({})}>Adicionar livro</Button>}>Cadastre o que está lendo ou monte a lista do que quer ler.</Empty> :
        <div className="space-y-9">{(Object.keys(STATUS) as Book['status'][]).map((st) => { const list = d.books.filter((b) => b.status === st).sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? '')); return list.length > 0 && <section key={st}><CardTitle>{`${STATUS[st]}${st === 'concluido' && list.length > 1 ? 's' : ''} (${list.length})`}</CardTitle><div className="grid gap-4 md:grid-cols-2">{list.map((b) => (
          <Card key={b.id}><div className="flex gap-3"><Cover title={b.title} /><div className="min-w-0 flex-1 pl-1"><h3 className="font-display text-xl leading-snug break-words">{b.title}</h3><p className="text-suave">{[b.author, b.genre].filter(Boolean).join(', ')}</p>{b.rating && <p className="mt-1 flex" role="img" aria-label={`Avaliação ${b.rating} de 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={17} className={i <= b.rating! ? 'fill-manteiga-forte text-estrela' : 'text-linha-forte'} />)}</p>}{(b.start_date || b.end_date) && <p className="mt-1 text-sm text-suave">{b.start_date && `Início ${fmtDate(b.start_date)}`} {b.end_date && `Fim ${fmtDate(b.end_date)}`}</p>}</div>
            <Menu label={`Opções de ${b.title}`} items={[b.status === 'quero_ler' && { label: 'Começar a ler', onClick: () => act(() => update('books', b.id, { status: 'lendo', start_date: now })) }, b.status === 'lendo' && { label: 'Marcar como concluído', onClick: () => act(() => update('books', b.id, { status: 'concluido', end_date: now })) }, { label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ b }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir livro?', `"${b.title}", anotações e frases serão apagadas.`)) act(() => remove('books', b.id)) } }]} /></div>
            {b.notes && <p className="mt-3 break-words whitespace-pre-wrap">{b.notes}</p>}{b.quotes.map((x, i) => <blockquote key={i} className="mt-2 rounded-xl bg-ceu px-4 py-2 break-words text-tinta">{x}</blockquote>)}</Card>))}</div></section> })}</div>}
      {form && <BookForm book={form.b} onClose={() => setForm(undefined)} />}
      {goal && <FormModal<{ reading_goal: number }> title="Meta anual de leitura" onClose={() => setGoal(false)} values={{ reading_goal: s.reading_goal }} fields={[{ name: 'reading_goal', label: 'Livros no ano', type: 'number', integer: true, required: true, min: 1, max: 1000 }]} onSubmit={(v) => update('settings', s.id, v)} />}
    </>
  )
}

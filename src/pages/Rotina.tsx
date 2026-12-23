import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { moveOcc } from '@/lib/actions'
import { WEEKDAYS, addDays, addMonths, fmtDate, fmtHours, fmtLong, fmtMonth, monthOf, range, weekStart, weekday } from '@/lib/date'
import { expandTasks, freeSlots, type Occ } from '@/lib/logic'
import { act, toast, useData } from '@/lib/store'
import { Button, Card, CardTitle, Empty, IconButton, PageHeader, Ring, Select, Tabs, Tile, cx, useToday } from '@/ui/base'
import { DOW, monthGrid } from '@/ui/calendar'
import { PRIORITY, opts } from '@/ui/form'
import { OccRow, TaskForm } from '@/ui/occ'

type View = 'dia' | 'semana' | 'mes'
export default function Rotina() {
  const d = useData(), now = useToday(), [q, setQ] = useSearchParams()
  const day = /^\d{4}-\d{2}-\d{2}$/.test(q.get('dia') ?? '') ? q.get('dia')! : now
  const v = q.get('ver'), view: View = v === 'semana' || v === 'mes' ? v : 'dia'
  const go = (x: string, w: View = view) => setQ({ dia: x, ver: w }, { replace: true })
  const [cat, setCat] = useState(''), [prio, setPrio] = useState(''), [st, setSt] = useState(''), [adding, setAdding] = useState<string>()
  const [drag, setDrag] = useState<Occ>(), [over, setOver] = useState<string>()
  const m = monthOf(day), w0 = weekStart(day), grid = monthGrid(m)
  const [from, to] = view === 'dia' ? [day, day] : view === 'semana' ? [w0, addDays(w0, 6)] : [grid[0], grid.at(-1)!]
  const all = useMemo(() => expandTasks(d.tasks, d.task_occurrences, from, to), [d.tasks, d.task_occurrences, from, to])
  const list = all.filter((o) => (!cat || (cat === 'estudo' ? o.task.is_study : cat === 'comp' ? o.task.is_appointment : o.task.category_id === cat)) && (!prio || o.task.priority === prio) && (!st || o.done === (st === 'feitas')))
  const by = Map.groupBy(list, (o) => o.date), done = all.filter((o) => o.done).length
  const late = useMemo(() => expandTasks(d.tasks.filter((t) => t.repeat === 'nao'), [], addDays(now, -60), addDays(now, -1)).filter((o) => !o.done), [d.tasks, now])
  const step = (n: number) => go(view === 'dia' ? addDays(day, n) : view === 'semana' ? addDays(day, 7 * n) : addMonths(day, n))
  const label = view === 'dia' ? fmtLong(day) : view === 'semana' ? `${fmtDate(w0)} a ${fmtDate(addDays(w0, 6))}` : fmtMonth(m)
  const drop = (x: string) => { setOver(undefined); const o = drag; setDrag(undefined); if (o && o.date !== x) act(async () => { await moveOcc(o, { date: x, start: o.start, end: o.end }); toast(`Movida para ${fmtDate(x)}`) }) }
  const dropProps = (x: string) => ({ onDragOver: (e: React.DragEvent) => { if (drag) { e.preventDefault(); setOver(x) } }, onDragLeave: () => setOver(undefined), onDrop: () => drop(x) })
  const dragProps = (o: Occ) => ({ draggable: true, onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData('text/plain', o.task.title); setDrag(o) }, onDragEnd: () => { setDrag(undefined); setOver(undefined) } })
  const free = freeSlots(all)
  return (
    <>
      <PageHeader title="Hoje é dia de fazer acontecer" sub="Organize trabalho, estudo, exercícios, compromissos e descanso."><Button onClick={() => setAdding(day)}><Plus size={18} />Nova tarefa</Button></PageHeader>
      <Tabs label="Visualização" value={view} onChange={(x) => go(day, x)} options={[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']]} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1"><IconButton label="Anterior" onClick={() => step(-1)}><ChevronLeft size={20} /></IconButton><h2 className="text-2xl first-letter:uppercase">{label}</h2><IconButton label="Próximo" onClick={() => step(1)}><ChevronRight size={20} /></IconButton>{day !== now && <Button kind="ghost" onClick={() => go(now)}>Hoje</Button>}</div>
        <div className="flex flex-wrap gap-2">
          <Select label="Categoria" value={cat} onChange={setCat} options={[['', 'Todas as categorias'], ['comp', 'Compromissos'], ['estudo', 'Horários de estudo'], ...d.categories.filter((c) => c.scope === 'tarefa').map((c) => [c.id, c.name] as [string, string])]} />
          <Select label="Prioridade" value={prio} onChange={setPrio} options={[['', 'Toda prioridade'], ...opts(PRIORITY)]} />
          <Select label="Situação" value={st} onChange={setSt} options={[['', 'Todas'], ['abertas', 'Em aberto'], ['feitas', 'Concluídas']]} />
        </div>
      </div>
      {view === 'dia' && <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card>{all.length > 0 && <div className="mb-3 flex items-center gap-4 rounded-2xl bg-ceu p-4"><Ring value={Math.round((done / all.length) * 100)} label="Tarefas concluídas" size={68} /><p className="text-lg font-semibold text-tinta">{done} de {all.length} concluídas</p></div>}
          {list.length ? <div className="divide-y divide-linha">{list.map((o) => <OccRow key={o.key} o={o} />)}</div> : all.length ? <p className="py-4 text-suave">Nenhuma tarefa com esses filtros.</p> : <Empty title="Nada planejado para este dia" action={<Button kind="soft" onClick={() => setAdding(day)}>Adicionar tarefa</Button>}>Reserve um horário para o que importa, inclusive para descansar.</Empty>}
        </Card>
        <div className="space-y-5">
          <Card className="bloco !bg-mar"><CardTitle>Tempo livre</CardTitle>{free.length ? <ul className="space-y-1.5">{free.map((f) => <li key={f.start} className="flex justify-between gap-3"><span className="tabular-nums">{f.start} às {f.end}</span><span className="text-suave">{fmtHours(f.minutes)}</span></li>)}</ul> : <p className="text-suave">Seu dia está cheio. Que tal mover algo?</p>}<p className="mt-3 text-sm text-suave">Entre 07:00 e 22:00, descontando o que tem horário.</p></Card>
          {day === now && late.length > 0 && <Card><CardTitle>Ficou para trás</CardTitle><p className="mb-1 text-suave">Sem culpa: conclua, mova ou exclua.</p><div className="divide-y divide-linha">{late.slice(-8).map((o) => <OccRow key={o.key} o={o} compact showDate />)}</div></Card>}
        </div>
      </div>}
      {view === 'semana' && <><p className="mb-3 hidden text-suave lg:block">Arraste uma tarefa para mudar o dia.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{range(w0, addDays(w0, 6)).map((x) => (
        <section key={x} {...dropProps(x)} className={cx('min-w-0 rounded-2xl border p-3 lg:min-h-56', over === x ? 'border-ciano bg-ceu' : x === now ? 'border-manteiga-forte bg-manteiga' : 'border-transparent bg-papel')}>
          <div className="flex items-center justify-between"><button type="button" onClick={() => go(x, 'dia')} className="font-medium text-tinta hover:underline">{WEEKDAYS[weekday(x)]} {x.slice(8)}/{x.slice(5, 7)}</button><IconButton label={`Adicionar em ${fmtDate(x)}`} onClick={() => setAdding(x)}><Plus size={17} /></IconButton></div>
          {(by.get(x) ?? []).map((o) => <div key={o.key} {...dragProps(o)} className="border-t border-linha lg:cursor-grab"><OccRow o={o} compact /></div>)}
        </section>))}
        <Tile tone="marinho" className="flex flex-col items-center justify-center gap-4 text-center lg:min-h-56"><Ring dark size={104} value={all.length ? Math.round((done / all.length) * 100) : 0} label="Tarefas da semana concluídas" /><p>{all.length ? `${done} de ${all.length} tarefas da semana` : 'Semana sem tarefas'}</p></Tile></div></>}
      {view === 'mes' && <Card className="!p-2 sm:!p-4"><div className="grid grid-cols-7">
        {DOW.map((x, i) => <span key={i} aria-hidden className="pb-2 text-center text-sm text-suave">{x}</span>)}
        {grid.map((x) => { const os = by.get(x) ?? []; return (
          <div key={x} {...dropProps(x)} className={cx('min-h-16 min-w-0 border-t border-linha p-0.5 sm:min-h-28 sm:p-1', over === x && 'bg-ceu', monthOf(x) !== m && 'opacity-60')}>
            <button type="button" aria-label={`Abrir ${fmtDate(x)}, ${os.length} tarefa(s)`} onClick={() => go(x, 'dia')} className="flex w-full flex-col items-center sm:items-start"><span className={cx('flex size-8 items-center justify-center rounded-full tabular-nums', x === now ? 'bg-acao text-sobre-acao' : 'text-tinta hover:bg-ceu')}>{+x.slice(8)}</span>{os.length > 0 && <span className="rounded-full bg-ceu-forte px-2 text-xs font-medium text-tinta sm:hidden">{os.length}</span>}</button>
            <div className="hidden space-y-1 sm:block">{os.slice(0, 3).map((o) => <div key={o.key} {...dragProps(o)} title={o.task.title} className={cx('cursor-grab truncate rounded-md px-1.5 py-0.5 text-[13px]', o.done ? 'bg-neutro text-suave line-through' : o.task.is_appointment ? 'bg-manteiga-forte text-tinta' : 'bg-ceu-forte text-tinta')}>{o.start && `${o.start} `}{o.task.title}</div>)}{os.length > 3 && <span className="px-1.5 text-[13px] text-suave">mais {os.length - 3}</span>}</div>
          </div>) })}
      </div></Card>}
      {adding && <TaskForm preset={{ date: adding }} onClose={() => setAdding(undefined)} />}
    </>
  )
}

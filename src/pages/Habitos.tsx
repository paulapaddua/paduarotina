import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toggleHabit } from '@/lib/actions'
import { WEEKDAYS, addDays, addMonth, fmtDate, monthEnd, monthOf, monthStart, range, shortMonth, weekStart, weekday } from '@/lib/date'
import { habitDue, habitRate, habitStreak, habitsRate } from '@/lib/logic'
import { SUGGESTED_HABITS } from '@/lib/seed'
import type { Habit } from '@/lib/schema'
import { act, insert, remove, toast, update, useData } from '@/lib/store'
import { Button, Card, CardTitle, Empty, Menu, PageHeader, Stat, Tile, confirmAsk, cx, useToday } from '@/ui/base'
import { DOW, monthGrid } from '@/ui/calendar'
import { ChartCard } from '@/ui/charts'
import { FormModal } from '@/ui/form'
import { MonthNav } from '@/ui/shared'

function HabitForm({ habit, name, onClose }: { habit?: Habit; name?: string; onClose: () => void }) {
  const now = useToday(), base = { name: name ?? '', description: null, frequency: 'dias' as const, weekdays: [0, 1, 2, 3, 4, 5, 6], times_per_week: 3, start_date: now, archived: false }
  return <FormModal<Habit> title={habit ? 'Editar hábito' : 'Novo hábito'} onClose={onClose} values={{ ...base, ...habit }} fields={[
    { name: 'name', label: 'Hábito', required: true }, { name: 'description', label: 'Por que isso importa?', type: 'textarea' },
    { name: 'frequency', label: 'Frequência', type: 'select', required: true, options: [['dias', 'Em dias específicos'], ['vezes', 'Algumas vezes por semana']] },
    { name: 'weekdays', label: 'Dias', type: 'weekdays', required: true, show: (v) => v.frequency === 'dias' },
    { name: 'times_per_week', label: 'Vezes por semana', type: 'number', integer: true, required: true, min: 1, max: 7, show: (v) => v.frequency === 'vezes' },
    { name: 'start_date', label: 'Começa em', type: 'date', required: true },
  ]} onSubmit={async (v) => { if (habit) await update('habits', habit.id, v); else await insert('habits', { ...base, ...v }); toast('Hábito salvo') }} />
}
export const freqText = (h: Habit) => h.frequency === 'vezes' ? `${h.times_per_week}x por semana` : h.weekdays.length === 7 ? 'Todos os dias' : [1, 2, 3, 4, 5, 6, 0].filter((d) => h.weekdays.includes(d)).map((d) => WEEKDAYS[d]).join(', ')

export default function Habitos() {
  const d = useData(), now = useToday(), [m, setM] = useState(monthOf(now)), [form, setForm] = useState<{ habit?: Habit; name?: string }>(), [sel, setSel] = useState('')
  const active = d.habits.filter((h) => !h.archived), old = d.habits.filter((h) => h.archived), logs = d.habit_logs
  const done = new Set(logs.map((l) => l.habit_id + l.date)), w0 = weekStart(now), week = range(w0, addDays(w0, 6))
  const h = d.habits.find((x) => x.id === sel) ?? active[0]
  const suggestions = SUGGESTED_HABITS.filter((s) => !d.habits.some((x) => x.name === s))
  const months = Array.from({ length: 6 }, (_, i) => addMonth(monthOf(now), i - 5)), weeks = Array.from({ length: 8 }, (_, i) => addDays(w0, (i - 7) * 7))
  const del = async (x: Habit) => { if (await confirmAsk('Excluir hábito?', `"${x.name}" e todo o histórico serão apagados. Para só parar de acompanhar, use Arquivar.`)) act(() => remove('habits', x.id)) }
  const menu = (x: Habit) => <Menu label={`Opções de ${x.name}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ habit: x }) }, { label: x.archived ? 'Reativar' : 'Arquivar', icon: x.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />, onClick: () => act(() => update('habits', x.id, { archived: !x.archived })) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => del(x) }]} />
  const suggest = suggestions.length > 0 && <div className="flex flex-wrap justify-center gap-2">{suggestions.map((s) => <Button key={s} kind="soft" onClick={() => setForm({ name: s })}><Plus size={16} />{s}</Button>)}</div>
  return (
    <>
      <PageHeader title="Hábitos" sub="Consistência, não perfeição. Perder um dia pausa a sequência, sem zerar."><Button onClick={() => setForm({})}><Plus size={18} />Novo hábito</Button></PageHeader>
      {!d.habits.length ? <Empty title="Que hábito merece começar agora?" action={suggest}>Comece com um ou dois. Você pode partir de uma sugestão e ajustar a frequência.</Empty> : <div className="space-y-5">
        <Card><CardTitle>Esta semana</CardTitle>{!active.length && <p className="text-suave">Todos os hábitos estão arquivados.</p>}
          <ul className="divide-y divide-linha">{active.map((x) => { const s = habitStreak(x, logs, now), r = habitRate(x, logs, w0, addDays(w0, 6), now); return (
            <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 lg:flex-nowrap">
              <div className="min-w-0 flex-1 basis-40"><p className="text-lg font-semibold break-words text-tinta">{x.name}</p><p className="text-sm text-suave">{freqText(x)}{s.count > 0 && ` · ${s.count} ${s.unit}${s.count > 1 ? 's' : ''} em sequência`}{r.rate != null && ` · ${r.rate}% na semana`}</p></div>
              <div className="order-last flex w-full justify-between gap-1 lg:order-none lg:w-auto">{week.map((k) => { const on = done.has(x.id + k), due = habitDue(x, k); return <button key={k} type="button" disabled={k > now} aria-pressed={on} aria-label={`${x.name}, ${fmtDate(k)}`} onClick={() => toggleHabit(x.id, k)} className={cx('flex aspect-square w-full max-w-[52px] flex-col items-center justify-center rounded-full text-[11px] leading-tight lg:w-[52px] transition-colors disabled:opacity-45', on ? 'bg-manteiga-forte text-tinta ring-2 ring-contorno ring-inset' : due ? 'bg-ceu text-tinta hover:bg-ceu-forte' : 'text-suave hover:bg-ceu', k === now && !on && 'ring-2 ring-tinta ring-inset')}><span>{WEEKDAYS[weekday(k)]}</span><span className="text-[15px] font-semibold">{+k.slice(8)}</span></button> })}</div>
              {menu(x)}
            </li>) })}</ul>
          {active.length < 3 && suggest && <div className="mt-4 border-t border-linha pt-4"><p className="mb-2 text-suave">Outras ideias</p>{suggest}</div>}
        </Card>
        {h && <div className="grid gap-5 lg:grid-cols-2">
          <Card><CardTitle action={<select aria-label="Hábito do calendário" className="campo !w-auto max-w-full" value={h.id} onChange={(e) => setSel(e.target.value)}>{d.habits.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}>Calendário de consistência</CardTitle>
            <div className="mb-2 flex justify-center"><MonthNav month={m} onChange={setM} /></div>
            <div className="grid grid-cols-7 gap-1 text-center">{DOW.map((x, i) => <span key={i} aria-hidden className="text-sm text-suave">{x}</span>)}
              {monthGrid(m).map((k) => { if (monthOf(k) !== m) return <span key={k} />; const on = done.has(h.id + k), due = habitDue(h, k); return <button key={k} type="button" disabled={k > now} aria-pressed={on} aria-label={`${fmtDate(k)}${on ? ', feito' : ''}`} onClick={() => toggleHabit(h.id, k)} className={cx('mx-auto size-10 rounded-full tabular-nums disabled:opacity-45 sm:size-12', on ? 'bg-manteiga-forte font-semibold text-tinta ring-2 ring-contorno ring-inset' : due ? 'bg-ceu text-tinta hover:bg-ceu-forte' : 'text-suave hover:bg-ceu')}>{+k.slice(8)}</button> })}</div>
          </Card>
          <Card><CardTitle>{h.name}</CardTitle>{h.description && <p className="mb-4 break-words">{h.description}</p>}
            {(() => { const s = habitStreak(h, logs, now), a = habitRate(h, logs, w0, addDays(w0, 6), now), b = habitRate(h, logs, monthStart(m), monthEnd(m), now), own = logs.filter((l) => l.habit_id === h.id).sort((x, y) => y.date.localeCompare(x.date)); return <><div className="grid grid-cols-2 gap-3"><Tile tone="sol"><Stat label="Sequência atual" value={`${s.count} ${s.unit}${s.count === 1 ? '' : 's'}`} /></Tile><Tile tone="azul"><Stat label="Total realizado" value={own.length} /></Tile><Tile tone="mar"><Stat label="Conclusão na semana" value={a.rate == null ? 'Sem dados' : `${a.rate}%`} /></Tile><Tile tone="marinho"><Stat label="Conclusão no mês" value={b.rate == null ? 'Sem dados' : `${b.rate}%`} hint={b.rate != null ? `${b.done} de ${b.expected} previstos` : undefined} /></Tile></div>
              <h3 className="mt-5 mb-2 font-semibold">Histórico</h3>{own.length ? <ul className="flex max-h-32 flex-wrap gap-2 overflow-y-auto">{own.map((l) => <li key={l.id} className="rounded-full bg-ceu px-3 py-1 text-sm text-tinta tabular-nums">{fmtDate(l.date)}</li>)}</ul> : <p className="text-suave">Marque o primeiro dia para começar o histórico.</p>}</> })()}
          </Card>
          <ChartCard title="Conclusão por semana" data={weeks.map((w) => ({ label: fmtDate(w).slice(0, 5), v: habitsRate(active, logs, w, addDays(w, 6), now) }))} series={[{ key: 'v', name: 'Conclusão' }]} fmt={(n) => `${n}%`} axis={(n) => `${n}%`} max={100} empty="Marque hábitos para ver a evolução semanal." />
          <ChartCard title="Conclusão por mês" data={months.map((x) => ({ label: `${shortMonth(x)}/${x.slice(2, 4)}`, v: habitsRate(active, logs, monthStart(x), monthEnd(x), now) }))} series={[{ key: 'v', name: 'Conclusão' }]} fmt={(n) => `${n}%`} axis={(n) => `${n}%`} max={100} empty="Marque hábitos para ver a evolução mensal." />
        </div>}
        {old.length > 0 && <Card><CardTitle>Arquivados</CardTitle><ul>{old.map((x) => <li key={x.id} className="flex items-center justify-between gap-3"><span className="min-w-0 break-words">{x.name}</span>{menu(x)}</li>)}</ul></Card>}
      </div>}
      {form && <HabitForm {...form} onClose={() => setForm(undefined)} />}
    </>
  )
}

import { useMemo, useState } from 'react'
import { addDays, fmtDate, monthEnd, monthOf, monthStart, range, weekStart } from '@/lib/date'
import { expandTasks } from '@/lib/logic'
import { useData } from '@/lib/store'
import { cx } from './base'
import { MonthNav } from './shared'

export const monthGrid = (m: string) => range(weekStart(monthStart(m)), addDays(weekStart(monthEnd(m)), 6))
export const DOW = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
export function MiniCalendar({ day, onPick }: { day: string; onPick: (d: string) => void }) {
  const d = useData(), [m, setM] = useState(monthOf(day))
  const busy = useMemo(() => new Set(expandTasks(d.tasks, d.task_occurrences, monthStart(m), monthEnd(m)).map((o) => o.date)), [d.tasks, d.task_occurrences, m])
  return (
    <div>
      <div className="mb-2 flex justify-center"><MonthNav month={m} onChange={setM} /></div>
      <div className="grid grid-cols-7 text-center">
        {DOW.map((x, i) => <span key={i} aria-hidden className="pb-1 text-sm text-suave">{x}</span>)}
        {monthGrid(m).map((x) => <button key={x} type="button" aria-label={`Abrir ${fmtDate(x)}${busy.has(x) ? ', com tarefas' : ''}`} onClick={() => onPick(x)} className={cx('relative mx-auto flex size-10 items-center sm:size-12 justify-center rounded-full text-[15px] tabular-nums', x === day ? 'bg-acao font-semibold text-sobre-acao' : monthOf(x) !== m ? 'text-apagado hover:bg-ceu' : 'text-tinta hover:bg-ceu')}>{+x.slice(8)}{busy.has(x) && <span className={cx('absolute bottom-1 size-1.5 rounded-full', x === day ? 'bg-manteiga-forte' : 'bg-azul')} />}</button>)}
      </div>
    </div>
  )
}

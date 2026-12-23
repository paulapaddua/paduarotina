import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toggleHabit } from '@/lib/actions'
import { MONTHS, YEAR, addDays, diffDays, fmtDate, fmtHours, fmtLong, fmtMoney, minutesOf, monthOf, yearMonths } from '@/lib/date'
import { expandTasks, goalProgress, habitDue, habitStreak, monthSummary, overallProgress, yearElapsed, yearNumbers } from '@/lib/logic'
import { quoteOf } from '@/lib/quotes'
import { useData } from '@/lib/store'
import { Button, Card, CardTitle, Check, Empty, Progress, Stat, useNow } from '@/ui/base'
import { MiniCalendar } from '@/ui/calendar'
import { OccRow, TaskForm } from '@/ui/occ'
import { useNavigate } from 'react-router-dom'

const more = (to: string, t: string) => <Link to={to} className="text-[15px] text-ciano underline underline-offset-4">{t}</Link>

function YearRibbon({ day }: { day: string }) {
  const p = yearElapsed(YEAR, day), cur = monthOf(day)
  const text = day < `${YEAR}-01-01` ? (() => { const n = diffDays(day, `${YEAR}-01-01`); return n === 1 ? `Falta 1 dia para ${YEAR}` : `Faltam ${n} dias para ${YEAR}` })() : day > `${YEAR}-12-31` ? `${YEAR} chegou ao fim` : `Dia ${diffDays(`${YEAR}-01-01`, day) + 1} de 365`
  return (
    <div>
      <div className="mb-2 flex justify-between gap-2 text-sm"><span className="font-medium text-tinta">{text}</span><span>{p}% do ano</span></div>
      <div className="grid grid-cols-12 gap-1" role="img" aria-label={`${text}. ${p}% do ano percorrido.`}>
        {yearMonths(YEAR).map((m, i) => { const f = m < cur ? 100 : m > cur ? 0 : (+day.slice(8) / 31) * 100; return <div key={m}><div className="h-2.5 overflow-hidden rounded-full bg-white"><div className="h-full bg-manteiga-forte" style={{ width: `${f}%` }} /></div><span className="mt-1 block text-center text-xs text-[#48607a]"><span className="sm:hidden">{MONTHS[i][0].toUpperCase()}</span><span className="hidden sm:inline">{MONTHS[i].slice(0, 3)}</span></span></div> })}
      </div>
    </div>
  )
}
export default function Inicio() {
  const d = useData(), { day, time } = useNow(), nav = useNavigate(), [adding, setAdding] = useState(false)
  const occ = useMemo(() => expandTasks(d.tasks, d.task_occurrences, day, day), [d.tasks, d.task_occurrences, day])
  const next = useMemo(() => expandTasks(d.tasks, d.task_occurrences, day, addDays(day, 30)).filter((o) => o.task.is_appointment && !o.done), [d.tasks, d.task_occurrences, day])
    .filter((o) => o.date > day || !o.start || minutesOf(o.end ?? o.start) >= minutesOf(time)).slice(0, 4)
  const n = yearNumbers(d, YEAR, day), overall = overallProgress(d)
  const rank = { alta: 0, media: 1, baixa: 2 }
  const goals = d.goals.filter((g) => g.status === 'em_andamento' || (g.status === 'nao_iniciada' && (g.priority === 'alta' || g.deadline)))
    .sort((a, b) => rank[a.priority] - rank[b.priority] || (a.deadline ?? '9').localeCompare(b.deadline ?? '9')).slice(0, 4)
  const habits = d.habits.filter((h) => !h.archived && habitDue(h, day))
  const isDone = (id: string) => d.habit_logs.some((l) => l.habit_id === id && l.date === day)
  const fin = monthSummary(d.transactions, monthOf(day))
  const h = +time.slice(0, 2), hi = h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'
  const count = (s: string) => d.goals.filter((g) => g.status === s).length
  return (
    <div className="space-y-5">
      <header className="rounded-2xl bg-ceu p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="min-w-0"><h1 className="text-3xl break-words sm:text-[42px] sm:leading-tight">{hi}, {d.settings[0].display_name}</h1><p className="mt-1 first-letter:uppercase">{fmtLong(day)}</p></div>
          <p className="font-display text-3xl text-tinta tabular-nums sm:text-[42px] sm:leading-tight" aria-label={`Agora são ${time}`}>{time}</p>
        </div>
        <p className="mt-4 mb-6 max-w-[52ch] text-lg text-tinta">{quoteOf(day)}</p>
        <YearRibbon day={day} />
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <Card><CardTitle action={more('/rotina', 'Abrir rotina')}>Tarefas de hoje</CardTitle>
            {occ.length ? <><p className="mb-1 text-suave">{occ.filter((o) => o.done).length} de {occ.length} concluídas</p><div className="divide-y divide-linha">{occ.slice(0, 7).map((o) => <OccRow key={o.key} o={o} />)}</div>{occ.length > 7 && <p className="pt-2 text-suave">E mais {occ.length - 7} na sua rotina.</p>}</>
              : <Empty title="Seu dia está livre" action={<Button onClick={() => setAdding(true)}><Plus size={18} />Adicionar tarefa</Button>}>Escolha a primeira coisa que merece a sua atenção hoje.</Empty>}
          </Card>
          <Card><CardTitle action={more('/metas', 'Ver metas')}>Metas prioritárias</CardTitle>
            {goals.length ? <ul className="space-y-4">{goals.map((g) => { const p = goalProgress(g, d.goal_steps); return <li key={g.id}><div className="mb-1.5 flex justify-between gap-3"><Link to={`/metas?meta=${g.id}`} className="min-w-0 break-words font-medium text-tinta hover:underline">{g.name}</Link><span className="shrink-0 tabular-nums">{p}%</span></div><Progress value={p} label={g.name} thin />{g.deadline && <p className="mt-1 text-sm text-suave">{g.deadline < day ? 'Prazo passou em' : 'Prazo'} {fmtDate(g.deadline)}</p>}</li> })}</ul>
              : <Empty title="Nenhuma meta em foco" action={<Button kind="soft" onClick={() => nav('/metas')}>Escolher metas</Button>}>Metas em andamento ou com prioridade alta aparecem aqui.</Empty>}
          </Card>
        </div>
        <div className="min-w-0 space-y-5">
          <Card><CardTitle action={more('/habitos', 'Ver hábitos')}>Hábitos de hoje</CardTitle>
            {habits.length ? <ul className="space-y-1">{habits.map((x) => { const s = habitStreak(x, d.habit_logs, day); return <li key={x.id}><label className="flex min-h-10 cursor-pointer items-center gap-3"><Check checked={isDone(x.id)} onChange={() => toggleHabit(x.id, day)} label={x.name} /><span className="min-w-0 flex-1 break-words text-tinta">{x.name}</span>{s.count > 1 && <span className="shrink-0 text-sm text-suave">{s.count} {s.unit}s</span>}</label></li> })}</ul>
              : <Empty title={d.habits.length ? 'Nenhum hábito para hoje' : 'Comece com um hábito'} action={<Button kind="soft" onClick={() => nav('/habitos')}>{d.habits.length ? 'Ver hábitos' : 'Criar hábito'}</Button>} />}
          </Card>
          <Card><MiniCalendar day={day} onPick={(x) => nav(`/rotina?dia=${x}`)} /></Card>
          <Card><CardTitle>Próximos compromissos</CardTitle>{next.length ? <div className="divide-y divide-linha">{next.map((o) => <OccRow key={o.key} o={o} compact showDate />)}</div> : <p className="text-suave">Nada marcado para os próximos 30 dias. Ao criar uma tarefa, marque "É um compromisso" para vê-la aqui.</p>}</Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardTitle action={more('/metas', 'Detalhes')}>Evolução das metas</CardTitle>
          {overall == null ? <p className="text-suave">Cadastre metas para acompanhar o progresso geral.</p> : <><p className="text-4xl font-semibold text-tinta tabular-nums">{overall}%</p><p className="mb-3 text-suave">progresso médio das metas ativas</p><Progress value={overall} label="Progresso geral" /><p className="mt-3">{count('em_andamento')} em andamento, {count('concluida')} concluídas, {count('nao_iniciada')} a iniciar</p></>}
        </Card>
        <Card><CardTitle action={more('/financeiro', 'Abrir financeiro')}>Finanças de {MONTHS[+day.slice(5, 7) - 1]}</CardTitle>
          {fin.count ? <div className="grid grid-cols-2 gap-4"><Stat label="Receitas" value={fmtMoney(fin.income)} /><Stat label="Despesas" value={fmtMoney(fin.expense)} /><Stat label="Saldo do mês" value={fmtMoney(fin.balance)} />{fin.pending > 0 && <Stat label="A pagar" value={fmtMoney(fin.pending)} />}</div> : <p className="text-suave">Sem lançamentos neste mês. Registre receitas e despesas para ver o resumo.</p>}
        </Card>
      </div>

      <Card className="!border-manteiga !bg-manteiga"><h2 className="mb-4 text-2xl">Meu {YEAR} em números</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
          <Stat label="Metas concluídas" value={n.goals} /><Stat label="Hábitos cumpridos" value={n.habits} /><Stat label="Livros lidos" value={n.books} /><Stat label="Cursos concluídos" value={n.courses} />
          <Stat label="Horas de estudo" value={fmtHours(n.studyMinutes)} /><Stat label="Projetos concluídos" value={n.projects} /><div className="col-span-2"><Stat label="Dinheiro economizado" value={fmtMoney(n.saved)} hint="Receitas menos despesas já realizadas" /></div>
        </div>
        {day < `${YEAR}-01-01` && <p className="mt-4 text-sm">A contagem considera registros com data a partir de 01/01/{YEAR}.</p>}
      </Card>
      {adding && <TaskForm preset={{ date: day }} onClose={() => setAdding(false)} />}
    </div>
  )
}

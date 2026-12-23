import { BookOpen, Clock, GraduationCap, Plus, Repeat2, Rocket, Target, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toggleHabit } from '@/lib/actions'
import { MONTHS, YEAR, addDays, diffDays, fmtDate, fmtHours, fmtLong, fmtMoney, minutesOf, monthOf } from '@/lib/date'
import { expandTasks, goalProgress, habitDue, habitStreak, monthSummary, overallProgress, yearElapsed, yearNumbers } from '@/lib/logic'
import { quoteOf } from '@/lib/quotes'
import { useData } from '@/lib/store'
import { useTheme } from '@/lib/theme'
import { Button, Card, CardTitle, Check, Empty, Progress, Ring, Stat, Tile, cx, useNow } from '@/ui/base'
import { MiniCalendar } from '@/ui/calendar'
import { OccRow, TaskForm } from '@/ui/occ'
import { YearScene, skyAt } from '@/ui/scene'
import { useNavigate } from 'react-router-dom'

const more = (to: string, t: string) => <Link to={to} className="text-[15px] text-ciano underline underline-offset-4">{t}</Link>

const yearText = (day: string) => {
  const n = diffDays(day, `${YEAR}-01-01`)
  return n > 0 ? (n === 1 ? `Falta 1 dia para ${YEAR}` : `Faltam ${n} dias para ${YEAR}`) : day > `${YEAR}-12-31` ? `${YEAR} chegou ao fim` : `Dia ${1 - n} de 365, ${yearElapsed(YEAR, day)}% do ano`
}
export default function Inicio() {
  const d = useData(), { day, time } = useNow(), nav = useNavigate(), [adding, setAdding] = useState(false), dark = useTheme((s) => s.dark)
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
  const doneTasks = occ.filter((o) => o.done).length, doneHabits = habits.filter((x) => isDone(x.id)).length
  const pct = (x: number, y: number) => (y ? Math.round((x / y) * 100) : 0)
  const spent = fin.income > 0 ? pct(fin.expense, fin.income) : null
  return (
    <div className="space-y-5">
      <YearScene day={day} sky={dark ? 'noite' : skyAt(h)} className="flex min-h-[460px] flex-col p-5 sm:min-h-[500px] sm:p-9">
        <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
          <div className="min-w-0"><h1 className="text-[34px] leading-[1.1] break-words sm:text-6xl">{hi}, {d.settings[0].display_name}</h1><p className="na-cena mt-2 text-tinta first-letter:uppercase sm:text-lg">{fmtLong(day)}</p></div>
          <p className="na-cena text-3xl font-semibold text-tinta tabular-nums sm:text-5xl" aria-label={`Agora são ${time}`}>{time}</p>
        </header>
        <p className="na-cena mt-4 max-w-[44ch] text-lg text-tinta sm:text-xl">{quoteOf(day)}</p>
        <p className="mt-4 tinta-fixa w-fit rounded-full bg-white/85 px-4 py-1.5 text-[15px] font-semibold text-tinta">{yearText(day)}</p>
      </YearScene>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7"><CardTitle action={more('/rotina', 'Abrir rotina')}>Tarefas de hoje</CardTitle>
          {occ.length ? <><div className="mb-3 flex items-center gap-4 rounded-2xl bg-ceu p-4"><Ring value={pct(doneTasks, occ.length)} label="Tarefas de hoje concluídas" size={68} /><p><span className="block text-lg font-semibold text-tinta">{doneTasks} de {occ.length} concluídas</span>{doneTasks === occ.length ? 'Tudo feito por hoje. Aproveite o descanso.' : 'Um passo de cada vez.'}</p></div><div className="divide-y divide-linha">{occ.slice(0, 7).map((o) => <OccRow key={o.key} o={o} />)}</div>{occ.length > 7 && <p className="pt-2 text-suave">E mais {occ.length - 7} na sua rotina.</p>}</>
            : <Empty title="Seu dia está livre" action={<Button onClick={() => setAdding(true)}><Plus size={18} />Adicionar tarefa</Button>}>Escolha a primeira coisa que merece a sua atenção hoje.</Empty>}
        </Card>
        <Card className="lg:col-span-5"><CardTitle action={more('/habitos', 'Ver hábitos')}>Hábitos de hoje</CardTitle>
          {habits.length ? <><p className="mb-3 text-suave">{doneHabits} de {habits.length} feitos</p><ul className="grid grid-cols-2 gap-2.5">{habits.map((x) => { const s = habitStreak(x, d.habit_logs, day), on = isDone(x.id); return (
            <li key={x.id}><label className={cx('flex h-full min-h-28 cursor-pointer flex-col justify-between gap-3 rounded-2xl p-4 transition-colors', on ? 'bg-manteiga-forte' : 'bg-ceu hover:bg-ceu-forte')}><span className="flex items-start justify-between gap-2"><Check checked={on} onChange={() => toggleHabit(x.id, day)} label={x.name} />{s.count > 1 && <span className="text-sm text-tinta">{s.count} {s.unit}s</span>}</span><span className="font-semibold break-words text-tinta">{x.name}</span></label></li>) })}</ul></>
            : <Empty title={d.habits.length ? 'Nenhum hábito para hoje' : 'Comece com um hábito'} action={<Button onClick={() => nav('/habitos')}>{d.habits.length ? 'Ver hábitos' : 'Criar hábito'}</Button>} />}
        </Card>

        <Tile tone="marinho" className="flex flex-col sm:!p-6 lg:col-span-5"><div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="text-[22px] leading-tight">Evolução das metas</h2>{more('/metas', 'Detalhes')}</div>
          {overall == null ? <p>Cadastre metas para acompanhar o progresso geral.</p> : <div className="flex flex-1 flex-wrap items-center gap-x-7 gap-y-5"><Ring dark value={overall} label="Progresso geral" size={148} /><dl className="space-y-2">{([['em andamento', 'em_andamento'], ['concluídas', 'concluida'], ['a iniciar', 'nao_iniciada']] as const).map(([l, k]) => <div key={k} className="flex items-baseline gap-2.5"><dd className="min-w-8 text-right text-2xl font-semibold tabular-nums">{count(k)}</dd><dt>{l}</dt></div>)}</dl></div>}
        </Tile>
        <Card className="lg:col-span-7"><CardTitle action={more('/metas', 'Ver metas')}>Metas prioritárias</CardTitle>
          {goals.length ? <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2">{goals.map((g) => { const p = goalProgress(g, d.goal_steps); return <li key={g.id} className="flex items-center gap-4"><Ring value={p} label={g.name} size={66} /><div className="min-w-0"><Link to={`/metas?meta=${g.id}`} className="font-semibold break-words text-tinta hover:underline">{g.name}</Link>{g.deadline && <p className="text-sm text-suave">{g.deadline < day ? 'Prazo passou em' : 'Prazo'} {fmtDate(g.deadline)}</p>}</div></li> })}</ul>
            : <Empty title="Nenhuma meta em foco" action={<Button onClick={() => nav('/metas')}>Escolher metas</Button>}>Metas em andamento ou com prioridade alta aparecem aqui.</Empty>}
        </Card>

        <Card className="lg:col-span-7"><CardTitle action={more('/financeiro', 'Abrir financeiro')}>Finanças de {MONTHS[+day.slice(5, 7) - 1]}</CardTitle>
          {fin.count ? <><div className="grid gap-3 sm:grid-cols-3"><Tile tone="azul"><Stat label="Receitas" value={fmtMoney(fin.income)} /></Tile><Tile tone="sol"><Stat label="Despesas" value={fmtMoney(fin.expense)} /></Tile><Tile tone="mar"><Stat label="Saldo do mês" value={fmtMoney(fin.balance)} /></Tile></div>
            {spent != null && <div className="mt-5"><p className="mb-2">{spent > 100 ? 'As despesas passaram das receitas' : `${spent}% das receitas já têm destino`}</p><Progress value={Math.min(100, spent)} label="Despesas em relação às receitas" /></div>}{fin.pending > 0 && <p className="mt-3 text-suave">{fmtMoney(fin.pending)} ainda a pagar</p>}</> : <p className="rounded-2xl bg-ceu px-5 py-6">Sem lançamentos neste mês. Registre receitas e despesas para ver o resumo.</p>}
        </Card>
        <Card className="flex flex-col justify-center lg:col-span-5 lg:row-span-2"><MiniCalendar day={day} onPick={(x) => nav(`/rotina?dia=${x}`)} /></Card>
        <Card className="lg:col-span-7"><CardTitle>Próximos compromissos</CardTitle>{next.length ? <div className="divide-y divide-linha">{next.map((o) => <OccRow key={o.key} o={o} compact showDate />)}</div> : <p className="text-suave">Nada marcado para os próximos 30 dias. Ao criar uma tarefa, marque "É um compromisso" para vê-la aqui.</p>}</Card>
      </div>

      <section className="pt-3"><h2 className="mb-4 text-3xl sm:text-4xl">Meu {YEAR} em números</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Tile tone="sol" icon={<Target size={20} />}><Stat label="Metas concluídas" value={n.goals} /></Tile>
          <Tile tone="azul" icon={<Repeat2 size={20} />}><Stat label="Hábitos cumpridos" value={n.habits} /></Tile>
          <Tile tone="marinho" className="col-span-2" icon={<Wallet size={20} />}><Stat label="Dinheiro economizado" value={fmtMoney(n.saved)} hint="Receitas menos despesas já realizadas" /></Tile>
          <Tile tone="mar" icon={<Clock size={20} />}><Stat label="Horas de estudo" value={fmtHours(n.studyMinutes)} /></Tile>
          <Tile tone="branco" icon={<BookOpen size={20} />}><Stat label="Livros lidos" value={n.books} /></Tile>
          <Tile tone="sol" icon={<GraduationCap size={20} />}><Stat label="Cursos concluídos" value={n.courses} /></Tile>
          <Tile tone="azul" icon={<Rocket size={20} />}><Stat label="Projetos concluídos" value={n.projects} /></Tile>
        </div>
        {day < `${YEAR}-01-01` && <p className="mt-4 text-suave">A contagem considera registros com data a partir de 01/01/{YEAR}.</p>}
      </section>
      {adding && <TaskForm preset={{ date: day }} onClose={() => setAdding(false)} />}
    </div>
  )
}

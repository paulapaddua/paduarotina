// Regras de cálculo puras: todos os indicadores do app saem daqui.
import { addDays, addMonth, dayInMonth, daysInMonth, diffDays, minutesOf, monthEnd, monthOf, monthStart, range, timeOf, weekday, weekStart } from './date'
import type { Account, Asset, AssetValue, Card, Course, CourseModule, Data, Goal, GoalStep, Habit, HabitLog, ISODate, Month, StudySession, Task, TaskOccurrence, Transaction } from './schema'

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)))
export const sum = <T,>(xs: T[], f: (x: T) => number) => Math.round(xs.reduce((a, x) => a + f(x), 0) * 100) / 100
export const inYear = (d: string | null | undefined, y: number) => !!d && d.startsWith(String(y))

// ---------- Metas ----------
export function goalProgress(g: Goal, steps: GoalStep[]): number {
  if (g.status === 'concluida') return 100
  if (g.measure === 'valor') {
    const s = g.start_value ?? 0, t = g.target_value, c = g.current_value ?? s
    if (t == null || t === s) return 0
    return clamp(((c - s) / (t - s)) * 100)
  }
  if (g.measure === 'etapas') {
    const own = steps.filter((x) => x.goal_id === g.id)
    return own.length ? clamp((own.filter((x) => x.done_on).length / own.length) * 100) : 0
  }
  return g.manual_progress
}
export function overallProgress(d: Data): number | null {
  const gs = d.goals.filter((g) => g.status !== 'pausada')
  return gs.length ? Math.round(gs.reduce((a, g) => a + goalProgress(g, d.goal_steps), 0) / gs.length) : null
}

// ---------- Rotina ----------
export interface Occ {
  key: string; task: Task; originalDate: ISODate; date: ISODate; start: string | null; end: string | null
  done: boolean; occurrence?: TaskOccurrence
}
function repeatsOn(t: Task, d: ISODate) {
  if (d < t.date || (t.repeat_until && d > t.repeat_until)) return false
  if (t.repeat === 'diaria') return true
  if (t.repeat === 'semanal') return (t.repeat_days.length ? t.repeat_days : [weekday(t.date)]).includes(weekday(d))
  if (t.repeat === 'mensal') return +d.slice(8) === Math.min(+t.date.slice(8), daysInMonth(monthOf(d)))
  return d === t.date
}
export function expandTasks(tasks: Task[], occs: TaskOccurrence[], from: ISODate, to: ISODate): Occ[] {
  const out: Occ[] = []
  const byTask = Map.groupBy(occs, (o) => o.task_id)
  const days = range(from, to)
  for (const t of tasks) {
    if (t.repeat === 'nao') {
      if (t.date >= from && t.date <= to) out.push({ key: t.id, task: t, originalDate: t.date, date: t.date, start: t.start_time, end: t.end_time, done: !!t.done_on })
      continue
    }
    const own = byTask.get(t.id) ?? []
    const changed = new Set(own.map((o) => o.original_date))
    for (const d of days) if (!changed.has(d) && repeatsOn(t, d)) out.push({ key: `${t.id}:${d}`, task: t, originalDate: d, date: d, start: t.start_time, end: t.end_time, done: false })
    for (const o of own) if (!o.skipped && o.date >= from && o.date <= to)
      out.push({ key: `${t.id}:${o.original_date}`, task: t, originalDate: o.original_date, date: o.date, start: o.start_time, end: o.end_time, done: !!o.done_on, occurrence: o })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '99').localeCompare(b.start ?? '99') || a.task.title.localeCompare(b.task.title))
}
/** Intervalos livres entre `from` e `to`, descontando as tarefas com horário. */
export function freeSlots(occs: Occ[], from = '07:00', to = '22:00', min = 30) {
  const busy = occs.filter((o) => o.start).map((o) => [minutesOf(o.start!), o.end ? minutesOf(o.end) : minutesOf(o.start!) + 30]).sort((a, b) => a[0] - b[0])
  const out: { start: string; end: string; minutes: number }[] = []
  let cur = minutesOf(from)
  const push = (e: number) => { if (e - cur >= min) out.push({ start: timeOf(cur), end: timeOf(e), minutes: e - cur }) }
  for (const [s, e] of busy) { push(Math.min(s, minutesOf(to))); cur = Math.max(cur, e) }
  push(minutesOf(to))
  return out
}

// ---------- Hábitos ----------
export const habitDue = (h: Habit, d: ISODate) => d >= h.start_date && (h.frequency === 'vezes' || h.weekdays.includes(weekday(d)))
const datesOf = (h: Habit, logs: HabitLog[]) => new Set(logs.filter((l) => l.habit_id === h.id).map((l) => l.date))

/**
 * Sequência gentil: um dia previsto que ficou em branco pausa a contagem, sem zerar.
 * Só dois dias previstos seguidos em branco começam uma sequência nova. Hoje pendente não conta como falta.
 * Hábitos "x vezes por semana" contam semanas em que a meta foi atingida, com a mesma tolerância.
 */
export function habitStreak(h: Habit, logs: HabitLog[], ref: ISODate): { count: number; unit: 'dia' | 'semana' } {
  const done = datesOf(h, logs)
  const first = [...done].sort()[0]
  if (!first) return { count: 0, unit: h.frequency === 'dias' ? 'dia' : 'semana' }
  let count = 0, misses = 0
  if (h.frequency === 'vezes') {
    const week = (w: ISODate) => range(w, addDays(w, 6)).filter((d) => done.has(d)).length >= h.times_per_week
    const cur = weekStart(ref)
    for (let w = cur; w >= weekStart(first); w = addDays(w, -7)) {
      if (week(w)) { count++; misses = 0 } else if (w !== cur && ++misses === 2) break
    }
    return { count, unit: 'semana' }
  }
  for (let d = ref; d >= first; d = addDays(d, -1)) {
    if (done.has(d)) { count++; misses = 0 } else if (d !== ref && habitDue(h, d) && ++misses === 2) break
  }
  return { count, unit: 'dia' }
}
/** Taxa de conclusão no período (até hoje). `null` quando nada era esperado. */
export function habitRate(h: Habit, logs: HabitLog[], from: ISODate, to: ISODate, ref: ISODate) {
  const done = datesOf(h, logs)
  const a = from > h.start_date ? from : h.start_date
  const b = to < ref ? to : ref
  if (a > b) return { done: 0, expected: 0, rate: null as number | null }
  const days = range(a, b)
  const n = days.filter((d) => done.has(d)).length
  const expected = h.frequency === 'dias'
    ? days.filter((d) => habitDue(h, d) && (d !== ref || done.has(d))).length // hoje só conta quando já foi feito
    : Math.max(1, Math.round((h.times_per_week * days.length) / 7))
  return { done: n, expected, rate: expected ? Math.min(100, Math.round((n / expected) * 100)) : n ? 100 : null }
}
export function habitsRate(habits: Habit[], logs: HabitLog[], from: ISODate, to: ISODate, ref: ISODate) {
  const rs = habits.map((h) => habitRate(h, logs, from, to, ref).rate).filter((r) => r != null)
  return rs.length ? Math.round(rs.reduce((a, b) => a + b, 0) / rs.length) : null
}

// ---------- Financeiro ----------
/** Mês da fatura (mês do vencimento) em que uma compra no cartão cai. */
export function invoiceMonth(date: ISODate, card: Card): Month {
  const m = monthOf(date)
  const closing = date >= dayInMonth(m, card.closing_day) ? addMonth(m, 1) : m
  return card.due_day > card.closing_day ? closing : addMonth(closing, 1)
}
export function monthSummary(txs: Transaction[], m: Month) {
  const own = txs.filter((t) => t.month === m)
  const income = sum(own.filter((t) => t.type === 'receita'), (t) => t.amount)
  const expense = sum(own.filter((t) => t.type === 'despesa'), (t) => t.amount)
  return {
    income, expense, balance: Math.round((income - expense) * 100) / 100,
    fixed: sum(own.filter((t) => t.type === 'despesa' && t.nature === 'fixa'), (t) => t.amount),
    pending: sum(own.filter((t) => t.type === 'despesa' && !t.card_id && !t.paid), (t) => t.amount),
    count: own.filter((t) => t.type === 'receita' || t.type === 'despesa').length,
  }
}
/** Receitas menos despesas já realizadas (pagas, ou compras no cartão com data até hoje). */
export const savedInYear = (txs: Transaction[], y: number, ref: ISODate) =>
  sum(txs.filter((t) => t.month.startsWith(String(y)) && t.date <= ref && (t.paid || t.card_id)), (t) => (t.type === 'receita' ? t.amount : t.type === 'despesa' ? -t.amount : 0))

export function accountBalance(a: Account, txs: Transaction[], at: ISODate) {
  if (a.opened_on > at) return 0
  return Math.round((a.initial_balance + txs.filter((t) => t.paid && t.date <= at && t.date >= a.opened_on).reduce((s, t) => {
    if (t.account_id === a.id && !(t.type === 'despesa' && t.card_id)) s += t.type === 'receita' ? t.amount : -t.amount
    if (t.type === 'transferencia' && t.to_account_id === a.id) s += t.amount
    return s
  }, 0)) * 100) / 100
}
/** Compras feitas no cartão até a data, menos os pagamentos de fatura. */
export const cardDebt = (c: Card, txs: Transaction[], at: ISODate) =>
  sum(txs.filter((t) => t.card_id === c.id && t.date <= at), (t) => (t.type === 'despesa' ? t.amount : t.type === 'fatura' && t.paid ? -t.amount : 0))
export const cardInvoice = (c: Card, txs: Transaction[], m: Month) => {
  const own = txs.filter((t) => t.card_id === c.id && t.month === m)
  const total = sum(own.filter((t) => t.type === 'despesa'), (t) => t.amount)
  const paid = sum(own.filter((t) => t.type === 'fatura' && t.paid), (t) => t.amount)
  return { total, paid, open: Math.max(0, Math.round((total - paid) * 100) / 100) }
}
/** Tudo o que ocupa o limite, incluindo parcelas futuras. */
export const cardUsed = (c: Card, txs: Transaction[]) => Math.max(0, cardDebt(c, txs, '9999-12-31'))

export function assetValue(a: Asset, values: AssetValue[], at: ISODate) {
  const v = values.filter((x) => x.asset_id === a.id && x.date <= at).sort((x, y) => x.date.localeCompare(y.date) || x.created_at.localeCompare(y.created_at)).at(-1)
  return v?.value ?? 0
}
export function netWorth(d: Data, at: ISODate) {
  const acc = (f: (a: Account) => boolean) => sum(d.accounts.filter(f), (a) => accountBalance(a, d.transactions, at))
  const ast = (type: Asset['type']) => sum(d.assets.filter((a) => a.type === type), (a) => assetValue(a, d.asset_values, at))
  const r = {
    cash: acc((a) => a.type !== 'reserva'), reserve: acc((a) => a.type === 'reserva'),
    investments: ast('investimento'), goods: ast('bem'), financing: ast('financiamento'), debts: ast('divida'),
    cards: sum(d.cards, (c) => cardDebt(c, d.transactions, at)),
  }
  return { ...r, total: Math.round((r.cash + r.reserve + r.investments + r.goods - r.financing - r.debts - r.cards) * 100) / 100 }
}
/** Divide sem perder centavos: a diferença vai para a primeira parcela. */
export function splitInstallments(total: number, n: number) {
  const cents = Math.round(total * 100), base = Math.floor(cents / n)
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? cents - base * n : 0)) / 100)
}

// ---------- Estudos ----------
export function courseProgress(c: Course, mods: CourseModule[]) {
  if (c.status === 'concluido') return 100
  const own = mods.filter((m) => m.course_id === c.id)
  return own.length ? clamp((own.filter((m) => m.done_on).length / own.length) * 100) : c.manual_progress
}
export const studyMinutes = (s: StudySession[], from: ISODate, to: ISODate) => sum(s.filter((x) => x.date >= from && x.date <= to), (x) => x.minutes)

// ---------- Consolidado ----------
export function yearNumbers(d: Data, y: number, ref: ISODate) {
  return {
    goals: d.goals.filter((g) => g.status === 'concluida' && inYear(g.completed_on, y)).length,
    habits: d.habit_logs.filter((l) => inYear(l.date, y)).length,
    books: d.books.filter((b) => b.status === 'concluido' && inYear(b.end_date, y)).length,
    courses: d.courses.filter((c) => c.status === 'concluido' && inYear(c.completed_on, y)).length,
    studyMinutes: studyMinutes(d.study_sessions, `${y}-01-01`, `${y}-12-31`),
    saved: savedInYear(d.transactions, y, ref),
    projects: d.career_items.filter((i) => i.type === 'projeto' && i.status === 'concluido' && inYear(i.end_date, y)).length,
  }
}
export function monthReport(d: Data, m: Month, ref: ISODate) {
  const from = monthStart(m), to = monthEnd(m), prev = addMonth(m, -1)
  const inM = (x?: string | null) => !!x && x.startsWith(m)
  const occ = expandTasks(d.tasks, d.task_occurrences, from, to).filter((o) => o.date <= ref || o.done)
  const habits = d.habits.filter((h) => !h.archived || d.habit_logs.some((l) => l.habit_id === h.id && inM(l.date)))
    .map((h) => ({ habit: h, ...habitRate(h, d.habit_logs, from, to, ref) })).filter((x) => x.rate != null)
  const fin = monthSummary(d.transactions, m), finPrev = monthSummary(d.transactions, prev)
  const minutes = studyMinutes(d.study_sessions, from, to)
  const goalsDone = d.goals.filter((g) => g.status === 'concluida' && inM(g.completed_on))
  const goalsPending = d.goals.filter((g) => (g.status === 'nao_iniciada' || g.status === 'em_andamento') && g.deadline && g.deadline <= to)
  const active = d.goals.filter((g) => g.status === 'em_andamento')
  const steps = d.goal_steps.filter((s) => inM(s.done_on))
  const skills = d.skill_history.filter((s) => {
    if (!inM(s.date)) return false
    const before = d.skill_history.filter((x) => x.skill_id === s.skill_id && (x.date < s.date || (x.date === s.date && x.created_at < s.created_at))).sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)).at(-1)
    return !!before && s.level > before.level
  })
  const career = d.career_items.filter((i) => inM(i.end_date ?? i.start_date) && i.status === 'concluido')
  const courses = d.courses.filter((c) => inM(c.completed_on))
  const books = d.books.filter((b) => b.status === 'concluido' && inM(b.end_date))
  const journalWins = d.journal_entries.filter((e) => inM(e.date) && e.achievements?.trim())
  const improve: string[] = []
  for (const h of habits) if (h.rate! < 50 && h.expected >= 2) improve.push(`O hábito "${h.habit.name}" ficou em ${h.rate}%. Talvez uma frequência menor caiba melhor na sua rotina.`)
  if (fin.expense > fin.income && fin.count) improve.push('As despesas passaram das receitas neste mês.')
  for (const b of d.budgets.filter((x) => x.month === m)) {
    const spent = sum(d.transactions.filter((t) => t.type === 'despesa' && t.month === m && t.category_id === b.category_id), (t) => t.amount)
    if (spent > b.amount) improve.push(`O orçamento de ${d.categories.find((c) => c.id === b.category_id)?.name ?? 'uma categoria'} foi ultrapassado.`)
  }
  const late = occ.filter((o) => !o.done && o.date < ref).length
  if (late) improve.push(late === 1 ? '1 tarefa ficou sem conclusão.' : `${late} tarefas ficaram sem conclusão.`)
  const overdue = goalsPending.filter((g) => g.deadline! < ref).length
  if (overdue) improve.push(overdue === 1 ? '1 meta passou do prazo: vale rever a data ou dividir em etapas.' : `${overdue} metas passaram do prazo: vale rever as datas ou dividir em etapas.`)
  return { goalsDone, goalsPending, active, steps, habits, fin, finPrev, minutes, minutesPrev: studyMinutes(d.study_sessions, monthStart(prev), monthEnd(prev)), skills, career, courses, books, journalWins, tasksDone: occ.filter((o) => o.done).length, tasksTotal: occ.length, improve }
}
export const yearElapsed = (y: number, ref: ISODate) => clamp((diffDays(`${y}-01-01`, ref) + 1) / (diffDays(`${y}-01-01`, `${y}-12-31`) + 1) * 100)

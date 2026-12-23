import { describe, expect, it } from 'vitest'
import { addMonths, parseNum, today, fmtMoney, weekStart } from '@/lib/date'
import { accountBalance, cardInvoice, expandTasks, freeSlots, goalProgress, habitRate, habitStreak, invoiceMonth, monthReport, netWorth, splitInstallments, yearNumbers } from '@/lib/logic'
import { emptyData, type Card, type Goal, type Habit, type HabitLog, type Task, type TaskOccurrence, type Transaction } from '@/lib/schema'
import { parseBackup, toCSV } from '@/lib/backup'
import { planRemoval } from '@/lib/store'
import { readForm } from '@/ui/form'

const b = (id: string) => ({ id, created_at: '2027-01-01T00:00:00Z' })
const task = (p: Partial<Task>): Task => ({ ...b('t'), title: 'T', notes: null, date: '2027-01-04', start_time: null, end_time: null, category_id: null, course_id: null, priority: 'media', is_appointment: false, is_study: false, repeat: 'nao', repeat_days: [], repeat_until: null, reminder_minutes: null, done_on: null, ...p })
const habit = (p: Partial<Habit> = {}): Habit => ({ ...b('h'), name: 'H', description: null, frequency: 'dias', weekdays: [0, 1, 2, 3, 4, 5, 6], times_per_week: 3, start_date: '2027-01-01', archived: false, ...p })
const logs = (...ds: string[]): HabitLog[] => ds.map((date) => ({ ...b(date), habit_id: 'h', date }))
const tx = (p: Partial<Transaction>): Transaction => ({ ...b(crypto.randomUUID()), type: 'despesa', description: 'x', amount: 10, date: '2027-01-10', month: '2027-01', category_id: null, account_id: null, to_account_id: null, card_id: null, nature: 'variavel', paid: true, group_id: null, installment: null, installments: null, notes: null, ...p })
const goal = (p: Partial<Goal>): Goal => ({ ...b('g'), name: 'G', description: null, category_id: null, deadline: null, priority: 'media', status: 'em_andamento', measure: 'manual', unit: null, start_value: null, current_value: null, target_value: null, manual_progress: 0, completed_on: null, ...p })

describe('datas e números', () => {
  it('usa o dia de Cuiabá, não o do UTC', () => { expect(today(new Date('2027-01-01T03:30:00Z'))).toBe('2026-12-31'); expect(today(new Date('2027-01-01T04:00:00Z'))).toBe('2027-01-01') })
  it('soma meses sem pular fevereiro', () => { expect(addMonths('2027-01-31', 1)).toBe('2027-02-28'); expect(addMonths('2027-11-30', 3)).toBe('2028-02-29') })
  it('começa a semana na segunda', () => { expect(weekStart('2027-01-03')).toBe('2026-12-28'); expect(weekStart('2027-01-04')).toBe('2027-01-04') })
  it('lê valores brasileiros', () => { expect(parseNum('1.234,56')).toBe(1234.56); expect(parseNum('1.234')).toBe(1234); expect(parseNum('12.5')).toBe(12.5); expect(parseNum('R$ 10')).toBe(10); expect(parseNum('abc')).toBeNaN(); expect(fmtMoney(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50') })
})
describe('metas', () => {
  it('calcula por valor, inclusive decrescente', () => { expect(goalProgress(goal({ measure: 'valor', start_value: 0, current_value: 250, target_value: 1000 }), [])).toBe(25); expect(goalProgress(goal({ measure: 'valor', start_value: 80, current_value: 75, target_value: 70 }), [])).toBe(50) })
  it('calcula por etapas', () => expect(goalProgress(goal({ measure: 'etapas' }), [{ ...b('1'), goal_id: 'g', title: '', done_on: '2027-01-01' }, { ...b('2'), goal_id: 'g', title: '', done_on: null }])).toBe(50))
})
describe('rotina', () => {
  it('expande repetição semanal até a data final', () => expect(expandTasks([task({ repeat: 'semanal', repeat_days: [1, 3], repeat_until: '2027-01-13' })], [], '2027-01-01', '2027-01-31').map((o) => o.date)).toEqual(['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13']))
  it('repete todo dia 31 no último dia de meses curtos', () => expect(expandTasks([task({ repeat: 'mensal', date: '2027-01-31' })], [], '2027-02-01', '2027-04-30').map((o) => o.date)).toEqual(['2027-02-28', '2027-03-31', '2027-04-30']))
  it('mover um dia para fora do período não o duplica', () => {
    const o: TaskOccurrence = { ...b('o'), task_id: 't', original_date: '2027-01-05', date: '2027-01-20', start_time: null, end_time: null, done_on: '2027-01-20', skipped: false }
    expect(expandTasks([task({ repeat: 'diaria', repeat_until: '2027-01-06' })], [o], '2027-01-04', '2027-01-06').map((x) => x.date)).toEqual(['2027-01-04', '2027-01-06'])
    expect(expandTasks([task({ repeat: 'diaria', repeat_until: '2027-01-06' })], [o], '2027-01-20', '2027-01-20')).toMatchObject([{ done: true, originalDate: '2027-01-05' }])
  })
  it('encontra o tempo livre com tarefas sobrepostas', () => expect(freeSlots(expandTasks([task({ id: 'a', start_time: '08:00', end_time: '12:00' }), task({ id: 'b', start_time: '09:00', end_time: '10:00' })], [], '2027-01-04', '2027-01-04')).map((f) => [f.start, f.end])).toEqual([['07:00', '08:00'], ['12:00', '22:00']]))
})
describe('hábitos', () => {
  it('um dia perdido não zera, dois seguidos recomeçam', () => {
    expect(habitStreak(habit(), logs('2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05'), '2027-01-05').count).toBe(4)
    expect(habitStreak(habit(), logs('2027-01-01', '2027-01-04', '2027-01-05'), '2027-01-05').count).toBe(2)
  })
  it('hoje pendente não conta como falta', () => { expect(habitStreak(habit(), logs('2027-01-01', '2027-01-02'), '2027-01-03').count).toBe(2); expect(habitRate(habit(), logs('2027-01-01', '2027-01-02'), '2027-01-01', '2027-01-31', '2027-01-03').rate).toBe(100) })
  it('ignora dias não previstos', () => expect(habitStreak(habit({ weekdays: [1, 3, 5] }), logs('2027-01-04', '2027-01-06', '2027-01-08'), '2027-01-10').count).toBe(3))
  it('conta semanas em hábitos por vezes', () => expect(habitStreak(habit({ frequency: 'vezes', times_per_week: 2 }), logs('2027-01-04', '2027-01-06', '2027-01-12', '2027-01-13'), '2027-01-18')).toEqual({ count: 2, unit: 'semana' }))
})
describe('financeiro', () => {
  const card: Card = { ...b('c'), name: 'C', limit_amount: 1000, closing_day: 25, due_day: 5 }
  it('põe a compra na fatura certa', () => { expect(invoiceMonth('2027-01-24', card)).toBe('2027-02'); expect(invoiceMonth('2027-01-25', card)).toBe('2027-03'); expect(invoiceMonth('2027-01-10', { ...card, closing_day: 5, due_day: 15 })).toBe('2027-02'); expect(invoiceMonth('2027-12-26', card)).toBe('2028-02') })
  it('divide parcelas sem perder centavos', () => { const p = splitInstallments(100, 3); expect(p).toEqual([33.34, 33.33, 33.33]); expect(splitInstallments(0.07, 2)).toEqual([0.04, 0.03]) })
  it('saldo, transferência, fatura e patrimônio fecham', () => {
    const d = emptyData()
    d.accounts = [{ ...b('a'), name: 'A', type: 'corrente', initial_balance: 1000, opened_on: '2027-01-01' }, { ...b('r'), name: 'R', type: 'reserva', initial_balance: 0, opened_on: '2027-01-01' }]
    d.cards = [card]
    d.transactions = [tx({ type: 'receita', amount: 500, account_id: 'a' }), tx({ amount: 100.1, account_id: 'a' }), tx({ amount: 50, account_id: 'a', paid: false }), tx({ type: 'transferencia', amount: 200, account_id: 'a', to_account_id: 'r' }), tx({ amount: 80, card_id: 'c', month: '2027-02' }), tx({ type: 'fatura', amount: 30, card_id: 'c', account_id: 'a', month: '2027-02' })]
    expect(accountBalance(d.accounts[0], d.transactions, '2027-01-31')).toBe(1169.9)
    expect(cardInvoice(card, d.transactions, '2027-02')).toEqual({ total: 80, paid: 30, open: 50 })
    expect(netWorth(d, '2027-01-31')).toMatchObject({ cash: 1169.9, reserve: 200, cards: 50, total: 1319.9 })
    expect(yearNumbers(d, 2027, '2027-12-31').saved).toBe(319.9)
  })
})
it('indicadores e relatório começam zerados, sem valores inventados', () => {
  expect(yearNumbers(emptyData(), 2027, '2027-06-01')).toEqual({ goals: 0, habits: 0, books: 0, courses: 0, studyMinutes: 0, saved: 0, projects: 0 })
  expect(monthReport(emptyData(), '2027-01', '2027-02-01')).toMatchObject({ goalsDone: [], improve: [], tasksTotal: 0 })
})
it('exclusão alcança filhos e solta referências', () => {
  const d = emptyData()
  d.courses = [{ ...b('c1') } as never]; d.course_modules = [{ ...b('m1'), course_id: 'c1', title: '', done_on: null }]
  d.study_sessions = [{ ...b('s1'), date: '2027-01-01', minutes: 10, course_id: 'c1', category_id: null, notes: null }]
  d.attachments = [{ ...b('at'), entity_type: 'curso', entity_id: 'c1', path: 'p', name: 'n', mime: 'm', size: 1 }]
  const p = planRemoval(d, 'courses', ['c1'])
  expect([...p.del.keys()].sort()).toEqual(['attachments', 'course_modules', 'courses']); expect(p.nul).toEqual([{ table: 'study_sessions', id: 's1', column: 'course_id' }])
})
it('backup inválido é recusado e colunas estranhas são descartadas', () => {
  expect(() => parseBackup('x')).toThrow('JSON'); expect(() => parseBackup('{"app":"outro"}')).toThrow('não é um backup')
  const r = parseBackup(JSON.stringify({ app: 'projeto-2027', version: 1, data: { books: [{ id: '1', title: 'L', user_id: 'x' }] } })); expect(r.data.books).toEqual([{ id: '1', title: 'L' }])
})
it('CSV neutraliza fórmulas', () => expect(toCSV(['a'], [['=1+1'], [-2.5]])).toBe("\uFEFFa\r\n'=1+1\r\n-2,5"))
it('formulário valida e converte', () => {
  const f = [{ name: 'v', label: '', type: 'money' as const, required: true, min: 0.01 }, { name: 'l', label: '', type: 'url' as const }]
  expect(readForm(f, { v: '1.500,50', l: 'exemplo.com' })).toEqual({ out: { v: 1500.5, l: 'https://exemplo.com' }, errors: {} })
  expect(readForm(f, { v: '0', l: 'javascript:alert(1)' }).errors).toHaveProperty('v'); expect(readForm(f, { v: '1', l: 'javascript:alert(1)' }).errors).toHaveProperty('l')
})

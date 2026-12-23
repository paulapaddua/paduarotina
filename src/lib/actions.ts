import { confirmAsk } from '@/ui/base'
import { fmtHours, minutesOf, today } from './date'
import { goalProgress, type Occ } from './logic'
import type { Goal, TaskOccurrence } from './schema'
import { insert, remove, update, useStore } from './store'

// Evita gravações duplicadas quando a pessoa toca duas vezes seguidas.
const running = new Set<string>()
async function once(key: string, f: () => Promise<unknown>) {
  if (running.has(key)) return
  running.add(key)
  try { await f() } catch { /* aviso já exibido */ } finally { running.delete(key) }
}
const db = () => useStore.getState().data

async function changeOcc(o: Occ, patch: Partial<TaskOccurrence>) {
  if (o.occurrence) return update('task_occurrences', o.occurrence.id, patch)
  await insert('task_occurrences', { task_id: o.task.id, original_date: o.originalDate, date: o.date, start_time: o.start, end_time: o.end, done_on: null, skipped: false, ...patch })
}
export const toggleOcc = (o: Occ) => once(o.key, async () => {
  const done_on = o.done ? null : today()
  if (o.task.repeat === 'nao') await update('tasks', o.task.id, { done_on })
  else await changeOcc(o, { done_on })
  if (!done_on || !o.task.is_study || !o.start || !o.end) return
  const minutes = minutesOf(o.end) - minutesOf(o.start)
  if (minutes > 0 && await confirmAsk('Registrar horas de estudo?', `Somar ${fmtHours(minutes)} de "${o.task.title}" às suas horas de estudo.`, 'Registrar', false)) {
    const course = db().courses.find((c) => c.id === o.task.course_id)
    await insert('study_sessions', { date: o.date <= today() ? o.date : today(), minutes, course_id: course?.id ?? null, category_id: course?.category_id ?? null, notes: o.task.title })
  }
})
export const moveOcc = (o: Occ, to: { date: string; start: string | null; end: string | null }) =>
  o.task.repeat === 'nao'
    ? update('tasks', o.task.id, { date: to.date, start_time: to.start, end_time: to.end })
    : changeOcc(o, { date: to.date, start_time: to.start, end_time: to.end })
export const skipOcc = (o: Occ) => changeOcc(o, { skipped: true })

export const toggleHabit = (habit_id: string, date: string) => once(habit_id + date, async () => {
  const log = db().habit_logs.find((l) => l.habit_id === habit_id && l.date === date)
  if (log) await remove('habit_logs', log.id)
  else await insert('habit_logs', { habit_id, date })
})

/** Atualiza a meta e registra a mudança no histórico quando o progresso muda. */
export async function saveGoal(g: Goal, patch: Partial<Goal>, note: string | null = null) {
  const before = goalProgress(g, db().goal_steps)
  const next = { ...g, ...patch }
  if (next.status === 'concluida') patch = { ...patch, completed_on: next.completed_on ?? today() }
  else if (g.status === 'concluida') patch = { ...patch, completed_on: null }
  const after = goalProgress(next, db().goal_steps)
  if (after > 0 && next.status === 'nao_iniciada') patch = { ...patch, status: 'em_andamento' }
  await update('goals', g.id, patch)
  if (after !== before || note || (next.measure === 'valor' && next.current_value !== g.current_value))
    await insert('goal_history', { goal_id: g.id, date: today(), progress: after, value: next.measure === 'valor' ? next.current_value : null, note })
}
export const toggleStep = (g: Goal, stepId: string) => once(stepId, async () => {
  const s = db().goal_steps.find((x) => x.id === stepId)!
  const before = goalProgress(g, db().goal_steps)
  await update('goal_steps', stepId, { done_on: s.done_on ? null : today() })
  const after = goalProgress(g, db().goal_steps)
  if (after === before) return
  if (after > 0 && g.status === 'nao_iniciada') await update('goals', g.id, { status: 'em_andamento' })
  await insert('goal_history', { goal_id: g.id, date: today(), progress: after, value: null, note: `${s.done_on ? 'Etapa reaberta' : 'Etapa concluída'}: ${s.title}` })
})

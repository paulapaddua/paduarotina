import { Bell, CalendarClock, Pencil, Repeat2, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { moveOcc, skipOcc, toggleOcc } from '@/lib/actions'
import { addDays, fmtDate, today, weekday } from '@/lib/date'
import type { Occ } from '@/lib/logic'
import type { Task } from '@/lib/schema'
import { act, insert, remove, toast, update, useData } from '@/lib/store'
import { Badge, Check, Menu, confirmAsk, cx } from './base'
import { FormModal, PRIORITY, opts, type Field } from './form'

const REPEAT = { nao: 'Não repete', diaria: 'Todos os dias', semanal: 'Dias da semana', mensal: 'Todo mês' }
export function TaskForm({ task, preset, onClose }: { task?: Task; preset?: Partial<Task>; onClose: () => void }) {
  const { courses, task_occurrences } = useData()
  const base = { notes: null, start_time: null, end_time: null, category_id: null, course_id: null, priority: 'media' as const, is_appointment: false, is_study: false, repeat: 'nao' as const, repeat_days: [] as number[], repeat_until: null, reminder_minutes: null, done_on: null, title: '', date: today() }
  const fields: Field[] = [
    { name: 'title', label: 'O que você vai fazer?', required: true },
    { name: 'date', label: task && task.repeat !== 'nao' ? 'Primeiro dia' : 'Data', type: 'date', required: true },
    { name: 'start_time', label: 'Início', type: 'time', half: true }, { name: 'end_time', label: 'Término', type: 'time', half: true },
    { name: 'category_id', label: 'Categoria', type: 'category', scope: 'tarefa' },
    { name: 'priority', label: 'Prioridade', type: 'select', required: true, options: opts(PRIORITY), half: true },
    { name: 'reminder_minutes', label: 'Lembrete', type: 'select', half: true, options: [['0', 'Na hora'], ['5', '5 min antes'], ['15', '15 min antes'], ['30', '30 min antes'], ['60', '1 hora antes']] },
    { name: 'repeat', label: 'Repetição', type: 'select', required: true, options: opts(REPEAT), half: true },
    { name: 'repeat_until', label: 'Repetir até', type: 'date', half: true, show: (v) => v.repeat !== 'nao' },
    { name: 'repeat_days', label: 'Repetir em', type: 'weekdays', required: true, show: (v) => v.repeat === 'semanal' },
    { name: 'is_appointment', label: 'É um compromisso (consulta, reunião, evento)', type: 'checkbox' },
    { name: 'is_study', label: 'É um horário de estudo', type: 'checkbox', hint: 'Aparece no cronograma de Estudos.' },
    { name: 'course_id', label: 'Curso', type: 'select', options: courses.map((c) => [c.id, c.name]), show: (v) => !!v.is_study && courses.length > 0 },
    { name: 'notes', label: 'Observações', type: 'textarea' },
  ]
  const start = { ...base, ...preset, ...task }
  return <FormModal<Task> title={task ? 'Editar tarefa' : 'Nova tarefa'} onClose={onClose} fields={fields}
    values={{ ...start, repeat_days: start.repeat_days.length ? start.repeat_days : [weekday(start.date)] }}
    validate={(v) => ({
      end_time: v.end_time && (!v.start_time ? 'Informe também o início.' : v.end_time <= v.start_time && 'O término deve ser depois do início.'),
      start_time: v.reminder_minutes != null && !v.start_time && 'O lembrete precisa de um horário de início.',
      repeat_until: v.repeat !== 'nao' && v.repeat_until && v.repeat_until < v.date && 'Deve ser depois da primeira data.',
    })}
    onSubmit={async (v) => {
      const val = { ...v, reminder_minutes: v.reminder_minutes == null ? null : +v.reminder_minutes, course_id: v.is_study ? v.course_id ?? null : null }
      if (!task) await insert('tasks', { ...base, ...val })
      else {
        // Ao passar a repetir, a conclusão já registrada continua valendo para o dia dela.
        if (task.repeat === 'nao' && val.repeat !== 'nao' && task.done_on && !task_occurrences.some((o) => o.task_id === task.id && o.original_date === task.date))
          await insert('task_occurrences', { task_id: task.id, original_date: task.date, date: task.date, start_time: task.start_time, end_time: task.end_time, done_on: task.done_on, skipped: false })
        await update('tasks', task.id, val)
      }
      toast('Tarefa salva')
    }} />
}

export function OccRow({ o, compact, showDate }: { o: Occ; compact?: boolean; showDate?: boolean }) {
  const { categories, task_occurrences } = useData()
  const [mode, setMode] = useState<'edit' | 'move'>()
  const t = o.task, rep = t.repeat !== 'nao', cat = categories.find((c) => c.id === t.category_id)
  const delAll = async () => {
    const n = task_occurrences.filter((x) => x.task_id === t.id && x.done_on).length
    if (await confirmAsk(rep ? 'Excluir a série inteira?' : 'Excluir tarefa?', rep ? `Todos os dias de "${t.title}" serão apagados${n ? `, incluindo ${n} já concluído(s)` : ''}.` : `"${t.title}" será apagada.`)) act(() => remove('tasks', t.id))
  }
  const stop = async () => {
    if (!await confirmAsk('Encerrar a repetição?', `"${t.title}" deixa de aparecer a partir de ${fmtDate(o.originalDate)}. O histórico anterior continua.`, 'Encerrar', false)) return
    act(async () => { await remove('task_occurrences', task_occurrences.filter((x) => x.task_id === t.id && x.original_date >= o.originalDate).map((x) => x.id)); await update('tasks', t.id, { repeat_until: addDays(o.originalDate, -1) }) })
  }
  return (
    <div className={cx('flex items-start gap-3', compact ? 'py-1.5' : 'py-2.5')}>
      <div className="pt-0.5"><Check checked={o.done} onChange={() => toggleOcc(o)} label={`Concluir ${t.title}`} /></div>
      <div className="min-w-0 flex-1">
        <p className={cx('break-words text-tinta', o.done ? 'text-suave line-through' : 'font-medium')}>{t.title}</p>
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-suave">
          {showDate && <span>{fmtDate(o.date)}</span>}{o.start && <span className="tabular-nums">{o.start}{o.end && ` às ${o.end}`}</span>}
          {cat && <span>{cat.name}</span>}
          {rep && <Repeat2 size={14} aria-label="Repete" />}{t.reminder_minutes != null && <Bell size={14} aria-label="Com lembrete" />}
          {t.is_appointment && <Badge>Compromisso</Badge>}{t.priority === 'alta' && !o.done && <Badge tone="amarelo">Prioridade alta</Badge>}
        </p>
        {!compact && t.notes && <p className="mt-1 text-sm break-words whitespace-pre-wrap">{t.notes}</p>}
      </div>
      <Menu label={`Opções de ${t.title}`} items={[
        { label: rep ? 'Editar a série' : 'Editar', icon: <Pencil size={16} />, onClick: () => setMode('edit') },
        { label: rep ? 'Mover só este dia' : 'Mover', icon: <CalendarClock size={16} />, onClick: () => setMode('move') },
        !o.done && { label: 'Deixar para amanhã', icon: <CalendarClock size={16} />, onClick: () => act(async () => { await moveOcc(o, { date: addDays(today(), 1), start: o.start, end: o.end }); toast('Movida para amanhã') }) },
        rep && { label: 'Pular este dia', icon: <XCircle size={16} />, onClick: () => act(() => skipOcc(o)) },
        rep && { label: 'Encerrar repetição', icon: <XCircle size={16} />, onClick: stop },
        { label: rep ? 'Excluir a série' : 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: delAll },
      ]} />
      {mode === 'edit' && <TaskForm task={t} onClose={() => setMode(undefined)} />}
      {mode === 'move' && <FormModal<{ date: string; start: string | null; end: string | null }> title="Mover tarefa" onClose={() => setMode(undefined)} submit="Mover" values={{ date: o.date, start: o.start, end: o.end }}
        fields={[{ name: 'date', label: 'Nova data', type: 'date', required: true }, { name: 'start', label: 'Início', type: 'time', half: true }, { name: 'end', label: 'Término', type: 'time', half: true }]}
        validate={(v) => ({ end: v.end && (!v.start || v.end <= v.start) && 'O término deve ser depois do início.' })} onSubmit={(v) => moveOcc(o, v)} />}
    </div>
  )
}

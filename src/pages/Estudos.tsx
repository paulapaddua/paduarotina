import { Clock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { WEEKDAYS, addDays, addMonth, fmtDate, fmtHours, fmtNum, minutesOf, monthEnd, monthOf, monthStart, range, shortMonth, weekStart, weekday } from '@/lib/date'
import { courseProgress, expandTasks, studyMinutes } from '@/lib/logic'
import type { Course, StudySession } from '@/lib/schema'
import { act, insert, remove, toast, update, useData } from '@/lib/store'
import { Badge, Button, Card, CardTitle, Check, Empty, IconButton, Menu, Modal, PageHeader, Progress, Ring, Select, Stat, Tabs, Tile, confirmAsk, cx, useToday } from '@/ui/base'
import { ChartCard, HBars } from '@/ui/charts'
import { FormModal, opts } from '@/ui/form'
import { OccRow, TaskForm } from '@/ui/occ'
import { Attachments, ExtLink } from '@/ui/shared'

const STATUS = { planejado: 'Planejado', cursando: 'Cursando', concluido: 'Concluído', pausado: 'Pausado' }
const TONE = { planejado: 'neutro', cursando: 'azul', concluido: 'ciano', pausado: 'amarelo' } as const
function CourseForm({ course, onClose }: { course?: Course; onClose: () => void }) {
  const now = useToday(), mods = useData().course_modules.some((m) => m.course_id === course?.id)
  const base = { name: '', institution: null, category_id: null, workload_hours: null, start_date: null, due_date: null, completed_on: null, status: 'planejado' as const, manual_progress: 0, link: null, notes: null }
  return <FormModal<Course> title={course ? 'Editar curso' : 'Novo curso'} onClose={onClose} values={{ ...base, ...course }} fields={[
    { name: 'name', label: 'Curso', required: true }, { name: 'institution', label: 'Instituição', half: true }, { name: 'workload_hours', label: 'Carga horária (h)', type: 'number', min: 0, half: true },
    { name: 'category_id', label: 'Categoria', type: 'category', scope: 'estudo' }, { name: 'start_date', label: 'Início', type: 'date', half: true }, { name: 'due_date', label: 'Conclusão prevista', type: 'date', half: true },
    { name: 'status', label: 'Status', type: 'select', required: true, options: opts(STATUS), half: true }, { name: 'completed_on', label: 'Concluído em', type: 'date', half: true, show: (v) => v.status === 'concluido' },
    { name: 'manual_progress', label: 'Progresso (%)', type: 'number', integer: true, required: true, min: 0, max: 100, half: true, show: (v) => !mods && v.status !== 'concluido', hint: 'Ao cadastrar módulos, o cálculo passa a ser automático.' },
    { name: 'link', label: 'Link de acesso', type: 'url' }, { name: 'notes', label: 'Anotações', type: 'textarea' },
  ]} validate={(v) => ({ due_date: v.start_date && v.due_date && v.due_date < v.start_date && 'Deve ser depois do início.' })}
    onSubmit={async (v) => { const x = { ...v, completed_on: v.status === 'concluido' ? v.completed_on ?? now : null }; if (course) await update('courses', course.id, x); else await insert('courses', { ...base, ...x }); toast('Curso salvo') }} />
}
export function SessionForm({ session, course, onClose }: { session?: StudySession; course?: Course; onClose: () => void }) {
  const { courses } = useData(), now = useToday()
  return <FormModal<{ date: string; hours: number; course_id: string | null; category_id: string | null; notes: string | null }> title="Registrar estudo" onClose={onClose} values={{ date: now, course_id: course?.id, ...session, hours: session ? Math.round((session.minutes / 60) * 100) / 100 : undefined }}
    fields={[{ name: 'date', label: 'Data', type: 'date', required: true, half: true }, { name: 'hours', label: 'Horas', type: 'number', required: true, min: 0.05, max: 24, half: true, hint: '1,5 equivale a 1h30.' }, { name: 'course_id', label: 'Curso', type: 'select', options: courses.map((c) => [c.id, c.name]) }, { name: 'category_id', label: 'Categoria', type: 'category', scope: 'estudo', show: (v) => !v.course_id }, { name: 'notes', label: 'O que você estudou?', type: 'textarea' }]}
    validate={(v) => ({ date: v.date > now && 'Registre só o que já foi estudado.' })}
    onSubmit={async ({ hours, ...v }) => { const x = { ...v, minutes: Math.max(1, Math.round(hours * 60)), category_id: v.course_id ? courses.find((c) => c.id === v.course_id)?.category_id ?? null : v.category_id }; if (session) await update('study_sessions', session.id, x); else await insert('study_sessions', x); toast('Horas registradas') }} />
}
function Detail({ c, onClose, onEdit, onLog }: { c: Course; onClose: () => void; onEdit: () => void; onLog: () => void }) {
  const d = useData(), now = useToday(), [t, setT] = useState(''), mods = d.course_modules.filter((m) => m.course_id === c.id), p = courseProgress(c, d.course_modules)
  return (
    <Modal open wide onClose={onClose} title={c.name}><div className="space-y-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-suave"><Badge tone={TONE[c.status]}>{STATUS[c.status]}</Badge>{c.institution && <span>{c.institution}</span>}{c.workload_hours != null && <span>{fmtNum(c.workload_hours)} h</span>}{c.start_date && <span>Início {fmtDate(c.start_date)}</span>}{c.due_date && <span>Previsão {fmtDate(c.due_date)}</span>}{c.completed_on && <span>Concluído em {fmtDate(c.completed_on)}</span>}</div>
      <div><p className="mb-2 text-3xl font-semibold text-tinta tabular-nums">{p}%</p><Progress value={p} label="Progresso do curso" /></div>
      {c.link && <p><ExtLink href={c.link}>{c.link}</ExtLink></p>}
      <div><h3 className="mb-2 font-semibold">Módulos</h3><ul className="mb-2">{mods.map((m) => <li key={m.id} className="flex items-center gap-3"><Check checked={!!m.done_on} onChange={() => act(() => update('course_modules', m.id, { done_on: m.done_on ? null : now }))} label={m.title} /><span className="min-w-0 flex-1 break-words">{m.title}</span><IconButton label={`Excluir módulo ${m.title}`} onClick={async () => { if (await confirmAsk('Excluir módulo?', `"${m.title}" será apagado.`)) act(() => remove('course_modules', m.id)) }}><Trash2 size={16} /></IconButton></li>)}</ul>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const x = t.trim(); if (x) act(async () => { await insert('course_modules', { course_id: c.id, title: x, done_on: null }); setT('') }) }}><input className="campo" aria-label="Novo módulo" placeholder="Nome do módulo" maxLength={200} value={t} onChange={(e) => setT(e.target.value)} /><Button type="submit" kind="soft">Adicionar</Button></form></div>
      {c.notes && <div><h3 className="mb-1 font-semibold">Anotações</h3><p className="break-words whitespace-pre-wrap">{c.notes}</p></div>}
      <div><h3 className="mb-2 font-semibold">Certificados</h3><Attachments type="curso" id={c.id} label="Anexar certificado" /></div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-4"><Button kind="ghost" className="!text-erro" onClick={async () => { if (await confirmAsk('Excluir curso?', `"${c.name}", módulos e certificados serão apagados. As horas estudadas continuam registradas.`)) { onClose(); act(() => remove('courses', c.id)) } }}><Trash2 size={16} />Excluir</Button><Button kind="soft" onClick={onEdit}><Pencil size={16} />Editar</Button><Button kind="soft" onClick={onLog}><Clock size={16} />Registrar horas</Button>{c.status !== 'concluido' && <Button onClick={() => act(async () => { await update('courses', c.id, { status: 'concluido', completed_on: now }); toast('Curso concluído. Parabéns!') })}>Concluir curso</Button>}</div>
    </div></Modal>
  )
}
export default function Estudos() {
  const d = useData(), now = useToday(), [tab, setTab] = useState<'cursos' | 'cronograma' | 'horas'>('cursos'), [cat, setCat] = useState(''), [sel, setSel] = useState<string>()
  const [form, setForm] = useState<{ c?: Course }>(), [log, setLog] = useState<{ s?: StudySession; c?: Course }>(), [slot, setSlot] = useState(false)
  const w0 = weekStart(now), m = monthOf(now), week = range(w0, addDays(w0, 6)), c = d.courses.find((x) => x.id === sel)
  const plan = useMemo(() => expandTasks(d.tasks.filter((t) => t.is_study), d.task_occurrences, w0, addDays(w0, 6)), [d.tasks, d.task_occurrences, w0])
  const planned = plan.reduce((a, o) => a + (o.start && o.end ? minutesOf(o.end) - minutesOf(o.start) : 0), 0)
  const inMonth = studyMinutes(d.study_sessions, monthStart(m), monthEnd(m)), goal = d.settings[0].study_goal_hours
  const list = d.courses.filter((x) => !cat || x.category_id === cat), name = (id: string | null) => d.categories.find((x) => x.id === id)?.name
  const byCat = [...Map.groupBy(d.study_sessions.filter((s) => monthOf(s.date) === m), (s) => name(s.category_id) ?? 'Sem categoria')].map(([label, s]) => ({ label, value: s.reduce((a, x) => a + x.minutes, 0) })).sort((a, b) => b.value - a.value)
  const h = (x: number) => Math.round((x / 60) * 10) / 10
  return (
    <>
      <PageHeader title="Central de estudos" sub="Cursos, cronograma e horas dedicadas em um só lugar."><Button kind="soft" onClick={() => setLog({})}><Clock size={18} />Registrar horas</Button><Button onClick={() => setForm({})}><Plus size={18} />Novo curso</Button></PageHeader>
      <Tabs label="Seções de estudos" value={tab} onChange={setTab} options={[['cursos', 'Cursos'], ['cronograma', 'Cronograma'], ['horas', 'Horas de estudo']]} />
      {tab === 'cursos' && (!d.courses.length ? <Empty title="O que você quer aprender em 2027?" action={<Button onClick={() => setForm({})}>Cadastrar curso</Button>}>Registre cursos, certificações e trilhas. Os módulos calculam o progresso para você.</Empty> : <>
        <div className="mb-4"><Select label="Categoria" value={cat} onChange={setCat} options={[['', 'Todas as categorias'], ...d.categories.filter((x) => x.scope === 'estudo').map((x) => [x.id, x.name] as [string, string])]} /></div>
        {!list.length && <p className="text-suave">Nenhum curso nesta categoria.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((x) => { const p = courseProgress(x, d.course_modules); return <button key={x.id} type="button" onClick={() => setSel(x.id)} className="cartao flex min-h-56 min-w-0 flex-col overflow-hidden text-left transition-[translate] hover:-translate-y-0.5"><span className={cx('flex items-start justify-between p-5', x.status === 'concluido' ? 'bg-mar-forte' : 'bg-bloco-sol')}><Badge tone={TONE[x.status]}>{STATUS[x.status]}</Badge><Ring value={p} label={x.name} size={60} /></span><span className="px-5 pt-4 font-display text-xl leading-snug break-words text-tinta">{x.name}</span><span className="px-5 pt-1 pb-5 text-sm text-suave">{[x.institution, name(x.category_id)].filter(Boolean).join(', ')}</span></button> })}</div></>)}
      {tab === 'cronograma' && <Card><CardTitle action={<Button kind="soft" onClick={() => setSlot(true)}><Plus size={16} />Horário de estudo</Button>}>Esta semana</CardTitle>{!plan.length ? <Empty title="Reserve seus horários">Os horários de estudo também aparecem em Minha rotina. Ao concluir um deles, você pode somar as horas automaticamente.</Empty> : <><p className="mb-3 text-suave">{fmtHours(planned)} planejadas, {fmtHours(studyMinutes(d.study_sessions, w0, now))} estudadas</p>{week.map((x) => { const os = plan.filter((o) => o.date === x); return os.length > 0 && <div key={x} className="border-t border-linha py-2"><h3 className="font-semibold">{WEEKDAYS[weekday(x)]} {fmtDate(x)}</h3>{os.map((o) => <OccRow key={o.key} o={o} compact />)}</div> })}</>}</Card>}
      {tab === 'horas' && <div className="grid gap-5 lg:grid-cols-2">
        <Card className="lg:col-span-2"><div className="mb-5 grid gap-3 sm:grid-cols-3"><Tile tone="sol"><Stat label="Nesta semana" value={fmtHours(studyMinutes(d.study_sessions, w0, addDays(w0, 6)))} /></Tile><Tile tone="azul"><Stat label="Neste mês" value={fmtHours(inMonth)} /></Tile><Tile tone="marinho"><Stat label="Meta mensal" value={`${fmtNum(goal)} h`} hint="Ajuste em Configurações" /></Tile></div><Progress value={Math.min(100, Math.round((inMonth / 60 / goal) * 100))} label="Meta mensal de estudo" /></Card>
        <ChartCard title="Horas por semana" data={Array.from({ length: 8 }, (_, i) => { const w = addDays(w0, (i - 7) * 7); return { label: fmtDate(w).slice(0, 5), v: h(studyMinutes(d.study_sessions, w, addDays(w, 6))) } })} series={[{ key: 'v', name: 'Horas' }]} fmt={(n) => `${fmtNum(n)} h`} empty="Registre suas horas para ver a evolução." />
        <ChartCard title="Horas por mês" data={Array.from({ length: 12 }, (_, i) => { const x = addMonth(m, i - 11); return { label: `${shortMonth(x)}/${x.slice(2, 4)}`, v: h(studyMinutes(d.study_sessions, monthStart(x), monthEnd(x))) } })} series={[{ key: 'v', name: 'Horas' }]} fmt={(n) => `${fmtNum(n)} h`} empty="Registre suas horas para ver a evolução." />
        <Card><CardTitle>Por categoria no mês</CardTitle>{byCat.length ? <HBars rows={byCat} fmt={fmtHours} /> : <p className="text-suave">Sem horas neste mês.</p>}</Card>
        <Card><CardTitle>Registros</CardTitle>{!d.study_sessions.length ? <p className="text-suave">Nenhum registro ainda.</p> : <ul className="max-h-80 divide-y divide-linha overflow-y-auto">{[...d.study_sessions].sort((a, b) => b.date.localeCompare(a.date)).map((s) => <li key={s.id} className="flex items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="break-words text-tinta">{d.courses.find((x) => x.id === s.course_id)?.name ?? name(s.category_id) ?? 'Estudo livre'}</p><p className="text-sm break-words text-suave">{fmtDate(s.date)} {s.notes}</p></div><span className="tabular-nums">{fmtHours(s.minutes)}</span><Menu label={`Opções do registro de ${fmtDate(s.date)}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setLog({ s }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir registro?', `${fmtHours(s.minutes)} de ${fmtDate(s.date)} serão apagadas.`)) act(() => remove('study_sessions', s.id)) } }]} /></li>)}</ul>}</Card>
      </div>}
      {c && !form && !log && <Detail c={c} onClose={() => setSel(undefined)} onEdit={() => setForm({ c })} onLog={() => setLog({ c })} />}
      {form && <CourseForm course={form.c} onClose={() => setForm(undefined)} />}{log && <SessionForm session={log.s} course={log.c} onClose={() => setLog(undefined)} />}
      {slot && <TaskForm preset={{ is_study: true, repeat: 'semanal', category_id: d.categories.find((x) => x.scope === 'tarefa' && x.name === 'Estudos')?.id ?? null }} onClose={() => setSlot(false)} />}
    </>
  )
}

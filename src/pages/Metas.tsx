import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { saveGoal, toggleStep } from '@/lib/actions'
import { fmtDate, fmtMoney, fmtNum, parseNum } from '@/lib/date'
import { goalProgress } from '@/lib/logic'
import type { Goal } from '@/lib/schema'
import { act, insert, remove, toast, useData } from '@/lib/store'
import { Badge, Button, Check, Empty, IconButton, Modal, PageHeader, Progress, Ring, Select, confirmAsk, cx, useToday } from '@/ui/base'
import { ChartCard } from '@/ui/charts'
import { FormModal, PRIORITY, opts, type Field } from '@/ui/form'

export const STATUS = { nao_iniciada: 'Não iniciada', em_andamento: 'Em andamento', concluida: 'Concluída', pausada: 'Pausada' }
const TONE = { nao_iniciada: 'neutro', em_andamento: 'azul', concluida: 'ciano', pausada: 'amarelo' } as const
const isMoney = (g: Goal) => /^r\$$/i.test(g.unit?.trim() ?? '')
export const goalValue = (g: Goal, v: number | null) => (v == null ? '' : isMoney(g) ? fmtMoney(v) : `${fmtNum(v)} ${g.unit ?? ''}`.trim())

export function GoalForm({ goal, preset, onClose }: { goal?: Goal; preset?: Partial<Goal>; onClose: () => void }) {
  const base = { name: '', description: null, category_id: null, deadline: null, priority: 'media' as const, status: 'nao_iniciada' as const, measure: 'manual' as const, unit: null, start_value: null, current_value: null, target_value: null, manual_progress: 0, completed_on: null }
  const val = (v: Record<string, unknown>) => v.measure === 'valor'
  const fields: Field[] = [
    { name: 'name', label: 'Nome da meta', required: true }, { name: 'description', label: 'Descrição', type: 'textarea' },
    { name: 'category_id', label: 'Categoria', type: 'category', scope: 'meta' },
    { name: 'deadline', label: 'Prazo', type: 'date', half: true }, { name: 'priority', label: 'Prioridade', type: 'select', required: true, options: opts(PRIORITY), half: true },
    { name: 'status', label: 'Status', type: 'select', required: true, options: opts(STATUS), half: true },
    { name: 'completed_on', label: 'Concluída em', type: 'date', half: true, show: (v) => v.status === 'concluida' },
    { name: 'measure', label: 'Como medir o progresso', type: 'select', required: true, options: [['manual', 'Eu informo o percentual'], ['etapas', 'Pelas etapas concluídas'], ['valor', 'Por um valor (dinheiro, quilos, livros)']] },
    { name: 'manual_progress', label: 'Percentual concluído', type: 'number', integer: true, required: true, min: 0, max: 100, half: true, show: (v) => v.measure === 'manual' },
    { name: 'unit', label: 'Unidade', half: true, hint: 'Use R$ para dinheiro.', show: val }, { name: 'start_value', label: 'Valor inicial', type: 'number', required: true, half: true, show: val },
    { name: 'current_value', label: 'Valor atual', type: 'number', half: true, show: val }, { name: 'target_value', label: 'Valor desejado', type: 'number', required: true, half: true, show: val },
  ]
  return <FormModal<Goal> title={goal ? 'Editar meta' : 'Nova meta'} onClose={onClose} fields={fields} values={{ ...base, ...preset, ...goal, start_value: goal?.start_value ?? preset?.start_value ?? 0 }}
    validate={(v) => ({ target_value: v.measure === 'valor' && v.target_value != null && v.target_value === v.start_value && 'Deve ser diferente do valor inicial.' })}
    onSubmit={async (v) => { if (goal) await saveGoal(goal, v); else { const g = await insert('goals', { ...base, ...v, status: 'nao_iniciada', completed_on: null }); await saveGoal({ ...g, manual_progress: 0, current_value: g.start_value }, { ...v }) } toast('Meta salva') }} />
}

function Detail({ g, onClose, onEdit }: { g: Goal; onClose: () => void; onEdit: () => void }) {
  const d = useData(), p = goalProgress(g, d.goal_steps), steps = d.goal_steps.filter((s) => s.goal_id === g.id)
  const hist = d.goal_history.filter((h) => h.goal_id === g.id).sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at))
  const daily = [...new Map(hist.map((h) => [h.date, h])).values()]
  const [step, setStep] = useState(''), [val, setVal] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState('')
  const addStep = () => { const t = step.trim(); if (t) act(async () => { await insert('goal_steps', { goal_id: g.id, title: t, done_on: null }); setStep('') }) }
  const register = () => {
    const txt = note.trim() || null
    if (g.measure === 'etapas' || !val.trim()) { if (!txt) return setErr(g.measure === 'etapas' ? 'Escreva uma anotação.' : 'Informe o novo valor ou uma anotação.'); setErr(''); return act(async () => { await saveGoal(g, {}, txt); setNote('') }) }
    const n = parseNum(val)
    if (!Number.isFinite(n) || (g.measure === 'manual' && (n < 0 || n > 100))) return setErr(g.measure === 'manual' ? 'Digite um percentual de 0 a 100.' : 'Digite um número válido.')
    setErr('')
    act(async () => { await saveGoal(g, g.measure === 'manual' ? { manual_progress: Math.round(n) } : { current_value: n }, txt); setVal(''); setNote(''); toast('Progresso registrado') })
  }
  const del = async () => { if (await confirmAsk('Excluir meta?', `"${g.name}", as etapas e o histórico serão apagados.`)) { onClose(); act(() => remove('goals', g.id)) } }
  return (
    <Modal open onClose={onClose} title={g.name} wide>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[g.status]}>{STATUS[g.status]}</Badge><Badge tone="neutro">Prioridade {PRIORITY[g.priority].toLowerCase()}</Badge>{g.deadline && <span className="text-suave">Prazo {fmtDate(g.deadline)}</span>}{g.completed_on && <span className="text-suave">Concluída em {fmtDate(g.completed_on)}</span>}</div>
        {g.description && <p className="break-words whitespace-pre-wrap">{g.description}</p>}
        <div><div className="mb-2 flex items-baseline justify-between gap-3"><span className="font-display text-5xl text-tinta">{p}%</span>{g.measure === 'valor' && <span>{goalValue(g, g.current_value ?? g.start_value)} de {goalValue(g, g.target_value)}</span>}</div><Progress value={p} label="Progresso" /></div>
        <div><h3 className="mb-2 font-semibold">Etapas</h3>
          {steps.length > 0 && <ul className="mb-2">{steps.map((s) => <li key={s.id} className="flex items-center gap-3"><Check checked={!!s.done_on} onChange={() => toggleStep(g, s.id)} label={s.title} /><span className="min-w-0 flex-1 break-words">{s.title}</span>{s.done_on && <span className="text-sm text-suave">{fmtDate(s.done_on)}</span>}<IconButton label={`Excluir etapa ${s.title}`} onClick={async () => { if (await confirmAsk('Excluir etapa?', `"${s.title}" será apagada.`)) act(() => remove('goal_steps', s.id)) }}><Trash2 size={16} /></IconButton></li>)}</ul>}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addStep() }}><input className="campo" aria-label="Nova etapa" placeholder="Qual é o próximo passo?" maxLength={200} value={step} onChange={(e) => setStep(e.target.value)} /><Button type="submit" kind="soft">Adicionar</Button></form>
          {steps.length > 0 && g.measure !== 'etapas' && <p className="mt-2 text-sm text-suave">Para o percentual seguir as etapas, edite a meta e escolha "Pelas etapas concluídas".</p>}
        </div>
        {g.status !== 'concluida' && <form onSubmit={(e) => { e.preventDefault(); register() }}><h3 className="mb-2 font-semibold">Registrar evolução</h3>
          <div className="flex flex-wrap gap-2">{g.measure !== 'etapas' && <input className="campo !w-40" inputMode="decimal" aria-label={g.measure === 'manual' ? 'Novo percentual' : 'Novo valor'} placeholder={g.measure === 'manual' ? 'Novo %' : 'Novo valor total'} value={val} onChange={(e) => setVal(e.target.value)} />}<input className="campo !w-auto flex-1 basis-48" aria-label="Anotação" placeholder="O que mudou?" value={note} onChange={(e) => setNote(e.target.value)} /><Button type="submit" kind="soft">Registrar</Button></div>{err && <p role="alert" className="mt-1 text-sm text-erro">{err}</p>}</form>}
        {daily.length > 1 && <ChartCard flat title="Evolução" line max={100} axis={(n) => `${n}%`} fmt={(n) => `${n}%`} series={[{ key: 'p', name: 'Progresso' }]} data={daily.map((h) => ({ label: fmtDate(h.date), p: h.progress }))} empty="" />}
        {hist.length > 0 && <div><h3 className="mb-2 font-semibold">Histórico</h3><ul className="max-h-56 space-y-2 overflow-y-auto">{[...hist].reverse().map((h) => <li key={h.id} className="flex gap-3"><span className="shrink-0 text-suave tabular-nums">{fmtDate(h.date)}</span><span className="min-w-0 break-words"><strong className="text-tinta">{h.progress}%</strong>{h.value != null && ` (${goalValue(g, h.value)})`} {h.note}</span></li>)}</ul></div>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-linha pt-4"><Button kind="ghost" className="!text-erro" onClick={del}><Trash2 size={16} />Excluir</Button><Button kind="soft" onClick={onEdit}><Pencil size={16} />Editar</Button>{g.status !== 'concluida' && <Button onClick={() => act(async () => { await saveGoal(g, { status: 'concluida' }, 'Meta concluída'); toast('Meta concluída. Parabéns!') })}><CheckCircle2 size={18} />Concluir meta</Button>}</div>
      </div>
    </Modal>
  )
}
export default function Metas() {
  const d = useData(), now = useToday(), [q, setQ] = useSearchParams()
  const [cat, setCat] = useState(''), [st, setSt] = useState(''), [form, setForm] = useState<{ goal?: Goal }>()
  const sel = d.goals.find((g) => g.id === q.get('meta'))
  useEffect(() => { if (q.get('meta') && !sel) setQ({}, { replace: true }) }, [q, sel, setQ])
  const list = d.goals.filter((g) => (!cat || (g.category_id ?? 'sem') === cat) && (!st || g.status === st))
  const cats = [...d.categories.filter((c) => c.scope === 'meta').map((c) => ({ id: c.id as string | null, name: c.name })), { id: null, name: 'Sem categoria' }]
  return (
    <>
      <PageHeader title="Central de metas" sub="Defina o destino, divida em etapas e registre cada avanço."><Button onClick={() => setForm({})}><Plus size={18} />Nova meta</Button></PageHeader>
      {d.goals.length > 0 && <div className="mb-5 flex flex-wrap gap-2"><Select label="Categoria" value={cat} onChange={setCat} options={[['', 'Todas as categorias'], ...cats.map((c) => [c.id ?? 'sem', c.name] as [string, string])]} /><Select label="Status" value={st} onChange={setSt} options={[['', 'Todos os status'], ...opts(STATUS)]} /></div>}
      {!d.goals.length ? <Empty title="Qual é a primeira conquista de 2027?" action={<Button onClick={() => setForm({})}>Criar meta</Button>}>Uma meta clara, com prazo e etapas, é mais fácil de cumprir.</Empty> : !list.length ? <p className="text-suave">Nenhuma meta com esses filtros.</p> :
        <div className="space-y-9">{cats.map((c) => { const gs = list.filter((g) => (g.category_id ?? null) === c.id); return gs.length > 0 && <section key={c.id ?? 'sem'}><div className="mb-4 flex flex-wrap items-baseline gap-x-3"><h2 className="text-[28px] leading-tight">{c.name}</h2><span className="text-suave">{gs.filter((g) => g.status === 'concluida').length} de {gs.length} concluídas</span></div><ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">{gs.map((g) => { const p = goalProgress(g, d.goal_steps), n = d.goal_steps.filter((s) => s.goal_id === g.id); return (
          <li key={g.id}><button type="button" onClick={() => setQ({ meta: g.id })} className={cx('flex h-full w-full items-start gap-4 rounded-2xl p-5 text-left transition-[background-color,translate] hover:-translate-y-0.5', g.status === 'concluida' ? 'bloco bg-mar-forte' : g.status === 'em_andamento' ? 'bloco bg-ceu-forte' : 'cartao')}>
            <Ring value={p} label={g.name} size={62} /><span className="min-w-0 flex-1"><span className="block text-[17px] leading-snug font-semibold break-words text-tinta">{g.name}</span><span className="mt-2 flex flex-wrap items-center gap-2 text-sm text-suave"><Badge tone={TONE[g.status]}>{STATUS[g.status]}</Badge>{g.priority === 'alta' && <Badge tone="amarelo">Prioridade alta</Badge>}{g.deadline && <span>{g.deadline < now && g.status !== 'concluida' ? 'Prazo passou em' : 'Prazo'} {fmtDate(g.deadline)}</span>}{n.length > 0 && <span>{n.filter((s) => s.done_on).length} de {n.length} etapas</span>}</span></span></button></li>) })}</ul></section> })}</div>}
      {sel && !form && <Detail g={sel} onClose={() => setQ({})} onEdit={() => setForm({ goal: sel })} />}
      {form && <GoalForm goal={form.goal} onClose={() => setForm(undefined)} />}
    </>
  )
}

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDate } from '@/lib/date'
import { courseProgress, goalProgress } from '@/lib/logic'
import { SUGGESTED_SKILLS } from '@/lib/seed'
import type { CareerItem, CareerType, Skill } from '@/lib/schema'
import { act, insert, remove, toast, update, useData } from '@/lib/store'
import { Badge, Button, Card, CardTitle, Empty, Menu, PageHeader, Progress, Tabs, confirmAsk, cx, useToday } from '@/ui/base'
import { FormModal, type Field } from '@/ui/form'
import { ExtLink } from '@/ui/shared'

export const LEVELS = ['Iniciante', 'Intermediário', 'Avançado', 'Especialista']
const ITEMS: Record<CareerType, { one: string; many: string; empty: string; org?: string; text?: string; link?: boolean; range?: boolean }> = {
  projeto: { one: 'Projeto', many: 'Projetos realizados', empty: 'Registre projetos do trabalho, de estudo ou pessoais.', link: true, range: true },
  experiencia: { one: 'Experiência', many: 'Experiências profissionais', empty: 'Conte onde você trabalhou e o que fez.', org: 'Empresa', range: true },
  conquista: { one: 'Conquista', many: 'Conquistas', empty: 'Guarde reconhecimentos, entregas e marcos.' },
  feedback: { one: 'Feedback', many: 'Feedbacks recebidos', empty: 'Anote o que ouviu e o que pretende fazer com isso.', org: 'Quem deu o feedback', text: 'O que foi dito' },
  curriculo: { one: 'Atualização', many: 'Atualizações de currículo', empty: 'Registre cada versão e o que mudou.', link: true, text: 'O que mudou' },
  portfolio: { one: 'Link', many: 'Links de portfólio', empty: 'Reúna GitHub, LinkedIn e outros links.', link: true },
}
function ItemForm({ type, item, onClose }: { type: CareerType; item?: CareerItem; onClose: () => void }) {
  const now = useToday(), t = ITEMS[type], open = (v: Record<string, unknown>) => v.status !== 'em_andamento'
  const fields: Field[] = [{ name: 'title', label: 'Título', required: true }, ...(t.org ? [{ name: 'organization', label: t.org }] : []), { name: 'description', label: t.text ?? 'Descrição', type: 'textarea' },
    ...(t.range ? [{ name: 'status', label: 'Situação', type: 'select', required: true, options: [['em_andamento', type === 'projeto' ? 'Em andamento' : 'Atual'], ['concluido', type === 'projeto' ? 'Concluído' : 'Encerrada']] }, { name: 'start_date', label: 'Início', type: 'date', half: true }, { name: 'end_date', label: type === 'projeto' ? 'Conclusão' : 'Término', type: 'date', half: true, required: true, show: open }] as Field[] : type === 'portfolio' ? [] : [{ name: 'end_date', label: 'Data', type: 'date', required: true }] as Field[]),
    ...(t.link ? [{ name: 'link', label: 'Link', type: 'url', required: type === 'portfolio' }] as Field[] : [])]
  const base = { type, title: '', organization: null, description: null, start_date: null, end_date: type === 'portfolio' ? null : now, status: 'concluido' as const, link: null }
  return <FormModal<CareerItem> title={item ? `Editar ${t.one.toLowerCase()}` : t.one} onClose={onClose} fields={fields} values={{ ...base, ...item, end_date: item?.end_date ?? base.end_date }} validate={(v) => ({ end_date: v.start_date && v.end_date && v.end_date < v.start_date && 'Deve ser depois do início.' })}
    onSubmit={async (v) => { const x = { ...v, end_date: t.range && v.status === 'em_andamento' ? null : v.end_date ?? null }; if (item) await update('career_items', item.id, x); else await insert('career_items', { ...base, ...x }); toast('Registro salvo') }} />
}
async function saveSkill(s: Skill | undefined, v: Partial<Skill>, date: string) {
  if (!s) { const n = await insert('skills', { name: '', type: 'tecnica', level: 1, target_level: 4, notes: null, ...v }); await insert('skill_history', { skill_id: n.id, date, level: n.level }) }
  else { await update('skills', s.id, v); if (v.level && v.level !== s.level) await insert('skill_history', { skill_id: s.id, date, level: v.level }) }
}
function Matrix({ type }: { type: Skill['type'] }) {
  const d = useData(), now = useToday(), [form, setForm] = useState<{ s?: Skill; name?: string }>(), list = d.skills.filter((s) => s.type === type), sug = SUGGESTED_SKILLS[type].filter((n) => !d.skills.some((s) => s.name.toLowerCase() === n.toLowerCase()))
  return (
    <Card><CardTitle action={<Button kind="soft" onClick={() => setForm({})}><Plus size={16} />Competência</Button>}>{type === 'tecnica' ? 'Competências técnicas' : 'Competências comportamentais'}</CardTitle>
      {list.length > 0 && <ul className="divide-y divide-linha">{list.map((s) => { const h = d.skill_history.filter((x) => x.skill_id === s.id).sort((a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at)); return (
        <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 md:flex-nowrap"><div className="min-w-0 flex-1 basis-32"><p className="text-lg font-semibold break-words text-tinta">{s.name}</p><p className="text-sm break-words text-suave">{h.length > 1 && h[0].level !== s.level ? `De ${LEVELS[h[0].level - 1].toLowerCase()} em ${fmtDate(h[0].date)}. ` : ''}Objetivo: {LEVELS[s.target_level - 1].toLowerCase()}</p>{s.notes && <p className="text-sm break-words">{s.notes}</p>}</div>
          <div role="group" aria-label={`Nível em ${s.name}`} className="order-last grid w-full grid-cols-4 gap-1 md:order-none md:w-[430px]">{LEVELS.map((l, i) => <button key={l} type="button" aria-pressed={s.level === i + 1} onClick={() => s.level !== i + 1 && act(() => saveSkill(s, { level: i + 1 }, now))} className={cx('min-h-11 rounded-full px-1 text-xs font-medium transition-colors sm:text-sm', i + 1 === s.level ? 'bg-acao text-sobre-acao' : i + 1 < s.level ? 'bg-ceu-forte text-tinta' : 'bg-ceu/60 text-suave hover:bg-ceu', i + 1 === s.target_level && 'ring-2 ring-contorno ring-inset')}>{l}</button>)}</div>
          <Menu label={`Opções de ${s.name}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ s }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir competência?', `"${s.name}" e a evolução registrada serão apagadas.`)) act(() => remove('skills', s.id)) } }]} /></li>) })}</ul>}
      {sug.length > 0 && <div className={cx(list.length > 0 && 'mt-3 border-t border-linha pt-4')}><p className="mb-2 text-suave">Escolha uma sugestão e informe seu nível atual</p><div className="flex flex-wrap gap-2">{sug.map((n) => <Button key={n} kind="soft" onClick={() => setForm({ name: n })}><Plus size={16} />{n}</Button>)}</div></div>}
      {form && <FormModal<Skill> title={form.s ? 'Editar competência' : 'Nova competência'} onClose={() => setForm(undefined)} values={{ name: form.name, target_level: 4, ...form.s }} fields={[{ name: 'name', label: 'Competência', required: true }, { name: 'level', label: 'Nível atual', type: 'select', required: true, options: LEVELS.map((l, i) => [String(i + 1), l]), half: true }, { name: 'target_level', label: 'Objetivo', type: 'select', required: true, options: LEVELS.map((l, i) => [String(i + 1), l]), half: true }, { name: 'notes', label: 'Observações', type: 'textarea' }]} onSubmit={(v) => saveSkill(form.s, { ...v, type, level: +v.level, target_level: +v.target_level }, now)} />}
    </Card>
  )
}
export default function Carreira() {
  const d = useData(), [tab, setTab] = useState<'comp' | 'traj' | 'obj'>('comp'), [form, setForm] = useState<{ type: CareerType; item?: CareerItem }>()
  const cat = d.categories.find((c) => c.scope === 'meta' && c.name === 'Carreira'), goals = d.goals.filter((g) => cat && g.category_id === cat.id)
  return (
    <>
      <PageHeader title="Minha evolução profissional" sub="Competências, entregas e aprendizados que contam a sua trajetória." />
      <Tabs label="Seções da carreira" value={tab} onChange={setTab} options={[['comp', 'Competências'], ['traj', 'Trajetória'], ['obj', 'Objetivos e cursos']]} />
      {tab === 'comp' && <div className="space-y-5"><Matrix type="tecnica" /><Matrix type="comportamental" /></div>}
      {tab === 'traj' && <div className="grid gap-5 lg:grid-cols-2">{(Object.keys(ITEMS) as CareerType[]).map((t) => { const list = d.career_items.filter((i) => i.type === t).sort((a, b) => (b.end_date ?? '9').localeCompare(a.end_date ?? '9')); return (
        <Card key={t}><CardTitle action={<Button kind="soft" aria-label={`Adicionar em ${ITEMS[t].many}`} onClick={() => setForm({ type: t })}><Plus size={16} />{ITEMS[t].one}</Button>}>{ITEMS[t].many}</CardTitle>
          {!list.length ? <p className="text-suave">{ITEMS[t].empty}</p> : <ul className="divide-y divide-linha">{list.map((i) => <li key={i.id} className="flex gap-2 py-3"><div className="min-w-0 flex-1"><p className="font-medium break-words text-tinta">{i.title}</p><p className="flex flex-wrap items-center gap-2 text-sm text-suave">{i.organization && <span>{i.organization}</span>}<span className="tabular-nums">{i.start_date ? `${fmtDate(i.start_date)}${i.end_date ? ` a ${fmtDate(i.end_date)}` : ''}` : fmtDate(i.end_date)}</span>{i.status === 'em_andamento' && <Badge>{t === 'projeto' ? 'Em andamento' : 'Atual'}</Badge>}</p>{i.description && <p className="mt-1 break-words whitespace-pre-wrap">{i.description}</p>}{i.link && <p className="mt-1 text-sm"><ExtLink href={i.link}>{i.link}</ExtLink></p>}</div>
            <Menu label={`Opções de ${i.title}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ type: t, item: i }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir registro?', `"${i.title}" será apagado.`)) act(() => remove('career_items', i.id)) } }]} /></li>)}</ul>}</Card>) })}</div>}
      {tab === 'obj' && <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardTitle action={<Link className="text-ciano underline underline-offset-4" to="/metas">Gerenciar metas</Link>}>Objetivos de carreira</CardTitle>{!goals.length ? <Empty title="Sem objetivos de carreira">Metas da categoria Carreira aparecem aqui.</Empty> : <ul className="space-y-4">{goals.map((g) => { const p = goalProgress(g, d.goal_steps); return <li key={g.id}><div className="mb-1.5 flex justify-between gap-3"><Link to={`/metas?meta=${g.id}`} className="min-w-0 break-words text-tinta hover:underline">{g.name}</Link><span className="tabular-nums">{p}%</span></div><Progress thin value={p} label={g.name} /></li> })}</ul>}</Card>
        <Card><CardTitle action={<Link className="text-ciano underline underline-offset-4" to="/estudos">Abrir estudos</Link>}>Cursos e certificações</CardTitle>{!d.courses.length ? <Empty title="Nenhum curso ainda">O que você cadastrar em Estudos aparece aqui.</Empty> : <ul className="space-y-3">{d.courses.map((c) => <li key={c.id} className="flex justify-between gap-3"><span className="min-w-0 break-words text-tinta">{c.name}</span><span className="shrink-0 text-suave">{c.completed_on ? fmtDate(c.completed_on) : `${courseProgress(c, d.course_modules)}%`}</span></li>)}</ul>}</Card>
      </div>}
      {form && <ItemForm {...form} onClose={() => setForm(undefined)} />}
    </>
  )
}

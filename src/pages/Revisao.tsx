import { useMemo, useRef, useState, type ReactNode } from 'react'
import { addMonth, fmtHours, fmtMoney, fmtMonth, monthEnd, monthOf } from '@/lib/date'
import { goalProgress, monthReport } from '@/lib/logic'
import type { MonthlyReview } from '@/lib/schema'
import { insert, update, useData, useStore } from '@/lib/store'
import { Card, CardTitle, PageHeader, Progress, Stat, Tile, useToday } from '@/ui/base'
import { MonthNav } from '@/ui/shared'
import { LEVELS } from './Carreira'

const FIELDS = [['learned', 'O que aprendi neste mês?', 5], ['highlights', 'Principais conquistas, nas minhas palavras', 3], ['improve', 'O que quero melhorar', 3], ['priorities', 'Prioridades para o próximo mês', 3]] as const
function Reflection({ m }: { m: string }) {
  const saved = useData().monthly_reviews.find((r) => r.month === m)
  const [v, setV] = useState({ learned: saved?.learned ?? '', highlights: saved?.highlights ?? '', improve: saved?.improve ?? '', priorities: saved?.priorities ?? '' }), [msg, setMsg] = useState('')
  const queue = useRef(Promise.resolve())
  // Salva ao sair do campo; a fila impede que dois campos criem duas revisões do mesmo mês.
  const save = (k: keyof typeof v) => {
    const text = v[k].trim() || null
    queue.current = queue.current.then(async () => {
      const cur = useStore.getState().data.monthly_reviews.find((r) => r.month === m)
      if ((cur?.[k] ?? null) === text) return
      setMsg('Salvando')
      try { if (cur) await update('monthly_reviews', cur.id, { [k]: text }); else await insert('monthly_reviews', { month: m, learned: null, highlights: null, improve: null, priorities: null, [k]: text } as Omit<MonthlyReview, 'id' | 'created_at'>); setMsg('Salvo') } catch { setMsg('Não foi salvo. Clique no texto e saia do campo para tentar de novo.') }
    })
  }
  return <Card><div className="space-y-5">{FIELDS.map(([k, l, rows]) => <label key={k} className="block"><span className={k === 'learned' ? 'font-display text-2xl text-tinta' : 'font-medium text-tinta'}>{l}</span><textarea rows={rows} className="campo mt-1.5" value={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setMsg('') }} onBlur={() => save(k)} /></label>)}<p role="status" className="min-h-6 text-sm text-suave">{msg || 'Seu texto é salvo quando você sai do campo.'}</p></div></Card>
}
const List = ({ items, none }: { items: ReactNode[]; none: string }) => items.length ? <ul className="list-disc space-y-1 pl-5 marker:text-azul">{items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul> : <p className="text-suave">{none}</p>
export default function Revisao() {
  const d = useData(), now = useToday(), [m, setM] = useState(monthOf(now)), r = useMemo(() => monthReport(d, m, now), [d, m, now])
  const prev = d.monthly_reviews.find((x) => x.month === addMonth(m, -1))?.priorities
  const diff = (a: number, b: number, f: (n: number) => string) => (a === b ? 'Igual ao mês anterior' : `${f(Math.abs(a - b))} ${a > b ? 'a mais' : 'a menos'} que no mês anterior`)
  const wins = [...r.goalsDone.map((g) => `Meta concluída: ${g.name}`), ...r.career.filter((c) => c.type === 'conquista' || c.type === 'projeto').map((c) => c.title), ...r.courses.map((c) => `Curso concluído: ${c.name}`), ...r.books.map((b) => `Livro lido: ${b.title}`), ...r.journalWins.map((e) => e.achievements!)]
  const pro = [...r.skills.map((s) => `${d.skills.find((x) => x.id === s.skill_id)?.name}: subiu para ${LEVELS[s.level - 1].toLowerCase()}`), ...r.career.filter((c) => c.type !== 'conquista' && c.type !== 'projeto').map((c) => c.title), ...r.courses.map((c) => c.name)]
  return (
    <>
      <PageHeader title="Revisão mensal" sub="O relatório é calculado a partir dos seus registros."><MonthNav month={m} onChange={setM} /></PageHeader>
      {m > monthOf(now) ? <p className="mb-5 rounded-xl bg-manteiga px-4 py-3">{fmtMonth(m)} ainda não começou.</p> : monthEnd(m) >= now && <p className="mb-5 rounded-xl bg-manteiga px-4 py-3">Este mês ainda está em andamento. Os números são parciais.</p>}
      {prev && <Card className="mb-5 !bg-ceu"><h2 className="mb-1 text-xl">O que você priorizou para este mês</h2><p className="break-words whitespace-pre-wrap">{prev}</p></Card>}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2"><div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"><Tile tone="sol"><Stat label="Metas alcançadas" value={r.goalsDone.length} hint={`${r.steps.length} etapa(s) concluída(s)`} /></Tile><Tile tone="azul"><Stat label="Tarefas concluídas" value={`${r.tasksDone} de ${r.tasksTotal}`} /></Tile><Tile tone="mar"><Stat label="Horas de estudo" value={fmtHours(r.minutes)} hint={diff(r.minutes, r.minutesPrev, fmtHours)} /></Tile><Tile tone="marinho"><Stat label="Saldo do mês" value={fmtMoney(r.fin.balance)} hint={r.finPrev.count ? diff(r.fin.balance, r.finPrev.balance, fmtMoney) : undefined} /></Tile></div></div>
        <Card><CardTitle>Metas</CardTitle><h3 className="mb-1 font-semibold">Alcançadas</h3><List items={r.goalsDone.map((g) => g.name)} none="Nenhuma meta concluída neste mês." /><h3 className="mt-4 mb-1 font-semibold">Pendentes com prazo até o fim do mês</h3><List items={r.goalsPending.map((g) => `${g.name} (${goalProgress(g, d.goal_steps)}%)`)} none="Nenhuma meta com prazo vencendo." /><p className="mt-4 text-suave">{r.active.length} meta(s) em andamento hoje.</p></Card>
        <Card><CardTitle>Hábitos</CardTitle>{r.habits.length ? <ul className="space-y-3">{r.habits.map((h) => <li key={h.habit.id}><div className="mb-1 flex justify-between gap-3"><span className="min-w-0 break-words">{h.habit.name}</span><span className="shrink-0 tabular-nums">{h.done} vezes, {h.rate}%</span></div><Progress thin value={h.rate!} label={h.habit.name} /></li>)}</ul> : <p className="text-suave">Sem hábitos acompanhados neste mês.</p>}</Card>
        <Card><CardTitle>Finanças</CardTitle>{r.fin.count ? <dl className="space-y-2">{([['Receitas', r.fin.income], ['Despesas', r.fin.expense], ['Despesas fixas', r.fin.fixed], ['Saldo', r.fin.balance]] as const).map(([l, v]) => <div key={l} className="flex justify-between"><dt>{l}</dt><dd className="font-medium text-tinta tabular-nums">{fmtMoney(v)}</dd></div>)}</dl> : <p className="text-suave">Sem lançamentos neste mês.</p>}</Card>
        <Card><CardTitle>Evolução profissional</CardTitle><List items={pro} none="Nada registrado em Carreira ou Estudos neste mês." /></Card>
        <Card><CardTitle>Principais conquistas</CardTitle><List items={wins} none="As conquistas do diário, da carreira, das leituras e das metas aparecem aqui." /></Card>
        <Card><CardTitle>Pontos que precisam melhorar</CardTitle><List items={r.improve} none="Nenhum ponto de atenção identificado nos registros." /></Card>
        <div className="lg:col-span-2"><Reflection key={m} m={m} /></div>
      </div>
    </>
  )
}

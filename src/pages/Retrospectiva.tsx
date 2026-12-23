import { toBlob } from 'html-to-image'
import { Download, Share2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { download } from '@/lib/backup'
import { YEAR, fmtDate, fmtHours, fmtMoney, monthEnd, monthOf, monthStart, shortMonth, yearMonths } from '@/lib/date'
import { habitRate, inYear, monthSummary, studyMinutes, yearNumbers } from '@/lib/logic'
import { toast, useData } from '@/lib/store'
import { Button, Card, CardTitle, useToday } from '@/ui/base'
import { ChartCard } from '@/ui/charts'
import { Landscape } from '@/ui/scene'
import { Photo, isPhoto } from '@/ui/shared'

const TITLE = `${YEAR} — O ano em que construí minha própria história`
export default function Retrospectiva() {
  const d = useData(), now = useToday(), ref = useRef<HTMLDivElement>(null), [money, setMoney] = useState(false), [busy, setBusy] = useState(false)
  const n = yearNumbers(d, YEAR, now), end = `${YEAR}-12-31`, over = now >= end
  const months = useMemo(() => yearMonths(YEAR).map((m) => { const s = monthSummary(d.transactions, m), past = m <= monthOf(now); return { label: shortMonth(m), r: past ? s.income : 0, e: past ? s.expense : 0, h: Math.round(studyMinutes(d.study_sessions, monthStart(m), monthEnd(m)) / 6) / 10, hab: d.habit_logs.filter((l) => monthOf(l.date) === m).length, g: d.goals.filter((g) => g.status === 'concluida' && g.completed_on?.startsWith(m)).length } }), [d, now])
  const goals = d.goals.filter((g) => g.status === 'concluida' && inYear(g.completed_on, YEAR)), projects = d.career_items.filter((i) => i.type === 'projeto' && i.status === 'concluido' && inYear(i.end_date, YEAR))
  const books = d.books.filter((b) => b.status === 'concluido' && inYear(b.end_date, YEAR)), courses = d.courses.filter((c) => c.status === 'concluido' && inYear(c.completed_on, YEAR))
  const habits = d.habits.map((h) => ({ h, ...habitRate(h, d.habit_logs, `${YEAR}-01-01`, end, now), total: d.habit_logs.filter((l) => l.habit_id === h.id && inYear(l.date, YEAR)).length })).filter((x) => x.total).sort((a, b) => b.total - a.total)
  const entries = d.journal_entries.filter((e) => inYear(e.date, YEAR)).sort((a, b) => a.date.localeCompare(b.date))
  const photos = d.attachments.filter((a) => isPhoto(a) && entries.some((e) => e.id === a.entity_id)).slice(-24)
  const wins = [...d.career_items.filter((i) => i.type === 'conquista' && inYear(i.end_date, YEAR)).map((i) => ({ date: i.end_date!, t: i.title })), ...entries.filter((e) => e.achievements).map((e) => ({ date: e.date, t: e.achievements! }))].sort((a, b) => a.date.localeCompare(b.date))
  const any = n.goals + n.habits + n.books + n.courses + n.studyMinutes + n.projects > 0
  const cards: [string, string | number][] = [['metas concluídas', n.goals], ['hábitos cumpridos', n.habits], ['horas de estudo', fmtHours(n.studyMinutes)], ['livros lidos', n.books], ['cursos concluídos', n.courses], ['projetos concluídos', n.projects], ...(money ? [['economizados', fmtMoney(n.saved)] as [string, string]] : [])]
  const make = async (share: boolean) => {
    setBusy(true)
    try {
      const blob = await toBlob(ref.current!, { pixelRatio: 2, backgroundColor: getComputedStyle(ref.current!).backgroundColor })
      if (!blob) throw 0
      const file = new File([blob], `retrospectiva-${YEAR}.png`, { type: 'image/png' })
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: TITLE })
      else { download(blob, file.name); toast('Imagem baixada') }
    } catch (e) { if ((e as Error)?.name !== 'AbortError') toast('Não foi possível gerar a imagem.', 'erro') } finally { setBusy(false) }
  }
  const List = ({ title, items, none }: { title: string; items: string[]; none: string }) => <Card><CardTitle>{title}</CardTitle>{items.length ? <ul className="max-h-72 space-y-2 overflow-y-auto">{items.map((x, i) => <li key={i} className="break-words">{x}</li>)}</ul> : <p className="text-suave">{none}</p>}</Card>
  return (
    <div className="space-y-5">
      <div ref={ref} className="relative isolate overflow-hidden rounded-[28px] bg-cena px-5 pt-8 pb-6 sm:px-10 sm:pt-12 sm:pb-10">
        <Landscape seed={0.6} />
        <p className="text-lg font-semibold text-tinta">{d.settings[0].display_name}</p>
        <h1 className="mt-2 max-w-[20ch] text-4xl leading-[1.12] sm:text-6xl">{TITLE.replace('O ano', 'O\u00a0ano')}</h1>
        <div className="mt-24 grid grid-cols-2 gap-3 sm:mt-36 md:grid-cols-3">{cards.map(([l, v], i) => <div key={l} className={`min-w-0 rounded-2xl p-4 sm:p-5 ${i % 4 === 0 || i % 4 === 3 ? 'bg-bloco-sol' : 'bg-papel'}`}><p className="text-3xl font-semibold break-words text-tinta tabular-nums sm:text-4xl">{v}</p><p>{l}</p></div>)}</div>
        {!over && <p className="mt-5 text-sm text-white">Resultado parcial em {fmtDate(now)}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3"><Button busy={busy} onClick={() => make(true)}><Share2 size={18} />Compartilhar</Button><Button kind="soft" disabled={busy} onClick={() => make(false)}><Download size={18} />Baixar imagem</Button><label className="flex min-h-10 items-center gap-2.5"><input type="checkbox" className="caixa" checked={money} onChange={(e) => setMoney(e.target.checked)} />Mostrar valor economizado na imagem</label></div>
      {!any && <p className="rounded-xl bg-manteiga px-4 py-3">{now < `${YEAR}-01-01` ? `${YEAR} ainda não começou.` : 'Ainda não há registros do ano.'} Esta página se completa sozinha conforme você usa o app.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Hábitos cumpridos por mês" data={months} series={[{ key: 'hab', name: 'Hábitos' }]} fmt={String} empty={`Sem hábitos em ${YEAR} ainda.`} />
        <ChartCard title="Horas de estudo por mês" data={months} series={[{ key: 'h', name: 'Horas' }]} fmt={(x) => `${String(x).replace('.', ',')} h`} empty={`Sem horas em ${YEAR} ainda.`} />
        <ChartCard title="Evolução financeira" data={months} series={[{ key: 'r', name: 'Receitas' }, { key: 'e', name: 'Despesas' }]} fmt={fmtMoney} empty={`Sem lançamentos em ${YEAR} ainda.`} />
        <ChartCard title="Metas concluídas por mês" data={months} series={[{ key: 'g', name: 'Metas' }]} fmt={String} empty={`Nenhuma meta concluída em ${YEAR} ainda.`} />
        <List title="Metas concluídas" items={goals.map((g) => g.name)} none="Suas metas concluídas aparecem aqui." />
        <List title="Hábitos construídos" items={habits.map((x) => `${x.h.name}: ${x.total} ${x.total === 1 ? 'vez' : 'vezes'}${x.rate != null ? `, ${x.rate}% de constância` : ''}`)} none="Os hábitos que você cultivar aparecem aqui." />
        <List title="Livros lidos" items={books.map((b) => [b.title, b.author].filter(Boolean).join(', '))} none="Os livros concluídos aparecem aqui." />
        <List title="Cursos e projetos" items={[...courses.map((c) => c.name), ...projects.map((p) => p.title)]} none="Cursos e projetos concluídos aparecem aqui." />
        <div className="lg:col-span-2"><List title="Principais conquistas" items={wins.map((w) => `${fmtDate(w.date)}  ${w.t}`)} none="Conquistas do diário e da carreira aparecem aqui." /></div>
      </div>
      <Card><CardTitle>Fotografias e memórias</CardTitle>{photos.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{photos.map((a) => <Photo key={a.id} att={a} className="aspect-square w-full rounded-xl object-cover" />)}</div> : <p className="text-suave">As fotos anexadas ao diário em {YEAR} aparecem aqui.</p>}</Card>
    </div>
  )
}

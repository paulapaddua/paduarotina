import { BookOpen, Briefcase, CalendarCheck2, CalendarDays, GraduationCap, NotebookPen, Repeat2, Settings as Cog, Sparkles, Target, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MONTHS, YEAR, diffDays } from '@/lib/date'
import { cx } from './base'

type Hill = [base: number, a: number, fa: number, b: number, fb: number]
const TAU = Math.PI * 2
/** Altura do morro (em % da cena, a partir do topo) na posição t, de 0 a 1. */
const ridge = ([base, a, fa, b, fb]: Hill, t: number, seed = 0) => base - a * Math.sin(t * TAU * fa + seed) - b * Math.sin(t * TAU * fb + seed * 1.7)
const STEPS = Array.from({ length: 81 }, (_, i) => i / 80)
const line = (h: Hill, seed: number, to = 1, from = 0) => {
  const ts = [from, ...STEPS.filter((t) => t > from && t < to), to]
  return ts.map((t, i) => `${i ? 'L' : 'M'}${(t * 100).toFixed(2)} ${ridge(h, t, seed).toFixed(2)}`).join('')
}
const area = (h: Hill, seed: number) => `${line(h, seed)}L100 100L0 100Z`
const BACK: Hill = [46, 13, 1.3, 5, 3.1], MID: Hill = [58, 10, 0.9, 5, 2.3], FRONT: Hill = [66, 8, 1.15, 4, 2.6]

const layer = 'absolute inset-0 size-full'
const Hills = ({ hills, seed }: { hills: [Hill, string][]; seed: number }) => (
  <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={layer}>{hills.map(([h, c], i) => <path key={i} d={area(h, seed + i * 2.1)} style={{ fill: c }} />)}</svg>
)

export type Sky = 'amanhecer' | 'dia' | 'entardecer' | 'noite'
export const skyAt = (h: number): Sky => (h >= 5 && h < 8 ? 'amanhecer' : h >= 8 && h < 17 ? 'dia' : h >= 17 && h < 19 ? 'entardecer' : 'noite')
const SKY: Record<Sky, { bg: string; back: string; mid: string; front: string; sun: string; halo: string }> = {
  amanhecer: { bg: 'linear-gradient(180deg,#c5dcf3 0%,#e9f0f4 45%,#fdebb0 100%)', back: '#b9d3ee', mid: '#7fabd9', front: '#255a92', sun: '#f9d768', halo: 'rgb(253 243 201 / .6)' },
  dia: { bg: 'linear-gradient(180deg,#a9cff2 0%,#d3e7f8 55%,#fdf6d8 100%)', back: '#a3c8ea', mid: '#6fa3d8', front: '#255a92', sun: '#f9d768', halo: 'rgb(253 243 201 / .65)' },
  entardecer: { bg: 'linear-gradient(180deg,#bcd3ee 0%,#fbe7ad 62%,#f8d26c 100%)', back: '#a9bfe0', mid: '#6d92c6', front: '#234f84', sun: '#f5bd3f', halo: 'rgb(255 236 170 / .6)' },
  noite: { bg: 'linear-gradient(180deg,#122a4a 0%,#1f4674 60%,#3d6da6 100%)', back: '#34639b', mid: '#28548a', front: '#173a63', sun: 'var(--lua)', halo: 'rgb(230 238 248 / .16)' },
}
const STARS = [[8, 58], [19, 53], [30, 60], [41, 52], [52, 57], [57, 9], [62, 28], [69, 15], [76, 40], [83, 11], [90, 30], [96, 18]]

/** O ano como uma trilha: o sol fica sobre o dia de hoje e o caminho percorrido acende. */
export function YearScene({ day, sky, children, className }: { day: string; sky: Sky; children?: ReactNode; className?: string }) {
  const c = SKY[sky], seed = 0.6
  const at = (n: number) => 0.03 + 0.94 * Math.min(1, Math.max(0, n))
  const t = at(diffDays(`${YEAR}-01-01`, day) / 364), started = day >= `${YEAR}-01-01`
  return (
    <div className={cx('relative isolate overflow-hidden rounded-[28px]', sky === 'noite' && 'noite', className)} style={{ background: c.bg }}>
      {sky === 'noite' && STARS.map(([x, y]) => <span key={x} aria-hidden className="absolute size-1 rounded-full bg-[var(--lua)] opacity-70" style={{ left: `${x}%`, top: `${y}%` }} />)}
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-56 sm:h-64">
        <Hills seed={seed} hills={[[BACK, c.back], [MID, c.mid]]} />
        <div className="absolute size-24 -translate-1/2 rounded-full sm:size-32" style={{ left: `${t * 100}%`, top: `${ridge(FRONT, t, seed) - 11}%`, background: c.sun, boxShadow: `0 0 0 18px ${c.halo}, 0 0 0 42px ${c.halo.replace(/[.\d]+\)$/, '.22)')}` }} />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={layer}>
          <path d={area(FRONT, seed)} fill={c.front} />
          <path d={line(FRONT, seed)} fill="none" stroke="#ffffff" strokeOpacity=".45" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {started && <path d={line(FRONT, seed, t)} fill="none" stroke="var(--luz)" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        </svg>
        {MONTHS.map((m, i) => { const x = at(diffDays(`${YEAR}-01-01`, `${YEAR}-${String(i + 1).padStart(2, '0')}-15`) / 364), on = day.slice(0, 7) === `${YEAR}-${String(i + 1).padStart(2, '0')}`; return (
          <span key={m} className={cx('absolute -translate-x-1/2 rounded-full px-1.5 text-xs sm:text-sm', on ? 'bg-manteiga-forte font-semibold text-[#17345a]' : 'text-white')} style={{ left: `${x * 100}%`, top: `${ridge(FRONT, x, seed) + 7}%` }}><span className="sm:hidden">{m[0].toUpperCase()}</span><span className="hidden sm:inline">{m.slice(0, 3)}</span></span>) })}
      </div>
      {children}
    </div>
  )
}
/** Paisagem decorativa para preencher o fundo de um bloco. */
export const Landscape = ({ seed = 0, className }: { seed?: number; className?: string }) => (
  <div aria-hidden className={cx('pointer-events-none absolute inset-0 -z-10 overflow-hidden', className)}>
    <div className="absolute top-[41%] left-[79%] size-28 -translate-1/2 rounded-full bg-manteiga-forte shadow-[0_0_0_20px_var(--halo-sol),0_0_0_48px_var(--halo-sol)] sm:top-[36%] sm:left-[82%] sm:size-44" />
    <Hills seed={seed} hills={[[BACK, 'var(--cena-1)'], [MID, 'var(--cena-2)'], [FRONT, 'var(--cena-3)']]} />
  </div>
)

type Tint = { bg: string; hills: [string, string]; sun: string }
const AZUL: Tint = { bg: 'var(--azul-ceu)', hills: ['var(--azul-1)', 'var(--azul-2)'], sun: 'var(--disco)' }
const SOL: Tint = { bg: 'var(--sol-ceu)', hills: ['var(--sol-1)', 'var(--sol-2)'], sun: 'var(--sol-disco)' }
const MAR: Tint = { bg: 'var(--mar-ceu)', hills: ['var(--mar-1)', 'var(--mar-2)'], sun: 'var(--disco)' }
/** Ícone, cor e relevo de cada área; o menu e a abertura das telas usam a mesma fonte. */
export const AREAS: Record<string, { icon: LucideIcon; tint: Tint; seed: number }> = {
  '/rotina': { icon: CalendarDays, tint: SOL, seed: 1.2 }, '/metas': { icon: Target, tint: AZUL, seed: 2.7 }, '/habitos': { icon: Repeat2, tint: MAR, seed: 4.1 },
  '/financeiro': { icon: Wallet, tint: AZUL, seed: 5.3 }, '/estudos': { icon: GraduationCap, tint: SOL, seed: 0.4 }, '/carreira': { icon: Briefcase, tint: MAR, seed: 3.3 },
  '/diario': { icon: NotebookPen, tint: SOL, seed: 2.1 }, '/leituras': { icon: BookOpen, tint: AZUL, seed: 4.8 }, '/revisao': { icon: CalendarCheck2, tint: MAR, seed: 1.9 },
  '/retrospectiva': { icon: Sparkles, tint: SOL, seed: 0 }, '/configuracoes': { icon: Cog, tint: AZUL, seed: 3.8 },
}
export function AreaBackdrop({ path }: { path: string }) {
  const a = AREAS[path] ?? AREAS['/configuracoes'], I = a.icon, h1: Hill = [66, 14, 0.8, 5, 2.1], h2: Hill = [80, 9, 1.1, 4, 2.7], x = 0.86
  return (
    <div aria-hidden className="absolute inset-0 -z-10" style={{ background: a.tint.bg }}>
      <div className="absolute flex size-28 -translate-1/2 items-start justify-center rounded-full pt-6 text-[#17345a] sm:size-40 sm:pt-8" style={{ left: `${x * 100}%`, top: `${Math.min(ridge(h1, x, a.seed), ridge(h2, x, a.seed + 2.1)) - 7}%`, background: a.tint.sun, boxShadow: '0 0 0 16px var(--halo)' }}><I strokeWidth={1.6} className="size-9 sm:size-14" /></div>
      <Hills seed={a.seed} hills={[[h1, a.tint.hills[0]], [h2, a.tint.hills[1]]]} />
    </div>
  )
}

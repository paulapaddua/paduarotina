import type { ISODate, Month } from './schema'

export const TZ = 'America/Cuiaba'
export const YEAR = 2027
const isoFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Data de hoje em Cuiabá, independente do fuso do aparelho. */
export const today = (now = new Date()): ISODate => isoFmt.format(now)
export const nowTime = (now = new Date()) => timeFmt.format(now)

// Datas são texto AAAA-MM-DD; a aritmética usa UTC para nunca sofrer com fuso.
const parse = (d: ISODate) => new Date(d + 'T00:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (d: ISODate, n: number) => { const x = parse(d); x.setUTCDate(x.getUTCDate() + n); return iso(x) }
export const diffDays = (a: ISODate, b: ISODate) => Math.round((+parse(b) - +parse(a)) / 864e5)
export const weekday = (d: ISODate) => parse(d).getUTCDay()
export const monthOf = (d: ISODate): Month => d.slice(0, 7)
export const addMonth = (m: Month, n: number): Month => {
  const [y, mo] = m.split('-').map(Number)
  return iso(new Date(Date.UTC(y, mo - 1 + n, 1))).slice(0, 7)
}
export const daysInMonth = (m: Month) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate() }
/** Mesmo dia em outro mês; se o dia não existir, usa o último do mês. */
export const dayInMonth = (m: Month, day: number): ISODate => `${m}-${String(Math.min(day, daysInMonth(m))).padStart(2, '0')}`
export const addMonths = (d: ISODate, n: number) => dayInMonth(addMonth(monthOf(d), n), +d.slice(8))
export const monthStart = (m: Month): ISODate => m + '-01'
export const monthEnd = (m: Month): ISODate => dayInMonth(m, 31)
export const weekStart = (d: ISODate) => addDays(d, -((weekday(d) + 6) % 7)) // semana começa na segunda
export const range = (from: ISODate, to: ISODate) => {
  const out: ISODate[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}
export const yearMonths = (y: number) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`)

export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const fmtDate = (d?: ISODate | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '')
export const fmtLong = (d: ISODate) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(parse(d))
export const fmtMonth = (m: Month) => `${MONTHS[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`
export const shortMonth = (m: Month) => MONTHS[+m.slice(5, 7) - 1].slice(0, 3)
export const minutesOf = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5)
export const timeOf = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const num = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
export const fmtMoney = (v: number) => brl.format(v === 0 ? 0 : v)
export const fmtNum = (v: number) => num.format(v)
export const fmtHours = (min: number) => `${num.format(min / 60)} h`
/** Aceita "1.234,56", "1234,56" e "1234.56". */
export const parseNum = (s: string): number => {
  const t = s.replace(/[R$\s]/g, '')
  if (!t) return NaN
  if (t.includes(',')) return Number(t.replace(/\./g, '').replace(',', '.'))
  return Number(/^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t)
}

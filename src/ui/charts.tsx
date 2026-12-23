import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Button, Card, CardTitle } from './base'

const COLORS = ['var(--serie-1)', 'var(--serie-2)'] // pares validados para daltonismo nos dois temas
export interface Series { key: string; name: string }
type Row = { label: string } & Record<string, string | number | null>
interface Props { title: string; data: Row[]; series: Series[]; fmt: (n: number) => string; line?: boolean; empty: ReactNode; max?: number; axis?: (n: number) => string; flat?: boolean }

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Gráfico com dica ao passar o mouse, legenda e alternativa em tabela. */
export function ChartCard({ title, data, series, fmt, line, empty, max, axis = (n) => compact.format(n), flat }: Props) {
  const [table, setTable] = useState(false)
  const has = data.some((r) => series.some((s) => r[s.key] != null && (line || r[s.key] !== 0)))
  const common = (
    <>
      <CartesianGrid vertical={false} stroke="var(--color-linha)" />
      <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--color-linha-forte)' }} tick={{ fill: 'var(--color-suave)', fontSize: 12 }} interval="preserveStartEnd" />
      <YAxis tickLine={false} axisLine={false} width={48} allowDecimals={fmt !== String} tick={{ fill: 'var(--color-suave)', fontSize: 12 }} tickFormatter={axis} domain={max ? [0, max] : undefined} />
      <Tooltip cursor={line ? { stroke: 'var(--color-apagado)' } : { fill: 'var(--color-ceu)', opacity: 0.6 }} isAnimationActive={false}
        content={({ active, payload, label }) => active && payload?.length ? (
          <div className="rounded-xl border border-linha bg-papel px-3 py-2 text-sm shadow-md shadow-tinta/10">
            <p className="font-medium text-tinta">{label}</p>
            {payload.map((p) => <p key={String(p.dataKey)} className="flex items-center gap-2 text-texto"><span className="size-2.5 rounded-full" style={{ background: p.color }} />{p.name}: <strong className="tabular-nums">{fmt(Number(p.value))}</strong></p>)}
          </div>) : null} />
    </>
  )
  const body = !has ? <p className="rounded-xl bg-ceu/60 px-4 py-10 text-center">{empty}</p> : table ? (
    <div className="max-h-64 overflow-auto"><table className="w-full text-sm tabular-nums">
      <thead><tr className="text-left text-suave"><th className="py-1.5 font-medium">Período</th>{series.map((s) => <th key={s.key} className="py-1.5 text-right font-medium">{s.name}</th>)}</tr></thead>
      <tbody>{data.map((r) => <tr key={r.label} className="border-t border-linha"><td className="py-1.5">{r.label}</td>{series.map((s) => <td key={s.key} className="py-1.5 text-right text-tinta">{r[s.key] == null ? 'sem dados' : fmt(Number(r[s.key]))}</td>)}</tr>)}</tbody>
    </table></div>
  ) : (
    <>
      {series.length > 1 && <ul className="mb-2 flex flex-wrap gap-4 text-sm">{series.map((s, i) => <li key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: COLORS[i] }} />{s.name}</li>)}</ul>}
      <div className="h-56"><ResponsiveContainer width="100%" height="100%">
        {line
          ? <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>{common}{!max && <ReferenceLine y={0} stroke="var(--color-linha-forte)" />}{series.map((s, i) => <Line key={s.key} dataKey={s.key} name={s.name} stroke={COLORS[i]} strokeWidth={2} dot={{ r: 4, fill: COLORS[i], stroke: 'var(--color-papel)', strokeWidth: 2 }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />)}</LineChart>
          : <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>{common}{series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={COLORS[i]} radius={[7, 7, 0, 0]} maxBarSize={28} isAnimationActive={false} />)}</BarChart>}
      </ResponsiveContainer></div>
    </>
  )
  const inner = <><CardTitle action={has && <Button kind="ghost" className="!min-h-9 !px-2.5 text-sm" onClick={() => setTable(!table)}>{table ? 'Ver gráfico' : 'Ver tabela'}</Button>}>{title}</CardTitle>{body}</>
  return flat ? <div>{inner}</div> : <Card>{inner}</Card>
}
/** Barras horizontais de uma cor só, para comparar categorias com rótulo direto. */
export function HBars({ rows, fmt }: { rows: { label: string; value: number }[]; fmt: (n: number) => string }) {
  const top = Math.max(...rows.map((r) => r.value), 1)
  return (
    <ul className="space-y-3">{rows.map((r) => (
      <li key={r.label}><div className="mb-1 flex justify-between gap-3 text-[15px]"><span className="min-w-0 break-words">{r.label}</span><span className="shrink-0 font-medium text-tinta tabular-nums">{fmt(r.value)}</span></div>
        <div className="h-3 rounded-full bg-azul" style={{ width: `${Math.max(1, (r.value / top) * 100)}%` }} /></li>))}</ul>
  )
}

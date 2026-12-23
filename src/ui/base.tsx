import { Loader2, MoreVertical, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { create } from 'zustand'
import { nowTime, today } from '@/lib/date'
import { AreaBackdrop } from './scene'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type BtnKind = 'primary' | 'soft' | 'ghost' | 'danger'
const btn: Record<BtnKind, string> = {
  primary: 'bg-acao text-sobre-acao hover:bg-acao-forte',
  soft: 'bg-ceu text-tinta hover:bg-ceu-forte',
  ghost: 'text-tinta hover:bg-ceu',
  danger: 'bg-erro-forte text-white hover:bg-[#8d2e2e]',
}
export function Button({ kind = 'primary', busy, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; busy?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} className={cx('inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 py-2 text-[15px] font-semibold transition-colors disabled:opacity-60', btn[kind], className)}>
      {busy && <Loader2 size={16} className="animate-spin" />}{children}
    </button>
  )
}
export function IconButton({ label, className, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={cx('inline-flex size-10 shrink-0 items-center justify-center rounded-full text-suave transition-colors hover:bg-ceu hover:text-tinta disabled:opacity-40', className)}>{children}</button>
}
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx('cartao min-w-0 p-5 sm:p-6', className)}>{children}</section>
}
export function CardTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="min-w-0 flex-1 basis-44 text-xl leading-tight sm:text-[22px]">{children}</h2>{action}</div>
}
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  const { pathname } = useLocation()
  return (
    <header className="relative isolate mb-6 flex min-h-52 flex-col justify-between gap-5 overflow-hidden rounded-[28px] p-5 sm:min-h-60 sm:p-8">
      <AreaBackdrop path={pathname} />
      <div className="max-w-[78%] sm:max-w-[66%]"><h1 className="text-[32px] leading-[1.1] sm:text-5xl">{title}</h1>{sub && <p className="mt-2 max-w-[56vw] text-tinta sm:max-w-[46ch] sm:text-lg">{sub}</p>}</div>
      <div className="flex flex-wrap gap-2 [&>.bg-ceu]:bg-papel">{children}</div>
    </header>
  )
}
/** Bloco colorido para um número de destaque. */
const TILE = { azul: 'bg-ceu-forte', sol: 'bg-bloco-sol', mar: 'bg-mar-forte', marinho: 'bg-marinho escuro', branco: 'cartao' }
export type TileTone = keyof typeof TILE
export function Tile({ tone, icon, className, children }: { tone: TileTone; icon?: ReactNode; className?: string; children: ReactNode }) {
  return <div className={cx('relative min-w-0 rounded-2xl p-5', tone !== 'branco' && 'bloco', TILE[tone], className)}>{icon && <span aria-hidden className={cx('selo mb-4 flex size-10 items-center justify-center rounded-full text-tinta', tone === 'branco' ? 'bg-ceu' : 'tinta-fixa bg-white/60')}>{icon}</span>}{children}</div>
}
/** Progresso em anel, com o percentual no centro. */
export function Ring({ value, label, size = 64, dark }: { value: number; label: string; size?: number; dark?: boolean }) {
  const r = 42, len = 2 * Math.PI * r
  return (
    <span role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90"><circle cx="50" cy="50" r={r} fill="none" strokeWidth="11" stroke={dark ? '#ffffff2e' : 'var(--trilho)'} />{value > 0 && <circle cx="50" cy="50" r={r} fill="none" strokeWidth="11" strokeLinecap="round" stroke={dark ? 'var(--luz)' : value >= 100 ? 'var(--color-ciano)' : 'var(--color-azul)'} strokeDasharray={`${(len * Math.min(100, value)) / 100} ${len}`} />}</svg>
      <span className={cx('relative font-semibold tabular-nums', dark ? 'text-white' : 'text-tinta')} style={{ fontSize: Math.max(13, size * 0.23) }}>{value}%</span>
    </span>
  )
}
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden rounded-2xl bg-manteiga px-5 pt-8 pb-9 text-center">
      <span aria-hidden className="absolute -bottom-24 left-1/2 -z-10 size-48 -translate-x-1/2 rounded-full bg-manteiga-forte/50 shadow-[0_0_0_28px_var(--halo-vazio)]" />
      <p className="font-display text-xl text-tinta">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-[48ch]">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}
export function Progress({ value, label, thin }: { value: number; label: string; thin?: boolean }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className={cx('w-full overflow-hidden rounded-full bg-ceu', thin ? 'h-2' : 'h-3')}>
      <div className="h-full rounded-full bg-azul transition-[width] duration-500" style={{ width: `${value}%` }} />
    </div>
  )
}
export function Badge({ tone = 'azul', children }: { tone?: 'azul' | 'amarelo' | 'ciano' | 'neutro' | 'erro'; children: ReactNode }) {
  const t = { azul: 'bg-ceu text-tinta', amarelo: 'bg-selo text-selo-texto', ciano: 'bg-mar text-ciano-forte', neutro: 'bg-neutro text-suave', erro: 'bg-erro-claro text-erro' }
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium', t[tone])}>{children}</span>
}
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return <div className="min-w-0"><p className="text-sm text-suave">{label}</p><p className="text-[26px] leading-tight font-semibold break-words text-tinta tabular-nums">{value}</p>{hint && <p className="mt-0.5 text-sm text-suave">{hint}</p>}</div>
}
export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="mb-6 flex max-w-full gap-1 overflow-x-auto rounded-full bg-ceu p-1.5 sm:w-fit">
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={cx('min-h-10 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-colors', v === value ? 'bg-acao text-sobre-acao' : 'text-suave-forte hover:bg-papel/70 hover:text-tinta')}>{l}</button>)}
    </div>
  )
}
export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="campo !w-auto max-w-full">{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
}
export function Check({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} aria-label={label} className="caixa disabled:opacity-40" />
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => { const d = ref.current; if (open && d && !d.open) d.showModal() }, [open])
  if (!open) return null
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose() } }}
      className={cx('m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl bg-papel p-0 text-texto', wide ? 'max-w-3xl' : 'max-w-lg')}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-linha bg-papel py-3 pr-3 pl-5"><h2 id={id} className="text-xl break-words min-w-0">{title}</h2><IconButton label="Fechar" onClick={onClose}><X size={20} /></IconButton></div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

interface Ask { title: string; text: string; ok: string; danger: boolean; done: (v: boolean) => void }
const useAsk = create<{ ask: Ask | null }>(() => ({ ask: null }))
export const confirmAsk = (title: string, text: string, ok = 'Excluir', danger = true) =>
  new Promise<boolean>((done) => useAsk.setState({ ask: { title, text, ok, danger, done } }))
export function ConfirmHost() {
  const ask = useAsk((s) => s.ask)
  const end = (v: boolean) => { ask?.done(v); useAsk.setState({ ask: null }) }
  return (
    <Modal open={!!ask} onClose={() => end(false)} title={ask?.title ?? ''}>
      <p>{ask?.text}</p>
      <div className="mt-5 flex justify-end gap-2"><Button kind="ghost" onClick={() => end(false)}>Cancelar</Button><Button kind={ask?.danger ? 'danger' : 'primary'} onClick={() => end(true)}>{ask?.ok}</Button></div>
    </Modal>
  )
}

export type MenuItem = { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean } | false
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const list = items.filter((i) => i !== false)
  useEffect(() => {
    if (!pos) return
    const close = (e: Event) => { if (e.type === 'scroll' || !ref.current?.contains(e.target as Node)) setPos(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setPos(null) } }
    document.addEventListener('pointerdown', close); document.addEventListener('scroll', close, true); document.addEventListener('keydown', esc)
    ref.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true })
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('scroll', close, true); document.removeEventListener('keydown', esc) }
  }, [pos])
  return (
    <div ref={ref} className="shrink-0">
      <IconButton label={label} aria-haspopup="menu" aria-expanded={!!pos} onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect(), h = list.length * 44 + 12
        setPos(pos ? null : { top: r.bottom + h > innerHeight ? Math.max(8, r.top - h) : r.bottom + 4, right: Math.max(8, document.documentElement.clientWidth - r.right) })
      }}><MoreVertical size={18} /></IconButton>
      {pos && <div role="menu" style={pos} className="fixed z-50 min-w-48 rounded-xl border border-linha bg-papel p-1.5 shadow-lg shadow-tinta/10">
        {list.map((i) => <button key={i.label} role="menuitem" type="button" onClick={() => { setPos(null); i.onClick() }} className={cx('flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[15px] hover:bg-ceu', i.danger ? 'text-erro' : 'text-tinta')}>{i.icon}{i.label}</button>)}
      </div>}
    </div>
  )
}

/** Relógio de Cuiabá; atualiza a tela sozinho, inclusive na virada do dia. */
export function useNow() {
  const [now, set] = useState(() => ({ day: today(), time: nowTime() }))
  useEffect(() => {
    const t = setInterval(() => set((p) => { const n = { day: today(), time: nowTime() }; return n.day === p.day && n.time === p.time ? p : n }), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}
export function useToday() {
  const [d, set] = useState(() => today())
  useEffect(() => { const t = setInterval(() => set(today()), 15_000); return () => clearInterval(t) }, [])
  return d
}

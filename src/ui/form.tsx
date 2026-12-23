import { Star } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { WEEKDAYS, parseNum } from '@/lib/date'
import type { Scope } from '@/lib/schema'
import { insert, useData } from '@/lib/store'
import { Button, Modal, cx } from './base'

export type Values = Record<string, unknown>
export interface Field {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'money' | 'date' | 'month' | 'time' | 'url' | 'select' | 'checkbox' | 'weekdays' | 'category' | 'rating'
  required?: boolean
  options?: [string, string][]
  scope?: Scope
  min?: number
  max?: number
  integer?: boolean
  hint?: string
  half?: boolean
  show?: (v: Values) => boolean
}

const str = (v: unknown) => (v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v))
const isNum = (f: Field) => f.type === 'number' || f.type === 'money'

function initial(fields: Field[], v: Values): Values {
  return Object.fromEntries(fields.map((f) => [f.name, f.type === 'checkbox' ? !!v[f.name] : f.type === 'weekdays' ? (v[f.name] ?? []) : f.type === 'rating' ? (v[f.name] ?? null) : str(v[f.name])]))
}
/** Converte o texto digitado nos tipos do banco e valida. */
export function readForm(fields: Field[], v: Values) {
  const out: Values = {}, errors: Record<string, string> = {}
  for (const f of fields) {
    if (f.show && !f.show(v)) { continue }
    const raw = v[f.name]
    if (typeof raw !== 'string') {
      out[f.name] = raw
      if (f.type === 'weekdays' && f.required && !(raw as number[]).length) errors[f.name] = 'Escolha pelo menos um dia.'
      continue
    }
    const s = raw.trim()
    if (!s) { out[f.name] = null; if (f.required) errors[f.name] = 'Preencha este campo.'; continue }
    if (isNum(f)) {
      const n = parseNum(s)
      if (!Number.isFinite(n)) errors[f.name] = 'Digite um número válido.'
      else if (f.integer && !Number.isInteger(n)) errors[f.name] = 'Use um número inteiro.'
      else if (f.min != null && n < f.min) errors[f.name] = f.min === 0.01 ? 'O valor deve ser maior que zero.' : `O mínimo é ${str(f.min)}.`
      else if (n > (f.max ?? 99_999_999_999)) errors[f.name] = f.max != null ? `O máximo é ${str(f.max)}.` : 'Valor muito alto.'
      out[f.name] = f.type === 'money' ? Math.round(n * 100) / 100 : n
    } else if (f.type === 'url') {
      const u = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s
      try { if (!/^https?:$/.test(new URL(u).protocol)) throw 0; out[f.name] = u } catch { errors[f.name] = 'Digite um link válido, como https://exemplo.com.' }
    } else out[f.name] = s
  }
  return { out, errors }
}

function CategoryField({ f, id, value, onChange }: { f: Field; id: string; value: string; onChange: (v: string) => void }) {
  const cats = useData().categories.filter((c) => c.scope === f.scope)
  const [adding, setAdding] = useState(false), [name, setName] = useState(''), [busy, setBusy] = useState(false)
  const add = async () => {
    const n = name.trim(); if (!n) return
    const same = cats.find((c) => c.name.toLowerCase() === n.toLowerCase())
    setBusy(true)
    try { onChange(same ? same.id : (await insert('categories', { scope: f.scope!, name: n })).id); setAdding(false); setName('') } catch { /* aviso já exibido */ } finally { setBusy(false) }
  }
  if (adding) return (
    <div className="flex gap-2">
      <input autoFocus id={id} className="campo" placeholder="Nome da categoria" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void add() } }} />
      <Button kind="soft" busy={busy} onClick={add}>Criar</Button><Button kind="ghost" className="!px-2" onClick={() => setAdding(false)}>Voltar</Button>
    </div>
  )
  return (
    <div className="flex gap-2">
      <select id={id} className="campo" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Sem categoria</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <Button kind="soft" onClick={() => setAdding(true)}>Nova</Button>
    </div>
  )
}

function Input({ f, id, v, set, error }: { f: Field; id: string; v: unknown; set: (x: unknown) => void; error?: string }) {
  const p = { id, className: 'campo', 'aria-invalid': !!error, 'aria-describedby': error || f.hint ? id + '-d' : undefined }
  switch (f.type) {
    case 'textarea': return <textarea {...p} rows={3} value={v as string} onChange={(e) => set(e.target.value)} />
    case 'select': return <select {...p} value={v as string} onChange={(e) => set(e.target.value)}>{!f.required && <option value="">Nenhum</option>}{f.required && !v && <option value="">Escolha</option>}{f.options!.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
    case 'category': return <CategoryField f={f} id={id} value={v as string} onChange={set} />
    case 'weekdays': return (
      <div id={id} role="group" aria-label={f.label} className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5, 6, 0].map((d) => { const on = (v as number[]).includes(d); return <button key={d} type="button" aria-pressed={on} onClick={() => set(on ? (v as number[]).filter((x) => x !== d) : [...(v as number[]), d].sort())} className={cx('min-h-10 rounded-xl px-3 text-sm font-medium', on ? 'bg-tinta text-white' : 'bg-ceu text-tinta')}>{WEEKDAYS[d]}</button> })}
      </div>)
    case 'rating': return (
      <div id={id} role="group" aria-label={f.label} className="flex">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n} de 5`} aria-pressed={v === n} onClick={() => set(v === n ? null : n)} className="p-1.5"><Star size={24} className={(v as number) >= n ? 'fill-manteiga-forte text-[#a87f00]' : 'text-[#a9b5c1]'} /></button>)}
      </div>)
    case 'number': case 'money': return (
      <div className="relative">{f.type === 'money' && <span className="absolute top-1/2 left-3 -translate-y-1/2 text-suave">R$</span>}
        <input {...p} className={cx('campo', f.type === 'money' && '!pl-10')} inputMode="decimal" placeholder={f.type === 'money' ? '0,00' : ''} value={v as string} onChange={(e) => set(e.target.value)} /></div>)
    default: return <input {...p} type={f.type === 'date' || f.type === 'time' || f.type === 'month' ? f.type : 'text'} inputMode={f.type === 'url' ? 'url' : undefined} min={f.type === 'date' ? '1900-01-01' : undefined} max={f.type === 'date' ? '2999-12-31' : undefined} maxLength={f.type && f.type !== 'text' ? undefined : 200} value={v as string} onChange={(e) => set(e.target.value)} />
  }
}

interface FormProps<T> {
  fields: Field[]
  values: Partial<T> & object
  onSubmit: (v: T) => Promise<unknown>
  /** Regras entre campos: devolve { campo: mensagem }. */
  validate?: (v: T) => Record<string, string | false | undefined | null>
  submit?: string
  onCancel?: () => void
  children?: ReactNode
}
export function Form<T>({ fields, values, onSubmit, validate, submit = 'Salvar', onCancel, children }: FormProps<T>) {
  const uid = useId()
  const [v, setV] = useState(() => initial(fields, values as Values))
  const [errors, setErrors] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false)
  const send = async (e: FormEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (busy) return
    const r = readForm(fields, v)
    if (validate) for (const [k, m] of Object.entries(validate(r.out as T))) if (m && !r.errors[k]) r.errors[k] = m
    setErrors(r.errors)
    const first = fields.find((f) => r.errors[f.name])
    if (first) { document.getElementById(`${uid}-${first.name}`)?.focus(); return }
    setBusy(true)
    try { await onSubmit(r.out as T) } catch { /* o aviso de erro já foi exibido e os dados continuam no formulário */ } finally { setBusy(false) }
  }
  return (
    <form onSubmit={send} noValidate className="grid grid-cols-2 gap-x-3 gap-y-4">
      {fields.map((f) => {
        if (f.show && !f.show(v)) return null
        const id = `${uid}-${f.name}`, error = errors[f.name], set = (x: unknown) => setV((p) => ({ ...p, [f.name]: x }))
        const note = (error || f.hint) && <p id={id + '-d'} className={cx('mt-1 text-sm', error ? 'text-erro' : 'text-suave')}>{error || f.hint}</p>
        if (f.type === 'checkbox') return <div key={f.name} className="col-span-2"><label className="flex items-center gap-2.5 text-tinta"><input id={id} type="checkbox" className="size-5 accent-[#0f7f93]" checked={v[f.name] as boolean} onChange={(e) => set(e.target.checked)} />{f.label}</label>{note}</div>
        return (
          <div key={f.name} className={f.half ? 'col-span-2 min-[360px]:col-span-1' : 'col-span-2'}>
            <label htmlFor={id} className="mb-1 block text-sm font-medium text-tinta">{f.label}{!f.required && !['weekdays', 'rating', 'category', 'select'].includes(f.type ?? '') && <span className="font-normal text-suave"> (opcional)</span>}</label>
            <Input f={f} id={id} v={v[f.name]} set={set} error={error} />{note}
          </div>
        )
      })}
      {children && <div className="col-span-2">{children}</div>}
      <div className="col-span-2 flex justify-end gap-2">{onCancel && <Button kind="ghost" onClick={onCancel}>Cancelar</Button>}<Button type="submit" busy={busy}>{submit}</Button></div>
    </form>
  )
}
export function FormModal<T>({ title, onClose, ...p }: FormProps<T> & { title: string; onClose: () => void }) {
  return <Modal open onClose={onClose} title={title}><Form {...p} onCancel={onClose} onSubmit={async (v) => { await p.onSubmit(v); onClose() }} /></Modal>
}
export const opts = (o: Record<string, string>) => Object.entries(o) as [string, string][]
export const PRIORITY = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

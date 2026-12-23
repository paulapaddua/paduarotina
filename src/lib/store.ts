import { create } from 'zustand'
import type { Backend } from './backend'
import { RELATIONS, emptyData, type Data, type Insert, type TableName, type Tables } from './schema'

interface Toast { id: number; text: string; kind: 'ok' | 'erro' }
interface State {
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string
  data: Data
  toasts: Toast[]
}
export const useStore = create<State>(() => ({ status: 'idle', error: '', data: emptyData(), toasts: [] }))
export const useData = () => useStore((s) => s.data)

let backend: Backend | null = null
let writes = 0 // gravações em andamento
let version = 0 // muda a cada gravação, para descartar recargas desatualizadas
let lastLoad = 0
export const getBackend = () => { if (!backend) throw new Error('Sessão não iniciada.'); return backend }

export function errorText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e)
  if (/fetch|network/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
  if (/quota/i.test(m)) return 'O armazenamento do navegador está cheio. Faça um backup e libere espaço.'
  if (/duplicate key/i.test(m)) return 'Já existe um registro igual a este.'
  if (/schema cache|does not exist/i.test(m)) return 'O banco ainda não foi preparado. Execute o arquivo supabase/migrations/0001_inicial.sql no Supabase.'
  return m
}
let toastId = 0
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const id = ++toastId
  useStore.setState((s) => ({ toasts: [...s.toasts, { id, text, kind }] }))
  setTimeout(() => useStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === 'ok' ? 3000 : 7000)
}

export async function connect(b: Backend) {
  backend = b
  useStore.setState({ status: 'loading', error: '', data: emptyData() })
  await reload()
}
export function disconnect() { backend = null; useStore.setState({ status: 'idle', data: emptyData() }) }

export async function reload(silent = false) {
  const b = backend
  if (!b) return
  const v = version
  try {
    const data = await b.loadAll()
    if (backend !== b || (silent && (v !== version || writes))) return
    lastLoad = Date.now()
    useStore.setState({ data, status: 'ready' })
  } catch (e) {
    if (backend === b && !silent) useStore.setState({ status: 'error', error: errorText(e) })
  }
}
/** Ao voltar para o app, busca o que mudou em outro aparelho. */
export const refreshIfStale = () => { if (backend && !writes && Date.now() - lastLoad > 60_000) void reload(true) }

async function write<T>(f: (b: Backend) => Promise<T>): Promise<T> {
  writes++; version++
  try { return await f(getBackend()) } catch (e) { toast(errorText(e), 'erro'); throw e } finally { writes-- }
}
type AnyRow = Record<string, unknown> & { id: string }
const setTable = (t: TableName, f: (rows: AnyRow[]) => AnyRow[]) =>
  useStore.setState((s) => ({ data: { ...s.data, [t]: f(s.data[t] as unknown as AnyRow[]) } as Data }))

export async function insertMany<K extends TableName>(t: K, rows: Insert<K>[]): Promise<Tables[K][]> {
  if (!rows.length) return []
  const base = Date.now()
  // Milissegundos crescentes preservam a ordem de criação dentro do lote.
  const full = rows.map((r, i) => ({ ...r, id: r.id ?? crypto.randomUUID(), created_at: new Date(base + i).toISOString() })) as unknown as AnyRow[]
  await write((b) => b.upsert(t, full))
  setTable(t, (x) => [...x, ...full])
  return full as unknown as Tables[K][]
}
export const insert = async <K extends TableName>(t: K, row: Insert<K>) => (await insertMany(t, [row]))[0]

/** Atualiza na hora e desfaz se a gravação falhar. */
export async function update<K extends TableName>(t: K, id: string, patch: Partial<Tables[K]>) {
  const old = (useStore.getState().data[t] as unknown as AnyRow[]).find((r) => r.id === id)
  if (!old) return
  setTable(t, (x) => x.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  try { await write((b) => b.update(t, id, patch)) } catch (e) {
    const back = Object.fromEntries(Object.keys(patch).map((k) => [k, old[k]]))
    setTable(t, (x) => x.map((r) => (r.id === id ? { ...r, ...back } : r)))
    throw e
  }
}

/** Calcula o que mais é afetado por uma exclusão. */
export function planRemoval(data: Data, t: TableName, ids: string[]) {
  const del = new Map<TableName, Set<string>>(), nul: { table: TableName; id: string; column: string }[] = []
  const visit = (table: TableName, list: string[]) => {
    const set = del.get(table) ?? new Set<string>(); del.set(table, set)
    const fresh = new Set(list.filter((i) => !set.has(i))); fresh.forEach((i) => set.add(i))
    if (!fresh.size) return
    for (const r of RELATIONS.filter((x) => x.parent === table)) {
      const hits = (data[r.child] as unknown as AnyRow[]).filter((c) => fresh.has(c[r.column] as string))
      if (r.onDelete === 'cascade') visit(r.child, hits.map((h) => h.id))
      else nul.push(...hits.map((h) => ({ table: r.child, id: h.id, column: r.column })))
    }
    const atts = data.attachments.filter((a) => fresh.has(a.entity_id))
    if (atts.length) visit('attachments', atts.map((a) => a.id))
  }
  visit(t, ids)
  return { del, nul: nul.filter((n) => !del.get(n.table)?.has(n.id)) }
}
export async function remove(t: TableName, ids: string | string[]) {
  const list = [ids].flat()
  if (!list.length) return
  const data = useStore.getState().data
  const { del, nul } = planRemoval(data, t, list)
  const files = data.attachments.filter((a) => del.get('attachments')?.has(a.id)).map((a) => a.path)
  await write(async (b) => {
    if (b.manualCascade) {
      for (const n of nul) await b.update(n.table, n.id, { [n.column]: null })
      for (const [table, set] of [...del].reverse()) await b.remove(table, [...set])
    } else {
      await b.remove(t, list)
      const atts = [...(del.get('attachments') ?? [])]
      if (atts.length && t !== 'attachments') await b.remove('attachments', atts)
    }
    if (files.length) await b.removeFiles(files)
  })
  for (const [table, set] of del) setTable(table, (x) => x.filter((r) => !set.has(r.id)))
  for (const n of nul) setTable(n.table, (x) => x.map((r) => (r.id === n.id ? { ...r, [n.column]: null } : r)))
}

export async function addFile(entity_type: 'diario' | 'curso', entity_id: string, file: File) {
  if (file.size > 10 * 1024 * 1024) { toast(`"${file.name}" tem mais de 10 MB e não foi anexado.`, 'erro'); return }
  const path = `${crypto.randomUUID()}.${(file.name.split('.').pop() ?? 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'bin'}`
  await write((b) => b.putFile(path, file))
  await insert('attachments', { entity_type, entity_id, path, name: file.name, mime: file.type || 'application/octet-stream', size: file.size })
}

/** Ação de interface: falhas de gravação já viram aviso, então não precisam subir. */
export const act = (f: () => Promise<unknown>) => { f().catch(() => {}) }

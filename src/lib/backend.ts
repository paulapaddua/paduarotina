import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { openDB, type IDBPDatabase } from 'idb'
import { COLUMNS, TABLES, emptyData, type Data, type TableName } from './schema'

type Row = Record<string, unknown> & { id: string }
export interface Backend {
  loadAll(): Promise<Data>
  upsert(table: TableName, rows: Row[]): Promise<void>
  update(table: TableName, id: string, patch: object): Promise<void>
  /** Remove linhas. No Supabase as relações são tratadas pelo próprio banco. */
  remove(table: TableName, ids: string[]): Promise<void>
  /** true quando o app precisa propagar as exclusões às tabelas filhas. */
  manualCascade: boolean
  putFile(path: string, blob: Blob): Promise<void>
  getFile(path: string): Promise<Blob>
  removeFiles(paths: string[]): Promise<void>
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
// O modo "e2e" sempre usa o banco local, para os testes nunca tocarem nos dados reais.
export const supabase: SupabaseClient | null = url && key && import.meta.env.MODE !== 'e2e'
  ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

export function supabaseBackend(sb: SupabaseClient, userId: string): Backend {
  const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r }
  const full = (p: string) => `${userId}/${p}`
  return {
    manualCascade: false,
    async loadAll() {
      const data = emptyData() as Record<TableName, unknown[]>
      await Promise.all(TABLES.map(async (t) => {
        // A API devolve no máximo 1000 linhas por vez.
        for (let from = 0; ; from += 1000) {
          const { data: rows } = check(await sb.from(t).select(COLUMNS[t].join(',')).order('created_at').order('id').range(from, from + 999))
          data[t].push(...(rows ?? []))
          if ((rows?.length ?? 0) < 1000) break
        }
      }))
      return data as unknown as Data
    },
    async upsert(t, rows) { for (const c of chunks(rows, 500)) check(await sb.from(t).upsert(c)) },
    async update(t, id, patch) {
      const { data } = check(await sb.from(t).update(patch).eq('id', id).select('id'))
      if (!data?.length) throw new Error('Este registro não existe mais. Atualize a página.')
    },
    async remove(t, ids) { for (const c of chunks(ids, 100)) check(await sb.from(t).delete().in('id', c)) },
    async putFile(p, blob) { check(await sb.storage.from('anexos').upload(full(p), blob, { upsert: true, contentType: blob.type })) },
    async getFile(p) { const r = check(await sb.storage.from('anexos').download(full(p))); return r.data as Blob },
    async removeFiles(ps) { for (const c of chunks(ps, 100)) check(await sb.storage.from('anexos').remove(c.map(full))) },
  }
}

export function localBackend(): Backend {
  void navigator.storage?.persist?.() // pede ao navegador para não descartar os dados
  const db: Promise<IDBPDatabase> = openDB('projeto-2027', 1, {
    upgrade(d) { for (const t of TABLES) d.createObjectStore(t, { keyPath: 'id' }); d.createObjectStore('_files') },
  })
  return {
    manualCascade: true,
    async loadAll() {
      const d = await db, data = emptyData() as Record<TableName, unknown[]>
      await Promise.all(TABLES.map(async (t) => { data[t] = (await d.getAll(t) as { created_at: string }[]).sort((a, b) => a.created_at.localeCompare(b.created_at)) }))
      return data as unknown as Data
    },
    async upsert(t, rows) { const tx = (await db).transaction(t, 'readwrite'); for (const r of rows) void tx.store.put(r); await tx.done },
    async update(t, id, patch) {
      const tx = (await db).transaction(t, 'readwrite'), old = await tx.store.get(id)
      if (!old) throw new Error('Este registro não existe mais. Atualize a página.')
      await tx.store.put({ ...old, ...patch }); await tx.done
    },
    async remove(t, ids) { const tx = (await db).transaction(t, 'readwrite'); for (const i of ids) void tx.store.delete(i); await tx.done },
    async putFile(p, blob) { await (await db).put('_files', blob, p) },
    async getFile(p) { const b = await (await db).get('_files', p); if (!b) throw new Error('Arquivo não encontrado.'); return b },
    async removeFiles(ps) { const d = await db; for (const p of ps) await d.delete('_files', p) },
  }
}

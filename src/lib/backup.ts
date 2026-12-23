import { getBackend, reload } from './store'
import { COLUMNS, TABLES, type Data, type TableName } from './schema'
import { today } from './date'

export interface Backup { app: 'projeto-2027'; version: 1; exported_at: string; data: Data; files: Record<string, string> }

const toDataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b) })
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export async function createBackup(): Promise<{ backup: Backup; missing: number }> {
  const data = await getBackend().loadAll()
  const files: Record<string, string> = {}
  let missing = 0
  for (const a of data.attachments) try { files[a.path] = await toDataUrl(await getBackend().getFile(a.path)) } catch { missing++ }
  return { backup: { app: 'projeto-2027', version: 1, exported_at: new Date().toISOString(), data, files }, missing }
}
export async function downloadBackup(prefix = 'projeto-2027-backup') {
  const { backup, missing } = await createBackup()
  download(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `${prefix}-${today()}.json`)
  return missing
}

/** Confere a estrutura e descarta colunas desconhecidas. Lança erro com mensagem clara. */
export function parseBackup(text: string): Backup {
  let raw: Backup
  try { raw = JSON.parse(text) } catch { throw new Error('O arquivo não é um JSON válido.') }
  if (raw?.app !== 'projeto-2027' || raw.version !== 1 || typeof raw.data !== 'object' || !raw.data) throw new Error('Este arquivo não é um backup do Projeto 2027.')
  const data = {} as Record<TableName, unknown[]>
  for (const t of TABLES) {
    const rows = (raw.data as Record<string, unknown>)[t] ?? []
    if (!Array.isArray(rows)) throw new Error(`Backup corrompido na tabela ${t}.`)
    data[t] = rows.map((r) => {
      if (!r || typeof r.id !== 'string') throw new Error(`Backup corrompido na tabela ${t}.`)
      return Object.fromEntries(COLUMNS[t].filter((c) => c in r).map((c) => [c, r[c]]))
    })
  }
  return { ...raw, data: data as unknown as Data, files: raw.files ?? {} }
}

/** Substitui todos os dados atuais pelos do backup. */
export async function restoreBackup(b: Backup) {
  const be = getBackend(), current = await be.loadAll()
  for (const [path, url] of Object.entries(b.files)) {
    if (!url.startsWith('data:')) continue
    await be.putFile(path, await (await fetch(url)).blob())
  }
  for (const t of [...TABLES].reverse()) await be.remove(t, current[t].map((r) => r.id))
  for (const t of TABLES) if (b.data[t].length) await be.upsert(t, b.data[t] as never)
  const keep = new Set(b.data.attachments.map((a) => a.path))
  await be.removeFiles(current.attachments.map((a) => a.path).filter((p) => !keep.has(p)))
  await reload()
}

export function toCSV(header: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    let s = typeof v === 'number' ? String(v).replace('.', ',') : v
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s // evita fórmulas ao abrir em planilhas
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
}

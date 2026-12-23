import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, it } from 'vitest'
import { COLUMNS, RELATIONS, TABLES } from '@/lib/schema'

// Roda a migração em um Postgres real embutido, com o mínimo do que o Supabase já traz pronto.
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
const db = new PGlite()
const as = async (id: string | null, sql: string) => {
  await db.exec(`reset role; select set_config('app.uid', '${id ?? ''}', false); set role ${id ? 'authenticated' : 'anon'}`)
  try { return (await db.query(sql)).rows as Record<string, unknown>[] } finally { await db.exec('reset role') }
}
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
    create table auth.users (id uuid primary key); insert into auth.users values ('${A}'), ('${B}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint);
    create table storage.objects (id serial primary key, bucket_id text, name text); alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated; grant all on storage.objects to authenticated; grant usage on all sequences in schema storage to authenticated`)
  await db.exec(readFileSync('supabase/migrations/0001_inicial.sql', 'utf8'))
}, 60_000)

it('tabelas e colunas do banco são as mesmas do app', async () => {
  const { rows } = await db.query<{ table_name: string; column_name: string }>(`select table_name, column_name from information_schema.columns where table_schema = 'public'`)
  const sql = Object.fromEntries([...Map.groupBy(rows, (r) => r.table_name)].map(([t, c]) => [t, c.map((x) => x.column_name).filter((x) => x !== 'user_id').sort()]))
  expect(sql).toEqual(Object.fromEntries(TABLES.map((t) => [t, [...COLUMNS[t]].sort()])))
})
it('relações e regras de exclusão são as mesmas do app', async () => {
  const { rows } = await db.query<{ child: string; parent: string; col: string; del: string }>(`select c.conrelid::regclass::text child, c.confrelid::regclass::text parent, a.attname col, c.confdeltype del from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] where c.contype = 'f' and c.connamespace = 'public'::regnamespace and a.attname <> 'user_id'`)
  const f = (x: string[]) => x.sort()
  expect(f(rows.map((r) => `${r.child}.${r.col}>${r.parent}:${r.del === 'c' ? 'cascade' : 'null'}`))).toEqual(f(RELATIONS.map((r) => `${r.child}.${r.column}>${r.parent}:${r.onDelete}`)))
})
it('toda tabela tem RLS ativo', async () => {
  const { rows } = await db.query<{ n: number }>(`select count(*)::int n from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity`)
  expect(rows[0].n).toBe(TABLES.length)
})
it('uma conta não lê, altera, apaga nem cria registros de outra', async () => {
  await as(A, `insert into journal_entries (date, content) values ('2027-01-01', 'segredo')`)
  expect(await as(A, 'select content from journal_entries')).toHaveLength(1)
  expect(await as(B, 'select content from journal_entries')).toHaveLength(0)
  expect(await as(B, `update journal_entries set content = 'x' returning id`)).toHaveLength(0)
  expect(await as(B, 'delete from journal_entries returning id')).toHaveLength(0)
  await expect(as(B, `insert into journal_entries (date, content, user_id) values ('2027-01-01', 'x', '${A}')`)).rejects.toThrow(/row-level security/)
  await expect(as(null, 'select * from journal_entries')).rejects.toThrow(/permission denied/)
})
it('anexos ficam restritos à pasta da própria conta', async () => {
  await as(A, `insert into storage.objects (bucket_id, name) values ('anexos', '${A}/foto.png')`)
  expect(await as(B, 'select * from storage.objects')).toHaveLength(0)
  await expect(as(B, `insert into storage.objects (bucket_id, name) values ('anexos', '${A}/x.png')`)).rejects.toThrow(/row-level security/)
})

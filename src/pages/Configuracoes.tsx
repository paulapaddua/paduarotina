import { Download, LogOut, Pencil, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/backend'
import { downloadBackup, parseBackup, restoreBackup } from '@/lib/backup'
import { fmtDate, today } from '@/lib/date'
import type { Category, Scope, Settings } from '@/lib/schema'
import { act, errorText, insert, reload, remove, toast, update, useData } from '@/lib/store'
import { setTheme, useTheme } from '@/lib/theme'
import { Button, Card, CardTitle, IconButton, PageHeader, Select, Tabs, confirmAsk } from '@/ui/base'
import { Form, FormModal } from '@/ui/form'

const SCOPES: Record<Scope, string> = { meta: 'Metas', tarefa: 'Tarefas', despesa: 'Despesas', receita: 'Receitas', estudo: 'Estudos' }
function Categories() {
  const d = useData(), [scope, setScope] = useState<Scope>('meta'), [form, setForm] = useState<{ c?: Category }>(), list = d.categories.filter((c) => c.scope === scope)
  const del = async (c: Category) => { const n = [d.goals, d.tasks, d.transactions, d.courses, d.study_sessions].reduce((a, t) => a + (t as { category_id: string | null }[]).filter((x) => x.category_id === c.id).length, 0), b = d.budgets.filter((x) => x.category_id === c.id).length; if (await confirmAsk(`Excluir ${c.name}?`, `${n ? `${n} registro(s) ficarão sem categoria.` : 'Nenhum registro usa esta categoria.'}${b ? ` ${b} limite(s) de orçamento serão apagados.` : ''}`)) act(() => remove('categories', c.id)) }
  return (
    <Card><CardTitle action={<div className="flex gap-2"><Select label="Tipo de categoria" value={scope} onChange={(v) => setScope(v as Scope)} options={Object.entries(SCOPES)} /><Button kind="soft" onClick={() => setForm({})}>Nova</Button></div>}>Categorias</CardTitle>
      <ul className="divide-y divide-linha">{list.map((c) => <li key={c.id} className="flex items-center"><span className="min-w-0 flex-1 break-words">{c.name}</span><IconButton label={`Editar ${c.name}`} onClick={() => setForm({ c })}><Pencil size={16} /></IconButton><IconButton label={`Excluir ${c.name}`} onClick={() => del(c)}><Trash2 size={16} /></IconButton></li>)}</ul>{!list.length && <p className="text-suave">Nenhuma categoria.</p>}
      {form && <FormModal<{ name: string }> title={form.c ? 'Editar categoria' : 'Nova categoria'} onClose={() => setForm(undefined)} values={form.c ?? {}} fields={[{ name: 'name', label: 'Nome', required: true }]} validate={(v) => ({ name: list.some((c) => c.id !== form.c?.id && c.name.toLowerCase() === v.name?.toLowerCase()) && 'Já existe uma categoria com este nome.' })} onSubmit={(v) => (form.c ? update('categories', form.c.id, v) : insert('categories', { scope, ...v }))} />}
    </Card>
  )
}
export default function Configuracoes() {
  const theme = useTheme((s) => s.mode)
  const s = useData().settings[0], file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(''), [email, setEmail] = useState(''), [perm, setPerm] = useState('Notification' in window ? Notification.permission : 'unsupported')
  useEffect(() => { supabase?.auth.getUser().then((r) => setEmail(r.data.user?.email ?? '')) }, [])
  const backup = async () => { setBusy('b'); try { const n = await downloadBackup(); toast(n ? `Backup baixado, mas ${n} anexo(s) não puderam ser incluídos.` : 'Backup baixado', n ? 'erro' : 'ok') } catch (e) { toast(errorText(e), 'erro') } finally { setBusy('') } }
  const restore = async (f?: File) => {
    if (file.current) file.current.value = ''
    if (!f) return
    let started = false
    try {
      const b = parseBackup(await f.text())
      if (!await confirmAsk('Substituir todos os dados?', `Os dados atuais serão trocados pelo backup de ${fmtDate(today(new Date(b.exported_at)))}. Antes disso, uma cópia de segurança do estado atual será baixada.`, 'Substituir')) return
      setBusy('r'); await downloadBackup('projeto-2027-antes-da-restauracao'); started = true
      await restoreBackup(b); toast('Backup restaurado')
    } catch (e) { toast(started ? `A restauração foi interrompida. Tente de novo ou use a cópia de segurança baixada. ${errorText(e)}` : errorText(e), 'erro'); if (started) void reload() } finally { setBusy('') }
  }
  const allow = async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === 'granted') toast('Notificações ativadas') }
  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card><CardTitle>Preferências</CardTitle><Form<Settings> values={s} fields={[{ name: 'display_name', label: 'Seu nome', required: true }, { name: 'reading_goal', label: 'Livros por ano', type: 'number', integer: true, required: true, min: 1, max: 1000, half: true }, { name: 'study_goal_hours', label: 'Horas de estudo por mês', type: 'number', required: true, min: 1, max: 744, half: true }]} onSubmit={async (v) => { await update('settings', s.id, v); toast('Preferências salvas') }} /></Card>
        <Card><CardTitle>Aparência</CardTitle><Tabs label="Tema" value={theme} onChange={setTheme} options={[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Automático']]} /><p className="text-suave">No automático, o app acompanha o tema do seu aparelho. A escolha vale só para este navegador.</p></Card>
        <Categories />
        <Card><CardTitle>Backup e restauração</CardTitle><p className="mb-4">O backup reúne todos os registros e anexos em um arquivo. Ele não é criptografado: guarde em um lugar seguro.</p><div className="flex flex-wrap gap-2"><Button busy={busy === 'b'} disabled={!!busy} onClick={backup}><Download size={18} />Baixar backup</Button><Button kind="soft" busy={busy === 'r'} disabled={!!busy} onClick={() => file.current?.click()}><Upload size={18} />Restaurar backup</Button><input ref={file} type="file" accept=".json,application/json" hidden data-testid="restaurar" onChange={(e) => restore(e.target.files?.[0])} /></div><p className="mt-3 text-sm text-suave">Para planilhas, exporte os lançamentos em CSV no Financeiro.</p></Card>
        <Card><CardTitle>Lembretes</CardTitle><p className="mb-4">Os lembretes funcionam enquanto o app está aberto, mesmo em outra aba. Com ele fechado, não há aviso.</p>{perm === 'granted' ? <p className="text-ciano">Notificações ativadas neste aparelho.</p> : perm === 'denied' ? <p>As notificações estão bloqueadas. Libere nas permissões do navegador. Os avisos dentro do app continuam.</p> : perm === 'unsupported' ? <p>Este navegador não oferece notificações. Os avisos dentro do app continuam.</p> : <Button kind="soft" onClick={allow}>Ativar notificações</Button>}</Card>
        <Card><CardTitle>Conta e privacidade</CardTitle>{supabase ? <><p className="mb-4 break-words">Conectado como {email}. O banco só libera seus registros para a sua conta.</p><Button kind="soft" onClick={() => supabase!.auth.signOut()}><LogOut size={18} />Sair</Button></> : <p>Modo local: os dados ficam somente neste navegador e não têm senha. Limpar os dados do navegador apaga tudo, então faça backups. Para ter login e usar em vários aparelhos, configure o Supabase seguindo o README e restaure seu backup na conta nova.</p>}</Card>
      </div>
    </>
  )
}

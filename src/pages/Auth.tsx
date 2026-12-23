import { useState, type FormEvent, type ReactNode } from 'react'
import { supabase } from '@/lib/backend'
import { errorText } from '@/lib/store'
import { Button } from '@/ui/base'
import { Landscape } from '@/ui/scene'

export function Welcome({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="p-3"><div className="relative isolate flex h-full min-h-80 flex-col overflow-hidden rounded-[28px] bg-cena px-6 py-8 sm:px-12 lg:py-16"><Landscape seed={0.6} className="max-lg:top-40" />
        <p className="font-display text-5xl text-tinta sm:text-7xl">Projeto 2027</p>
        <p className="mt-3 max-w-[36ch] text-tinta sm:text-lg">Um ano construído conscientemente: planejamento que vira execução, execução que vira consistência.</p>
      </div></div>
      <div className="flex items-start justify-center px-6 py-10 lg:items-center"><div className="w-full max-w-sm">{children}</div></div>
    </div>
  )
}
const translate = (e: unknown) => {
  const m = errorText(e)
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use a opção Entrar.'
  if (/rate limit|security purposes/i.test(m)) return 'Muitas tentativas. Aguarde um minuto e tente de novo.'
  if (/signups not allowed/i.test(m)) return 'A criação de novas contas está desativada.'
  if (/different from the old/i.test(m)) return 'A nova senha precisa ser diferente da anterior.'
  return m
}
export function Auth() {
  const [mode, setMode] = useState<'entrar' | 'criar' | 'recuperar'>('entrar')
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [msg, setMsg] = useState<{ t: string; bad?: boolean }>(), [busy, setBusy] = useState(false)
  const go = async (e: FormEvent) => {
    e.preventDefault(); setMsg(undefined)
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ t: 'Digite um e-mail válido.', bad: true })
    if (mode !== 'recuperar' && pw.length < 8) return setMsg({ t: 'A senha precisa ter pelo menos 8 caracteres.', bad: true })
    setBusy(true)
    try {
      const a = supabase!.auth, redirect = location.origin
      if (mode === 'entrar') { const r = await a.signInWithPassword({ email, password: pw }); if (r.error) throw r.error }
      if (mode === 'criar') { const r = await a.signUp({ email, password: pw, options: { emailRedirectTo: redirect } }); if (r.error) throw r.error; if (!r.data.session) setMsg({ t: 'Enviamos um link de confirmação para o seu e-mail. Abra-o neste navegador para entrar.' }) }
      if (mode === 'recuperar') { const r = await a.resetPasswordForEmail(email, { redirectTo: redirect }); if (r.error) throw r.error; setMsg({ t: 'Se houver uma conta com este e-mail, você vai receber um link para criar uma nova senha.' }) }
    } catch (x) { setMsg({ t: translate(x), bad: true }) } finally { setBusy(false) }
  }
  const link = (m: typeof mode, t: string) => mode !== m && <button type="button" onClick={() => { setMode(m); setMsg(undefined) }} className="min-h-10 text-ciano underline underline-offset-4">{t}</button>
  return (
    <Welcome><form onSubmit={go} noValidate className="space-y-4">
      <h1 className="text-3xl">{{ entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Recuperar senha' }[mode]}</h1>
      <label className="block text-sm font-medium text-tinta">E-mail<input className="campo mt-1" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} /></label>
      {mode !== 'recuperar' && <label className="block text-sm font-medium text-tinta">Senha<input className="campo mt-1" type="password" autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} /></label>}
      {msg && <p role="alert" className={msg.bad ? 'text-erro' : 'rounded-xl bg-manteiga px-4 py-3'}>{msg.t}</p>}
      <Button type="submit" busy={busy} className="w-full">{{ entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Enviar link' }[mode]}</Button>
      <div className="flex flex-wrap justify-between gap-x-4">{link('entrar', 'Já tenho conta')}{link('criar', 'Criar conta')}{link('recuperar', 'Esqueci a senha')}</div>
    </form></Welcome>
  )
}
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return setErr('A senha precisa ter pelo menos 8 caracteres.')
    setBusy(true)
    const { error } = await supabase!.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) setErr(translate(error)); else onDone()
  }
  return <Welcome><form onSubmit={go} className="space-y-4"><h1 className="text-3xl">Nova senha</h1><label className="block text-sm font-medium text-tinta">Senha<input className="campo mt-1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>{err && <p role="alert" className="text-erro">{err}</p>}<Button type="submit" busy={busy} className="w-full">Salvar senha</Button></form></Welcome>
}

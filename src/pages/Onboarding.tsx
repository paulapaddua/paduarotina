import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/backend'
import { runOnboarding } from '@/lib/seed'
import { Button } from '@/ui/base'
import { Welcome } from './Auth'

export function Onboarding() {
  const [name, setName] = useState(''), [goals, setGoals] = useState(true), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Digite como você quer ser chamada ou chamado.')
    setBusy(true)
    try { await runOnboarding(name.trim(), goals) } catch { setErr('Não foi possível concluir. Tente de novo.') } finally { setBusy(false) }
  }
  return (
    <Welcome><form onSubmit={go} noValidate className="space-y-5">
      <h1 className="text-3xl">Vamos preparar seu espaço</h1>
      <label className="block text-sm font-medium text-tinta">Seu nome<input className="campo mt-1" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />{err && <span role="alert" className="mt-1 block font-normal text-erro">{err}</span>}</label>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 size-5 accent-[#0f7f93]" checked={goals} onChange={(e) => setGoals(e.target.checked)} /><span><span className="font-medium text-tinta">Começar com 28 metas sugeridas</span><br /><span className="text-suave">Todas podem ser editadas ou excluídas.</span></span></label>
      {!supabase && <p className="rounded-xl bg-manteiga px-4 py-3">Modo local: os dados ficam só neste navegador, sem senha. Você pode levá-los para uma conta na nuvem depois.</p>}
      <Button type="submit" busy={busy} className="w-full">Começar</Button>
    </form></Welcome>
  )
}

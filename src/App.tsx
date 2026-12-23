import { AlertCircle, CheckCircle2, Home as HomeIcon, Loader2, Menu as MenuIcon, Moon, Sun } from 'lucide-react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { localBackend, supabase, supabaseBackend } from './lib/backend'
import { useReminders } from './lib/reminders'
import { connect, disconnect, refreshIfStale, reload, useStore } from './lib/store'
import { setTheme, useTheme } from './lib/theme'
import { Auth, NewPassword } from './pages/Auth'
import { Onboarding } from './pages/Onboarding'
import { Button, ConfirmHost, Modal, cx } from './ui/base'
import { AREAS } from './ui/scene'

const Inicio = lazy(() => import('./pages/Inicio'))
const Rotina = lazy(() => import('./pages/Rotina'))
const Metas = lazy(() => import('./pages/Metas'))
const Habitos = lazy(() => import('./pages/Habitos'))
const Financeiro = lazy(() => import('./pages/Financeiro'))
const Estudos = lazy(() => import('./pages/Estudos'))
const Carreira = lazy(() => import('./pages/Carreira'))
const Diario = lazy(() => import('./pages/Diario'))
const Leituras = lazy(() => import('./pages/Leituras'))
const Revisao = lazy(() => import('./pages/Revisao'))
const Retrospectiva = lazy(() => import('./pages/Retrospectiva'))
const Configuracoes = lazy(() => import('./pages/Configuracoes'))

const NAV = ([
  ['/', 'Início', Inicio], ['/rotina', 'Minha rotina', Rotina], ['/metas', 'Metas', Metas], ['/habitos', 'Hábitos', Habitos],
  ['/financeiro', 'Financeiro', Financeiro], ['/estudos', 'Estudos', Estudos], ['/carreira', 'Carreira', Carreira], ['/diario', 'Diário', Diario],
  ['/leituras', 'Leituras', Leituras], ['/revisao', 'Revisão mensal', Revisao], ['/retrospectiva', 'Retrospectiva', Retrospectiva], ['/configuracoes', 'Configurações', Configuracoes],
] as const).map(([to, label, Page]) => [to, label, AREAS[to]?.icon ?? HomeIcon, Page] as const)
const GROUPS: [string, number, number][] = [['', 0, 1], ['Dia a dia', 1, 4], ['Crescimento', 4, 7], ['Memórias', 7, 9], ['Meu ano', 9, 11]]
const Spinner = ({ text }: { text: string }) => <div role="status" className="flex min-h-[50dvh] items-center justify-center gap-3 text-suave"><Loader2 className="animate-spin" />{text}</div>

function ThemeToggle({ className }: { className: string }) {
  const dark = useTheme((s) => s.dark), I = dark ? Sun : Moon
  return <button type="button" onClick={() => setTheme(dark ? 'claro' : 'escuro')} className={className}><I size={19} className="shrink-0" />{dark ? 'Modo claro' : 'Modo escuro'}</button>
}
function Shell() {
  const [more, setMore] = useState(false)
  const loc = useLocation()
  useReminders()
  useEffect(() => { setMore(false); scrollTo(0, 0); document.title = `${NAV.find((n) => n[0] === loc.pathname)?.[1] ?? 'Início'} | Projeto 2027` }, [loc.pathname])
  const side = ({ isActive }: { isActive: boolean }) => cx('flex min-h-10 shrink-0 items-center gap-3 rounded-full px-4 text-[15px] font-medium transition-colors', isActive ? 'bg-manteiga-forte font-semibold text-tinta' : 'text-[#dbe9f8] hover:bg-white/10')
  const inMore = NAV.slice(4).some((n) => n[0] === loc.pathname)
  const tab = (on: boolean) => cx('flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium', on ? 'text-white' : 'text-[#c5dcf3]')
  return (
    <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block"><div className="flex h-full flex-col overflow-y-auto rounded-[28px] bg-marinho p-4">
        <div className="mb-4 flex items-center gap-3 px-2 pt-2"><img src="/icon.svg" alt="" className="size-11 rounded-2xl" /><div><p className="font-display text-xl leading-tight text-white">Projeto 2027</p><p className="text-sm text-[#c5dcf3]">Minha melhor versão</p></div></div>
        <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-0.5">
          {GROUPS.map(([g, a, b]) => <div key={g} className="flex flex-col gap-0.5">{g && <p className="px-4 pt-3 pb-1 text-[13px] text-[#a9c8e8]">{g}</p>}{NAV.slice(a, b).map(([to, l, I]) => <NavLink key={to} to={to} end className={side}><I size={19} />{l}</NavLink>)}</div>)}
          <ThemeToggle className={cx(side({ isActive: false }), 'mt-auto')} />
          {NAV.slice(11).map(([to, l, I]) => <NavLink key={to} to={to} end className={side}><I size={19} />{l}</NavLink>)}
        </nav></div>
      </aside>
      <main className="mx-auto w-full max-w-[1240px] min-w-0 px-3 pt-3 pb-32 sm:px-6 lg:pt-3 lg:pb-12">
        <Suspense fallback={<Spinner text="Abrindo" />}><Routes>{NAV.map(([to, , , C]) => <Route key={to} path={to} element={<C />} />)}<Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense>
      </main>
      <nav aria-label="Navegação do celular" className="fixed inset-x-3 bottom-[max(.75rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-lg rounded-[24px] bg-marinho px-1 shadow-lg shadow-tinta/30 lg:hidden">
        {NAV.slice(0, 4).map(([to, l, I]) => <NavLink key={to} to={to} end className={({ isActive }) => tab(isActive)}>{({ isActive }) => <><span className={cx('rounded-full px-4 py-0.5', isActive && 'bg-manteiga-forte text-tinta')}><I size={21} /></span>{l.replace('Minha rotina', 'Rotina')}</>}</NavLink>)}
        <button type="button" onClick={() => setMore(true)} className={tab(inMore)}><span className={cx('rounded-full px-4 py-0.5', inMore && 'bg-manteiga-forte text-tinta')}><MenuIcon size={21} /></span>Mais</button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Mais áreas"><nav aria-label="Mais áreas" className="grid grid-cols-2 gap-2">{NAV.slice(4).map(([to, l, I]) => <NavLink key={to} to={to} onClick={() => setMore(false)} style={{ background: AREAS[to].tint.bg }} className="flex min-h-24 flex-col justify-between gap-2 rounded-2xl p-4 text-[15px] font-semibold text-tinta"><I size={24} strokeWidth={1.7} className="shrink-0" />{l}</NavLink>)}</nav><ThemeToggle className="mt-3 flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-ceu font-semibold text-tinta" /></Modal>
    </div>
  )
}
function Toasts() {
  const toasts = useStore((s) => s.toasts)
  return (
    <div aria-live="polite" popover="manual" ref={(el) => { if (el && toasts.length) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover() } }} className="pointer-events-none fixed inset-x-0 top-auto bottom-24 m-0 flex w-full flex-col items-center gap-2 border-0 bg-transparent p-4 lg:bottom-4">
      {toasts.map((t) => <p key={t.id} className={cx('flex max-w-md items-center gap-2 rounded-full px-5 py-2.5 text-[15px] text-white', t.kind === 'erro' ? 'bg-erro-forte' : 'bg-marinho')}>{t.kind === 'erro' ? <AlertCircle size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}{t.text}</p>)}
    </div>
  )
}
export default function App() {
  const { status, error } = useStore()
  const settings = useStore((s) => s.data.settings[0])
  const [user, setUser] = useState<string | null | undefined>(supabase ? undefined : 'local')
  const [recovering, setRecovering] = useState(false)
  useEffect(() => {
    const sub = supabase?.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY') setRecovering(true); setUser(session?.user.id ?? null) })
    const f = () => { if (document.visibilityState === 'visible') refreshIfStale() }
    document.addEventListener('visibilitychange', f)
    return () => { sub?.data.subscription.unsubscribe(); document.removeEventListener('visibilitychange', f) }
  }, [])
  useEffect(() => {
    if (user === undefined) return
    if (user) void connect(supabase ? supabaseBackend(supabase, user) : localBackend())
    else disconnect()
  }, [user])
  let view
  if (user === undefined) view = <Spinner text="Carregando" />
  else if (!user) view = <Auth />
  else if (recovering) view = <NewPassword onDone={() => setRecovering(false)} />
  else if (status === 'error') view = <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center"><h1 className="text-2xl">Não foi possível carregar seus dados</h1><p>{error}</p><Button onClick={() => reload()}>Tentar de novo</Button>{supabase && <Button kind="ghost" onClick={() => supabase!.auth.signOut()}>Sair da conta</Button>}</div>
  else if (status !== 'ready') view = <Spinner text="Carregando seus dados" />
  else if (!settings) view = <Onboarding />
  else view = <Shell />
  return <>{view}<ConfirmHost /><Toasts /></>
}

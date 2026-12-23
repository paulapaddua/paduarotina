import { AlertCircle, BookOpen, Briefcase, CalendarCheck2, CalendarDays, CheckCircle2, GraduationCap, Home as HomeIcon, Loader2, Menu as MenuIcon, NotebookPen, Repeat2, Settings as Cog, Sparkles, Target, Wallet } from 'lucide-react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { localBackend, supabase, supabaseBackend } from './lib/backend'
import { useReminders } from './lib/reminders'
import { connect, disconnect, refreshIfStale, reload, useStore } from './lib/store'
import { Auth, NewPassword } from './pages/Auth'
import { Onboarding } from './pages/Onboarding'
import { Button, ConfirmHost, Modal, cx } from './ui/base'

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

const NAV = [
  ['/', 'Início', HomeIcon, Inicio], ['/rotina', 'Minha rotina', CalendarDays, Rotina], ['/metas', 'Metas', Target, Metas],
  ['/habitos', 'Hábitos', Repeat2, Habitos], ['/financeiro', 'Financeiro', Wallet, Financeiro], ['/estudos', 'Estudos', GraduationCap, Estudos],
  ['/carreira', 'Carreira', Briefcase, Carreira], ['/diario', 'Diário', NotebookPen, Diario], ['/leituras', 'Leituras', BookOpen, Leituras],
  ['/revisao', 'Revisão mensal', CalendarCheck2, Revisao], ['/retrospectiva', 'Retrospectiva', Sparkles, Retrospectiva], ['/configuracoes', 'Configurações', Cog, Configuracoes],
] as const
const Spinner = ({ text }: { text: string }) => <div role="status" className="flex min-h-[50dvh] items-center justify-center gap-3 text-suave"><Loader2 className="animate-spin" />{text}</div>

function Shell() {
  const [more, setMore] = useState(false)
  const loc = useLocation()
  useReminders()
  useEffect(() => { setMore(false); scrollTo(0, 0); document.title = `${NAV.find((n) => n[0] === loc.pathname)?.[1] ?? 'Início'} | Projeto 2027` }, [loc.pathname])
  const side = ({ isActive }: { isActive: boolean }) => cx('flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors', isActive ? 'bg-white text-tinta' : 'text-[#48607a] hover:bg-white/60')
  const inMore = NAV.slice(4).some((n) => n[0] === loc.pathname)
  const tab = (on: boolean) => cx('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium', on ? 'text-tinta' : 'text-suave')
  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-ceu p-4 lg:flex">
        <div className="mb-5 px-3 pt-2"><p className="font-display text-2xl text-tinta">Projeto 2027</p><p className="text-sm text-[#48607a]">Minha melhor versão</p></div>
        <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-0.5">{NAV.map(([to, l, I], i) => <NavLink key={to} to={to} end className={(s) => cx(side(s), i === 11 && 'mt-auto')}><I size={19} />{l}</NavLink>)}</nav>
      </aside>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-5 pb-28 sm:px-7 lg:pt-8 lg:pb-12">
        <Suspense fallback={<Spinner text="Abrindo" />}><Routes>{NAV.map(([to, , , C]) => <Route key={to} path={to} element={<C />} />)}<Route path="*" element={<Navigate to="/" replace />} /></Routes></Suspense>
      </main>
      <nav aria-label="Navegação do celular" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-linha bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {NAV.slice(0, 4).map(([to, l, I]) => <NavLink key={to} to={to} end className={({ isActive }) => tab(isActive)}>{({ isActive }) => <><span className={cx('rounded-full px-4 py-0.5', isActive && 'bg-manteiga')}><I size={21} /></span>{l.replace('Minha rotina', 'Rotina')}</>}</NavLink>)}
        <button type="button" onClick={() => setMore(true)} className={tab(inMore)}><span className={cx('rounded-full px-4 py-0.5', inMore && 'bg-manteiga')}><MenuIcon size={21} /></span>Mais</button>
      </nav>
      <Modal open={more} onClose={() => setMore(false)} title="Mais áreas"><nav aria-label="Mais áreas" className="grid grid-cols-2 gap-2">{NAV.slice(4).map(([to, l, I]) => <NavLink key={to} to={to} onClick={() => setMore(false)} className="flex min-h-14 items-center gap-2.5 rounded-xl bg-ceu px-3 text-[15px] font-medium text-tinta"><I size={19} className="shrink-0" />{l}</NavLink>)}</nav></Modal>
    </div>
  )
}
function Toasts() {
  const toasts = useStore((s) => s.toasts)
  return (
    <div aria-live="polite" popover="manual" ref={(el) => { if (el && toasts.length) { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover() } }} className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 flex w-full flex-col items-center gap-2 border-0 bg-transparent p-4 lg:bottom-4">
      {toasts.map((t) => <p key={t.id} className={cx('flex max-w-md items-center gap-2 rounded-xl px-4 py-2.5 text-[15px] text-white', t.kind === 'erro' ? 'bg-erro' : 'bg-tinta')}>{t.kind === 'erro' ? <AlertCircle size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}{t.text}</p>)}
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

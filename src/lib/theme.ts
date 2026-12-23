import { create } from 'zustand'

export type ThemeMode = 'claro' | 'escuro' | 'auto'
// A mesma chave é lida pelo script do index.html, que aplica o tema antes de a página aparecer.
const KEY = 'projeto-2027-tema'
const system = matchMedia('(prefers-color-scheme: dark)')
const read = (): ThemeMode => { try { const v = localStorage.getItem(KEY); return v === 'claro' || v === 'escuro' ? v : 'auto' } catch { return 'auto' } }
const isDark = (m: ThemeMode) => m === 'escuro' || (m === 'auto' && system.matches)

/** Preferência deste aparelho: não vai para a conta nem para o backup. */
export const useTheme = create(() => { const mode = read(); return { mode, dark: isDark(mode) } })
const apply = (mode: ThemeMode) => {
  const dark = isDark(mode)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d1828' : '#fdfbf5')
  useTheme.setState({ mode, dark })
}
export const setTheme = (mode: ThemeMode) => {
  try { localStorage.setItem(KEY, mode) } catch { /* sem armazenamento, vale só até fechar */ }
  apply(mode)
}
apply(read())
system.addEventListener('change', () => apply(useTheme.getState().mode))
addEventListener('storage', (e) => { if (e.key === KEY) apply(read()) })

export type Theme = { bg: string; fg: string; dim: string; line: string; accent: string }

export const themes: Record<string, Theme> = {
  matrix:  { bg: '#050505', fg: '#d4d4d4', dim: '#8b8b8b', line: '#262626', accent: '#39ff88' },
  amber:   { bg: '#0b0802', fg: '#f3e3c3', dim: '#a38d68', line: '#2e2414', accent: '#ffb000' },
  ice:     { bg: '#03070c', fg: '#d6e4f0', dim: '#7f95a8', line: '#16222e', accent: '#5cc8ff' },
  crimson: { bg: '#080404', fg: '#ecd9d9', dim: '#9c7c7c', line: '#2a1616', accent: '#ff3b5c' },
  paper:   { bg: '#f4f1ea', fg: '#1c1c1c', dim: '#5f5a52', line: '#d8d2c4', accent: '#c2410c' },
}

const KEY = 'colorscheme'
export const DEFAULT_THEME = 'matrix'

export function applyTheme(name: string): boolean {
  const t = themes[name]
  if (!t) return false
  const root = document.documentElement.style
  for (const [k, v] of Object.entries(t)) root.setProperty(`--color-${k}`, v)
  try {
    localStorage.setItem(KEY, name)
  } catch {
    // storage blocked — theme still applies for this visit
  }
  window.dispatchEvent(new Event('themechange'))
  return true
}

export function currentTheme(): string {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && themes[saved]) return saved
  } catch {
    // ignore
  }
  return DEFAULT_THEME
}
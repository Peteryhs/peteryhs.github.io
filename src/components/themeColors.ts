export type RGB = [number, number, number]

export interface ThemeColors {
  ink: RGB
  paper: RGB
  muted: RGB
  accent: RGB
  dark: boolean
}

export function parseColor(value: string, fallback: RGB): RGB {
  const text = value.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].replace(/./g, (c) => c + c) : hex[1]
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  const fn = /^rgba?\(([^)]+)\)/i.exec(text)
  if (fn) {
    const parts = fn[1].split(/[\s,/]+/).filter(Boolean).slice(0, 3).map(Number)
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) return [parts[0], parts[1], parts[2]]
  }
  return fallback
}

export function readThemeColors(): ThemeColors {
  const style = getComputedStyle(document.documentElement)
  const ink = parseColor(style.getPropertyValue('--ink'), [34, 34, 34])
  const paper = parseColor(style.getPropertyValue('--paper'), [251, 250, 247])
  const muted = parseColor(style.getPropertyValue('--muted'), [100, 96, 89])
  const accent = parseColor(style.getPropertyValue('--hover-active'), [237, 218, 180])
  const luminance = (0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2]) / 255
  return { ink, paper, muted, accent, dark: luminance < 0.5 }
}

/** Calls `onChange` when the html class list or the OS colour scheme changes. */
export function watchTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  query.addEventListener?.('change', onChange)
  return () => {
    observer.disconnect()
    query.removeEventListener?.('change', onChange)
  }
}

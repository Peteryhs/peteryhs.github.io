interface Point {
  x: number
  y: number
}

/** `from` is where the dot was let go, or null when it was just taken. */
type HeistListener = (from: Point | null) => void

let stolen = false
const listeners = new Set<HeistListener>()

export const isCursorStolen = () => stolen

/** Only the custom dot can be taken, and only while it is on screen. */
export const canStealCursor = () =>
  !stolen &&
  document.documentElement.classList.contains('mc-on') &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function stealCursor() {
  if (stolen) return
  stolen = true
  listeners.forEach((listener) => listener(null))
}

export function returnCursor(from: Point) {
  if (!stolen) return
  stolen = false
  listeners.forEach((listener) => listener(from))
}

export function onCursorHeist(listener: HeistListener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// A new word starts about every interval, including across line breaks.
export const WORD_SCROLL_PX = 64
// Each fade spans two intervals, so neighbouring words overlap into one wave.
const WORD_SPREAD = 2

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => value * value * (3 - 2 * value)

/** Distance since the verse reached its sticky position, in words. */
export function lineRiseProgress(depth: number, readingHeight: number): number {
  return Math.max(0, depth - readingHeight) / WORD_SCROLL_PX
}

/** Advance from the first line to the last at the same pace as the words. */
export function pageRise(progress: number, wordCount: number, lineDistance: number): number {
  return lineDistance * clamp(progress / wordCount)
}

/** The first word starts at 0 and the last one settles exactly at wordCount. */
export function wordFade(progress: number, wordIndex: number, wordCount: number): number {
  const start = (wordIndex * (wordCount - WORD_SPREAD)) / (wordCount - 1)
  return clamp((progress - start) / WORD_SPREAD)
}

/**
 * The light starts as a small spark, reaches past both ends of the first line
 * when its first word appears, and keeps growing until the sunset takes over.
 */
export function horizonGlow(depth: number, revealStart: number, revealEnd: number, sunDepth: number, lineFraction: number) {
  const entering = smooth(clamp(depth / Math.max(1, revealStart)))
  const reading = clamp((depth - revealStart) / Math.max(1, revealEnd - revealStart))
  const lineScale = Math.min(1.25, Math.max(0.5, 2 * lineFraction))
  const spark = 0.12
  return {
    scaleX: spark + (lineScale - spark) * entering + Math.max(0.35, 1.05 - lineScale) * reading,
    scaleY: spark + (0.86 - spark) * entering + 0.14 * reading,
    opacity: smooth(clamp(depth / 60)) * (1 - smooth(clamp((depth - revealEnd) / Math.max(64, sunDepth - revealEnd)))),
  }
}

export interface PullLayout {
  /** From the copyright line to where the first word appears. */
  lead: number
  /** How far the page rises while the words are revealed. */
  rise: number
  /** Reading distance of the whole poem. */
  total: number
  /** Height of the glow, which takes up room below the pinned page. */
  light: number
  viewport: number
  coarse: boolean
}

/** Scrolling needed to open the poem. A finger has to manage it in a swipe or two. */
export function pullDistance({ lead, rise, light, viewport, coarse }: PullLayout): number {
  return Math.max(1.3 * (lead + rise), lead + rise + light, coarse ? Math.max(560, viewport) : 1440)
}

/** The share of the pull that only lifts the page, before the first word. */
export function pullStart(layout: PullLayout): number {
  return Math.max(0.16, (1.25 * layout.lead) / pullDistance(layout))
}

/** What a pull shows: 0 rests on the copyright line, 1 is the last word. */
export function pullView(pulled: number, layout: PullLayout) {
  const { lead, rise, total } = layout
  const start = pullStart(layout)
  const before = Math.min(0, pulled / start - 1) * lead
  const reading = clamp((pulled - start) / (1 - start))
  return { position: before + reading * total, lift: before + reading * rise }
}

export interface Fall {
  pulled: number
  velocity: number
}

const FALL_SPEED = 0.8 // poems per second
const FALL_RAMP_MS = 450 // lets a second swipe catch it before it gets going
const FALL_LANDING = 3
const FALL_DRAG_MS = 100

/** The steady force on a released poem. It gathers pace, then lands softly. */
export function fallStep({ pulled, velocity }: Fall, target: number, elapsedMs: number, dtMs: number): Fall {
  const dt = Math.min(64, Math.max(0, dtMs))
  const gap = target - pulled
  const want = Math.sign(gap) * Math.min(FALL_SPEED * smooth(clamp(elapsedMs / FALL_RAMP_MS)), FALL_LANDING * Math.abs(gap))
  const speed = velocity + (want - velocity) * (1 - Math.exp(-dt / FALL_DRAG_MS))
  const next = pulled + (speed * dt) / 1000
  const landed = Math.abs(target - next) < 0.0015 && Math.abs(speed) < 0.02
  return landed ? { pulled: target, velocity: 0 } : { pulled: next, velocity: speed }
}

/** Critically damped return for the plain bounce on the case-study page. */
export function springReturn(lift: number, elapsedMs: number): number {
  const t = Math.max(0, elapsedMs) * 0.03
  return lift * (1 + t) * Math.exp(-t)
}

export interface WordEmergence {
  opacity: number
  blurPx: number
  glowStrength: number
  risePx: number
}

/** Golden vapor condenses into still, crisp ink as the word rises into place. */
export function wordEmergence(progress: number): WordEmergence {
  const t = clamp(progress)
  const settled = smooth(t)
  return {
    opacity: smooth(clamp(t / 0.7)),
    blurPx: 4 * (1 - settled),
    glowStrength: 4 * t * (1 - t),
    risePx: 30 * (1 - settled),
  }
}

export interface FooterParallax {
  brandY: number
  metaY: number
  metaOpacity: number
}

/** Modest scroll-linked travel, fully settled before the footer finishes entering. */
export function footerParallax(progress: number, footerHeightPx: number): FooterParallax {
  const t = smooth(clamp(progress / 0.8))
  const height = Math.max(0, footerHeightPx)
  return {
    brandY: Math.min(48, height * 0.12) * (1 - t),
    metaY: Math.min(20, height * 0.05) * (1 - t),
    metaOpacity: smooth(clamp(progress / 0.45)),
  }
}

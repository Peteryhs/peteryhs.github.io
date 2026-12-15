// One word per scroll interval, including across line breaks.
export const WORD_SCROLL_PX = 112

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

export function wordFade(progress: number, wordIndex: number): number {
  return clamp(progress - wordIndex)
}

/** Crossfade over the diameter of the rising sun. */
export function horizonGlow(depth: number, sunDepth: number, sunSize: number, width: number) {
  const focus = smooth(clamp(depth / Math.max(1, sunDepth)))
  const haloScale = clamp(3 * sunSize / Math.max(1, width))
  const merge = smooth(clamp(0.5 + (depth - sunDepth) / Math.max(1, sunSize)))
  return {
    scaleX: 1 - (1 - haloScale) * focus,
    scaleY: 1 - 0.36 * focus,
    opacity: smooth(clamp(depth / 100)) * (1 - merge),
  }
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
    risePx: 10 * (1 - settled),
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

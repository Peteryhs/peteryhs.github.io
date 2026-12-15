const WORD_WINDOW = 0.55

const clamp = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => value * value * (3 - 2 * value)
const rampLength = (span: number) => Math.min(96, span * 0.25)

/** Between the ramps, the text moves at readingSpan / (readingSpan + extra).
 * Adding this span to twice the old extra travel halves the reading speed. */
export function readingSpan(start: number, end: number): number {
  const span = Math.max(0, end - start)
  return span - rampLength(span)
}

/**
 * How much of the extra document travel to spend holding the scene back.
 * Ramp resistance up and down over the edges of the reading interval. In
 * between, every notch moves the text a consistent fraction of its distance.
 * Both ends meet native scroll at full speed, even when traversed backwards.
 */
export function poemOffset(depth: number, start: number, end: number, extra: number): number {
  if (extra <= 0 || depth <= start) return 0
  const span = end - start
  const length = span + extra
  const x = depth - start
  if (x >= length) return extra
  const ramp = rampLength(span)
  const rate = extra / (length - ramp)
  if (x < ramp) return rate * x * x / (2 * ramp)
  if (length - x < ramp) return extra - rate * (length - x) ** 2 / (2 * ramp)
  return rate * (x - ramp / 2)
}

/** Match poemOffset on the browser's scroll timeline. With evenly spaced
 * x controls, the two Béziers describe t² and 1 - (1 - t)² respectively. */
export function poemKeyframes(start: number, end: number, extra: number) {
  const length = end - start + extra
  const ramp = rampLength(end - start)
  const frame = (distance: number, easing = 'linear') => ({
    offset: distance / length,
    translate: `0 ${poemOffset(start + distance, start, end, extra)}px`,
    easing,
  })
  return [
    frame(0, 'cubic-bezier(.333333, 0, .666667, .333333)'),
    frame(ramp),
    frame(length - ramp, 'cubic-bezier(.333333, .666667, .666667, 1)'),
    frame(length),
  ]
}

/** Ease the beam between wheel notches, but crossfade over the actual
 * diameter of the rising sun so a fling never lights up the water. */
export function horizonGlow(depth: number, sunDepth: number, sunSize: number, width: number, easedDepth = depth) {
  const focus = smooth(clamp(easedDepth / Math.max(1, sunDepth)))
  const haloScale = clamp(3 * sunSize / Math.max(1, width))
  const merge = smooth(clamp(0.5 + (depth - sunDepth) / Math.max(1, sunSize)))
  return {
    scaleX: 1 - (1 - haloScale) * focus,
    scaleY: 1 - 0.36 * focus,
    opacity: smooth(clamp(easedDepth / 100)) * (1 - merge),
  }
}

/** Keep the previous words settling as the next line starts to light up.
 * Finish the last words before the verse returns to native speed. */
export function touchLineSpan(top: number, nextTop: number | undefined, revealEnd: number): number {
  return nextTop === undefined ? revealEnd - top : (nextTop - top) * 1.25
}

export function lineRiseProgress(shownPx: number, lineTopPx: number, lineHeightPx: number, touchSpanPx?: number): number {
  const span = touchSpanPx ?? (Math.max(0, lineHeightPx) + 38)
  return clamp((shownPx - lineTopPx) / Math.max(1, span))
}

/** Start one word per quarter of a word's travel. Keep this linear so
 * wordEmergence eases the lift and ink only once, even on short swipes. */
export function touchWordProgress(progress: number, index: number, count: number): number {
  return clamp(progress * (1 + (count - 1) / 4) - index / 4)
}

/** Overlapping, left-to-right word wave, driven entirely by line position. */
export function wordFade(progress: number, wordIndex: number, totalWords: number): number {
  const start = totalWords <= 1 ? 0 : (wordIndex / (totalWords - 1)) * (1 - WORD_WINDOW)
  const window = totalWords <= 1 ? 1 : WORD_WINDOW
  return smooth(clamp((progress - start) / window))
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

const WORD_WINDOW = 0.34
const LINE_LEAD_PX = 10
const LINE_SPAN_PX = 36

/**
 * 0..1 for one line of the poem, locked to the page lift. The poem sits under the
 * lifted footer and rises 1:1 with it, so a line whose top is lineTopPx below the
 * footer crosses the bottom edge of the viewport at shownPx = lineTopPx.
 */
export function lineRiseProgress(shownPx: number, lineTopPx: number, lineHeightPx: number, leadPx = LINE_LEAD_PX, spanPx = LINE_SPAN_PX): number {
  const t = (shownPx - (lineTopPx + leadPx)) / (lineHeightPx + spanPx)
  return Math.max(0, Math.min(1, t))
}

/** 0..1 for one word of a line: words appear in order and each overlaps the next. */
export function wordFade(progress: number, wordIndex: number, totalWords: number): number {
  if (progress >= 1) return 1
  const start = totalWords <= 1 ? 0 : (wordIndex / (totalWords - 1)) * (1 - WORD_WINDOW)
  const t = Math.max(0, Math.min(1, (progress - start) / WORD_WINDOW))
  return t * (2 - t)
}

/** Critically damped return in screen space. No overshoot or extra delay for deep pulls. */
export function springReturn(lift: number, elapsedMs: number): number {
  const t = Math.max(0, elapsedMs) * 0.03
  return lift * (1 + t) * Math.exp(-t)
}

export interface WordEmergence {
  opacity: number
  blurPx: number
  brightness: number
  glowStrength: number
}

/** Light resolves into ink; the page lift alone supplies the movement. */
export function wordEmergence(p: number): WordEmergence {
  const t = Math.max(0, Math.min(1, p))
  const opacity = t * t * (3 - 2 * t)
  const glow = 4 * opacity * (1 - opacity)
  return {
    opacity,
    blurPx: 4 * (1 - opacity),
    brightness: 1 + glow * 0.35,
    glowStrength: glow,
  }
}

/** Lift at which a line has finished blooming (lineRiseProgress reaches 1). */
export function lineRiseDonePx(lineTopPx: number, lineHeightPx: number, leadPx = LINE_LEAD_PX, spanPx = LINE_SPAN_PX): number {
  return lineTopPx + leadPx + lineHeightPx + spanPx
}

/** Lift at which the glow has finished morphing and locks into the mega footer. */
export function footerLatchPx(wakeDonePx: number, limitPx: number): number {
  return Math.max(wakeDonePx + 24, Math.min(limitPx * 0.66, wakeDonePx + 36))
}

/** 0..1 as the glow morphs into the mega footer, from the end of "Wake up." to the latch. */
export function footerMorphProgress(shownPx: number, wakeDonePx: number, limitPx: number): number {
  const latch = footerLatchPx(wakeDonePx, limitPx)
  return Math.max(0, Math.min(1, (shownPx - wakeDonePx) / (latch - wakeDonePx)))
}

/** Settled height of the mega footer: a roomy poster slab, about 42% of the viewport. */
export function megaFooterHeightPx(viewportHeight: number): number {
  return Math.max(240, Math.min(440, Math.round(viewportHeight * 0.42)))
}

export interface FooterParallax {
  brandY: number
  metaY: number
  metaOpacity: number
}

/**
 * Scroll-linked parallax for the mega footer as it reveals from 0 (covered) to 1 (fully open).
 * All offsets settle to 0 at progress = 1 so Peteryhs sits flush against the bottom edge.
 */
export function footerParallax(progress: number, footerHeightPx: number): FooterParallax {
  const p = Math.max(0, Math.min(1, progress))
  const inv = 1 - p
  return {
    brandY: inv * footerHeightPx * 0.42,
    metaY: inv * footerHeightPx * 0.18,
    metaOpacity: Math.max(0, Math.min(1, (p - 0.1) / 0.55)),
  }
}

export interface FooterBloom {
  rxPct: number
  ryPct: number
  solidPct: number
  centerYFrac: number
  slabOpacity: number
  poemOpacity: number
  brandOpacity: number
  brandBloomY: number
  metaOpacity: number
  metaBloomY: number
}

/**
 * Light-condensation morph from the bottom glow + "Wake up." (0) into the full solid
 * mega footer (1). Uses a feathered radial mask so the existing glow smoothly intensifies
 * and condenses into solid pigment (no hard oval edge), fading the poem out completely
 * before PETERYHS. and the colophon rise in.
 */
export function footerBloom(progress: number): FooterBloom {
  const t = Math.max(0, Math.min(1, progress))
  const smooth = t * t * (3 - 2 * t)
  const grow = Math.pow(t, 1.25)
  const brandT = Math.max(0, Math.min(1, (t - 0.46) / 0.48))
  const brandEase = 1 - Math.pow(1 - brandT, 3)
  const metaT = Math.max(0, Math.min(1, (t - 0.6) / 0.4))
  const metaEase = 1 - Math.pow(1 - metaT, 3)
  return {
    rxPct: 36 + 124 * grow,
    ryPct: 42 + 128 * grow,
    solidPct: Math.max(0, Math.min(100, ((t - 0.22) / 0.62) * 100)),
    centerYFrac: 0.84 - 0.34 * smooth,
    slabOpacity: t <= 0 ? 0 : Math.min(1, Math.pow(t / 0.32, 0.85)),
    poemOpacity: Math.max(0, 1 - Math.max(0, t - 0.12) / 0.28),
    brandOpacity: brandEase,
    brandBloomY: (1 - brandEase) * 44,
    metaOpacity: metaEase,
    metaBloomY: (1 - metaEase) * 16,
  }
}

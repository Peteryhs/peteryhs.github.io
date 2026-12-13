import { useEffect, useRef, useState, type ReactNode } from 'react'
import { WheelGestureTracker } from './wheelGesture'
import { discover } from '../hooks/secrets'
import { END_POEM_LINES } from '../content/endPoem'
import {
  footerLatchPx,
  footerParallax,
  footerBloom,
  footerMorphProgress,
  lineRiseDonePx,
  lineRiseProgress,
  megaFooterHeightPx,
  springReturn,
  wordEmergence,
  wordFade,
} from './endPoemEngine'
import { readThemeColors, watchTheme } from './themeColors'

// Only the stretch past the document edge is synthetic. The page, glow and
// words share one displacement until a full pull hands off to native scroll.

const RUBBER_COEFF = 0.55 // Apple's rubber-band constant
const RUBBER_LIMIT = 0.56 // plain bounce, before accounting for wrapped lines
const BASE_WHEEL_GAIN = 0.75
const TOUCH_GAIN = 0.86
const IDLE_MS = 90
// Travel for a complete pull, and how much of it a sudden burst can spend.
const WHEEL = { travelPx: 1440, burst: 0.12, refillMs: 2000 }
const TOUCH = { travelFraction: 0.68, burst: 0.25, refillMs: 600 }
const SMOOTH_MS = 32
const GLOW_FULL_AT = 90 // px of lift at which the glow reaches full strength
const GLOW_MAX_OPACITY = 0.65
const GLOW_REACH = 1.25 // glow height gained per px of lift
// Touch: a fling that lands on the end gets a short kick and comes straight back.
const MOMENTUM_MIN_VELOCITY = 0.6 // px per ms
const MOMENTUM_KICK = 32

const rubber = (raw: number, limit: number) => limit * (1 - 1 / ((raw * RUBBER_COEFF) / limit + 1))
const unrubber = (offset: number, limit: number) => {
  const ratio = Math.min(offset / limit, 0.999)
  return (limit / RUBBER_COEFF) * (1 / (1 - ratio) - 1)
}
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
// The manual pull only opens the bloom this far, which keeps "Wake up." readable in front of it until commit.
const PRE_LATCH_CLIP = 0.18
const BLOOM_MS = 580

type Mode = 'idle' | 'input' | 'footer' | 'return'

interface BloomAnim {
  from: number
  startTime: number
  duration: number
}

interface AutoScroll {
  startY: number
  endY: number
  startTime: number
  duration: number
}

const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']

const randomTone = (): 'blue' | 'yellow' => (Math.random() < 0.5 ? 'blue' : 'yellow')

// Flat word index across the whole poem, so the fade can run word by word.
let wordCount = 0
const POEM = END_POEM_LINES.map((line) => ({
  line,
  words: line.text.split(' ').map((word) => ({ word, index: wordCount++ })),
}))

export function BottomBounceEffect({ children, enableEndPoem = false }: { children: ReactNode; enableEndPoem?: boolean }) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const poemRef = useRef<HTMLDivElement>(null)
  const enableEndPoemRef = useRef(enableEndPoem)
  enableEndPoemRef.current = enableEndPoem
  const megaRef = useRef<HTMLElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const spacerRef = useRef<HTMLDivElement>(null)
  const resetRef = useRef<(() => void) | null>(null)
  const [megaOpen, setMegaOpen] = useState(false)
  const [megaTone, setMegaTone] = useState<'blue' | 'yellow'>(randomTone)
  const megaOpenRef = useRef(false)
  megaOpenRef.current = megaOpen

  useEffect(() => {
    if (!enableEndPoem) resetRef.current?.()
  }, [enableEndPoem])

  useEffect(() => {
    const wrapper = wrapperRef.current
    const glow = glowRef.current
    if (!wrapper || !glow) return

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const root = document.documentElement
    const wheel = new WheelGestureTracker()

    let enabled = false
    let mode: Mode = 'idle'
    let raw = 0 // overscroll input, before resistance
    let shown = 0 // px the page is currently lifted
    let lastInput = 0
    let holding = false // a finger is down and pulling
    let mouseHeld = false
    let returnFrom = 0
    let returnStart = 0
    let frame = 0
    let lastFrame = 0
    // Measured once per gesture: on phones the toolbar collapsing mid-pull changes
    // the viewport height, and re-measuring every frame made the page jump.
    let gestureLimit = 0
    let touchTravel = 0
    let fullPull = 0 // raw rubber distance at the end of the measured poem, or 0 for a plain bounce
    let burst = 0
    let glowBase = 200
    let gestureScrollY = 0
    let idleMs = IDLE_MS
    let wakeDonePx = 0
    let footerHeight = 0
    let autoScroll: AutoScroll | null = null
    let bloomAnim: BloomAnim | null = null
    let handoffActive = false
    const wordEnds = new WeakMap<HTMLElement, number>()
    let portalClip = 0
    let disposed = false

    const limit = () => gestureLimit || Math.max(160, root.clientHeight * RUBBER_LIMIT)
    const beginGesture = () => {
      poemEl = poemRef.current
      measurePoem()
      gestureLimit = Math.max(160, root.clientHeight * RUBBER_LIMIT)
      fullPull = 0
      if (enableEndPoemRef.current && wakeDonePx > 0) {
        // Keep a similar resistance curve even when the poem wraps onto extra lines.
        gestureLimit = Math.max(gestureLimit, (wakeDonePx + 36) * 2.5)
        fullPull = unrubber(footerLatchPx(wakeDonePx, gestureLimit), gestureLimit)
        touchTravel = Math.max(1, root.clientHeight * TOUCH.travelFraction)
      }
      burst = 1
      glowBase = glow.offsetHeight || 200
      gestureScrollY = window.scrollY
      if (!megaOpenRef.current) setMegaTone(randomTone())
    }

    interface PoemLine {
      top: number
      height: number
      words: HTMLElement[]
    }
    let poemEl: HTMLDivElement | null = null
    let poemLines: PoemLine[] = []
    let dark = readThemeColors().dark
    const unwatchTheme = watchTheme(() => {
      dark = readThemeColors().dark
    })
    // Geometry is measured against .bottom-end-poem, so top is the distance below the lifted footer.
    const measurePoem = () => {
      if (!poemEl) return
      poemLines = Array.from(poemEl.querySelectorAll<HTMLElement>('.bottom-end-line')).map((line) => ({
        top: line.offsetTop,
        height: line.offsetHeight,
        words: Array.from(line.querySelectorAll<HTMLElement>('.bottom-end-word')),
      }))
      const last = poemLines[poemLines.length - 1]
      wakeDonePx = last ? lineRiseDonePx(last.top, last.height) : 0
    }
    window.addEventListener('resize', measurePoem, { passive: true })

    const paintWord = (el: HTMLElement, p: number) => {
      if (p <= 0.005) {
        if (wordEnds.get(el) === 0) return
        wordEnds.set(el, 0)
        el.style.opacity = '0'
        el.style.filter = ''
        el.style.textShadow = ''
        el.style.color = ''
        return
      }
      if (p >= 0.999) {
        if (wordEnds.get(el) === 1) return
        wordEnds.set(el, 1)
        el.style.opacity = '1'
        el.style.filter = ''
        el.style.textShadow = ''
        el.style.color = ''
        return
      }
      wordEnds.delete(el)
      const e = wordEmergence(p)
      const g = e.glowStrength
      el.style.opacity = e.opacity.toFixed(3)
      el.style.filter = `blur(${e.blurPx.toFixed(2)}px) brightness(${e.brightness.toFixed(2)})`
      el.style.textShadow = dark
        ? `0 0 ${(18 * g).toFixed(1)}px rgba(255, 206, 108, ${(0.9 * g).toFixed(2)}), 0 0 ${(7 * g).toFixed(1)}px rgba(255, 236, 178, ${(0.85 * g).toFixed(2)}), 2px 2px 0 rgba(0, 0, 0, 0.72)`
        : `0 0 ${(14 * g).toFixed(1)}px rgba(255, 174, 48, ${(0.85 * g).toFixed(2)}), 1.5px 1.5px 0 rgba(251, 250, 247, 0.9)`
      el.style.color =
        g > 0.08
          ? `color-mix(in srgb, ${dark ? '#ffe4a3' : '#d98a1c'} ${Math.round(g * (dark ? 75 : 55))}%, var(--end-voice))`
          : ''
    }

    // Reveals the mega footer: a fixed window of height `revealed` over an inner block of height `h` pinned to the bottom.
    const applyMega = (revealed: number, h: number) => {
      const mega = megaRef.current
      if (!mega) return
      mega.style.setProperty('--mega-h', `${h}px`)
      mega.style.height = `${revealed.toFixed(1)}px`
      if (revealed <= 0.5) {
        mega.style.opacity = '0'
        mega.style.maskImage = ''
        mega.style.webkitMaskImage = ''
        return
      }
      const bloom = footerBloom(portalClip)
      if (portalClip >= 0.995) {
        mega.style.maskImage = ''
        mega.style.webkitMaskImage = ''
        mega.style.opacity = '1'
      } else {
        // A feathered radial mask: the glow condenses into solid pigment with no hard edge to clip.
        const mask = `radial-gradient(ellipse ${bloom.rxPct.toFixed(1)}% ${bloom.ryPct.toFixed(1)}% at 50% ${(bloom.centerYFrac * 100).toFixed(1)}%, #000 ${bloom.solidPct.toFixed(1)}%, transparent 100%)`
        mega.style.maskImage = mask
        mega.style.webkitMaskImage = mask
        mega.style.opacity = bloom.slabOpacity.toFixed(3)
      }
      const par = footerParallax(h > 0 ? revealed / h : 0, h)
      const brand = brandRef.current
      if (brand) {
        brand.style.transform = `translate3d(0, ${(par.brandY + bloom.brandBloomY).toFixed(2)}px, 0) scaleY(1.24)`
        brand.style.opacity = bloom.brandOpacity.toFixed(3)
      }
      const meta = metaRef.current
      if (meta) {
        meta.style.transform = `translate3d(0, ${(par.metaY + bloom.metaBloomY).toFixed(2)}px, 0)`
        meta.style.opacity = (par.metaOpacity * bloom.metaOpacity).toFixed(3)
      }
    }

    // The poem and the glow keep carrying the page up while the footer blooms, then settle away.
    const paintHandoff = (revealed: number) => {
      const poem = poemRef.current
      const { poemOpacity } = footerBloom(portalClip)
      if (poem) {
        poem.style.height = poemOpacity > 0 ? `${revealed.toFixed(1)}px` : '0px'
        poem.style.opacity = poemOpacity.toFixed(3)
      }
      if (mode === 'footer') {
        glow!.style.opacity = String(Math.min(1, revealed / GLOW_FULL_AT) * GLOW_MAX_OPACITY * Math.min(1, (1 - portalClip) / 0.6))
        if (!revealed || portalClip >= 1) glow!.style.transform = ''
      }
    }

    const clearHandoff = () => {
      handoffActive = false
      const poem = poemRef.current
      if (poem) {
        poem.style.opacity = '0'
        poem.style.height = '0px'
      }
      glow!.style.opacity = '0'
      glow!.style.transform = ''
    }

    const hideMega = () => {
      const mega = megaRef.current
      if (!mega) return
      mega.style.height = '0px'
      mega.style.opacity = '0'
      mega.style.maskImage = ''
      mega.style.webkitMaskImage = ''
    }

    // Once open the footer is plain document content: its reveal just follows the native scroll position.
    function syncFooterFromScroll() {
      if (mode !== 'footer') return
      const wrapperBottom = wrapper!.getBoundingClientRect().bottom
      const vh = window.innerHeight || root.clientHeight
      const revealed = Math.max(0, Math.min(footerHeight, vh - wrapperBottom))
      if (!autoScroll && portalClip >= 0.995 && wrapperBottom >= vh + 120) {
        collapseFooter()
        return
      }
      const shouldOpen = revealed > 12
      if (!disposed && shouldOpen !== megaOpenRef.current) setMegaOpen(shouldOpen)
      if (portalClip < 1 || handoffActive) {
        paintHandoff(revealed)
        handoffActive = portalClip < 1
      }
      applyMega(revealed, footerHeight)
    }

    const paintPoem = (lift: number) => {
      const poem = poemRef.current
      if (poem !== poemEl) {
        poemEl = poem
        measurePoem()
      }
      if (!poem) return
      if (lift <= 0.1 || !enableEndPoemRef.current) {
        hideMega()
        poem.style.opacity = '0'
        poem.style.height = '0px'
        return
      }
      if (portalClip < 0.003) {
        hideMega()
      } else {
        applyMega(lift, Math.max(megaFooterHeightPx(root.clientHeight), Math.ceil(lift) + 24))
      }
      // The poem is bottom-anchored and as tall as the lift, so it rides up 1:1 with the page.
      paintHandoff(lift)
      for (let i = 0; i < poemLines.length; i++) {
        const line = poemLines[i]
        const lp = lineRiseProgress(lift, line.top, line.height)
        if (i === poemLines.length - 1 && lp >= 0.96) discover('endpoem')
        for (let w = 0; w < line.words.length; w++) paintWord(line.words[w], wordFade(lp, w, line.words.length))
      }
    }

    const paint = () => {
      if (mode === 'footer') {
        syncFooterFromScroll()
        return
      }
      // Reversing a wheel scroll moves the document natively. Only the gap
      // still below the page belongs to the poem, even during spring-back.
      const lift = Math.max(0, shown - Math.max(0, gestureScrollY - window.scrollY))
      portalClip = fullPull ? footerMorphProgress(lift, wakeDonePx, limit()) * PRE_LATCH_CLIP : 0
      paintPoem(lift)
      wrapper.style.transform = shown > 0.1 ? `translate3d(0, ${-shown}px, 0)` : ''
      if (lift <= 0.1) {
        glow.style.opacity = '0'
        glow.style.transform = ''
        return
      }
      if (lift > 48) discover('bounce')
      glow.style.opacity = String(Math.min(1, lift / GLOW_FULL_AT) * GLOW_MAX_OPACITY)
      glow.style.transform = `scaleY(${1 + (lift * GLOW_REACH) / glowBase})`
    }

    const tick = (now: number) => {
      frame = 0
      const dt = Math.max(0, now - lastFrame)
      lastFrame = now

      if (mode === 'footer') {
        if (bloomAnim) {
          const p = Math.min(1, (now - bloomAnim.startTime) / bloomAnim.duration)
          // footerBloom already eases each channel, so the commit progress itself is linear.
          portalClip = bloomAnim.from + (1 - bloomAnim.from) * p
          if (p >= 1) {
            portalClip = 1
            bloomAnim = null
          }
        }
        if (autoScroll) {
          if (window.scrollY >= autoScroll.endY - 1) {
            autoScroll = null
          } else {
            const p = Math.min(1, (now - autoScroll.startTime) / autoScroll.duration)
            const nextY = autoScroll.startY + (autoScroll.endY - autoScroll.startY) * easeOutCubic(p)
            if (nextY > window.scrollY) {
              window.scrollTo({ top: nextY, behavior: 'instant' as ScrollBehavior })
            }
            if (p >= 1) autoScroll = null
          }
        }
        syncFooterFromScroll()
        // Done animating: from here on the native scroll event keeps the footer in sync.
        if (mode === 'footer' && (bloomAnim || autoScroll) && !frame) frame = requestAnimationFrame(tick)
        return
      }

      if (mode === 'return') {
        shown = springReturn(returnFrom, now - returnStart)
        if (shown < 0.25) {
          raw = 0
          shown = 0
          mode = 'idle'
          gestureLimit = 0
          portalClip = 0
        }
      } else if (mode === 'input') {
        const target = rubber(raw, limit())
        const complete = fullPull > 0 && raw >= fullPull
        if (!complete && !holding && !mouseHeld && now - lastInput > idleMs) {
          startReturn(now)
          return
        }
        if (!complete && !holding && shown === target) {
          if (!mouseHeld) frame = requestAnimationFrame(tick)
          return
        }
        shown = holding ? target : shown + (target - shown) * (1 - Math.exp(-dt / SMOOTH_MS))
        if (Math.abs(shown - target) < 0.5) shown = target
        if (complete && shown === target) {
          commitPull(now)
          return
        }
      }

      paint()
      if (mode !== 'idle' && !holding && !frame) frame = requestAnimationFrame(tick)
    }
    const run = () => {
      if (!frame) {
        lastFrame = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }

    function startReturn(now = performance.now()) {
      if (mode !== 'input') return
      holding = false
      returnFrom = shown
      returnStart = now
      mode = 'return'
      run()
    }

    function commitPull(now: number) {
      shown = rubber(fullPull, limit())
      portalClip = PRE_LATCH_CLIP
      paintPoem(shown)

      // Trade the transform for an equal native scroll offset in the same frame.
      const spacer = spacerRef.current
      const mega = megaRef.current
      footerHeight = Math.max(megaFooterHeightPx(root.clientHeight), Math.ceil(shown) + 24)
      const handoffY = window.scrollY + shown
      mode = 'footer'
      holding = false
      raw = 0
      shown = 0
      wheel.reset()
      if (spacer) spacer.style.height = `${footerHeight}px`
      if (mega) mega.style.setProperty('--mega-h', `${footerHeight}px`)
      wrapper!.style.transform = ''
      handoffActive = true
      bloomAnim = { from: portalClip, startTime: now, duration: BLOOM_MS }
      window.scrollTo({ top: handoffY, behavior: 'instant' as ScrollBehavior })
      const endY = Math.max(handoffY, root.scrollHeight - root.clientHeight)
      autoScroll = endY - handoffY > 1 ? { startY: handoffY, endY, startTime: now, duration: 320 } : null
      discover('endpoem')
      setMegaOpen(true)
      syncFooterFromScroll()
      run()
    }

    // Quietly folds the spacer away once the visitor has scrolled well clear of the footer.
    function collapseFooter() {
      mode = 'idle'
      autoScroll = null
      bloomAnim = null
      portalClip = 0
      footerHeight = 0
      gestureLimit = 0
      if (spacerRef.current) spacerRef.current.style.height = '0px'
      clearHandoff()
      hideMega()
      if (!disposed && megaOpenRef.current) setMegaOpen(false)
    }

    const addInput = (delta: number, kick = false) => {
      const now = performance.now()
      if (mode === 'idle') beginGesture()
      if (mode === 'return') raw = unrubber(shown, limit())
      const gap = now - lastInput
      // Allow one more step at the current wheel cadence. Touch has an explicit end.
      idleMs = IDLE_MS
      if (fullPull && !kick && !holding) {
        idleMs = mode === 'input' ? Math.min(360, Math.max(220, gap + 100)) : 300
      }
      mode = 'input'
      if (fullPull && !kick) {
        // Limit bursts at the input, not the animation. Normal travel counts
        // immediately; a flick can't bank motion that plays after release.
        const input = holding ? TOUCH : WHEEL
        let distance = delta / (holding ? touchTravel : WHEEL.travelPx)
        if (distance > 0) {
          const available = Math.min(input.burst, burst + gap / input.refillMs)
          distance = Math.min(distance, available)
          burst = available - distance
        }
        raw = Math.max(0, Math.min(fullPull, raw + distance * fullPull))
      } else {
        const gain = holding ? TOUCH_GAIN : BASE_WHEEL_GAIN
        raw = Math.max(0, raw + (kick ? delta : delta * gain))
      }
      lastInput = now
      run()
    }

    const reset = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      mode = 'idle'
      raw = 0
      shown = 0
      holding = false
      mouseHeld = false
      gestureLimit = 0
      fullPull = 0
      portalClip = 0
      autoScroll = null
      bloomAnim = null
      footerHeight = 0
      if (spacerRef.current) spacerRef.current.style.height = '0px'
      handoffActive = false
      if (!disposed && megaOpenRef.current) setMegaOpen(false)
      wheel.reset()
      paint()
    }
    resetRef.current = reset

    // Turn off the browser's own overscroll so it never bounces on top of ours.
    // On touch screens only do that in the lower half of the page, so iOS/Android
    // pull-to-refresh at the top keeps working.
    let customOverscroll = false
    const syncOverscroll = () => {
      const want = enabled && (finePointer.matches || window.scrollY > (root.scrollHeight - root.clientHeight) / 2)
      if (want !== customOverscroll) {
        customOverscroll = want
        root.classList.toggle('has-custom-overscroll', want)
      }
    }
    const updateAvailability = () => {
      enabled = !reducedMotion.matches
      syncOverscroll()
      if (!enabled) reset()
    }

    // innerHeight tracks the mobile toolbar collapsing, clientHeight does not.
    const isAtBottom = () =>
      window.scrollY + Math.max(window.innerHeight, root.clientHeight) >= root.scrollHeight - 2

    const isInsideScroller = (event: Event) => {
      for (const target of event.composedPath()) {
        if (!(target instanceof HTMLElement) || target === document.body || target === root) continue
        if (target.scrollHeight > target.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(target).overflowY)) return true
      }
      return false
    }

    // Catch the spring where it is, without adding distance or advancing the poem.
    const catchPull = () => {
      if (mode !== 'return' || shown <= 0) return
      raw = unrubber(shown, limit())
      mode = 'input'
    }
    const onMouseDown = (event: MouseEvent) => {
      if (!enabled || mode === 'footer' || (event.button !== 0 && event.button !== 1)) return
      if (event.target instanceof Element && event.target.closest('[role="dialog"], .cmdk-overlay')) return
      if (mode === 'idle' && !isAtBottom()) return
      mouseHeld = true
      catchPull()
    }
    const onMouseUp = (event: MouseEvent) => {
      if (!mouseHeld || (event.buttons & 5) !== 0) return
      mouseHeld = false
      if (!holding && !(fullPull && raw >= fullPull)) startReturn()
    }

    // Wheel and trackpad.
    const onWheel = (event: WheelEvent) => {
      if (!enabled || event.defaultPrevented || event.ctrlKey) return
      if (event.target instanceof Element && event.target.closest('[role="dialog"], .cmdk-overlay')) return
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1
      const delta = event.deltaY * unit
      if (!Number.isFinite(delta) || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return

      // Once the footer is open it is ordinary page content: native scrolling, hands off.
      if (mode === 'footer') {
        if (delta < 0) autoScroll = null
        return
      }

      if (delta < 0) {
        wheel.reset()
        startReturn()
        return
      }

      if (!isAtBottom()) {
        wheel.reset()
        return
      }
      if (isInsideScroller(event)) return
      if (holding) return
      if (delta === 0) {
        if (mode === 'input') lastInput = performance.now()
        return
      }
      const action = wheel.feed(delta, event.timeStamp || performance.now())
      if (action === 'pull') addInput(delta)
      else if (action === 'hold' && mode === 'input') lastInput = performance.now()
      else if (action === 'release' && !fullPull && !mouseHeld) startReturn()
      // 'swallow': the trackpad is still coasting after the fingers lifted; ignore it.
    }

    // Touch.
    let touchY: number | null = null
    let touchIgnored = false
    const onTouchCancel = () => {
      touchY = null
      if (mode !== 'footer' && holding) startReturn()
      holding = false
    }
    const onTouchStart = (event: TouchEvent) => {
      if (mode === 'footer') {
        autoScroll = null
        touchY = null
        return
      }
      if (!enabled || event.touches.length !== 1) {
        // A second finger (or a disabled page) ends the pull like a cancel does.
        onTouchCancel()
        return
      }
      touchY = event.touches[0].clientY
      touchIgnored =
        isInsideScroller(event) ||
        (event.target instanceof Element && Boolean(event.target.closest('[role="dialog"], .cmdk-overlay')))
      if (!touchIgnored && mode !== 'idle' && isAtBottom()) {
        catchPull()
        holding = true
      }
    }
    const onTouchMove = (event: TouchEvent) => {
      if (mode === 'footer') return
      if (!enabled || touchY === null || touchIgnored || event.touches.length !== 1) return
      const y = event.touches[0].clientY
      const delta = touchY - y // positive while the finger moves up
      touchY = y
      if (!holding) {
        if (!isAtBottom() || delta <= 0) return
        holding = true
      }
      if (event.cancelable) event.preventDefault()
      addInput(delta)
      if (raw === 0) {
        holding = false
        reset()
      }
    }
    const onTouchEnd = () => {
      touchY = null
      if (!holding) return
      // The last move and release can arrive before the next animation frame.
      if (fullPull && raw >= fullPull) commitPull(performance.now())
      else startReturn()
    }

    // Scroll: catch flings that land on the end, and drop the stretch if the page
    // gets scrolled some other way (keyboard, scrollbar, anchor link).
    let lastScrollY = window.scrollY
    let lastScrollT = performance.now()
    let scrollVelocity = 0
    const onScroll = () => {
      const now = performance.now()
      const dt = Math.max(1, now - lastScrollT)
      const instant = (window.scrollY - lastScrollY) / dt
      scrollVelocity = dt > 120 ? instant : scrollVelocity * 0.4 + instant * 0.6
      lastScrollY = window.scrollY
      lastScrollT = now
      syncOverscroll()
      if (mode === 'footer') {
        syncFooterFromScroll()
        return
      }
      const atBottom = isAtBottom()
      // Only a real scroll away from the end cancels the stretch; the mobile
      // toolbar showing or hiding nudges isAtBottom without the page moving.
      if (mode !== 'idle' && !holding && window.scrollY < gestureScrollY - 8) {
        startReturn(now)
        return
      }
      if (enabled && !finePointer.matches && touchY === null && mode === 'idle' &&
        atBottom && scrollVelocity > MOMENTUM_MIN_VELOCITY) {
        addInput(Math.min(scrollVelocity, 4) * MOMENTUM_KICK, true)
        scrollVelocity = 0
      }
    }

    const onResize = () => {
      syncOverscroll()
      if (mode === 'footer') {
        footerHeight = megaFooterHeightPx(root.clientHeight)
        if (spacerRef.current) spacerRef.current.style.height = `${footerHeight}px`
        megaRef.current?.style.setProperty('--mega-h', `${footerHeight}px`)
        syncFooterFromScroll()
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || mode !== 'footer') return
      if (event.key === 'Escape') {
        autoScroll = null
        const vh = window.innerHeight || root.clientHeight
        const revealed = Math.max(0, vh - wrapper.getBoundingClientRect().bottom)
        window.scrollTo({ top: Math.max(0, window.scrollY - revealed - 140), behavior: 'smooth' })
      } else if (autoScroll && SCROLL_KEYS.includes(event.key)) {
        autoScroll = null
      }
    }
    const onBlur = () => {
      if (mode !== 'footer') reset()
    }
    updateAvailability()
    finePointer.addEventListener('change', updateAvailability)
    reducedMotion.addEventListener('change', updateAvailability)
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('mouseup', onMouseUp, true)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchCancel, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('blur', onBlur)
    window.addEventListener('keydown', onKeyDown)

    return () => {
      unwatchTheme()
      window.removeEventListener('resize', measurePoem)
      disposed = true
      resetRef.current = null
      reset()
      root.classList.remove('has-custom-overscroll')
      finePointer.removeEventListener('change', updateAvailability)
      reducedMotion.removeEventListener('change', updateAvailability)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('mouseup', onMouseUp, true)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchCancel)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <>
      <div ref={wrapperRef} className="bottom-bounce-wrapper">
        {children}
      </div>
      {enableEndPoem && <div ref={spacerRef} className="bottom-mega-footer-spacer" aria-hidden="true" />}
      <div ref={glowRef} className="bottom-overscroll-gradient" aria-hidden="true" style={{ opacity: 0 }} />
      {enableEndPoem && (
        <div ref={poemRef} className="bottom-end-poem" aria-hidden="true">
          <div className="bottom-end-poem-inner">
          {POEM.map(({ line, words }) => (
            <p key={line.text} className={`bottom-end-line is-voice-${line.voice} is-${line.role}`}>
              {words.map(({ word, index }) => (
                <span key={index}>
                  <span className="bottom-end-word" data-word-index={index}>
                    {word}
                  </span>{' '}
                </span>
              ))}
            </p>
          ))}
          </div>
        </div>
      )}
      {enableEndPoem && (
        <aside
          ref={megaRef}
          className={`bottom-mega-footer is-${megaTone}${megaOpen ? ' is-open' : ''}`}
          aria-hidden={!megaOpen}
          aria-label="Closing footer"
        >
          <div className="bottom-mega-footer-inner">
          <div ref={metaRef} className="bottom-mega-footer-meta">
            <div className="bottom-mega-footer-id">
              <p className="bottom-mega-footer-name">Peter Shao</p>
              <p className="bottom-mega-footer-sub">Oakville &amp; Waterloo, ON · Computer Engineering &rsquo;31</p>
            </div>
            <div className="bottom-mega-footer-signoff">
              <p className="bottom-mega-footer-thanks">Thanks for reading.</p>
              <p className="bottom-mega-footer-cue">Scroll up to return</p>
            </div>
          </div>
          <div ref={brandRef} className="bottom-mega-footer-brand">
            PETERYHS<span className="bottom-mega-footer-dot">.</span>
          </div>
          </div>
        </aside>
      )}
    </>
  )
}

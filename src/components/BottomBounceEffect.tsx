import { useEffect, useRef, useState, type ReactNode } from 'react'
import { END_POEM_LINES } from '../content/endPoem'
import { discover } from '../hooks/secrets'
import { footerParallax, horizonGlow, lineRiseProgress, poemKeyframes, poemOffset, readingSpan, touchLineSpan, touchWordProgress, wordEmergence, wordFade } from './endPoemEngine'
import { EndLandscape } from './EndLandscape'
import { usePlainBounce } from './usePlainBounce'

const POEM = END_POEM_LINES.map((line) => ({ line, words: line.text.split(' ') }))
const randomTone = () => Math.random() < 0.5 ? 'blue' : 'yellow'

function focusWithoutScrolling(element: HTMLElement | null) {
  if (!element) return
  const previous = element.getAttribute('tabindex')
  if (previous === null) element.setAttribute('tabindex', '-1')
  element.focus({ preventScroll: true })
  if (previous === null) element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true })
}

export function BottomBounceEffect({ children, enableEndPoem = false }: { children: ReactNode; enableEndPoem?: boolean }) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const bounceGlowRef = useRef<HTMLDivElement>(null)
  const poemRef = useRef<HTMLElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const [tone, setTone] = useState(randomTone)
  usePlainBounce(wrapperRef, bounceGlowRef, !enableEndPoem)

  useEffect(() => {
    const poem = poemRef.current
    const ending = poem?.parentElement
    const footer = footerRef.current
    const glow = glowRef.current
    const wrapper = wrapperRef.current
    const inner = poem?.querySelector<HTMLElement>('.bottom-end-poem-inner')
    const track = wrapper?.parentElement
    const landscape = poem?.querySelector<HTMLElement>('.end-landscape')
    const sun = landscape?.querySelector<HTMLElement>('.end-sun')
    if (!enableEndPoem || !sun || !ending || !poem || !inner || !landscape || !footer || !glow || !wrapper || !track) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const touch = window.matchMedia('(pointer: coarse)')
    // Only the light and ink ease between wheel notches. All positions
    // follow the actual scroll, even if the reader reverses mid-reveal.
    const lines = Array.from(poem.querySelectorAll<HTMLElement>('.bottom-end-line'), (element) => ({
      element,
      top: 0,
      height: 0,
      progress: -1,
      position: -1,
      words: Array.from(element.querySelectorAll<HTMLElement>('.bottom-end-word')),
    }))
    let frame = 0
    let current = 0
    let target = 0
    let previousTime = 0
    let poemHeight = 0
    let sunDepth = 0
    let sunSize = 0
    let poemWidth = 0
    let footerHeight = 0
    let touchHeight = 0
    let extra = 0
    let offset = 0
    let start = 0
    let end = 0
    let animations: Animation[] = []

    // The browser can scroll before a JS scroll event arrives. Keep both
    // surfaces on the same scroll timeline so they never have to catch up.
    const timeline = typeof ViewTimeline !== 'undefined' && CSS.supports('animation-range: entry-crossing 1px')
      ? new ViewTimeline({ subject: poem, inset: '0px' })
      : null
    const stopAnimations = () => {
      animations.forEach(animation => animation.cancel())
      animations = []
    }

    const setOffset = (next: number) => {
      if (offset === next) return
      offset = next
      const value = offset ? `${offset}px` : ''
      // Anchor navigation needs the offset even with a native timeline.
      wrapper.style.setProperty('--end-offset', value)
      if (timeline) return
      wrapper.style.translate = offset && !touch.matches ? '0 var(--end-offset)' : ''
      poem.style.setProperty('--end-offset', touch.matches ? '' : value)
    }

    const syncPosition = (top: number) => {
      const depth = Math.max(0, (touch.matches ? touchHeight : window.innerHeight) - top)
      setOffset(poemOffset(depth, start, end, extra))
      target = depth - offset
      if (touch.matches) {
        // Sticky handles the scroll itself. Only move the pinned content in
        // the direction of the swipe, never counter-scroll it after a frame.
        const rise = Math.min(end - start, Math.max(0, target - start))
        const value = rise ? `${rise}px` : ''
        track.style.setProperty('--rise', value)
        poem.style.setProperty('--rise', value)
      }
    }

    const paint = () => {
      const light = horizonGlow(target, sunDepth, sunSize, poemWidth, current)
      // On short screens the sun can rise before the sticky box releases.
      // Follow it only by the distance that native sticky positioning misses.
      const lift = Math.max(0, Math.min(target - sunDepth, extra - offset))
      glow.style.transform = `translateY(${-lift}px) scale(${light.scaleX}, ${light.scaleY})`
      glow.style.opacity = String(light.opacity)
      for (const [i, line] of lines.entries()) {
        const span = touch.matches ? touchLineSpan(line.top, lines[i + 1]?.top, end) : undefined
        const progress = lineRiseProgress(current, line.top, line.height, span)
        const position = touch.matches ? progress : lineRiseProgress(target, line.top, line.height)
        if (line.progress === progress && line.position === position) continue
        const moved = line.position !== position
        line.position = position
        line.progress = progress
        if (i === 0 && progress > 0) discover('bounce')
        if (i === lines.length - 1 && progress === 1) discover('endpoem')
        line.words.forEach((word, index) => {
          const p = touch.matches
            ? touchWordProgress(progress, index, line.words.length)
            : wordFade(progress, index, line.words.length)
          if (moved) {
            const lift = touch.matches ? p : wordFade(position, index, line.words.length)
            const rise = wordEmergence(lift).risePx
            word.style.translate = rise ? `0 ${rise.toFixed(2)}px` : ''
          }
          if (p === 0 || p === 1) {
            word.style.opacity = String(p)
            word.style.filter = ''
            word.style.removeProperty('--word-heat')
            return
          }
          const emergence = wordEmergence(p)
          word.style.opacity = emergence.opacity.toFixed(3)
          word.style.filter = `blur(${emergence.blurPx.toFixed(2)}px)`
          word.style.setProperty('--word-heat', emergence.glowStrength.toFixed(3))
        })
      }

      const parallax = footerParallax((target - poemHeight) / footerHeight, footerHeight)
      if (brandRef.current) brandRef.current.style.translate = touch.matches ? '' : `0 ${parallax.brandY.toFixed(2)}px`
      if (metaRef.current) {
        metaRef.current.style.translate = touch.matches ? '' : `0 ${parallax.metaY.toFixed(2)}px`
        metaRef.current.style.opacity = String(parallax.metaOpacity)
      }
    }

    const tick = (now: number) => {
      frame = 0
      const dt = Math.max(0, now - previousTime)
      previousTime = now
      // Bound the visual lag on a fling or a jump via End / the scroll bar.
      current = Math.max(target - 140, Math.min(target + 140, current))
      current += (target - current) * (1 - Math.exp(-dt / 85))
      if (target === 0 || Math.abs(target - current) < 0.25) current = target
      paint()
      if (current !== target) frame = requestAnimationFrame(tick)
    }

    const update = () => {
      if (reduced.matches) return
      const previous = target
      syncPosition(poem.getBoundingClientRect().top)
      if (target === previous) return
      if (touch.matches || target < previous) {
        // Swiping and reversing should never play a delayed return animation.
        if (frame) cancelAnimationFrame(frame)
        frame = 0
        current = target
        paint()
        // Pick the next scene only once this one is completely out of sight.
        if (target === 0) setTone(randomTone())
        return
      }
      if (target === current || frame) return
      previousTime = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      stopAnimations()
      if (reduced.matches) {
        setOffset(0)
        return
      }
      const innerBox = inner.getBoundingClientRect()
      for (const line of lines) {
        const rect = line.element.getBoundingClientRect()
        line.top = rect.top - innerBox.top
        line.height = rect.height
        line.position = -1
      }
      start = Math.max(0, lines[0].top - 64)
      const last = lines[lines.length - 1]
      end = last.top + last.height + 72
      if (touch.matches) {
        // The sticky interval starts when the first line reaches the glow.
        // Its stable CSS viewport keeps toolbar changes out of word motion.
        track.style.setProperty('--page-height', `${wrapper.getBoundingClientRect().height}px`)
        for (const element of [poem, track]) {
          element.style.setProperty('--pin-start', `${start}px`)
          element.style.setProperty('--pin-rise', `${end - start}px`)
        }
        const pinTop = parseFloat(getComputedStyle(inner).top)
        touchHeight = Number.isFinite(pinTop) ? pinTop + start : window.innerHeight
      } else {
        ending.style.setProperty('--end-reading-span', `${readingSpan(start, end)}px`)
      }
      const box = poem.getBoundingClientRect()
      extra = touch.matches ? Math.max(0, box.height - innerBox.height) : parseFloat(getComputedStyle(inner).marginBottom) || 0
      poemHeight = box.height - extra
      poemWidth = box.width
      const sunBox = sun.getBoundingClientRect()
      sunSize = sunBox.width
      sunDepth = sunBox.top - landscape.getBoundingClientRect().top + sunBox.height / 2
      footerHeight = footer.getBoundingClientRect().height || 1
      if (!touch.matches && timeline && extra > 0) {
        const keyframes = poemKeyframes(start, end, extra)
        animations = [wrapper, inner].map(element => element.animate(keyframes, {
          timeline,
          rangeStart: `entry-crossing ${start}px`,
          rangeEnd: `entry-crossing ${end + extra}px`,
          fill: 'forwards',
        }))
      }
      syncPosition(box.top)
      current = target
      paint()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || reduced.matches || poem.getBoundingClientRect().top >= window.innerHeight) return
      if (document.querySelector('[role="dialog"], dialog[open], .cmdk-overlay')) return
      const siteFooter = wrapper.querySelector<HTMLElement>('.site-footer')
      if (!siteFooter) return
      // Aim at the footer's unshifted position, before resistance starts.
      window.scrollBy({ top: siteFooter.getBoundingClientRect().bottom - offset - window.innerHeight, behavior: 'smooth' })
      focusWithoutScrolling(siteFooter)
    }

    // Observe actual layout changes (rotation, late fonts). The mobile
    // browser toolbar can resize the visible edge without changing layout.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    const viewportChanged = () => touch.matches && observer ? update() : resize()
    for (const line of lines) observer?.observe(line.element)
    observer?.observe(footer)
    observer?.observe(poem)
    observer?.observe(wrapper)
    resize()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', viewportChanged, { passive: true })
    const pointerChanged = () => {
      setOffset(0)
      resize()
    }
    touch.addEventListener('change', pointerChanged)
    window.addEventListener('keydown', onKeyDown)
    reduced.addEventListener('change', resize)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      stopAnimations()
      setOffset(0)
      observer?.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', viewportChanged)
      touch.removeEventListener('change', pointerChanged)
      window.removeEventListener('keydown', onKeyDown)
      reduced.removeEventListener('change', resize)
    }
  }, [enableEndPoem])

  const backToTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
    focusWithoutScrolling(wrapperRef.current?.querySelector<HTMLElement>('#top') ?? wrapperRef.current)
  }

  let wordIndex = 0
  return (
    <>
      <div className={enableEndPoem ? 'bottom-bounce-track' : undefined}>
        <div ref={wrapperRef} className="bottom-bounce-wrapper">{children}</div>
      </div>
      {!enableEndPoem && <div ref={bounceGlowRef} className="bottom-overscroll-gradient" aria-hidden="true" style={{ opacity: 0 }} />}
      {enableEndPoem && (
        <div className={`bottom-ending is-${tone}`}>
          <section ref={poemRef} className="bottom-end-poem" aria-label="Minecraft End Poem by Julian Gough">
            <div className="bottom-end-poem-inner">
              {POEM.map(({ line, words }) => (
                <p key={line.text} className={`bottom-end-line is-voice-${line.voice} is-${line.role}`}>
                  {words.map((word) => {
                    const index = wordIndex++
                    return (
                      <span key={index}>
                        <span className="bottom-end-word" data-word-index={index}>{word}</span>{' '}
                      </span>
                    )
                  })}
                </p>
              ))}
              <EndLandscape />
            </div>
            <div ref={glowRef} className="bottom-end-glow" aria-hidden="true" />
          </section>
          <aside ref={footerRef} className={`bottom-mega-footer is-${tone}`} aria-label="Closing footer">
            <div className="bottom-mega-footer-inner">
              <div ref={metaRef} className="bottom-mega-footer-meta">
                <div className="bottom-mega-footer-id">
                  <p className="bottom-mega-footer-name">Peter Shao</p>
                  <p className="bottom-mega-footer-sub">Oakville &amp; Waterloo, ON · Computer Engineering &rsquo;31</p>
                </div>
                <div className="bottom-mega-footer-signoff">
                  <p className="bottom-mega-footer-thanks">Thanks for reading.</p>
                  <button className="bottom-mega-footer-cue" type="button" onClick={backToTop}>Back to top ↑</button>
                </div>
              </div>
              <div ref={brandRef} className="bottom-mega-footer-brand">
                PETERYHS<span className="bottom-mega-footer-dot">.</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}

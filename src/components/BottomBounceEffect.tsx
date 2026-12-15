import { useEffect, useRef, useState, type ReactNode } from 'react'
import { END_POEM_LINES } from '../content/endPoem'
import { discover } from '../hooks/secrets'
import { footerParallax, horizonGlow, lineRiseProgress, WORD_SCROLL_PX, wordEmergence, wordFade } from './endPoemEngine'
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
    const firstLine = poem?.querySelector<HTMLElement>('.bottom-end-line')
    const sun = poem?.querySelector<HTMLElement>('.end-sun')
    if (!enableEndPoem || !sun || !ending || !poem || !inner || !firstLine || !footer || !glow || !wrapper) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const words = Array.from(poem.querySelectorAll<HTMLElement>('.bottom-end-word'))
    let viewport = 0
    let firstTop = 0
    let sunDepth = 0
    let sunSize = 0
    let width = 0
    let footerHeight = 0
    let previousDepth = 0
    let previousProgress = -1

    const update = () => {
      if (reduced.matches) return
      // Only measure the section in normal flow. Sticky positioning and
      // individual word lifts never feed back into the scroll distance.
      const box = poem.getBoundingClientRect()
      const depth = Math.max(0, viewport - box.top)
      if (!depth && !previousDepth && previousProgress >= 0) return
      if (!depth && previousDepth) setTone(randomTone())
      previousDepth = depth

      const progress = lineRiseProgress(depth, firstTop)
      for (const [index, word] of words.entries()) {
        const p = wordFade(progress, index)
        if (previousProgress >= 0 && p === wordFade(previousProgress, index)) continue
        const { opacity, blurPx, glowStrength, risePx } = wordEmergence(p)
        word.style.opacity = opacity.toFixed(3)
        word.style.translate = risePx ? `0 ${risePx.toFixed(2)}px` : ''
        word.style.filter = p > 0 && p < 1 ? `blur(${blurPx.toFixed(2)}px)` : ''
        word.style.setProperty('--word-heat', glowStrength ? glowStrength.toFixed(3) : '')
        if (index === 0 && p > 0) discover('bounce')
        if (index === words.length - 1 && p === 1) discover('endpoem')
      }
      previousProgress = progress

      const light = horizonGlow(window.innerHeight - box.top, sunDepth, sunSize, width)
      glow.style.transform = `scale(${light.scaleX}, ${light.scaleY})`
      glow.style.opacity = String(light.opacity)

      const parallax = footerParallax((window.innerHeight - box.bottom) / footerHeight, footerHeight)
      if (brandRef.current) brandRef.current.style.translate = `0 ${parallax.brandY.toFixed(2)}px`
      if (metaRef.current) {
        metaRef.current.style.translate = `0 ${parallax.metaY.toFixed(2)}px`
        metaRef.current.style.opacity = String(parallax.metaOpacity)
      }
    }

    const resize = () => {
      if (reduced.matches) return
      // Use the same stable viewport as CSS so mobile browser bars cannot
      // advance the poem when they open or close.
      viewport = parseFloat(getComputedStyle(ending).minHeight) || window.innerHeight
      footerHeight = footer.getBoundingClientRect().height || 1
      inner.style.setProperty('--footer-height', `${footerHeight}px`)
      const scene = inner.getBoundingClientRect()
      firstTop = firstLine.getBoundingClientRect().top - scene.top
      const sunBox = sun.getBoundingClientRect()
      sunSize = sunBox.width
      sunDepth = sunBox.top - scene.top + sunBox.height / 2
      width = scene.width
      inner.style.setProperty('--scene-height', `${scene.height}px`)
      // Leave one beat to read the final word before the footer enters.
      poem.style.minHeight = `${firstTop + (words.length + 1) * WORD_SCROLL_PX}px`
      update()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || reduced.matches || poem.getBoundingClientRect().top >= window.innerHeight) return
      if (document.querySelector('[role="dialog"], dialog[open], .cmdk-overlay')) return
      const siteFooter = wrapper.querySelector<HTMLElement>('.site-footer')
      if (!siteFooter) return
      window.scrollBy({ top: siteFooter.getBoundingClientRect().bottom - window.innerHeight, behavior: 'smooth' })
      focusWithoutScrolling(siteFooter)
    }

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(inner)
    observer?.observe(firstLine)
    observer?.observe(footer)
    observer?.observe(wrapper)
    resize()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', onKeyDown)
    reduced.addEventListener('change', resize)
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', resize)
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
      <div ref={wrapperRef} className="bottom-bounce-wrapper">{children}</div>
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

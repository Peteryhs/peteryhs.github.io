import { useEffect, useRef, useState, type ReactNode } from 'react'
import { END_POEM_LINES } from '../content/endPoem'
import { discover } from '../hooks/secrets'
import { footerParallax, horizonGlow, lineRiseProgress, pageRise, WORD_SCROLL_PX, wordEmergence, wordFade } from './endPoemEngine'
import { EndLandscape } from './EndLandscape'
import { usePlainBounce } from './usePlainBounce'

const EDGE_GAP = 64
const POEM = END_POEM_LINES.map((line) => ({ line, words: line.text.split(' ') }))
const randomTone = () => Math.random() < 0.5 ? 'blue' : 'yellow'

function focusWithoutScrolling(element: HTMLElement | null) {
  if (!element) return
  const previous = element.getAttribute('tabindex')
  if (previous === null) element.setAttribute('tabindex', '-1')
  element.focus({ preventScroll: true })
  if (previous === null) element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true })
}

interface BottomBounceProps {
  children: ReactNode
  enableEndPoem?: boolean
  siteFooter?: ReactNode
}

export function BottomBounceEffect({ children, enableEndPoem = false, siteFooter }: BottomBounceProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const bounceGlowRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLElement>(null)
  const glowRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const [tone, setTone] = useState(randomTone)
  usePlainBounce(wrapperRef, bounceGlowRef, !enableEndPoem)

  useEffect(() => {
    const track = trackRef.current
    const ending = track?.parentElement
    const footer = footerRef.current
    const glow = glowRef.current
    const wrapper = wrapperRef.current
    const inner = track?.querySelector<HTMLElement>('.bottom-end-poem')
    const stage = track?.querySelector<HTMLElement>('.bottom-end-stage')
    const firstLine = inner?.querySelector<HTMLElement>('.bottom-end-line')
    const landscape = track?.querySelector<HTMLElement>('.end-landscape')
    const lastLine = track?.querySelector<HTMLElement>('.bottom-end-line.is-wake')
    const copyright = stage?.querySelector<HTMLElement>('.site-footer')
    const sun = track?.querySelector<HTMLElement>('.end-sun')
    if (!enableEndPoem || !sun || !ending || !track || !inner || !stage || !firstLine || !lastLine || !landscape || !footer || !glow || !wrapper) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const words = Array.from(track.querySelectorAll<HTMLElement>('.bottom-end-word'))
    let viewport = 0
    let readingHeight = 0
    let rise = 0
    let copyrightBottom = 0
    let sunDepth = 0
    let sunSize = 0
    let width = 0
    let footerHeight = 0
    let visible = false
    let previousProgress = -1

    const update = () => {
      if (reduced.matches) return
      // Only measure the section in normal flow. Sticky positioning and
      // individual word lifts never feed back into the scroll distance.
      const box = track.getBoundingClientRect()
      const depth = Math.max(0, viewport - box.top)
      if (depth <= copyrightBottom && !visible && previousProgress >= 0) return
      if (depth <= copyrightBottom && visible) setTone(randomTone())
      visible = depth > copyrightBottom

      const progress = lineRiseProgress(depth, readingHeight)
      // Move a single sticky box upward. The browser handles normal scroll
      // on either side of the reveal, including when the reader reverses.
      const lifted = pageRise(progress, words.length, rise)
      stage.style.top = `${viewport - readingHeight - lifted}px`
      // scrollIntoView includes the sticky offset of its target.
      const offset = Math.min(progress, words.length) * WORD_SCROLL_PX - lifted
      wrapper.style.setProperty('--end-offset', offset ? `${offset}px` : '')
      const after = Math.max(0, progress - words.length) * WORD_SCROLL_PX
      landscape.style.opacity = String(Math.min(1, after / EDGE_GAP))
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

      const light = horizonGlow(window.innerHeight - box.top - copyrightBottom, sunDepth, sunSize, width)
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
      if (reduced.matches) {
        wrapper.style.removeProperty('--end-offset')
        return
      }
      // Use the same stable viewport as CSS so mobile browser bars cannot
      // advance the poem when they open or close.
      viewport = parseFloat(getComputedStyle(ending).minHeight) || window.innerHeight
      footerHeight = footer.getBoundingClientRect().height || 1
      inner.style.setProperty('--footer-height', `${footerHeight}px`)
      const page = stage.getBoundingClientRect()
      copyrightBottom = copyright ? copyright.getBoundingClientRect().bottom - page.top : 0
      const firstBottom = firstLine.getBoundingClientRect().bottom
      readingHeight = firstBottom - page.top + EDGE_GAP
      rise = lastLine.getBoundingClientRect().bottom - firstBottom

      // Part of the scroll is already covered by the distance the page rises.
      // Subtract it so the sticky boundary releases exactly on the final word.
      const scene = inner.getBoundingClientRect()
      track.style.setProperty('--scene-height', `${scene.height}px`)
      track.style.setProperty('--track-height', `${page.height + words.length * WORD_SCROLL_PX - rise}px`)
      previousProgress = -1
      const sunBox = sun.getBoundingClientRect()
      sunSize = sunBox.width
      // On short screens the sun can already be at the edge when the sky fades in.
      const revealEnd = readingHeight + words.length * WORD_SCROLL_PX
      sunDepth = Math.max(sunBox.top - track.getBoundingClientRect().top, revealEnd) + sunBox.height / 2 - copyrightBottom
      width = scene.width
      update()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || reduced.matches || !copyright) return
      const distance = track.getBoundingClientRect().top + copyrightBottom - window.innerHeight
      if (distance >= 0) return
      if (document.querySelector('[role="dialog"], dialog[open], .cmdk-overlay')) return
      // Return to the copyright's position in flow, before it became sticky.
      window.scrollBy({ top: distance, behavior: 'smooth' })
      focusWithoutScrolling(copyright)
    }

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(inner)
    observer?.observe(stage)
    observer?.observe(firstLine)
    observer?.observe(lastLine)
    observer?.observe(footer)
    observer?.observe(wrapper)
    observer?.observe(sun)
    resize()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', onKeyDown)
    reduced.addEventListener('change', resize)
    return () => {
      observer?.disconnect()
      wrapper.style.removeProperty('--end-offset')
      stage.style.top = ''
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
    <div className={enableEndPoem ? `bottom-ending is-${tone}` : undefined}>
      <div ref={trackRef} className={enableEndPoem ? 'bottom-end-track' : undefined}>
        <div className={enableEndPoem ? 'bottom-end-stage' : undefined}>
          <div ref={wrapperRef} className="bottom-bounce-wrapper">{children}</div>
          {enableEndPoem && (
            <>
              <div className="longform-content">
                <div className="longform-container">{siteFooter}</div>
              </div>
              <section className="bottom-end-poem" aria-label="Minecraft End Poem by Julian Gough">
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
              </section>
            </>
          )}
        </div>
        {enableEndPoem && (
          <>
            <EndLandscape />
            <div ref={glowRef} className="bottom-end-glow" aria-hidden="true" />
          </>
        )}
      </div>
      {!enableEndPoem && <div ref={bounceGlowRef} className="bottom-overscroll-gradient" aria-hidden="true" style={{ opacity: 0 }} />}
      {enableEndPoem && (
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
      )}
    </div>
  )
}

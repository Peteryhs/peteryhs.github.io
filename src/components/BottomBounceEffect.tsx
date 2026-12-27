import { useEffect, useRef, useState, type ReactNode } from 'react'
import { END_POEM_LINES } from '../content/endPoem'
import { discover } from '../hooks/secrets'
import { footerParallax, horizonGlow, lineRiseProgress, pullDistance, WORD_SCROLL_PX, wordEmergence, wordFade } from './endPoemEngine'
import { EndLandscape } from './EndLandscape'
import { createPoemElastic, type PoemView } from './poemElastic'
import { usePlainBounce } from './usePlainBounce'

const EDGE_GAP = 64
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape']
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
    let lineFraction = 0
    let light = 0
    let footerHeight = 0
    let visible = false
    let previousProgress = -1
    let anchorOffset = 0
    let near = true
    let pinnedTop = ''

    // scrollIntoView includes the sticky offset of its target. Set it on the
    // sections themselves: a variable on the wrapper restyles the whole page.
    const offsetAnchors = (offset: number) => {
      if (offset === anchorOffset) return
      anchorOffset = offset
      for (const section of wrapper.querySelectorAll<HTMLElement>('.longform-section')) {
        section.style.scrollMarginTop = offset ? `calc(2rem + ${offset}px)` : ''
      }
    }

    const total = words.length * WORD_SCROLL_PX
    const coarse = window.matchMedia('(pointer: coarse)')
    const layout = () => ({ lead: readingHeight - copyrightBottom, rise, total, light, viewport, coarse: coarse.matches })
    // Scroll position of the last word, which is not the same as its reading position.
    const openAt = () => pullDistance(layout()) - (readingHeight - copyrightBottom)
    // Only measure the section in normal flow. Sticky positioning and
    // individual word lifts never feed back into the scroll distance.
    const read = () => viewport - track.getBoundingClientRect().top - readingHeight

    const paint = ({ position, lift }: PoemView) => {
      if (reduced.matches) return
      const box = track.getBoundingClientRect()
      const distance = viewport - box.top - readingHeight
      const depth = Math.max(0, position + readingHeight)
      // Move a single sticky box. The browser handles normal scroll on either
      // side of the reveal, including when the reader reverses.
      const top = `${viewport - readingHeight - lift}px`
      if (top !== pinnedTop) {
        pinnedTop = top
        stage.style.top = top
      }
      offsetAnchors(Math.max(0, Math.min(openAt() - rise, distance - lift)))
      const progress = lineRiseProgress(depth, readingHeight)
      const closed = depth <= copyrightBottom + 0.01
      if (closed && !visible && previousProgress >= 0) return
      if (closed && visible) setTone(randomTone())
      visible = !closed

      const after = Math.max(0, position - total)
      landscape.style.opacity = String(Math.min(1, after / EDGE_GAP))
      for (const [index, word] of words.entries()) {
        const p = wordFade(progress, index, words.length)
        if (previousProgress >= 0 && p === wordFade(previousProgress, index, words.length)) continue
        const { opacity, blurPx, glowStrength, risePx } = wordEmergence(p)
        word.style.opacity = opacity.toFixed(3)
        word.style.translate = risePx ? `0 ${risePx.toFixed(2)}px` : ''
        word.style.filter = p > 0 && p < 1 ? `blur(${blurPx.toFixed(2)}px)` : ''
        word.style.setProperty('--word-heat', glowStrength ? glowStrength.toFixed(3) : '')
        if (index === 0 && p > 0) discover('bounce')
        if (index === words.length - 1 && p === 1) discover('endpoem')
      }
      previousProgress = progress

      const horizon = horizonGlow(window.innerHeight - box.top - copyrightBottom + position - distance, readingHeight - copyrightBottom, readingHeight - copyrightBottom + total, sunDepth, lineFraction)
      glow.style.transform = `scale(${horizon.scaleX}, ${horizon.scaleY})`
      glow.style.opacity = String(horizon.opacity)

      const parallax = footerParallax((window.innerHeight - box.bottom) / footerHeight, footerHeight)
      if (brandRef.current) brandRef.current.style.translate = `0 ${parallax.brandY.toFixed(2)}px`
      if (metaRef.current) {
        metaRef.current.style.translate = `0 ${parallax.metaY.toFixed(2)}px`
        metaRef.current.style.opacity = String(parallax.metaOpacity)
      }
    }

    const elastic = createPoemElastic({
      read,
      layout,
      paint,
      enabled: () => near && !reduced.matches,
    })

    // The rest of the page scrolls without measuring anything down here.
    const proximity = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
      near = entries[entries.length - 1].isIntersecting
      elastic.draw()
    }, { rootMargin: '100% 0px' })

    const resize = () => {
      if (reduced.matches) {
        elastic.finish()
        pinnedTop = ''
        stage.style.top = ''
        offsetAnchors(0)
        return
      }
      // Use the same stable viewport as CSS so mobile browser bars cannot
      // advance the poem when they open or close.
      viewport = parseFloat(getComputedStyle(ending).minHeight) || window.innerHeight
      footerHeight = footer.getBoundingClientRect().height || 1
      inner.style.setProperty('--footer-height', `${footerHeight}px`)
      light = glow.offsetHeight
      const page = stage.getBoundingClientRect()
      copyrightBottom = copyright ? copyright.getBoundingClientRect().bottom - page.top : 0
      const firstBottom = firstLine.getBoundingClientRect().bottom
      readingHeight = firstBottom - page.top + EDGE_GAP
      rise = lastLine.getBoundingClientRect().bottom - firstBottom

      // Part of the scroll is already covered by the distance the page rises.
      // Subtract it so the sticky boundary releases exactly on the final word.
      const scene = inner.getBoundingClientRect()
      track.style.setProperty('--scene-height', `${scene.height}px`)
      track.style.setProperty('--track-height', `${page.height + openAt() - rise}px`)
      previousProgress = -1
      const sunBox = sun.getBoundingClientRect()
      // On short screens the sun can already be at the edge when the sky fades in.
      const revealEnd = readingHeight + total
      sunDepth = Math.max(sunBox.top - track.getBoundingClientRect().top + total - openAt(), revealEnd) + sunBox.height / 2 - copyrightBottom
      lineFraction = firstLine.getBoundingClientRect().width / Math.max(1, scene.width)
      elastic.draw()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.includes(event.key)) elastic.finish()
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
    proximity?.observe(inner)
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', onKeyDown)
    reduced.addEventListener('change', resize)
    coarse.addEventListener('change', resize)
    return () => {
      observer?.disconnect()
      proximity?.disconnect()
      offsetAnchors(0)
      stage.style.top = ''
      elastic.destroy()
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', onKeyDown)
      reduced.removeEventListener('change', resize)
      coarse.removeEventListener('change', resize)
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

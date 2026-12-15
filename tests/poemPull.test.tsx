import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BottomBounceEffect } from '../src/components/BottomBounceEffect'
import { WORD_SCROLL_PX } from '../src/components/endPoemEngine'
import { hasFound, resetSecrets } from '../src/hooks/secrets'

let sectionTop = 1000
const viewport = 800
const readingHeight = 304
const rise = 240
const revealTop = viewport - readingHeight
const copyrightBottom = 160
const sunCenter = 4600
const originalHeight = window.innerHeight
const rect = (top: number, height: number) => ({ top, bottom: top + height, height, left: 0, right: 800, width: 800, x: 0, y: top, toJSON: () => ({}) })
const originalRect = HTMLElement.prototype.getBoundingClientRect

function scrollToSection(top: number) {
  sectionTop = top
  act(() => {
    window.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(800)
  })
}

describe('native End Poem', () => {
  beforeEach(() => {
    resetSecrets()
    sectionTop = 1000
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: viewport })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const stageTop = Math.max(sectionTop, revealTop)
      if (this.classList.contains('bottom-end-track')) return rect(sectionTop, 4700)
      if (this.classList.contains('bottom-end-stage')) return rect(stageTop, 700)
      if (this.classList.contains('bottom-end-poem')) return rect(stageTop + 200, 500)
      if (this.classList.contains('end-sun')) return { ...rect(sectionTop + sunCenter - 25, 50), width: 50 }
      if (this.classList.contains('site-footer')) return rect(stageTop + copyrightBottom - 50, 50)
      if (this.classList.contains('bottom-end-line')) {
        const lift = this.classList.contains('is-wake') ? rise : 0
        return rect(stageTop + readingHeight - 64 - 24 + lift, 24)
      }
      if (this.classList.contains('bottom-mega-footer')) return rect(sectionTop + 4700, 350)
      return rect(0, 0)
    }
  })
  afterEach(() => {
    HTMLElement.prototype.getBoundingClientRect = originalRect
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    vi.restoreAllMocks()
    vi.useRealTimers()
  })
  const mount = () => render(
    <BottomBounceEffect enableEndPoem siteFooter={<footer className="site-footer">Footer</footer>}>
      <main><header id="top">Top</header></main>
    </BottomBounceEffect>,
  )

  it('runs the sunset only while the valley and tab are visible', () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    let intersect: (entries: { isIntersecting: boolean }[]) => void
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof intersect) { intersect = callback }
      observe = observe
      disconnect = disconnect
    })
    try {
      const { container, unmount } = mount()
      const scene = container.querySelector('.end-landscape')
      expect(observe).toHaveBeenCalledWith(container.querySelector('.end-valley'))
      expect(scene).not.toHaveAttribute('data-active')
      intersect!([{ isIntersecting: true }])
      expect(scene).toHaveAttribute('data-active')
      hidden.mockReturnValue(true)
      fireEvent(document, new Event('visibilitychange'))
      expect(scene).not.toHaveAttribute('data-active')
      hidden.mockReturnValue(false)
      fireEvent(document, new Event('visibilitychange'))
      expect(scene).toHaveAttribute('data-active')
      intersect!([{ isIntersecting: false }])
      expect(scene).not.toHaveAttribute('data-active')
      unmount()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps one palette throughout the reveal and draws again after a full exit', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.1)
    const { container } = mount()
    const scene = container.querySelector('.bottom-ending')
    const footer = container.querySelector('.bottom-mega-footer')
    scrollToSection(-400)
    random.mockReturnValue(0.9)
    scrollToSection(revealTop - 10)
    scrollToSection(-400)
    expect(scene).toHaveClass('is-blue')
    expect(footer).toHaveClass('is-blue')
    scrollToSection(800)
    random.mockReturnValue(0.1)
    scrollToSection(900)
    scrollToSection(-400)
    expect(scene).toHaveClass('is-yellow')
    expect(footer).toHaveClass('is-yellow')
  })

  it('hides the first word immediately when reversing past the start', () => {
    const { container } = mount()
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    scrollToSection(revealTop - 70)
    sectionTop = revealTop - 120
    fireEvent.scroll(window)
    act(() => { vi.advanceTimersByTime(32) })
    sectionTop = revealTop + 10
    fireEvent.scroll(window)
    expect(first.style.opacity).toBe('0')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('never lifts a word against a small upward scroll, even during the fade', () => {
    const { container } = mount()
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    const rise = () => parseFloat(first.style.translate.split(' ')[1] || '0')
    sectionTop = revealTop - 20
    fireEvent.scroll(window)
    act(() => { vi.advanceTimersByTime(32) })
    const before = rise()
    sectionTop = revealTop - 19
    fireEvent.scroll(window)
    expect(rise()).toBeGreaterThan(before)
    const held = first.style.cssText
    act(() => { vi.advanceTimersByTime(500) })
    expect(first.style.cssText).toBe(held)
  })

  it('holds the revealed words when scrolling stops and reverses with the page', () => {
    const { container } = mount()
    scrollToSection(revealTop - WORD_SCROLL_PX)
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    expect(first.style.opacity).toBe('1')
    expect(hasFound('bounce')).toBe(true)
    act(() => { vi.advanceTimersByTime(3000) })
    expect(first.style.opacity).toBe('1')
    scrollToSection(1000)
    expect(first.style.opacity).toBe('0')
    expect(container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!.style.transform).toBe('')
  })

  it('returns to the same partially glowing words after small or large scroll steps', () => {
    const { container } = mount()
    const painting = () => Array.from(container.querySelectorAll<HTMLElement>('.bottom-end-word'), (word) => word.style.cssText)
    scrollToSection(revealTop - 155)
    const partial = painting()
    expect(partial.some((style) => style.includes('--word-heat'))).toBe(true)
    expect(hasFound('endpoem')).toBe(false)
    scrollToSection(revealTop - 10)
    for (let px = 15; px <= 155; px += 5) scrollToSection(revealTop - px)
    expect(painting()).toEqual(partial)
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['fine', 'coarse'])('uses native scroll distance alone on a %s pointer', pointer => {
    const media = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
      ...media(query), matches: query === `(pointer: ${pointer})`,
    }))
    const scrollBy = vi.spyOn(window, 'scrollBy')
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { container } = mount()
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    const stage = container.querySelector<HTMLElement>('.bottom-end-stage')!
    const sky = container.querySelector<HTMLElement>('.end-landscape')!
    const words = [...container.querySelectorAll<HTMLElement>('.bottom-end-word')]
    const appearance = () => words.map(word => word.style.cssText)
    scrollToSection(revealTop)
    expect(hasFound('bounce')).toBe(false)
    scrollToSection(revealTop - 3.5 * WORD_SCROLL_PX)
    const partial = appearance()
    const partialTop = parseFloat(stage.style.top)
    expect(partialTop).toBeCloseTo(revealTop - 3.5 / words.length * rise)
    expect(sky.style.opacity).toBe('0')
    expect(hasFound('bounce')).toBe(true)
    expect(words.slice(0, 3).every(word => word.style.opacity === '1')).toBe(true)
    expect(Number(words[3].style.opacity)).toBeGreaterThan(0)
    expect(Number(words[3].style.opacity)).toBeLessThan(1)
    expect(words.slice(4).every(word => word.style.opacity === '0')).toBe(true)
    fireEvent.touchEnd(window)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(appearance()).toEqual(partial)
    expect(vi.getTimerCount()).toBe(0)
    scrollToSection(revealTop - words.length * WORD_SCROLL_PX + 1)
    expect(hasFound('endpoem')).toBe(false)
    scrollToSection(revealTop - words.length * WORD_SCROLL_PX)
    expect(hasFound('endpoem')).toBe(true)
    expect(parseFloat(stage.style.top)).toBe(revealTop - rise)
    expect(sky.style.opacity).toBe('0')
    scrollToSection(revealTop - (words.length + 1) * WORD_SCROLL_PX)
    expect(sky.style.opacity).toBe('1')
    expect(words.every(word => word.style.opacity === '1')).toBe(true)
    expect(wrapper.style.translate).toBe('')
    expect(wrapper.style.transform).toBe('')
    scrollToSection(revealTop - 3.5 * WORD_SCROLL_PX)
    fireEvent.resize(window)
    expect(appearance()).toEqual(partial)
    expect(parseFloat(stage.style.top)).toBe(partialTop)
    expect(sky.style.opacity).toBe('0')
    expect(scrollBy).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('holds the word in place when the mobile toolbar changes the visible height', () => {
    const { container } = mount()
    const scene = container.querySelector<HTMLElement>('.bottom-ending')!
    scene.style.minHeight = `${viewport}px`
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    scrollToSection(revealTop - WORD_SCROLL_PX / 2)
    const partial = first.style.cssText
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: viewport + 60 })
    fireEvent.resize(window)
    expect(first.style.cssText).toBe(partial)
  })

  it('reserves Escape for open dialogs, then returns focus to the original footer', () => {
    const { container } = mount()
    const footer = container.querySelector<HTMLElement>('.site-footer')!
    const scrollBy = vi.spyOn(window, 'scrollBy')
    scrollToSection(-300)
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    container.append(dialog)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(scrollBy).not.toHaveBeenCalled()
    dialog.remove()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(scrollBy).toHaveBeenCalledWith({ top: -300 + copyrightBottom - viewport, behavior: 'smooth' })
    expect(footer).toHaveFocus()
  })

  it('returns to the same glow width when scrolling back out of the sunset', () => {
    const { container } = mount()
    const glow = container.querySelector<HTMLElement>('.bottom-end-glow')!
    scrollToSection(500)
    const wide = glow.style.transform
    scrollToSection(250)
    const narrow = glow.style.transform
    expect(narrow).not.toBe(wide)
    scrollToSection(viewport - sunCenter)
    expect(glow.style.opacity).toBe('0.5')
    scrollToSection(250)
    expect(glow.style.transform).toBe(narrow)
    expect(glow.style.opacity).toBe('1')
    scrollToSection(500)
    expect(glow.style.transform).toBe(wide)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('discovers the last line and fades the glow as the section ends', () => {
    const { container } = mount()
    scrollToSection(-4000)
    expect(hasFound('endpoem')).toBe(true)
    expect(container.querySelector<HTMLElement>('.bottom-end-glow')!.style.opacity).toBe('0')
  })

  it('uses accessible content and returns focus to the top', () => {
    mount()
    expect(screen.getByRole('region', { name: 'Minecraft End Poem by Julian Gough' })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Closing footer' })).toBeInTheDocument()
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    fireEvent.click(screen.getByRole('button', { name: 'Back to top ↑' }))
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
    expect(document.activeElement?.id).toBe('top')
    scroll.mockRestore()
  })

  it('does not intercept wheel or touch on the home ending', () => {
    mount()
    const wheel = new WheelEvent('wheel', { deltaY: 150, cancelable: true })
    expect(window.dispatchEvent(wheel)).toBe(true)
    const touch = new Event('touchmove', { cancelable: true })
    expect(window.dispatchEvent(touch)).toBe(true)
  })
})

describe('case-study bounce', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] })
    Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: 800 })
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 800 })
  })
  afterEach(() => {
    delete (document.documentElement as unknown as Record<string, unknown>).clientHeight
    delete (document.documentElement as unknown as Record<string, unknown>).scrollHeight
    vi.useRealTimers()
  })
  it('holds a mouse pull and springs back on release', () => {
    const { container } = render(<BottomBounceEffect><main>Case study</main></BottomBounceEffect>)
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    act(() => {
      window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 180 }))
      vi.advanceTimersByTime(500)
    })
    const held = wrapper.style.transform
    expect(held).toContain('translate3d')
    act(() => { vi.advanceTimersByTime(1000) })
    expect(wrapper.style.transform).toBe(held)
    act(() => {
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }))
      vi.advanceTimersByTime(500)
    })
    expect(wrapper.style.transform).toBe('')
  })
  it('lets a touch pull reverse and spring back', () => {
    const { container } = render(<BottomBounceEffect><main>Case study</main></BottomBounceEffect>)
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    const touch = (type: string, y?: number) => {
      const event = new Event(type, { cancelable: true })
      Object.defineProperty(event, 'touches', { value: y === undefined ? [] : [{ clientY: y }] })
      window.dispatchEvent(event)
    }
    act(() => {
      touch('touchstart', 700)
      touch('touchmove', 400)
      vi.advanceTimersByTime(32)
    })
    expect(wrapper.style.transform).toContain('translate3d')
    act(() => {
      touch('touchmove', 700)
      vi.advanceTimersByTime(32)
    })
    expect(wrapper.style.transform).toBe('')
  })

  it('releases a touch pull when the gesture is cancelled', () => {
    const { container } = render(<BottomBounceEffect><main>Case study</main></BottomBounceEffect>)
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    const touch = (type: string, y?: number) => {
      const event = new Event(type, { cancelable: true })
      Object.defineProperty(event, 'touches', { value: y === undefined ? [] : [{ clientY: y }] })
      window.dispatchEvent(event)
    }
    act(() => {
      touch('touchstart', 700)
      touch('touchmove', 400)
      vi.advanceTimersByTime(32)
    })
    expect(wrapper.style.transform).toContain('translate3d')
    act(() => {
      touch('touchcancel')
      vi.advanceTimersByTime(500)
    })
    expect(wrapper.style.transform).toBe('')
  })

  it('disables the bounce under reduced motion', () => {
    const original = window.matchMedia
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      ...original(query),
      matches: query === '(prefers-reduced-motion: reduce)',
    }))
    const { container, unmount } = render(<BottomBounceEffect><main>Case study</main></BottomBounceEffect>)
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    act(() => {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 180 }))
      vi.advanceTimersByTime(200)
    })
    expect(wrapper.style.transform).toBe('')
    expect(document.documentElement).not.toHaveClass('has-custom-overscroll')
    unmount()
    matchMedia.mockRestore()
  })

  it('removes listeners, animation and overscroll styling on teardown', () => {
    const original = window.matchMedia
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      ...original(query),
      matches: query === '(hover: hover) and (pointer: fine)',
    }))
    const { container, unmount } = render(<BottomBounceEffect><main>Case study</main></BottomBounceEffect>)
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    expect(document.documentElement).toHaveClass('has-custom-overscroll')
    act(() => {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 180 }))
      vi.advanceTimersByTime(32)
    })
    expect(wrapper.style.transform).toContain('translate3d')
    unmount()
    expect(wrapper.style.transform).toBe('')
    expect(document.documentElement).not.toHaveClass('has-custom-overscroll')
    act(() => {
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 180 }))
      vi.advanceTimersByTime(500)
    })
    expect(wrapper.style.transform).toBe('')
    matchMedia.mockRestore()
  })

})

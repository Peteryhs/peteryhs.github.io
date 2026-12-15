import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BottomBounceEffect } from '../src/components/BottomBounceEffect'
import { hasFound, resetSecrets } from '../src/hooks/secrets'

let sectionTop = 1000
const viewport = 800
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
      if (this.classList.contains('bottom-end-poem')) return rect(sectionTop, 900)
      const offset = parseFloat(this.closest<HTMLElement>('.bottom-end-poem, .bottom-bounce-wrapper')?.style.getPropertyValue('--end-offset') || '0')
      if (this.classList.contains('bottom-end-poem-inner')) return rect(sectionTop + offset, 500)
      if (this.classList.contains('end-landscape')) return rect(sectionTop + offset, 900)
      if (this.classList.contains('end-sun')) return { ...rect(sectionTop + offset + 800, 50), width: 50 }
      if (this.classList.contains('site-footer')) return rect(sectionTop + offset - 150, 50)
      if (this.classList.contains('bottom-end-line')) {
        const index = Array.from(this.parentElement?.children ?? []).indexOf(this)
        return rect(sectionTop + offset + 80 + index * 80, 24)
      }
      if (this.classList.contains('bottom-mega-footer')) return rect(sectionTop + 900, 350)
      return rect(0, 0)
    }
  })
  afterEach(() => {
    HTMLElement.prototype.getBoundingClientRect = originalRect
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    vi.restoreAllMocks()
    vi.useRealTimers()
  })
  const mount = () => render(<BottomBounceEffect enableEndPoem><main><header id="top">Top</header><footer className="site-footer">Footer</footer></main></BottomBounceEffect>)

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
    scrollToSection(699)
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

  it('cancels any trailing reveal on the first upward scroll event', () => {
    const { container } = mount()
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    scrollToSection(650)
    sectionTop = 600
    fireEvent.scroll(window)
    act(() => { vi.advanceTimersByTime(32) })
    sectionTop = 730
    fireEvent.scroll(window)
    expect(first.style.opacity).toBe('0')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('never lifts a word against a small upward scroll, even during the fade', () => {
    const { container } = mount()
    const first = container.querySelector<HTMLElement>('.bottom-end-word')!
    const rise = () => parseFloat(first.style.translate.split(' ')[1] || '0')
    sectionTop = 700
    fireEvent.scroll(window)
    act(() => { vi.advanceTimersByTime(32) })
    const before = rise()
    sectionTop = 701
    fireEvent.scroll(window)
    expect(rise()).toBeGreaterThan(before)
    const held = first.style.cssText
    act(() => { vi.advanceTimersByTime(500) })
    expect(first.style.cssText).toBe(held)
  })

  it('holds the revealed words when scrolling stops and reverses with the page', () => {
    const { container } = mount()
    scrollToSection(650)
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
    scrollToSection(609)
    const partial = painting()
    expect(partial.some((style) => style.includes('--word-heat'))).toBe(true)
    expect(hasFound('endpoem')).toBe(false)
    scrollToSection(709)
    for (let top = 704; top >= 609; top -= 5) scrollToSection(top)
    expect(painting()).toEqual(partial)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('slows the scene, holds it on release and retraces it exactly without moving the scroll position', () => {
    const { container } = mount()
    const poem = container.querySelector<HTMLElement>('.bottom-end-poem')!
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    const offset = () => parseFloat(poem.style.getPropertyValue('--end-offset') || '0')
    const scrollBy = vi.spyOn(window, 'scrollBy')
    const scrollTo = vi.spyOn(window, 'scrollTo')
    container.querySelector<HTMLElement>('.bottom-end-poem-inner')!.style.marginBottom = '400px'
    fireEvent.resize(window)
    scrollToSection(400)
    const held = offset()
    expect(held).toBeGreaterThan(150)
    expect(held).toBeLessThan(250)
    expect(wrapper.style.getPropertyValue('--end-offset')).toBe(poem.style.getPropertyValue('--end-offset'))
    expect(hasFound('endpoem')).toBe(false)
    fireEvent.touchEnd(window)
    act(() => { vi.advanceTimersByTime(10000) })
    expect(offset()).toBe(held)
    expect(vi.getTimerCount()).toBe(0)
    scrollToSection(-100)
    expect(offset()).toBe(400)
    expect(hasFound('endpoem')).toBe(true)
    scrollToSection(400)
    fireEvent.resize(window)
    expect(offset()).toBe(held)
    scrollToSection(900)
    expect(offset()).toBe(0)
    expect(wrapper.style.translate).toBe('')
    expect(scrollBy).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('leaves touch scrolling to the browser through reversals and toolbar resizes', () => {
    const media = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
      ...media(query), matches: query === '(pointer: coarse)',
    }))
    const scrollBy = vi.spyOn(window, 'scrollBy')
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const { container } = mount()
    const wrapper = container.querySelector<HTMLElement>('.bottom-bounce-wrapper')!
    const inner = container.querySelector<HTMLElement>('.bottom-end-poem-inner')!
    const words = [...container.querySelectorAll<HTMLElement>('.bottom-end-word')]
    const poem = container.querySelector<HTMLElement>('.bottom-end-poem')!
    const track = wrapper.parentElement!
    expect(poem.style.getPropertyValue('--pin-rise')).toBe('480px')
    expect(track.style.getPropertyValue('--pin-rise')).toBe('480px')
    for (const [top, height] of [[610, 800], [405, 856], [560, 856], [610, 800]]) {
      sectionTop = top
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
      fireEvent.resize(window)
      fireEvent.scroll(window)
      expect(wrapper.style.translate).toBe('')
      // The page offset is for anchor navigation only. Both sticky boxes
      // move upwards in lockstep, with no individual paragraph offsets.
      expect(poem.style.getPropertyValue('--end-offset')).toBe('')
      expect(parseFloat(track.style.getPropertyValue('--rise'))).toBeGreaterThan(0)
      expect(track.style.getPropertyValue('--rise')).toBe(poem.style.getPropertyValue('--rise'))
      expect(inner.style.translate).toBe('')
      expect(words.every(word => !word.style.translate || parseFloat(word.style.translate.split(' ')[1]) <= 10)).toBe(true)
      expect(vi.getTimerCount()).toBe(0)
    }
    expect(words[0].style.opacity).toBe('1')
    expect(words.at(-1)!.style.opacity).toBe('0')
    expect(scrollBy).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('reverses the individual touch lifts and holds the partial wave on release', () => {
    const media = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
      ...media(query), matches: query === '(pointer: coarse)',
    }))
    const { container } = mount()
    const words = [...container.querySelectorAll<HTMLElement>('.bottom-end-line:first-child .bottom-end-word')]
    const appearance = () => words.map(({ style }) => [
      style.translate, style.opacity, style.filter, style.getPropertyValue('--word-heat'),
    ])
    const poem = container.querySelector<HTMLElement>('.bottom-end-poem')!
    const rise = () => parseFloat(poem.style.getPropertyValue('--rise'))
    scrollToSection(601)
    const held = rise()
    const partial = appearance()
    expect(words[0].style.opacity).toBe('1')
    expect(Number(words[3].style.opacity)).toBeGreaterThan(0)
    expect(Number(words[3].style.opacity)).toBeLessThan(1)
    expect(words[3].style.translate).not.toBe(words[6].style.translate)
    expect(words[6].style.opacity).toBe('0')
    fireEvent.touchEnd(window)
    act(() => { vi.advanceTimersByTime(1000) })
    expect(appearance()).toEqual(partial)
    scrollToSection(410)
    expect(rise()).toBeGreaterThan(held)
    scrollToSection(601)
    expect(rise()).toBe(held)
    expect(appearance()).toEqual(partial)
  })

  it('reserves Escape for open dialogs, then returns focus to the original footer', () => {
    const { container } = mount()
    const footer = container.querySelector<HTMLElement>('.site-footer')!
    const scrollBy = vi.spyOn(window, 'scrollBy')
    container.querySelector<HTMLElement>('.bottom-end-poem-inner')!.style.marginBottom = '400px'
    fireEvent.resize(window)
    scrollToSection(-300)
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    container.append(dialog)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(scrollBy).not.toHaveBeenCalled()
    dialog.remove()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(scrollBy).toHaveBeenCalledWith({ top: -1200, behavior: 'smooth' })
    expect(footer).toHaveFocus()
  })

  it('returns to the same glow width when scrolling back out of the sunset', () => {
    const { container } = mount()
    const glow = container.querySelector<HTMLElement>('.bottom-end-glow')!
    scrollToSection(600)
    const wide = glow.style.transform
    scrollToSection(250)
    const narrow = glow.style.transform
    expect(narrow).not.toBe(wide)
    scrollToSection(-25)
    expect(glow.style.opacity).toBe('0.5')
    scrollToSection(250)
    expect(glow.style.transform).toBe(narrow)
    expect(glow.style.opacity).toBe('1')
    scrollToSection(600)
    expect(glow.style.transform).toBe(wide)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('discovers the last line and fades the glow as the section ends', () => {
    const { container } = mount()
    scrollToSection(300)
    expect(hasFound('endpoem')).toBe(true)
    scrollToSection(-100)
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

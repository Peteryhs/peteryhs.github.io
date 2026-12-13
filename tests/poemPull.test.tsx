import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BottomBounceEffect } from '../src/components/BottomBounceEffect'
import { lineRiseDonePx } from '../src/components/endPoemEngine'

const VIEWPORT = 900
const LINE_HEIGHT = 24
const lineTop = (index: number) => 50 + index * 44
const WAKE_DONE = lineRiseDonePx(lineTop(4), LINE_HEIGHT)

const originals = {
  offsetTop: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop'),
  offsetHeight: Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight'),
}

function lineIndex(el: HTMLElement) {
  if (!el.classList.contains('bottom-end-line')) return -1
  return Array.from(el.parentElement?.children ?? []).indexOf(el)
}

function mockGeometry() {
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      const i = lineIndex(this)
      return i < 0 ? 0 : lineTop(i)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return lineIndex(this) < 0 ? 0 : LINE_HEIGHT
    },
  })
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: VIEWPORT })
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: VIEWPORT })
}

function restoreGeometry() {
  if (originals.offsetTop) Object.defineProperty(HTMLElement.prototype, 'offsetTop', originals.offsetTop)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetTop
  if (originals.offsetHeight) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originals.offsetHeight)
  else delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetHeight
  delete (document.documentElement as unknown as Record<string, unknown>).clientHeight
  delete (document.documentElement as unknown as Record<string, unknown>).scrollHeight
}

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

function wheel(deltaY: number) {
  act(() => {
    const event = new WheelEvent('wheel', { deltaY, cancelable: true })
    Object.defineProperty(event, 'timeStamp', { value: performance.now() })
    window.dispatchEvent(event)
  })
}

/** Sends `deltaY` every `every` ms for `total` ms, letting the animation loop run in between. */
function stream(deltaY: number, every: number, total: number) {
  for (let t = 0; t < total; t += every) {
    wheel(deltaY)
    advance(every)
  }
}

function touch(type: string, y?: number) {
  act(() => {
    const touches = y === undefined ? [] : [{ clientY: y }]
    const event = new Event(type, { cancelable: true })
    Object.defineProperty(event, 'touches', { value: touches })
    window.dispatchEvent(event)
  })
}

describe('End Poem pacing', () => {
  let container: HTMLElement

  const lift = () => {
    const wrapper = container.querySelector('.bottom-bounce-wrapper') as HTMLElement
    const match = /translate3d\(0px, (-?[\d.]+)px/.exec(wrapper.style.transform)
    return match ? -parseFloat(match[1]) : 0
  }
  const spacerOpen = () => parseFloat((container.querySelector('.bottom-mega-footer-spacer') as HTMLElement).style.height || '0') > 0

  beforeEach(() => {
    mockGeometry()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] })
    ;({ container } = render(
      <BottomBounceEffect enableEndPoem>
        <main>page</main>
      </BottomBounceEffect>,
    ))
  })

  afterEach(() => {
    vi.useRealTimers()
    restoreGeometry()
  })

  it('does not let one gigantic wheel event rush the poem', () => {
    wheel(100000)
    advance(120)
    expect(lift()).toBeGreaterThan(0)
    expect(lift()).toBeLessThan(WAKE_DONE / 2)
    expect(spacerOpen()).toBe(false)
    advance(400)
    expect(lift()).toBeLessThan(WAKE_DONE / 2)
  })

  it('reveals the last line before opening on a continuous pull without a timed pause', () => {
    stream(90, 80, 800)
    expect(lift()).toBeGreaterThan(0)
    expect(lift()).toBeLessThan(WAKE_DONE)
    expect(spacerOpen()).toBe(false)

    stream(90, 80, 880)
    expect(lift()).toBeGreaterThanOrEqual(WAKE_DONE)
    expect(spacerOpen()).toBe(false)
    stream(90, 80, 480)
    expect(spacerOpen()).toBe(true)
    expect(container.querySelector('.bottom-mega-footer')).toHaveClass('is-open')
  })

  it('lets separated mouse notches accumulate through the first line', () => {
    stream(90, 220, 1320)
    expect(lift()).toBeGreaterThan(90)
    expect(lift()).toBeLessThan(WAKE_DONE)
    expect(spacerOpen()).toBe(false)
  })

  it('supports a slow mouse wheel without losing progress between notches', () => {
    stream(100, 280, 4500)
    expect(spacerOpen()).toBe(true)
  })

  it.each([0, 1])('holds a wheel pull while mouse button %i is down and springs back on release', (button) => {
    stream(90, 80, 720)
    act(() => { window.dispatchEvent(new MouseEvent('mousedown', { button })) })
    advance(200)
    const pinned = lift()
    expect(pinned).toBeGreaterThan(0)
    advance(5000)
    expect(lift()).toBe(pinned)
    wheel(90)
    advance(500)
    expect(lift()).toBeGreaterThan(pinned)
    act(() => { window.dispatchEvent(new MouseEvent('mouseup', { button })) })
    advance(380)
    expect(lift()).toBe(0)
    expect(spacerOpen()).toBe(false)
  })

  it('holds a stationary finger and lets a new touch catch a returning pull', () => {
    touch('touchstart', 800)
    touch('touchmove', 670)
    advance(32)
    const peak = lift()
    advance(3000)
    expect(lift()).toBe(peak)
    touch('touchend')
    advance(64)
    const caught = lift()
    expect(caught).toBeGreaterThan(0)
    expect(caught).toBeLessThan(peak)
    touch('touchstart', 500)
    advance(3000)
    expect(lift()).toBe(caught)
    touch('touchend')
    advance(380)
    expect(lift()).toBe(0)
  })

  it('does not retract when a slowing trackpad settles into a sustained light scroll', () => {
    stream(12, 16, 480)
    for (const delta of [11, 10, 9, 8, 7, 6, 4, 2, 1]) {
      wheel(delta)
      advance(16)
    }
    const before = lift()
    stream(1, 16, 1500)
    expect(lift()).toBeGreaterThanOrEqual(before)
    expect(spacerOpen()).toBe(false)
    advance(600)
    expect(lift()).toBe(0)
  })

  it('lets repeated trackpad strokes build while ignoring each decaying tail', () => {
    for (let i = 0; i < 7; i++) {
      stream(24, 16, 224)
      for (let tail = 22; tail > 4; tail *= 0.85) {
        wheel(tail)
        advance(16)
      }
      advance(80)
    }
    expect(spacerOpen()).toBe(true)
  })

  it('allows one deliberate touch drag but not a flick over the same distance', () => {
    touch('touchstart', 800)
    touch('touchmove', 100)
    advance(32)
    expect(lift()).toBeLessThan(WAKE_DONE / 2)
    touch('touchend')
    advance(360)
    expect(lift()).toBe(0)
    expect(spacerOpen()).toBe(false)

    touch('touchstart', 800)
    for (let y = 780; y >= 100; y -= 20) {
      touch('touchmove', y)
      advance(32)
    }
    touch('touchend')
    expect(spacerOpen()).toBe(true)
  })

  it.each(['touchend', 'touchcancel'])('releases immediately on %s without a hidden hold', (type) => {
    touch('touchstart', 800)
    for (let y = 780; y >= 260; y -= 20) {
      touch('touchmove', y)
      advance(32)
    }
    const peak = lift()
    expect(peak).toBeGreaterThan(WAKE_DONE * 0.8)
    touch(type)
    advance(100)
    expect(lift()).toBeLessThan(peak / 4)
    advance(280)
    expect(lift()).toBe(0)
    expect(spacerOpen()).toBe(false)
  })

  it('absorbs a hard flick with a decaying momentum tail without queuing a reveal', () => {
    for (let delta = 1500; delta > 1; delta *= 0.92) {
      wheel(delta)
      advance(16)
    }
    expect(lift()).toBe(0)
    expect(spacerOpen()).toBe(false)
  })

  it('springs closed promptly even if released on the very last line', () => {
    stream(90, 80, 1680)
    expect(lift()).toBeGreaterThanOrEqual(WAKE_DONE)
    advance(350)
    expect(lift()).toBeLessThan(WAKE_DONE / 4)
    advance(250)
    expect(spacerOpen()).toBe(false)
    expect(lift()).toBe(0)
  })

  it('can reverse a deep pull and catch the spring without opening the footer', () => {
    stream(90, 80, 1680)
    wheel(-50)
    advance(64)
    const returning = lift()
    expect(returning).toBeGreaterThan(0)
    expect(returning).toBeLessThan(WAKE_DONE)
    wheel(90)
    advance(80)
    expect(lift()).toBeGreaterThan(returning)
    expect(lift()).toBeLessThan(WAKE_DONE)
    advance(600)
    expect(spacerOpen()).toBe(false)
    expect(lift()).toBe(0)
  })
})

import { useEffect, type RefObject } from 'react'
import { discover } from '../hooks/secrets'
import { springReturn } from './endPoemEngine'
import { WheelGestureTracker } from './wheelGesture'

// The case-study page retains the original elastic edge; the home ending is native scroll.
export function usePlainBounce(wrapperRef: RefObject<HTMLDivElement | null>, glowRef: RefObject<HTMLDivElement | null>, active: boolean) {
  useEffect(() => {
    const wrapper = wrapperRef.current
    const glow = glowRef.current
    if (!active || !wrapper || !glow) return
    const root = document.documentElement
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const wheel = new WheelGestureTracker()
    let mode: 'idle' | 'input' | 'return' = 'idle'
    let raw = 0
    let shown = 0
    let frame = 0
    let lastFrame = 0
    let lastInput = 0
    let returnStart = 0
    let returnFrom = 0
    let gestureScrollY = 0
    let gestureLimit = 0
    let glowBase = 200
    let holding = false
    let mouseHeld = false
    let touchY: number | null = null
    let touchIgnored = false
    let lastScrollY = window.scrollY
    let lastScrollT = performance.now()
    let scrollVelocity = 0
    const limit = () => gestureLimit || Math.max(160, root.clientHeight * 0.56)
    const rubber = (value: number) => limit() * (1 - 1 / (value * 0.55 / limit() + 1))
    const unrubber = (value: number) => limit() / 0.55 * (1 / (1 - Math.min(value / limit(), 0.999)) - 1)
    const atBottom = () => window.scrollY + Math.max(window.innerHeight, root.clientHeight) >= root.scrollHeight - 2
    const ignored = (event: Event) => event.composedPath().some((node) => {
      if (!(node instanceof HTMLElement)) return false
      return node !== root && node !== document.body && node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)
    })
    const paint = () => {
      wrapper.style.transform = shown > 0.1 ? `translate3d(0, ${-shown}px, 0)` : ''
      const lift = Math.max(0, shown - Math.max(0, gestureScrollY - window.scrollY))
      glow.style.opacity = String(Math.min(1, lift / 90) * 0.65)
      glow.style.transform = lift > 0.1 ? `scaleY(${1 + lift * 1.25 / glowBase})` : ''
      if (lift > 48) discover('bounce')
    }
    const tick = (now: number) => {
      frame = 0
      const dt = Math.max(0, now - lastFrame)
      lastFrame = now
      if (mode === 'return') {
        shown = springReturn(returnFrom, now - returnStart)
        if (shown < 0.25) {
          shown = 0
          raw = 0
          mode = 'idle'
          gestureLimit = 0
        }
      } else if (mode === 'input') {
        const target = rubber(raw)
        if (!holding && !mouseHeld && now - lastInput > 90) {
          startReturn(now)
          return
        }
        if (!holding && shown === target) {
          if (!mouseHeld) frame = requestAnimationFrame(tick)
          return
        }
        shown = holding ? target : shown + (target - shown) * (1 - Math.exp(-dt / 32))
        if (Math.abs(shown - target) < 0.5) shown = target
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
      returnStart = now
      returnFrom = shown
      mode = 'return'
      run()
    }
    const catchPull = () => {
      if (mode === 'return' && shown > 0) {
        raw = unrubber(shown)
        mode = 'input'
      }
    }
    const addInput = (delta: number, kick = false) => {
      if (mode === 'idle') {
        gestureLimit = Math.max(160, root.clientHeight * 0.56)
        gestureScrollY = window.scrollY
        glowBase = glow.offsetHeight || 200
      }
      if (mode === 'return') raw = unrubber(shown)
      mode = 'input'
      raw = Math.max(0, raw + (kick ? delta : delta * (holding ? 0.86 : 0.75)))
      lastInput = performance.now()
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
      wheel.reset()
      paint()
    }
    const update = () => {
      const lowerHalf = window.scrollY > (root.scrollHeight - root.clientHeight) / 2
      root.classList.toggle('has-custom-overscroll', !reduced.matches && (finePointer.matches || lowerHalf))
      if (reduced.matches) reset()
    }
    const onMouseDown = (event: MouseEvent) => {
      if (reduced.matches || (event.button !== 0 && event.button !== 1) || (event.target instanceof Element && event.target.closest('[role="dialog"], .cmdk-overlay'))) return
      if (mode === 'idle' && !atBottom()) return
      mouseHeld = true
      catchPull()
    }
    const onMouseUp = (event: MouseEvent) => {
      if (!mouseHeld || (event.buttons & 5) !== 0) return
      mouseHeld = false
      if (!holding) startReturn()
    }
    const onWheel = (event: WheelEvent) => {
      if (reduced.matches || event.defaultPrevented || event.ctrlKey) return
      if (event.target instanceof Element && event.target.closest('[role="dialog"], .cmdk-overlay')) return
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1)
      if (!Number.isFinite(delta) || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      if (delta < 0) {
        wheel.reset()
        startReturn()
        return
      }
      if (!atBottom()) {
        wheel.reset()
        return
      }
      if (ignored(event)) return
      if (holding) return
      if (delta === 0) {
        if (mode === 'input') lastInput = performance.now()
        return
      }
      const action = wheel.feed(delta, event.timeStamp || performance.now())
      if (action === 'pull') addInput(delta)
      else if (action === 'hold' && mode === 'input') lastInput = performance.now()
      else if (action === 'release' && !mouseHeld) startReturn()
    }
    const onTouchCancel = () => {
      touchY = null
      if (holding) startReturn()
      holding = false
    }
    const onTouchStart = (event: TouchEvent) => {
      if (reduced.matches || event.touches.length !== 1) {
        onTouchCancel()
        return
      }
      touchY = event.touches[0].clientY
      touchIgnored = ignored(event) ||
        (event.target instanceof Element && Boolean(event.target.closest('[role="dialog"], .cmdk-overlay')))
      if (!touchIgnored && mode !== 'idle' && atBottom()) {
        catchPull()
        holding = true
      }
    }
    const onTouchMove = (event: TouchEvent) => {
      if (reduced.matches || touchY === null || touchIgnored || event.touches.length !== 1) return
      const delta = touchY - event.touches[0].clientY
      touchY = event.touches[0].clientY
      if (!holding) {
        if (!atBottom() || delta <= 0) return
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
      if (holding) startReturn()
    }
    const onScroll = () => {
      const now = performance.now()
      const dt = Math.max(1, now - lastScrollT)
      const instant = (window.scrollY - lastScrollY) / dt
      scrollVelocity = dt > 120 ? instant : scrollVelocity * 0.4 + instant * 0.6
      lastScrollY = window.scrollY
      lastScrollT = now
      update()
      if (mode !== 'idle' && !holding && window.scrollY < gestureScrollY - 8) {
        startReturn(now)
        return
      }
      if (!reduced.matches && !finePointer.matches && touchY === null && mode === 'idle' && atBottom() && scrollVelocity > 0.6) {
        addInput(Math.min(scrollVelocity, 4) * 32, true)
        scrollVelocity = 0
      }
    }
    update()
    finePointer.addEventListener('change', update)
    reduced.addEventListener('change', update)
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('mousedown', onMouseDown, true)
    window.addEventListener('mouseup', onMouseUp, true)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchCancel, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    window.addEventListener('blur', reset)
    return () => {
      reset()
      root.classList.remove('has-custom-overscroll')
      finePointer.removeEventListener('change', update)
      reduced.removeEventListener('change', update)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('mousedown', onMouseDown, true)
      window.removeEventListener('mouseup', onMouseUp, true)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchCancel)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', update)
      window.removeEventListener('blur', reset)
    }
  }, [active, wrapperRef, glowRef])
}

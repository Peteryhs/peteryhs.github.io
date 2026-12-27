import { fallStep, pullDistance, pullView, type PullLayout } from './endPoemEngine'
import { WheelGestureTracker } from './wheelGesture'

export interface PoemView {
  /** Reading position in px since the first word. Negative before it. */
  position: number
  /** How far the page has risen from where the first word appears. */
  lift: number
}

interface PoemElasticOptions {
  /** The real scroll position, in px since the first line cleared the edge. */
  read: () => number
  layout: () => PullLayout
  paint: (view: PoemView) => void
  enabled: () => boolean
}

const WHEEL_IDLE_MS = 450
// Fingers resting on a trackpad send nothing, and lifting them mid-swipe sends
// a coast. Silence after small steps therefore most likely means still holding.
const TRACKPAD_IDLE_MS = 900
const TRACKPAD_STEP = 50
const SCROLL_IDLE_MS = 120
const WHEEL_EASE_MS = 40
const MAX_REVEAL = 1.8 // poems per second, so a spun wheel still shows the words
const MAX_THROW = 2.5
const HEADROOM = 260 // pinned scroll kept in reserve for the next few wheel steps
const KEEP_OPEN = 0.85 // an opened poem closes once pulled back past this

/**
 * The poem is held shut by a steady force. Pulling into it reveals words,
 * holding keeps them, and letting go lets the page sink back to the copyright
 * line. Reaching the last word opens it for good. The page is pinned here, so
 * native scrolling runs untouched and only its drawing changes. The scroll
 * position is corrected while that cannot be seen.
 */
export function createPoemElastic({ read, layout, paint, enabled }: PoemElasticOptions) {
  const wheel = new WheelGestureTracker()
  let mode: 'free' | 'pull' | 'fall' = 'free'
  let pulled = 0 // 0 at the copyright line, 1 on the last word
  let velocity = 0 // per second
  let open = false
  let ahead = 0 // px scrolled by the wheel but handed back to keep that reserve
  let opening = false // scrolled past the last word before it could be shown
  let touching = false
  let pressed = false // a mouse button also holds the poem
  let flung = false // still gliding from a finger that has left the screen
  let coasting = false
  let lastWheel = -Infinity
  let wheelHold = WHEEL_IDLE_MS
  let lastPosition = read()
  let lastScroll = -Infinity
  let speed = 0 // native scroll in px per ms, positive into the poem
  let frame = 0
  let lastFrame = 0
  let released = 0

  const scrollAt = (amount: number) => amount * pullDistance(layout()) - layout().lead
  const amountAt = (position: number) => (position + layout().lead) / pullDistance(layout())
  // Beyond this scroll position the pinned page would be pushed up early.
  const room = (amount: number) => scrollAt(1) - layout().rise + pullView(amount, layout()).lift
  const clamp = (amount: number) => Math.max(0, Math.min(1, amount))

  const jump = (position: number) => {
    ahead = 0
    const distance = position - read()
    if (Math.abs(distance) >= 0.5) window.scrollTo({ top: window.scrollY + distance, behavior: 'instant' })
    lastPosition = read()
  }
  /** One pixel past the last word, so rounding cannot leave it unfinished. */
  const openUp = () => {
    open = true
    pulled = 1
    jump(Math.max(read(), scrollAt(1) + 1))
    free()
  }
  const draw = () => {
    if (mode !== 'free') {
      paint(pullView(pulled, layout()))
      return
    }
    const position = read()
    lastPosition = position
    const amount = amountAt(position)
    if (amount >= 1) open = true
    if (amount <= 0) open = false
    const view = pullView(clamp(amount), layout())
    // Outside the pinned stretch the page simply follows the scroll.
    const beyond = amount < 0 ? position + layout().lead : Math.max(0, position - scrollAt(1))
    paint({ position: view.position + beyond, lift: view.lift })
  }
  const run = () => {
    if (frame) return
    lastFrame = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const free = () => {
    mode = 'free'
    opening = false
    velocity = 0
    lastPosition = read()
  }
  const fall = () => {
    mode = 'fall'
    opening = false
    velocity = Math.max(-MAX_THROW, Math.min(MAX_THROW, velocity))
    released = performance.now()
    run()
  }
  const grab = () => {
    if (mode !== 'fall') return
    mode = 'pull'
    velocity = 0
    jump(scrollAt(pulled))
    run()
  }

  const pullTick = (dt: number, now: number) => {
    if (!touching && amountAt(read() + ahead) >= 1) opening = true
    const target = opening ? 1 : clamp(amountAt(read() + ahead))
    const before = pulled
    if (touching) pulled = target
    else {
      const step = (target - pulled) * (1 - Math.exp(-dt / WHEEL_EASE_MS))
      const most = (MAX_REVEAL * dt) / 1000
      pulled += Math.max(-most, Math.min(most, step))
      if (Math.abs(target - pulled) < 0.0005) pulled = target
      // Scrolled further than the words could follow: wait for them.
      const spare = read() - (room(pulled) - HEADROOM)
      if (pulled < 1 && spare > 0) {
        const owed = ahead + spare
        jump(read() - spare)
        ahead = owed
      }
    }
    if (dt) velocity += (((pulled - before) / dt) * 1000 - velocity) * 0.35
    if (pulled < KEEP_OPEN) open = false
    if (pulled >= 1) openUp()
    else if (pulled <= 0 && target <= 0) free()
    else if (!touching && !pressed && !opening && (coasting || now - lastWheel > wheelHold)) fall()
    // A finger resting on the glass needs no frames.
    else if (!touching || pulled !== target) run()
  }

  const fallTick = (dt: number, now: number) => {
    const idle = now - lastScroll > SCROLL_IDLE_MS
    if (pulled < KEEP_OPEN) open = false
    const target = open ? 1 : 0
    const next = fallStep({ pulled, velocity }, target, now - released, dt)
    pulled = clamp(next.pulled)
    velocity = next.velocity
    const position = read()
    if (pulled >= 1) {
      openUp()
      return
    }
    // Gliding back up on their own momentum: go with it.
    if (!idle && speed < -0.05) {
      pulled = Math.min(pulled, clamp(amountAt(position)))
      if (amountAt(position) <= 0) {
        free()
        return
      }
    } else if (position > room(pulled) || position < pullView(pulled, layout()).lift) jump(scrollAt(pulled))
    if (pulled === target && !velocity && idle) {
      jump(scrollAt(target))
      free()
    } else run()
  }

  const tick = (time: number) => {
    frame = 0
    // A frame's timestamp can be earlier than the event that asked for it.
    const dt = Math.max(0, time - lastFrame)
    lastFrame = Math.max(time, lastFrame)
    if (mode === 'pull') pullTick(dt, performance.now())
    else if (mode === 'fall') fallTick(dt, performance.now())
    draw()
  }

  const onScroll = () => {
    if (!enabled()) return
    const now = performance.now()
    const position = read()
    const previous = lastPosition
    const moved = position - previous
    const gap = now - lastScroll
    speed = gap > SCROLL_IDLE_MS ? moved / 16 : speed * 0.4 + (moved / Math.max(4, gap)) * 0.6
    if (gap > SCROLL_IDLE_MS && !touching) flung = false
    lastPosition = position
    lastScroll = now
    // Links, Escape, the keyboard and the scrollbar are never held back.
    const byHand = touching || flung || now - lastWheel < WHEEL_IDLE_MS
    if (mode === 'free' && byHand && moved) {
      const from = amountAt(previous)
      const to = amountAt(position)
      if (Math.max(from, to) > 0 && Math.min(from, to) < 1) {
        pulled = clamp(from)
        if (from >= 1) open = true
        mode = 'pull'
        if (flung) {
          velocity = (speed / pullDistance(layout())) * 1000
          fall()
        }
      }
    }
    if (mode === 'free') draw()
    else run()
  }
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || !event.deltaY) return
    const now = performance.now()
    flung = false
    wheelHold = event.deltaMode === 0 && Math.abs(event.deltaY) < TRACKPAD_STEP ? TRACKPAD_IDLE_MS : WHEEL_IDLE_MS
    if (event.deltaY < 0) {
      wheel.reset()
      coasting = false
      opening = false
      lastWheel = now
      grab()
      return
    }
    const action = wheel.feed(event.deltaY * (event.deltaMode === 1 ? 16 : 1), event.timeStamp || now)
    lastWheel = now
    coasting = action === 'release' || action === 'swallow'
    if (action === 'pull') grab()
  }
  const onTouchStart = () => {
    touching = true
    flung = false
    coasting = false
    grab()
  }
  const onTouchEnd = (event: TouchEvent) => {
    if (event.touches?.length) return
    touching = false
    lastWheel = -Infinity
    flung = performance.now() - lastScroll < 60
    if (!flung) velocity = 0
    if (mode === 'pull') fall()
  }
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    if (mode === 'free') lastWheel = -Infinity
    else {
      pressed = true
      grab()
    }
  }
  const onPointerUp = () => {
    if (!pressed) return
    pressed = false
    if (mode === 'pull') run()
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('touchcancel', onTouchEnd, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('pointercancel', onPointerUp, { passive: true })
  window.addEventListener('blur', onPointerUp)

  /** Hands the page back exactly as drawn, before something else scrolls it. */
  const finish = () => {
    lastWheel = -Infinity
    flung = false
    if (mode === 'free') return
    cancelAnimationFrame(frame)
    frame = 0
    jump(scrollAt(pulled))
    free()
    draw()
  }

  return {
    draw,
    finish,
    destroy() {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('blur', onPointerUp)
    },
  }
}

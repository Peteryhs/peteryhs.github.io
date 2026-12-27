import assert from 'node:assert/strict'
import test from 'node:test'
import { fallStep, footerParallax, horizonGlow, lineRiseProgress, pageRise, pullDistance, pullStart, pullView, springReturn, WORD_SCROLL_PX, wordEmergence, wordFade } from '../src/components/endPoemEngine.ts'
import { END_POEM_LINES } from '../src/content/endPoem.ts'

test('words arrive in one overlapping wave that ends exactly on the last word', () => {
  const count = END_POEM_LINES.flatMap(line => line.text.split(' ')).length
  const firstTop = 101.5
  const progress = distance => lineRiseProgress(distance, firstTop)
  const fades = p => Array.from({ length: count }, (_, i) => wordFade(p, i, count))
  assert.equal(progress(0), 0)
  assert.ok(fades(0).every(p => p === 0))
  assert.ok(wordFade(0.01, 0, count) > 0)
  assert.ok(wordFade(count - 0.01, count - 1, count) < 1)
  assert.ok(fades(count).every(p => p === 1))
  for (let step = 0; step <= count * 10; step++) {
    const now = fades(step / 10)
    assert.ok(now.every((p, i) => i === 0 || p <= now[i - 1]))
    assert.ok(now.filter(p => p > 0 && p < 1).length <= 3)
  }
})

const layouts = [
  { lead: 136, rise: 244, total: 2112, light: 414, viewport: 900, coarse: false },
  { lead: 157, rise: 266, total: 2112, light: 388, viewport: 844, coarse: true },
  { lead: 130, rise: 192, total: 2112, light: 270, viewport: 390, coarse: true },
]

test('a pull lifts the page to the first word, then reveals, and stays pinned throughout', () => {
  for (const layout of layouts) {
    const distance = pullDistance(layout)
    assert.deepEqual(pullView(0, layout), { position: -layout.lead, lift: -layout.lead })
    assert.deepEqual(pullView(1, layout), { position: layout.total, lift: layout.rise })
    assert.ok(Math.abs(pullView(pullStart(layout), layout).position) < 1e-9)
    let previous = -1
    for (let i = 0; i <= 200; i++) {
      const { lift } = pullView(i / 200, layout)
      // How far the pinned page sits below its place in flow.
      const offset = (i / 200) * distance - layout.lead - lift
      assert.ok(offset > previous && offset <= distance - layout.lead - layout.rise + 1e-9)
      previous = offset
    }
  }
})

test('a released poem gathers pace, lands softly and never overshoots', () => {
  for (const [from, target] of [[0.95, 0], [0.4, 0], [0.05, 0], [0.9, 1]]) {
    let state = { pulled: from, velocity: 0 }
    let ms = 0
    let last = Math.abs(from - target)
    while (state.pulled !== target && ms < 4000) {
      ms += 16
      state = fallStep(state, target, ms, 16)
      const left = Math.abs(state.pulled - target)
      assert.ok(left <= last && left - last > -0.02)
      if (ms === 160) assert.ok(Math.abs(state.pulled - from) < 0.03)
      last = left
    }
    assert.ok(ms < 3500, `${from} took ${ms}ms`)
  }
  assert.ok(fallStep({ pulled: 0.3, velocity: 2 }, 0, 0, 16).pulled > 0.3)
})

test('the page rises uniformly across all words and releases without a jump', () => {
  const count = 33
  const travel = count * WORD_SCROLL_PX
  for (const rise of [192, 220.5, 268]) {
    const extra = travel - rise
    const position = px => Math.max(px - extra, pageRise(px / WORD_SCROLL_PX, count, rise))
    assert.equal(position(0), 0)
    for (let i = 1; i <= count; i++) {
      assert.ok(Math.abs(position(i * WORD_SCROLL_PX) - rise * i / count) < 1e-9)
    }
    assert.equal(position(travel + 1), rise + 1)
  }
})

test('the edge light only ever grows, then hands over to the sunset', () => {
  for (const [start, end, sun, line] of [[170, 2280, 2480, 0.27], [165, 2275, 2310, 0.76]]) {
    const sample = y => horizonGlow(y, start, end, sun, line)
    assert.equal(sample(0).opacity, 0)
    assert.ok(sample(0).scaleX < 0.2 && sample(0).scaleY < 0.2)
    let previous = sample(0)
    for (let y = 1; y <= end; y++) {
      const current = sample(y)
      assert.ok(current.scaleX > previous.scaleX && current.scaleY > previous.scaleY)
      previous = current
    }
    assert.ok(sample(start).scaleX >= 1.5 * line)
    assert.ok(sample(end).scaleX >= 1.04 && Math.abs(sample(end).scaleY - 1) < 1e-9)
    assert.equal(sample(end).opacity, 1)
    assert.equal(sample(Math.max(sun, end + 64)).opacity, 0)
  }
})

test('word light appears early, rises and resolves into crisp ink', () => {
  assert.deepEqual(wordEmergence(0), { opacity: 0, blurPx: 4, glowStrength: 0, risePx: 30 })
  assert.deepEqual(wordEmergence(1), { opacity: 1, blurPx: 0, glowStrength: 0, risePx: 0 })
  const early = wordEmergence(0.2)
  assert.ok(early.opacity > 0 && early.glowStrength > 0.5)
  assert.ok(wordEmergence(0.5).glowStrength > early.glowStrength)
  assert.ok(wordEmergence(0.9).glowStrength < early.glowStrength)
  let previous = wordEmergence(0)
  for (let step = 1; step <= 100; step++) {
    const current = wordEmergence(step / 100)
    assert.ok(current.opacity >= previous.opacity)
    assert.ok(current.blurPx <= previous.blurPx && current.risePx <= previous.risePx)
    previous = current
  }
})

test('footer parallax moves modestly and settles early, in either direction', () => {
  const start = footerParallax(0, 400)
  assert.ok(start.brandY > 0 && start.brandY <= 48)
  assert.ok(start.metaY > 0 && start.metaY <= 20)
  assert.ok(footerParallax(0.2, 400).metaOpacity > 0)
  assert.deepEqual(footerParallax(0.8, 400), { brandY: 0, metaY: 0, metaOpacity: 1 })
  assert.deepEqual(footerParallax(1, 400), footerParallax(0.8, 400))
  assert.deepEqual(footerParallax(-1, 400), start)
  assert.deepEqual(footerParallax(2, 400), footerParallax(1, 400))
  const points = [0, 0.2, 0.4, 0.6, 0.8, 1]
  assert.deepEqual(points.map((p) => footerParallax(p, 400)), points.toReversed().map((p) => footerParallax(p, 400)).reverse())
})

test('plain bounce springs back without overshooting', () => {
  for (const lift of [25, 120, 380]) {
    let previous = springReturn(lift, 0)
    assert.equal(previous, lift)
    for (let ms = 16; ms <= 352; ms += 16) {
      const shown = springReturn(lift, ms)
      assert.ok(shown >= 0 && shown < previous)
      previous = shown
    }
    assert.ok(previous < 0.25)
  }
})

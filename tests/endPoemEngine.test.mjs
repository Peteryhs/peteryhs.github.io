import assert from 'node:assert/strict'
import test from 'node:test'
import { footerParallax, horizonGlow, lineRiseProgress, pageRise, springReturn, WORD_SCROLL_PX, wordEmergence, wordFade } from '../src/components/endPoemEngine.ts'
import { END_POEM_LINES } from '../src/content/endPoem.ts'

test('each word gets a full scroll interval, including across line breaks', () => {
  const count = END_POEM_LINES.flatMap(line => line.text.split(' ')).length
  const firstTop = 101.5
  const progress = distance => lineRiseProgress(distance, firstTop)
  assert.ok(WORD_SCROLL_PX >= 100)
  assert.equal(progress(0), 0)
  for (let i = 0; i < count; i++) {
    const start = firstTop + i * WORD_SCROLL_PX
    assert.equal(wordFade(progress(start), i), 0)
    assert.equal(wordFade(progress(start + WORD_SCROLL_PX), i), 1)
    const halfway = progress(start + WORD_SCROLL_PX / 2)
    for (let j = 0; j < count; j++) {
      assert.equal(wordFade(halfway, j), j < i ? 1 : j === i ? 0.5 : 0)
    }
  }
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

test('the edge light narrows to the sun and dissolves over one sun diameter', () => {
  for (const [depth, size, width] of [[410, 72, 1440], [618, 38, 390]]) {
    const sample = (y) => horizonGlow(y, depth, size, width)
    assert.deepEqual(sample(0), { scaleX: 1, scaleY: 1, opacity: 0 })
    assert.equal(sample(100).opacity, 1)
    let previous = sample(0)
    for (let y = 1; y <= depth; y++) {
      const current = sample(y)
      assert.ok(current.scaleX < previous.scaleX && current.scaleY < previous.scaleY)
      previous = current
    }
    assert.ok(Math.abs(sample(depth).scaleX * width - 3 * size) < 0.001)
    assert.equal(sample(depth - size / 2).opacity, 1)
    assert.equal(sample(depth).opacity, 0.5)
    assert.equal(sample(depth + size / 2).opacity, 0)
    assert.equal(sample(depth + size).scaleX, sample(depth).scaleX)
  }
})

test('word light appears early, rises and resolves into crisp ink', () => {
  assert.deepEqual(wordEmergence(0), { opacity: 0, blurPx: 4, glowStrength: 0, risePx: 10 })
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

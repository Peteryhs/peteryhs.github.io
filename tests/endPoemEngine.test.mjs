import assert from 'node:assert/strict'
import test from 'node:test'
import { footerParallax, horizonGlow, lineRiseProgress, poemKeyframes, poemOffset, readingSpan, springReturn, touchLineSpan, touchWordProgress, wordEmergence, wordFade } from '../src/components/endPoemEngine.ts'

test('native scroll keyframes agree with the fallback at both ramps and between them', () => {
  for (const [start, end, extra] of [[0, 318, 220], [28.5, 400, 384], [90, 498.75, 422]]) {
    const frames = poemKeyframes(start, end, extra)
    const length = end + extra - start
    const offset = (frame) => parseFloat(frame.translate.split(' ')[1])
    assert.equal(frames[0].offset, 0)
    assert.equal(frames.at(-1).offset, 1)
    for (let i = 0; i < frames.length - 1; i++) {
      const a = frames[i]
      const b = frames[i + 1]
      assert.ok(b.offset > a.offset)
      const [, y1, , y2] = a.easing === 'linear'
        ? [0, 1 / 3, 0, 2 / 3]
        : a.easing.slice('cubic-bezier('.length, -1).split(',').map(Number)
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const y = 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3
        const depth = start + length * (a.offset + t * (b.offset - a.offset))
        const native = offset(a) + y * (offset(b) - offset(a))
        assert.ok(Math.abs(native - poemOffset(depth, start, end, extra)) < 0.001)
      }
    }
  }
})

test('sentences take twice the scroll distance and both ends still meet native speed', () => {
  for (const [start, end, previous] of [[0, 318, 220], [28, 400, 384], [90, 498, 422], [102, 512, 460]]) {
    const extra = 2 * previous + readingSpan(start, end)
    const shown = (depth) => depth - poemOffset(depth, start, end, extra)
    const finish = end + extra
    assert.equal(shown(start), start)
    assert.equal(shown(finish), end)
    assert.equal(shown(finish + 150), end + 150)
    assert.ok(shown(start + 1) - shown(start) > 0.98)
    assert.ok(shown(finish) - shown(finish - 1) > 0.98)
    for (let d = start; d < finish; d++) {
      const step = shown(d + 1) - shown(d)
      assert.ok(step >= 0.15 && step <= 1)
    }
    const middle = (start + finish) / 2
    const notch = shown(middle + 50) - shown(middle - 50)
    const oldMiddle = (start + end + previous) / 2
    const oldNotch = 100 - poemOffset(oldMiddle + 50, start, end, previous) + poemOffset(oldMiddle - 50, start, end, previous)
    assert.ok(Math.abs(notch * 2 - oldNotch) < 1e-9)
  }
  assert.equal(poemOffset(300, 20, 400, 0), 0)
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
    assert.equal(horizonGlow(depth + size, depth, size, width, depth - 140).opacity, 0)
    assert.equal(sample(depth + size).scaleX, sample(depth).scaleX)
  }
})

test('touch gives each word its own scroll interval and overlaps successive lines', () => {
  const span = touchLineSpan(100, 360, 1500)
  const progress = distance => lineRiseProgress(distance, 100, 32, span)
  const word = (distance, index) => touchWordProgress(progress(distance), index, 7)
  assert.equal(word(100, 0), 0)
  assert.equal(word(165, 0), 0.5)
  assert.equal(word(230, 0), 1)
  assert.equal(word(230, 6), 0)
  assert.ok(word(360, 6) > 0 && word(360, 6) < 1)
  assert.equal(word(425, 6), 1)
  const last = touchLineSpan(1300, undefined, 1500)
  assert.equal(lineRiseProgress(1500, 1300, 24, last), 1)
})

test('touch lifts words in reading order with at most four in motion', () => {
  for (const count of [1, 2, 4, 7, 10]) {
    for (let step = 0; step <= 100; step++) {
      const words = Array.from({ length: count }, (_, i) => touchWordProgress(step / 100, i, count))
      assert.ok(words.filter(p => p > 0 && p < 1).length <= 4)
      assert.ok(words.every((p, i) => p >= 0 && p <= 1 && (!i || p <= words[i - 1])))
    }
    assert.equal(touchWordProgress(1, count - 1, count), 1)
  }
})

test('line progress follows its viewport crossing and settles 38px past its bottom', () => {
  assert.equal(lineRiseProgress(99, 100, 30), 0)
  assert.equal(lineRiseProgress(100, 100, 30), 0)
  assert.equal(lineRiseProgress(134, 100, 30), 0.5)
  assert.equal(lineRiseProgress(168, 100, 30), 1)
  assert.equal(lineRiseProgress(300, 100, 30), 1)
  assert.ok(lineRiseProgress(167, 100, 30) < 1)
  assert.equal(lineRiseProgress(225, 100, 30), 1, 'settles before a horizon 125px below the line')
  assert.ok(lineRiseProgress(150, 100, 30) > lineRiseProgress(150, 140, 30))
})

test('word wave overlaps, leads left to right and clamps at both ends', () => {
  const count = 7
  for (let i = 0; i < count; i++) {
    assert.equal(wordFade(0, i, count), 0)
    assert.equal(wordFade(1, i, count), 1)
    let previous = 0
    for (let step = 0; step <= 100; step++) {
      const value = wordFade(step / 100, i, count)
      assert.ok(value >= previous - 1e-12 && value <= 1)
      if (i) assert.ok(wordFade(step / 100, i - 1, count) >= value - 1e-12)
      previous = value
    }
  }
  const partial = Array.from({ length: count }, (_, i) => wordFade(0.5, i, count)).filter((value) => value > 0 && value < 1)
  assert.ok(partial.length >= 5)
  assert.equal(wordFade(0, 0, 1), 0)
  assert.equal(wordFade(1, 0, 1), 1)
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

test('the same scroll position yields the same word appearance after reversing', () => {
  const appearance = (distance) => wordEmergence(wordFade(lineRiseProgress(distance, 100, 30), 2, 5))
  const forward = [100, 120, 134, 148, 168].map(appearance)
  const reverse = [168, 148, 134, 120, 100].map(appearance).reverse()
  assert.deepEqual(forward, reverse)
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

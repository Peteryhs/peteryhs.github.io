import assert from 'node:assert/strict'
import test from 'node:test'
import {
  footerBloom,
  footerLatchPx,
  footerParallax,
  footerMorphProgress,
  lineRiseDonePx,
  lineRiseProgress,
  megaFooterHeightPx,
  springReturn,
  wordEmergence,
  wordFade,
} from '../src/components/endPoemEngine.ts'

test('lineRiseProgress is locked to the page lift and clamped', () => {
  // A line 100px below the footer, 30px tall: it starts after 10px of lead and spans 66px.
  assert.equal(lineRiseProgress(0, 100, 30), 0)
  assert.equal(lineRiseProgress(100, 100, 30), 0)
  assert.equal(lineRiseProgress(110, 100, 30), 0)
  assert.equal(lineRiseProgress(110 + 33, 100, 30), 0.5)
  assert.equal(lineRiseProgress(110 + 66, 100, 30), 1)
  assert.equal(lineRiseProgress(900, 100, 30), 1)
  let prev = -1
  for (let shown = 0; shown <= 400; shown += 5) {
    const p = lineRiseProgress(shown, 100, 30)
    assert.ok(p >= prev, 'progress never goes backwards as the page lifts')
    prev = p
  }
})

test('lineRiseProgress staggers later lines further down the page', () => {
  const shown = 150
  const tops = [52, 96, 140, 184, 228]
  const progress = tops.map((top) => lineRiseProgress(shown, top, 28))
  for (let i = 1; i < progress.length; i++) assert.ok(progress[i - 1] >= progress[i])
  assert.ok(progress[0] > 0)
  assert.equal(progress[4], 0)
})

test('wordFade runs 0 to 1 per word within a line, in order, with overlap', () => {
  const total = 7
  assert.equal(wordFade(0, 0, total), 0)
  assert.equal(wordFade(1, total - 1, total), 1)
  assert.equal(wordFade(1, 0, total), 1)
  assert.equal(wordFade(0, total - 1, total), 0)

  for (let i = 0; i < total; i++) {
    let prev = -1
    for (let r = 0; r <= 1.0001; r += 0.01) {
      const p = wordFade(Math.min(1, r), i, total)
      assert.ok(p >= prev - 1e-12, 'a word never fades back out while rising')
      assert.ok(p >= 0 && p <= 1)
      prev = p
    }
  }
  for (let r = 0; r <= 1; r += 0.05) {
    for (let i = 1; i < total; i++) {
      assert.ok(wordFade(r, i - 1, total) >= wordFade(r, i, total) - 1e-12, 'earlier words lead later ones')
    }
  }
  const partial = Array.from({ length: total }, (_, i) => wordFade(0.5, i, total)).filter((p) => p > 0.01 && p < 0.99)
  assert.ok(partial.length >= 2 && partial.length <= 5, 'a few words are mid-fade at once')
})

test('wordFade handles a single-word line', () => {
  assert.equal(wordFade(0, 0, 1), 0)
  assert.equal(wordFade(1, 0, 1), 1)
})

test('a released pull recedes immediately without overshooting, even at full depth', () => {
  for (const lift of [25, 120, 380]) {
    let previous = springReturn(lift, 0)
    assert.equal(previous, lift)
    for (let ms = 16; ms <= 352; ms += 16) {
      const shown = springReturn(lift, ms)
      assert.ok(shown >= 0 && shown < previous)
      previous = shown
    }
    assert.ok(springReturn(lift, 100) < lift / 4)
    assert.ok(previous < 0.25)
  }
})

test('wordEmergence brings a soft glow into focus and settles crisp', () => {
  const start = wordEmergence(0)
  assert.equal(start.opacity, 0)
  assert.ok(start.blurPx > 0 && start.blurPx <= 4)
  assert.equal(start.glowStrength, 0)

  const mid = wordEmergence(0.4)
  assert.ok(mid.glowStrength > 0.9, 'bright golden bloom while emerging')
  assert.ok(mid.brightness > 1 && mid.brightness < 1.5)
  assert.ok(mid.blurPx < start.blurPx && mid.blurPx > 0)

  const end = wordEmergence(1)
  assert.equal(end.opacity, 1)
  assert.equal(end.blurPx, 0)
  assert.ok(end.glowStrength < 1e-9)
  assert.ok(Math.abs(end.brightness - 1) < 1e-9)
  assert.ok(wordEmergence(0.87).glowStrength < mid.glowStrength)

  let prevBlur = Infinity
  for (let p = 0; p <= 1.0001; p += 0.05) {
    const e = wordEmergence(Math.min(1, p))
    assert.ok(e.blurPx <= prevBlur + 1e-12)
    prevBlur = e.blurPx
  }
})

test('lineRiseDonePx is where lineRiseProgress reaches 1', () => {
  const done = lineRiseDonePx(228, 28)
  assert.equal(done, 228 + 10 + 28 + 36)
  assert.equal(lineRiseProgress(done, 228, 28), 1)
  assert.ok(lineRiseProgress(done - 1, 228, 28) < 1)
})

test('footerLatchPx sits just past "Wake up." and stays within reach of the limit', () => {
  assert.equal(footerLatchPx(300, 500), 330)
  assert.equal(footerLatchPx(300, 440), 324)
  assert.equal(footerLatchPx(300, 200), 324)
  for (const limit of [300, 400, 500, 600]) {
    const latch = footerLatchPx(300, limit)
    assert.ok(latch >= 324 && latch <= 336)
  }
})

test('footerMorphProgress runs 0 to 1 from the end of "Wake up." to the latch', () => {
  assert.equal(footerMorphProgress(0, 300, 500), 0)
  assert.equal(footerMorphProgress(300, 300, 500), 0)
  assert.equal(footerMorphProgress(330, 300, 500), 1)
  assert.equal(footerMorphProgress(900, 300, 500), 1)
  assert.equal(footerMorphProgress(315, 300, 500), 0.5)
})

test('megaFooterHeightPx is a poster slab, 42% of the viewport between 240 and 440', () => {
  assert.equal(megaFooterHeightPx(400), 240)
  assert.equal(megaFooterHeightPx(900), 378)
  assert.equal(megaFooterHeightPx(1600), 440)
})

test('footerParallax settles flush at progress 1 and eases in as the footer reveals', () => {
  const settled = footerParallax(1, 360)
  assert.equal(settled.brandY, 0)
  assert.equal(settled.metaY, 0)
  assert.equal(settled.metaOpacity, 1)

  const closed = footerParallax(0, 360)
  assert.equal(closed.metaOpacity, 0)
  assert.ok(closed.brandY > 0 && closed.metaY > 0)

  let prev = footerParallax(0, 360)
  for (let p = 0.02; p <= 1.0001; p += 0.02) {
    const cur = footerParallax(Math.min(1, p), 360)
    assert.ok(cur.brandY <= prev.brandY + 1e-9, 'brand rises monotonically')
    assert.ok(cur.metaY <= prev.metaY + 1e-9, 'meta rises monotonically')
    assert.ok(cur.metaOpacity >= prev.metaOpacity - 1e-9, 'meta fades in monotonically')
    assert.ok(cur.brandY >= cur.metaY, 'the wordmark always trails the info row')
    prev = cur
  }
})

test('footerParallax clamps progress outside 0..1', () => {
  assert.deepEqual(footerParallax(-3, 300), footerParallax(0, 300))
  assert.deepEqual(footerParallax(4, 300), footerParallax(1, 300))
})

test('footerBloom starts as faint glow, feathers through the pull, and condenses to solid on commit', () => {
  const start = footerBloom(0)
  assert.equal(start.solidPct, 0)
  assert.equal(start.slabOpacity, 0)
  assert.equal(start.poemOpacity, 1)
  assert.equal(start.brandOpacity, 0)
  assert.equal(start.metaOpacity, 0)

  const glow = footerBloom(0.2)
  assert.equal(glow.solidPct, 0)
  assert.ok(glow.slabOpacity > 0)
  assert.equal(glow.brandOpacity, 0)

  const pull = footerBloom(0.4)
  assert.equal(pull.poemOpacity, 0)
  assert.equal(pull.brandOpacity, 0)
  assert.ok(pull.solidPct > 0 && pull.solidPct < 40)

  const end = footerBloom(1)
  assert.equal(end.solidPct, 100)
  assert.ok(end.rxPct > 150 && end.ryPct > 160)
  assert.equal(end.slabOpacity, 1)
  assert.equal(end.poemOpacity, 0)
  assert.equal(end.brandOpacity, 1)
  assert.equal(end.brandBloomY, 0)
  assert.equal(end.metaOpacity, 1)
  assert.equal(end.metaBloomY, 0)
})

test('footerBloom only grows, hides the poem before the wordmark appears, and the colophon follows', () => {
  let prev = footerBloom(0)
  for (let p = 0; p <= 1.0001; p += 0.01) {
    const b = footerBloom(Math.min(1, p))
    assert.ok(b.poemOpacity === 0 || b.brandOpacity === 0, 'no overlap between the poem and the wordmark')
    assert.ok(b.metaOpacity <= b.brandOpacity + 1e-12, 'meta follows brand')
    assert.ok(b.rxPct >= prev.rxPct && b.ryPct >= prev.ryPct && b.solidPct >= prev.solidPct, 'the light only grows')
    assert.ok(b.centerYFrac <= prev.centerYFrac + 1e-12, 'the light rises toward the middle')
    assert.ok(b.poemOpacity <= prev.poemOpacity + 1e-12)
    assert.ok(b.brandOpacity >= prev.brandOpacity - 1e-12)
    prev = b
  }
})

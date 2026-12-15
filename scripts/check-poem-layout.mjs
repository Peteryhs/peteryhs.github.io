import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { WORD_SCROLL_PX } from '../src/components/endPoemEngine.ts'

// Run npm run test:poem after npx playwright install chromium, or point
// CHROMIUM_PATH at a local browser. jsdom cannot measure real sticky boxes.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false } })

try {
  for (const [width, height, touch] of [[1335, 1075, true], [390, 844, true], [844, 390, true], [1335, 1075, false], [1440, 705, false]]) {
    const label = `${width}×${height} ${touch ? 'touch' : 'mouse'}`
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route(/^https:/, route => route.abort())
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('.bottom-ending')
    await page.evaluate(() => document.fonts.ready)

    const samples = await page.evaluate(async step => {
      const rect = el => el.getBoundingClientRect()
      const poem = document.querySelector('.bottom-end-poem')
      const track = document.querySelector('.bottom-end-track')
      const stage = document.querySelector('.bottom-end-stage')
      const copyright = document.querySelector('.site-footer')
      const wrapper = document.querySelector('.bottom-bounce-wrapper')
      const scene = document.querySelector('.end-landscape')
      const lines = [...poem.querySelectorAll('.bottom-end-line')]
      const words = [...poem.querySelectorAll('.bottom-end-word')]
      // The opening layout animations above the poem can still change
      // the document height after the fonts have loaded.
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      let stable = 0
      for (let i = 0; i < 120 && stable < 5; i++) {
        const height = rect(wrapper).height
        await frame()
        stable = height === rect(wrapper).height ? stable + 1 : 0
      }
      const start = scrollY + rect(track).top - parseFloat(getComputedStyle(stage).top)
      const complete = start + words.length * step
      const end = document.documentElement.scrollHeight - innerHeight
      const positions = [
        start - 1,
        ...words.map((_, i) => start + (i + 0.4) * step),
        complete + 1,
        complete + step,
        end,
      ]
      const samples = []
      // Visit identical scroll coordinates in each direction.
      for (const top of [...positions, ...positions.slice(0, -1).reverse()]) {
        scrollTo({ top, behavior: 'instant' })
        await frame()
        await frame()
        samples.push({
          gaps: lines.slice(1).map((line, j) => rect(line).top - rect(lines[j]).bottom),
          seam: Math.abs(rect(wrapper).bottom - rect(track).top),
          copyright: rect(copyright).top,
          verse: rect(poem).top,
          skyTop: rect(scene).top,
          skyBottom: rect(scene).bottom,
          footerTop: rect(document.querySelector('.bottom-mega-footer')).top,
          y: words.map(word => rect(word).top),
          opacity: words.map(word => Number(word.style.opacity)),
        })
      }
      return samples
    }, WORD_SCROLL_PX)

    const gaps = samples.flatMap(sample => sample.gaps)
    assert.ok(Math.min(...gaps) >= 10 && Math.max(...gaps) < 48, `${label} verse spacing`)
    assert.ok(samples.every(sample => sample.seam < 1), `${label} page moved independently of scroll`)
    const forward = samples.slice(0, Math.ceil(samples.length / 2))
    assert.ok(forward[0].opacity.every(value => value === 0), `${label} early reveal`)
    for (const [i, sample] of forward.slice(1, -3).entries()) {
      assert.ok(sample.opacity.slice(0, i).every(value => value === 1), `${label} unsettled words before ${i}`)
      assert.ok(sample.opacity[i] > 0 && sample.opacity[i] < 1, `${label} missing fade for word ${i}`)
      assert.ok(sample.opacity.slice(i + 1).every(value => value === 0), `${label} skipped ahead at ${i}`)
      assert.ok(sample.y[i] >= 0 && sample.y[i] < height, `${label} word ${i} off screen`)
      assert.ok(Math.abs(sample.copyright - forward[1].copyright) < 1, `${label} copyright moved at word ${i}`)
      assert.ok(Math.abs(sample.verse - forward[1].verse) < 1, `${label} poem moved at word ${i}`)
      assert.ok(sample.skyTop >= height && sample.footerTop >= height, `${label} early landscape or footer at word ${i}`)
    }
    assert.ok(forward.at(-3).opacity.every(value => value === 1), `${label} incomplete reveal`)
    assert.ok(Math.abs(forward.at(-3).skyTop - height) < 2, `${label} sky should start at the last word`)
    assert.ok(forward.at(-2).skyTop < height && forward.at(-2).footerTop > height, `${label} sky should precede footer`)
    const final = forward.at(-1)
    assert.ok(final.footerTop < height, `${label} missing footer`)
    assert.ok(Math.abs(final.skyBottom - final.footerTop) < 1, `${label} landscape separated from footer`)
    for (const [i, sample] of forward.entries()) {
      const returning = samples.at(-1 - i)
      assert.ok(sample.y.every((y, j) => Math.abs(y - returning.y[j]) < 1), `${label} shifted on return at ${i}`)
      if (i > 0) assert.ok(sample.y.every((y, j) => y <= forward[i - 1].y[j] + 0.1), `${label} bounce at ${i}`)
      assert.deepEqual(sample.opacity, returning.opacity, `${label} ink changed on return at ${i}`)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await page.locator('.bottom-end-poem').isVisible(), false)
    assert.equal(await page.locator('.bottom-mega-footer').isVisible(), false)
    assert.equal(await page.locator('.site-footer').isVisible(), true)
    assert.ok(await page.locator('.bottom-end-track').evaluate(track => track.offsetHeight < innerHeight), `${label} reduced motion leaves empty scroll space`)
    assert.deepEqual(errors, [])
    console.log(`${label} passed, gaps ${Math.min(...gaps).toFixed(1)}–${Math.max(...gaps).toFixed(1)}px`)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}

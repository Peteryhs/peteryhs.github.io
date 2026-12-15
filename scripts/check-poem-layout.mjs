import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

// Run npm run test:poem after npx playwright install chromium, or point
// CHROMIUM_PATH at a local browser. jsdom cannot measure real sticky boxes.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false } })

try {
  for (const [width, height, touch] of [[1335, 1075, true], [390, 844, true], [844, 390, true], [1335, 1075, false]]) {
    const label = `${width}×${height} ${touch ? 'touch' : 'mouse'}`
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route(/^https:/, route => route.abort())
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('.bottom-ending')
    await page.evaluate(() => document.fonts.ready)

    const samples = await page.evaluate(async () => {
      const rect = el => el.getBoundingClientRect()
      const poem = document.querySelector('.bottom-end-poem')
      const wrapper = document.querySelector('.bottom-bounce-wrapper')
      const scene = document.querySelector('.end-landscape')
      const lines = [...poem.querySelectorAll('.bottom-end-line')]
      const words = [...poem.querySelectorAll('.bottom-end-word')]
      const start = scrollY + rect(poem).top - innerHeight
      const distance = document.documentElement.scrollHeight - innerHeight - start
      const samples = []
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      // Visit identical scroll coordinates in each direction.
      for (let i = -48; i <= 48; i++) {
        scrollTo({ top: start + distance * (1 - Math.abs(i) / 48), behavior: 'instant' })
        await frame()
        await frame()
        samples.push({
          gaps: lines.slice(1).map((line, j) => rect(line).top - rect(lines[j]).bottom),
          seam: Math.abs(rect(wrapper).bottom - rect(scene).top),
          y: words.map(word => rect(word).top),
          first: rect(lines[0]).top,
          second: Number(lines[1].querySelector('.bottom-end-word').style.opacity),
          opacity: words.map(word => Number(word.style.opacity)),
        })
      }
      return samples
    })

    const gaps = samples.flatMap(sample => sample.gaps)
    assert.ok(Math.min(...gaps) >= 10 && Math.max(...gaps) < 48, `${label} verse spacing`)
    assert.ok(samples.every(sample => sample.seam < 1), `${label} page and sky separated`)
    const forward = samples.slice(0, 49)
    if (touch) {
      assert.ok(forward.find(sample => sample.second > 0)?.first > height / 2, `${label} late second line`)
      assert.ok(forward.some(({ opacity }) => opacity[0] === 1 && opacity[3] > 0 && opacity[6] === 0), `${label} lost word stagger`)
      assert.ok(forward.at(-1).opacity.every(value => value === 1), `${label} incomplete reveal`)
    }
    for (const [i, sample] of forward.entries()) {
      const returning = samples.at(-1 - i)
      assert.ok(sample.y.every((y, j) => Math.abs(y - returning.y[j]) < 1), `${label} shifted on return at ${i}`)
      if (i > 0) assert.ok(sample.y.every((y, j) => y <= forward[i - 1].y[j] + 0.1), `${label} bounce at ${i}`)
      if (touch) assert.deepEqual(sample.opacity, returning.opacity, `${label} ink changed on return at ${i}`)
    }
    assert.deepEqual(errors, [])
    console.log(`${label} passed, gaps ${Math.min(...gaps).toFixed(1)}–${Math.max(...gaps).toFixed(1)}px`)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}

import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { projectsData } from '../src/content/projects.ts'

// Draws the link preview pictures into public/share/: one for each breakdown,
// and site.png for the homepage (the scene in site-image.tsx).
// Run after changing a project's name, tagline or stats, or the site's pixel art:
//   node --experimental-strip-types scripts/share-images.mjs
// Uses Playwright's Chromium, or the browser at CHROMIUM_PATH.
const font = readFileSync('node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2', 'base64')

let seed = 7
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

const node = (x, y, size, fill) => `<rect x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" rx="${size * 0.24}" fill="${fill}"/>`

const art = {
  'openwebui-agentic-tooling': () => {
    const ends = [70, 160, 250, 340]
    const picked = 160
    const path = (y) => `<path d="M95 205C190 205 190 ${y} 285 ${y}" fill="none" stroke="${y === picked ? '#ee896f' : '#5a5247'}" stroke-width="${y === picked ? 5 : 3}"/>`
    return ends.map(path).join('') + path(picked) + node(75, 205, 64, '#f2eee8') + ends.map((y) => node(315, y, 46, y === picked ? '#ee896f' : '#3d372f')).join('')
  },
  'ai-detector': () => {
    let dots = ''
    for (let row = 0; row < 11; row++) {
      for (let col = 0; col < 11; col++) {
        const human = random() > (col + 0.5) / 11
        dots += `<circle cx="${30 + col * 34}" cy="${35 + row * 34}" r="${6 + random() * 5}" fill="${human ? '#418fd0' : '#ff7a1f'}"/>`
      }
    }
    return dots
  },
  'sun-systems': () => `<g transform="translate(5 10) scale(1.5)">${readFileSync('public/assets/ss-mark-clear.svg', 'utf8').replace(/<\/?svg[^>]*>/g, '')}</g>`,
  'hermes-contributions': () => {
    const stars = [[40, 250], [105, 165], [180, 205], [235, 110], [320, 60], [355, 165], [285, 255], [330, 345], [190, 330]]
    const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 2], [2, 8]]
    return links.map(([a, b]) => `<path d="M${stars[a]}L${stars[b]}" stroke="#8c8478" stroke-width="2.5"/>`).join('') +
      stars.map(([x, y], i) => node(x, y, i % 3 ? 14 : 22, i === 3 ? '#f2b800' : '#f2eee8').replace(/ rx="[^"]*"/, '')).join('')
  },
}

const page = (project) => `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: Outfit; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900 }
  * { box-sizing: border-box; margin: 0 }
  body { width: 1200px; height: 630px; padding: 72px 76px; display: grid; grid-template-columns: 1fr 390px; gap: 56px; align-items: center; background: #181613; color: #f2eee8; font-family: Outfit }
  .text { height: 100%; display: flex; flex-direction: column }
  .from { font-size: 28px; font-weight: 500; color: #a79f92 }
  h1 { margin-top: auto; font-size: 68px; font-weight: 600; line-height: 1.06; letter-spacing: -0.02em; text-wrap: balance }
  p { margin-top: 22px; font-size: 32px; line-height: 1.3; color: #c9c1b4; text-wrap: balance }
  dl { margin-top: auto; display: flex; gap: 44px }
  dd { font-size: 40px; font-weight: 600 }
  dt { font-size: 22px; line-height: 1.25; color: #a79f92 }
  dl div { display: flex; flex-direction: column-reverse; justify-content: flex-end }
</style><div class="text"><div class="from">Peter Shao</div><h1>${project.name}</h1><p>${project.tagline}</p>
<dl>${Object.entries(project.stats).map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></div>
<svg width="390" height="410" viewBox="0 0 400 420">${art[project.slug]?.() ?? ''}</svg>`

// 1280x672 in the end. index.html states the size.
const screen = { viewport: { width: 1200, height: 630 }, deviceScaleFactor: 16 / 15 }

mkdirSync('public/share', { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const tab = await browser.newPage(screen)
  for (const project of projectsData) {
    await tab.setContent(page(project))
    await tab.evaluate(() => document.fonts.ready)
    await tab.screenshot({ path: `public/share/${project.slug}.png` })
    console.log(`public/share/${project.slug}.png`)
  }

  // Its own cache, so a running dev server is left alone.
  const server = await createServer({ cacheDir: 'node_modules/.vite-share', server: { host: '127.0.0.1', port: 5199, strictPort: false }, logLevel: 'warn' })
  try {
    await server.listen()
    const context = await browser.newContext({ ...screen, colorScheme: 'dark', reducedMotion: 'reduce' })
    // Always a clear evening with the cabin lights on, whatever Waterloo is doing.
    await context.addInitScript(() => localStorage.setItem('weather-debug', 'clear'))
    const scene = await context.newPage()
    await scene.clock.setFixedTime('2026-06-21T20:30:00-04:00')
    await scene.goto(`${server.resolvedUrls.local[0]}scripts/site-image.html`)
    await scene.waitForSelector('.og canvas')
    await scene.evaluate(() => document.fonts.ready)
    await scene.waitForTimeout(1500)
    await scene.screenshot({ path: 'public/share/site.png' })
    console.log('public/share/site.png')
  } finally {
    await server.close()
  }} finally {
  await browser.close()
}

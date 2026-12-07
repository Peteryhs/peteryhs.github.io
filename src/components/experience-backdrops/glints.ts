import { chainPoint, scratch, tracePath, type Chain, type Peak, type SceneId } from './geometry'
import { clamp, mulberry32 } from './util'

const GLINTS = 28
const FADE = 0.4
const PIECES = 8
const PAD = 6

const WARM_LIGHT = [214, 120, 60]
const WARM_DARK = [238, 150, 84]
const COOL_DARK = [255, 244, 224]
const WAT_LIGHT = [56, 132, 212]
const WAT_DARK = [98, 176, 246]
const WAT_COOL_DARK = [232, 245, 255]

interface Glint {
  chain: number
  s: number
  level: number
  dir: number
  speed: number
  tail: number
  life: number
  age: number
  out: number
  warm: boolean
  x: number
  y: number
}

export interface GlintEngine {
  setChains(chains: Chain[], peaks: Peak[]): void
  setTheme(dark: boolean, ink: readonly number[], scene?: SceneId): void
  setScenePalette(scene: SceneId): void
  /** Clears last frame's glints, advances them and draws the new frame under the caller's transform. */
  frame(ctx: CanvasRenderingContext2D, dt: number, group: number, focus: number, pointed: boolean): void
  clear(ctx: CanvasRenderingContext2D): void
}

export function createGlints(): GlintEngine {
  const rng = mulberry32(5)
  let chains: Chain[] = []
  let peaks: Peak[] = []
  let dark = false
  let inkColor: readonly number[] = [34, 34, 34]
  let scene: SceneId = 'watcloud'
  let ready = false
  const glints: Glint[] = []
  for (let i = 0; i < GLINTS; i++) {
    glints.push({ chain: -1, s: 0, level: 1, dir: 1, speed: 80, tail: 150, life: 10, age: 0, out: 0, warm: i % 5 < 3, x: 0, y: 0 })
  }
  // Last frame's dirty box per glint: minX, minY, maxX, maxY (maxX < minX when empty).
  const box = new Float32Array(GLINTS * 4).fill(0)
  const hasBox = new Uint8Array(GLINTS)
  const warmStyles: string[] = new Array(PIECES + 1).fill('')
  const coolStyles: string[] = new Array(PIECES + 1).fill('')

  function pickChain(level: number | null, near: number): number {
    if (chains.length === 0) return -1
    let total = 0
    for (let i = 0; i < chains.length; i++) {
      const chain = chains[i]
      if (level !== null && chain.level !== level) continue
      if (near >= 0 && !chain.nearPeak[near]) continue
      total += chain.len
    }
    if (total === 0) return near >= 0 ? pickChain(level, -1) : level !== null ? pickChain(null, -1) : -1
    let pick = rng() * total
    for (let i = 0; i < chains.length; i++) {
      const chain = chains[i]
      if (level !== null && chain.level !== level) continue
      if (near >= 0 && !chain.nearPeak[near]) continue
      pick -= chain.len
      if (pick <= 0) return i
    }
    return -1
  }

  function respawn(g: Glint, near: number) {
    const index = pickChain(null, near)
    g.chain = index
    g.age = 0
    g.out = 0
    g.dir = rng() < 0.5 ? -1 : 1
    g.speed = 50 + rng() * 70
    g.tail = 110 + rng() * 90
    g.life = 6 + rng() * 8
    if (index >= 0) {
      const chain = chains[index]
      g.level = chain.level
      g.s = rng() * chain.len
      chainPoint(chain, g.s)
      g.x = scratch.x
      g.y = scratch.y
    }
  }

  function reattach() {
    for (const g of glints) {
      if (chains.length === 0) {
        g.chain = -1
        continue
      }
      let best = -1
      let bestS = 0
      let bestD = Infinity
      for (let pass = 0; pass < 2 && best < 0; pass++) {
        for (let ci = 0; ci < chains.length; ci++) {
          const chain = chains[ci]
          if (pass === 0 && chain.level !== g.level) continue
          for (let p = 0; p < chain.pts.length / 2; p++) {
            const dx = chain.pts[p * 2] - g.x
            const dy = chain.pts[p * 2 + 1] - g.y
            const d = dx * dx + dy * dy
            if (d < bestD) {
              bestD = d
              best = ci
              bestS = chain.cum[p]
            }
          }
        }
      }
      g.chain = best
      g.s = bestS
      if (best >= 0) g.level = chains[best].level
    }
  }

  function setStyles(list: string[], color: readonly number[], peak: number) {
    for (let j = 0; j < PIECES; j++) {
      list[j] = `rgba(${color[0]},${color[1]},${color[2]},${peak * (1 - (j + 0.5) / PIECES)})`
    }
    list[PIECES] = `rgba(${color[0]},${color[1]},${color[2]},${peak})`
  }

  function applyPalette() {
    if (scene === 'watcloud') {
      setStyles(warmStyles, dark ? WAT_DARK : WAT_LIGHT, 0.85)
      setStyles(coolStyles, dark ? WAT_COOL_DARK : inkColor, dark ? 0.8 : 0.6)
    } else {
      setStyles(warmStyles, dark ? WARM_DARK : WARM_LIGHT, 0.85)
      setStyles(coolStyles, dark ? COOL_DARK : inkColor, dark ? 0.8 : 0.6)
    }
  }

  return {
    setChains(next, nextPeaks) {
      chains = next
      peaks = nextPeaks
      if (ready) reattach()
    },
    setTheme(isDark, ink, nextScene) {
      dark = isDark
      inkColor = ink
      if (nextScene) scene = nextScene
      applyPalette()
    },
    setScenePalette(nextScene) {
      if (scene === nextScene) return
      scene = nextScene
      applyPalette()
    },
    clear(ctx) {
      for (let i = 0; i < GLINTS; i++) {
        if (!hasBox[i]) continue
        ctx.clearRect(box[i * 4], box[i * 4 + 1], box[i * 4 + 2] - box[i * 4], box[i * 4 + 3] - box[i * 4 + 1])
        hasBox[i] = 0
      }
    },
    frame(ctx, dt, group, focus, pointed) {
      this.clear(ctx)
      if (group <= 0) return
      if (!ready) {
        ready = true
        for (const g of glints) {
          respawn(g, -1)
          g.age = rng() * g.life * 0.8
        }
      }
      if (dark) ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
      ctx.lineWidth = 1.6

      for (let gi = 0; gi < GLINTS; gi++) {
        const g = glints[gi]
        if (g.chain < 0 || g.chain >= chains.length) {
          respawn(g, -1)
          continue
        }
        let chain = chains[g.chain]
        let mult = 1
        if (focus >= 0) {
          const dx = g.x - peaks[focus].x
          const dy = g.y - peaks[focus].y
          mult = 1 + 0.8 * Math.exp(-(dx * dx + dy * dy) / (2 * 260 * 260))
        }
        g.age += dt
        g.s += g.dir * g.speed * mult * dt
        let ending = g.age >= g.life
        if (chain.closed) g.s = ((g.s % chain.len) + chain.len) % chain.len
        else if (g.s < 0 || g.s > chain.len) {
          g.s = clamp(g.s, 0, chain.len)
          ending = true
        }
        if (ending) g.out += dt
        if (g.out >= FADE) {
          respawn(g, pointed && focus >= 0 && rng() < 0.6 ? focus : -1)
          if (g.chain < 0) continue
          chain = chains[g.chain]
        }
        chainPoint(chain, g.s)
        g.x = scratch.x
        g.y = scratch.y

        const fade = Math.min(1, g.age / FADE) * (1 - Math.min(1, g.out / FADE)) * group
        if (fade <= 0.01) continue
        const styles = g.warm ? warmStyles : coolStyles
        let minX = g.x
        let maxX = g.x
        let minY = g.y
        let maxY = g.y
        ctx.globalAlpha = fade
        for (let j = 0; j < PIECES; j++) {
          let a = g.s - g.dir * g.tail * (j / PIECES)
          let b = g.s - g.dir * g.tail * ((j + 1) / PIECES)
          if (!chain.closed) {
            a = clamp(a, 0, chain.len)
            b = clamp(b, 0, chain.len)
            if (a === b) continue
          } else {
            a = ((a % chain.len) + chain.len) % chain.len
            b = ((b % chain.len) + chain.len) % chain.len
            if (Math.abs(a - b) > chain.len / 2) continue
          }
          ctx.beginPath()
          tracePath(ctx, chain, a, b)
          ctx.strokeStyle = styles[j]
          ctx.stroke()
          chainPoint(chain, b)
          if (scratch.x < minX) minX = scratch.x
          if (scratch.x > maxX) maxX = scratch.x
          if (scratch.y < minY) minY = scratch.y
          if (scratch.y > maxY) maxY = scratch.y
        }
        ctx.fillStyle = styles[PIECES]
        ctx.beginPath()
        ctx.arc(g.x, g.y, 1.5, 0, Math.PI * 2)
        ctx.fill()
        box[gi * 4] = minX - PAD - 14
        box[gi * 4 + 1] = minY - PAD - 14
        box[gi * 4 + 2] = maxX + PAD + 14
        box[gi * 4 + 3] = maxY + PAD + 14
        hasBox[gi] = 1
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    },
  }
}

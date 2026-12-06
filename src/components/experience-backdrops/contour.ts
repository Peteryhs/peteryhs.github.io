import { applyContentMask } from './mask'
import type { BackdropAnchor, BackdropFactory, BackdropFrame, RGB } from './types'
import { approach, clamp, createNoise, easeOutCubic, findAnchor, mulberry32, rgba } from './util'

const STEP = 10
const LEVEL_STEP = 0.085
const MAX_LEVEL = 2.4
const RIDGE_ANGLE = (-18 * Math.PI) / 180
const MIN_CHAIN = 40
const REVEAL_SECONDS = 2.4
const GLINTS = 28
const GLINT_FADE = 0.4
const TAIL_PIECES = 8
const NEAR_PEAK = 300
const FADE_DISTANCE = 200

const WARM_LIGHT: RGB = [214, 120, 60]
const WARM_DARK: RGB = [238, 150, 84]
const COOL_DARK: RGB = [255, 244, 224]

interface Chain {
  pts: Float32Array
  cum: Float32Array
  len: number
  closed: boolean
  level: number
  rank: number
  delay: number
  nearPeak: [boolean, boolean]
}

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

interface Peak {
  id: 'watcloud' | 'hacktheridge'
  x: number
  y: number
  amp: number
}

function chaikin(src: number[], closed: boolean): number[] {
  const n = src.length / 2
  const out: number[] = []
  if (!closed) out.push(src[0], src[1])
  const last = closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % n
    const x0 = src[i * 2]
    const y0 = src[i * 2 + 1]
    const x1 = src[j * 2]
    const y1 = src[j * 2 + 1]
    out.push(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1, 0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1)
  }
  if (!closed) out.push(src[src.length - 2], src[src.length - 1])
  return out
}

/** Index of the last cumulative length that is <= s. */
function locate(cum: Float32Array, s: number): number {
  let lo = 0
  let hi = cum.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cum[mid] <= s) lo = mid
    else hi = mid - 1
  }
  return Math.min(lo, cum.length - 2)
}

export const createContour: BackdropFactory = () => {
  const noise = createNoise(7)
  const rng = mulberry32(5)

  let cols = 0
  let rows = 0
  let baseKey = ''
  let base = new Float32Array(0)
  let field = new Float32Array(0)
  let cellMin = new Float32Array(0)
  let cellMax = new Float32Array(0)
  let nb0 = new Int32Array(0)
  let nb1 = new Int32Array(0)
  let ex = new Float32Array(0)
  let ey = new Float32Array(0)
  let seen = new Uint8Array(0)
  let touched: number[] = []

  let geoKey = ''
  let chains: Chain[] = []
  let kMax = 1
  let revealStart = -1
  let layer: HTMLCanvasElement | null = null
  let layerKey = ''

  const amps = { watcloud: 0.9, hacktheridge: 0.9 }
  const peaks: Peak[] = [
    { id: 'watcloud', x: 0, y: 0, amp: 0.9 },
    { id: 'hacktheridge', x: 0, y: 0, amp: 0.9 },
  ]
  const glints: Glint[] = []

  function gaussian(peak: Peak, x: number, y: number): number {
    const dx = x - peak.x
    const dy = y - peak.y
    if (peak.id === 'watcloud') {
      const g = Math.exp(-(dx * dx + dy * dy) / (2 * 190 * 190))
      return peak.amp * Math.min(g, 0.85)
    }
    const cos = Math.cos(RIDGE_ANGLE)
    const sin = Math.sin(RIDGE_ANGLE)
    const u = dx * cos + dy * sin
    const v = -dx * sin + dy * cos
    return peak.amp * Math.exp(-((u * u) / (2 * 330 * 330) + (v * v) / (2 * 64 * 64)))
  }

  function link(a: number, b: number) {
    if (nb0[a] < 0) {
      nb0[a] = b
      touched.push(a)
    } else nb1[a] = b
    if (nb0[b] < 0) {
      nb0[b] = a
      touched.push(b)
    } else nb1[b] = a
  }

  function build(frame: BackdropFrame, firstCol: number) {
    const hCount = rows * (cols - 1)
    const total = hCount + (rows - 1) * cols
    if (nb0.length !== total) {
      nb0 = new Int32Array(total).fill(-1)
      nb1 = new Int32Array(total).fill(-1)
      ex = new Float32Array(total)
      ey = new Float32Array(total)
      seen = new Uint8Array(total)
    }
    touched = []

    for (let r = 0; r < rows; r++) {
      for (let c = firstCol; c < cols; c++) {
        const x = c * STEP
        const y = r * STEP
        field[r * cols + c] =
          base[r * cols + c] + gaussian(peaks[0], x, y) + gaussian(peaks[1], x, y)
      }
    }
    let top = 0
    for (let r = 0; r < rows - 1; r++) {
      for (let c = firstCol; c < cols - 1; c++) {
        const f = r * cols + c
        const a = field[f]
        const b = field[f + 1]
        const cc = field[f + cols + 1]
        const d = field[f + cols]
        const i = r * (cols - 1) + c
        cellMin[i] = Math.min(a, b, cc, d)
        cellMax[i] = Math.max(a, b, cc, d)
        if (cellMax[i] > top) top = cellMax[i]
      }
    }
    kMax = Math.max(2, Math.min(Math.floor(MAX_LEVEL / LEVEL_STEP), Math.floor(top / LEVEL_STEP)))

    const next: Chain[] = []
    for (let k = 1; k <= kMax; k++) {
      const level = k * LEVEL_STEP
      for (let r = 0; r < rows - 1; r++) {
        for (let c = firstCol; c < cols - 1; c++) {
          const i = r * (cols - 1) + c
          if (cellMin[i] > level || cellMax[i] <= level) continue
          const f = r * cols + c
          const a = field[f]
          const b = field[f + 1]
          const cc = field[f + cols + 1]
          const d = field[f + cols]
          const code = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (cc >= level ? 4 : 0) | (d >= level ? 8 : 0)
          if (code === 0 || code === 15) continue
          const x0 = c * STEP
          const y0 = r * STEP
          // Global edge ids: 0 top, 1 right, 2 bottom, 3 left.
          const topE = r * (cols - 1) + c
          const bottom = (r + 1) * (cols - 1) + c
          const right = hCount + r * cols + c + 1
          const left = hCount + r * cols + c
          ex[topE] = x0 + ((level - a) / (b - a)) * STEP
          ey[topE] = y0
          ex[bottom] = x0 + ((level - d) / (cc - d)) * STEP
          ey[bottom] = y0 + STEP
          ex[right] = x0 + STEP
          ey[right] = y0 + ((level - b) / (cc - b)) * STEP
          ex[left] = x0
          ey[left] = y0 + ((level - a) / (d - a)) * STEP
          switch (code) {
            case 1: case 14: link(left, topE); break
            case 2: case 13: link(topE, right); break
            case 3: case 12: link(left, right); break
            case 4: case 11: link(right, bottom); break
            case 5: link(left, topE); link(right, bottom); break
            case 6: case 9: link(topE, bottom); break
            case 7: case 8: link(left, bottom); break
            case 10: link(topE, right); link(left, bottom); break
            default:
          }
        }
      }

      const rank = (k - 1) / (kMax - 1)
      const emit = (ids: number[], closed: boolean) => {
        let pts: number[] = []
        for (const id of ids) pts.push(ex[id], ey[id])
        if (ids.length < 3) return
        pts = chaikin(chaikin(pts, closed), closed)
        if (closed) pts.push(pts[0], pts[1])
        const n = pts.length / 2
        const cum = new Float32Array(n)
        for (let p = 1; p < n; p++) {
          cum[p] = cum[p - 1] + Math.hypot(pts[p * 2] - pts[p * 2 - 2], pts[p * 2 + 1] - pts[p * 2 - 1])
        }
        const len = cum[n - 1]
        if (len < MIN_CHAIN) return
        const near: [boolean, boolean] = [false, false]
        for (let p = 0; p < n && !(near[0] && near[1]); p++) {
          for (let q = 0; q < 2; q++) {
            if (near[q]) continue
            const dx = pts[p * 2] - peaks[q].x
            const dy = pts[p * 2 + 1] - peaks[q].y
            if (dx * dx + dy * dy < NEAR_PEAK * NEAR_PEAK) near[q] = true
          }
        }
        next.push({
          pts: Float32Array.from(pts),
          cum,
          len,
          closed,
          level: k,
          rank,
          delay: 0.5 * rank + ((next.length * 0.6180339) % 1) * 0.1,
          nearPeak: near,
        })
      }

      for (const start of touched) {
        if (seen[start] || nb1[start] >= 0) continue
        const ids: number[] = []
        let prev = -1
        let cur = start
        while (cur >= 0 && !seen[cur]) {
          seen[cur] = 1
          ids.push(cur)
          const n = nb0[cur] !== prev ? nb0[cur] : nb1[cur]
          prev = cur
          cur = n
        }
        emit(ids, false)
      }
      for (const start of touched) {
        if (seen[start]) continue
        const ids: number[] = []
        let prev = -1
        let cur = start
        while (cur >= 0 && !seen[cur]) {
          seen[cur] = 1
          ids.push(cur)
          const n = nb0[cur] !== prev ? nb0[cur] : nb1[cur]
          prev = cur
          cur = n
        }
        emit(ids, true)
      }
      for (const id of touched) {
        nb0[id] = -1
        nb1[id] = -1
        seen[id] = 0
      }
      touched = []
    }
    chains = next
    void frame
  }

  function chainPoint(chain: Chain, s: number, out: { x: number; y: number }) {
    const i = locate(chain.cum, s)
    const span = chain.cum[i + 1] - chain.cum[i] || 1
    const t = clamp((s - chain.cum[i]) / span, 0, 1)
    out.x = chain.pts[i * 2] + (chain.pts[i * 2 + 2] - chain.pts[i * 2]) * t
    out.y = chain.pts[i * 2 + 1] + (chain.pts[i * 2 + 3] - chain.pts[i * 2 + 1]) * t
  }

  const scratch = { x: 0, y: 0 }

  function tracePartial(ctx: CanvasRenderingContext2D, chain: Chain, fraction: number) {
    if (fraction <= 0) return
    const n = chain.pts.length / 2
    ctx.moveTo(chain.pts[0], chain.pts[1])
    if (fraction >= 1) {
      for (let p = 1; p < n; p++) ctx.lineTo(chain.pts[p * 2], chain.pts[p * 2 + 1])
      return
    }
    const reach = chain.len * fraction
    const i = locate(chain.cum, reach)
    for (let p = 1; p <= i; p++) ctx.lineTo(chain.pts[p * 2], chain.pts[p * 2 + 1])
    chainPoint(chain, reach, scratch)
    ctx.lineTo(scratch.x, scratch.y)
  }

  function strokeRange(ctx: CanvasRenderingContext2D, chain: Chain, from: number, to: number) {
    let a = from
    let b = to
    if (a > b) {
      a = to
      b = from
    }
    chainPoint(chain, a, scratch)
    ctx.moveTo(scratch.x, scratch.y)
    const i0 = locate(chain.cum, a)
    const i1 = locate(chain.cum, b)
    for (let p = i0 + 1; p <= i1; p++) ctx.lineTo(chain.pts[p * 2], chain.pts[p * 2 + 1])
    chainPoint(chain, b, scratch)
    ctx.lineTo(scratch.x, scratch.y)
  }

  function drawLines(ctx: CanvasRenderingContext2D, frame: BackdropFrame, reveal: number) {
    const { colors, dark } = frame
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (let pass = 0; pass < 2; pass++) {
      const index = pass === 1
      ctx.beginPath()
      for (const chain of chains) {
        if ((chain.level % 5 === 0) !== index) continue
        const fraction = easeOutCubic(clamp((reveal - chain.delay) / 0.4, 0, 1))
        tracePartial(ctx, chain, fraction)
      }
      ctx.lineWidth = index ? 1.3 : 1
      ctx.strokeStyle = rgba(colors.ink, index ? 0.32 : dark ? 0.2 : 0.16)
      ctx.stroke()
    }
  }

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
      chainPoint(chain, g.s, scratch)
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

  function seedGlints() {
    for (let i = 0; i < GLINTS; i++) {
      const g: Glint = {
        chain: -1,
        s: 0,
        level: 1,
        dir: 1,
        speed: 80,
        tail: 150,
        life: 10,
        age: 0,
        out: 0,
        warm: i % 5 < 3,
        x: 0,
        y: 0,
      }
      glints.push(g)
    }
  }
  seedGlints()
  let glintsReady = false

  function peakFor(anchor: BackdropAnchor | undefined): number {
    if (!anchor) return -1
    return anchor.id === 'watcloud' ? 0 : anchor.id === 'hacktheridge' ? 1 : -1
  }

  function drawGlints(frame: BackdropFrame, group: number, dt: number, focus: number, pointed: boolean) {
    const { ctx, dark, colors } = frame
    if (group <= 0) return
    if (!glintsReady) {
      glintsReady = true
      for (const g of glints) {
        respawn(g, -1)
        g.age = rng() * g.life * 0.8
      }
    }
    if (dark) ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.6

    for (const g of glints) {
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
      if (chain.closed) {
        g.s = ((g.s % chain.len) + chain.len) % chain.len
      } else if (g.s < 0 || g.s > chain.len) {
        g.s = clamp(g.s, 0, chain.len)
        ending = true
      }
      if (ending) g.out += dt
      if (g.out >= GLINT_FADE) {
        respawn(g, pointed && focus >= 0 && rng() < 0.6 ? focus : -1)
        if (g.chain < 0) continue
        chain = chains[g.chain]
      }
      chainPoint(chain, g.s, scratch)
      g.x = scratch.x
      g.y = scratch.y

      const fade = Math.min(1, g.age / GLINT_FADE) * (1 - Math.min(1, g.out / GLINT_FADE)) * group
      if (fade <= 0.01) continue
      const color = g.warm ? (dark ? WARM_DARK : WARM_LIGHT) : dark ? COOL_DARK : colors.ink
      const peak = g.warm ? 0.85 : dark ? 0.8 : 0.6

      for (let j = 0; j < TAIL_PIECES; j++) {
        let a = g.s - g.dir * g.tail * (j / TAIL_PIECES)
        let b = g.s - g.dir * g.tail * ((j + 1) / TAIL_PIECES)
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
        strokeRange(ctx, chain, a, b)
        ctx.strokeStyle = rgba(color, peak * fade * (1 - (j + 0.5) / TAIL_PIECES))
        ctx.stroke()
      }
      ctx.fillStyle = rgba(color, peak * fade)
      ctx.beginPath()
      ctx.arc(g.x, g.y, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  return {
    draw(frame) {
      const { ctx, w, h, t, dt, still } = frame
      const anchors = frame.anchors
      const cr = frame.contentRight
      if (w < 1 || h < 1) return

      cols = Math.ceil(w / STEP) + 1
      rows = Math.ceil(h / STEP) + 1
      const firstCol = Math.max(0, Math.floor((cr - 60) / STEP))

      const nextBase = `${w}|${h}|${cr}`
      if (nextBase !== baseKey || field.length !== cols * rows) {
        baseKey = nextBase
        field = new Float32Array(cols * rows)
        base = new Float32Array(cols * rows)
        cellMin = new Float32Array((cols - 1) * (rows - 1))
        cellMax = new Float32Array((cols - 1) * (rows - 1))
        for (let r = 0; r < rows; r++) {
          for (let c = firstCol; c < cols; c++) {
            const x = c * STEP
            const y = r * STEP
            base[r * cols + c] = 0.55 * noise(x / 420, y / 420) + 0.25 * noise(x / 170, y / 170)
          }
        }
      }

      const span = w - cr
      for (const peak of peaks) {
        const anchor = findAnchor(anchors, peak.id)
        peak.x = cr + (peak.id === 'watcloud' ? 0.42 : 0.6) * span
        peak.y = anchor ? anchor.y : h / 2
        const target = anchor && (anchor.pointed || anchor.active) ? 1.45 : 0.9
        amps[peak.id] = still ? target : approach(amps[peak.id], target, dt, 0.35)
        peak.amp = amps[peak.id]
      }

      const key = `${baseKey}|${Math.round(peaks[0].y)}|${Math.round(peaks[1].y)}|${Math.round(peaks[0].amp * 100)}|${Math.round(peaks[1].amp * 100)}`
      if (key !== geoKey) {
        geoKey = key
        build(frame, firstCol)
        layerKey = ''
        if (glintsReady) reattach()
      }

      if (revealStart < 0) revealStart = t
      const reveal = still ? 1 : clamp((t - revealStart) / REVEAL_SECONDS, 0, 1)

      if (reveal >= 1) {
        const scale = ctx.canvas.width / w
        const wanted = `${key}|${scale}|${frame.dark}|${frame.colors.ink}`
        if (!layer || layerKey !== wanted) {
          layer = layer ?? document.createElement('canvas')
          layer.width = ctx.canvas.width
          layer.height = ctx.canvas.height
          const lctx = layer.getContext('2d')
          if (lctx) {
            lctx.setTransform(scale, 0, 0, scale, 0, 0)
            lctx.clearRect(0, 0, w, h)
            drawLines(lctx, frame, 1)
            layerKey = wanted
          }
        }
        if (layerKey === wanted && layer) ctx.drawImage(layer, 0, 0, w, h)
        else drawLines(ctx, frame, 1)
      } else {
        drawLines(ctx, frame, reveal)
      }

      if (!still) {
        let focusAnchor: BackdropAnchor | undefined
        let pointed = false
        for (const anchor of anchors) {
          if (anchor.pointed) {
            focusAnchor = anchor
            pointed = true
          }
        }
        if (!focusAnchor) for (const anchor of anchors) if (anchor.active) focusAnchor = anchor
        drawGlints(frame, clamp((reveal - 0.7) / 0.3, 0, 1), Math.min(dt, 0.05), peakFor(focusAnchor), pointed)
      }

      applyContentMask(frame, FADE_DISTANCE)
    },
  }
}

import { clamp, createNoise } from './util'

const STEP = 10
const LEVEL_STEP = 0.085
const MAX_LEVEL = 2.4
const RIDGE_ANGLE = (-22 * Math.PI) / 180
const MIN_CHAIN = 40
const NEAR_PEAK = 300
const AMPLITUDE = 1.2

export type SceneId = 'watcloud' | 'hacktheridge'

export interface Peak {
  x: number
  y: number
}

export interface TerrainField {
  cols: number
  rows: number
  firstCol: number
  field: Float32Array
  kMax: number
}

export interface Chain {
  pts: Float32Array
  cum: Float32Array
  len: number
  closed: boolean
  level: number
  rank: number
  delay: number
  nearPeak: [boolean, boolean]
}

const noise = createNoise(7)
const ridgeNoise = createNoise(19)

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
export function locate(cum: Float32Array, s: number): number {
  let lo = 0
  let hi = cum.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (cum[mid] <= s) lo = mid
    else hi = mid - 1
  }
  return Math.min(lo, cum.length - 2)
}

export const scratch = { x: 0, y: 0 }

export function chainPoint(chain: Chain, s: number) {
  const i = locate(chain.cum, s)
  const span = chain.cum[i + 1] - chain.cum[i] || 1
  const t = clamp((s - chain.cum[i]) / span, 0, 1)
  scratch.x = chain.pts[i * 2] + (chain.pts[i * 2 + 2] - chain.pts[i * 2]) * t
  scratch.y = chain.pts[i * 2 + 1] + (chain.pts[i * 2 + 3] - chain.pts[i * 2 + 1]) * t
}

/** Appends the stretch of `chain` between arc lengths `from` and `to` as one subpath. */
export function tracePath(ctx: CanvasRenderingContext2D, chain: Chain, from: number, to: number) {
  let a = from
  let b = to
  if (a > b) {
    a = to
    b = from
  }
  chainPoint(chain, a)
  ctx.moveTo(scratch.x, scratch.y)
  const i0 = locate(chain.cum, a)
  const i1 = locate(chain.cum, b)
  for (let p = i0 + 1; p <= i1; p++) ctx.lineTo(chain.pts[p * 2], chain.pts[p * 2 + 1])
  chainPoint(chain, b)
  ctx.lineTo(scratch.x, scratch.y)
}

function watcloudField(peak: Peak, x: number, y: number): number {
  const dx = x - peak.x
  const dy = y - peak.y
  const g = Math.exp(-(dx * dx + dy * dy) / (2 * 190 * 190))
  let value = AMPLITUDE * 0.9 * Math.tanh(g * 1.55)
  const satellites: readonly [number, number, number, number][] = [
    [-130, -145, 95, 0.55],
    [145, -90, 105, 0.5],
    [110, 165, 115, 0.6],
  ]
  for (const [ox, oy, sigma, amp] of satellites) {
    const sdx = dx - ox
    const sdy = dy - oy
    value += amp * Math.exp(-(sdx * sdx + sdy * sdy) / (2 * sigma * sigma))
  }
  return value
}

function ridgeGaussian(cx: number, cy: number, x: number, y: number, sigmaU: number, sigmaV: number, amp: number): number {
  const dx = x - cx
  const dy = y - cy
  const cos = Math.cos(RIDGE_ANGLE)
  const sin = Math.sin(RIDGE_ANGLE)
  const u = dx * cos + dy * sin
  const v = -dx * sin + dy * cos
  return amp * Math.exp(-((u * u) / (2 * sigmaU * sigmaU) + (v * v) / (2 * sigmaV * sigmaV)))
}

function hacktheridgeField(peak: Peak, x: number, y: number): number {
  return (
    ridgeGaussian(peak.x, peak.y, x, y, 360, 68, 1.25) +
    ridgeGaussian(peak.x - 110, peak.y - 175, x, y, 280, 58, 0.72)
  )
}

/**
 * Computes the static scalar heightfield for a scene (`watcloud` plateau + cluster, or
 * `hacktheridge` two-tier diagonal ridge). Only columns from `x0` rightward are sampled.
 */
export function buildTerrainField(width: number, height: number, x0: number, peaks: Peak[], scene: SceneId = 'watcloud'): TerrainField {
  const cols = Math.ceil(width / STEP) + 1
  const rows = Math.ceil(height / STEP) + 1
  const firstCol = Math.max(0, Math.floor(x0 / STEP))
  const field = new Float32Array(cols * rows)

  let top = 0
  for (let r = 0; r < rows; r++) {
    const y = r * STEP
    for (let c = firstCol; c < cols; c++) {
      const x = c * STEP
      const val =
        scene === 'hacktheridge'
          ? 0.52 * ridgeNoise(x / 380, y / 380) + 0.24 * ridgeNoise(x / 155, y / 155) + hacktheridgeField(peaks[1], x, y)
          : 0.5 * noise(x / 420, y / 420) + 0.22 * noise(x / 170, y / 170) + watcloudField(peaks[0], x, y)
      field[r * cols + c] = val
      if (val > top) top = val
    }
  }
  const kMax = Math.max(2, Math.min(Math.floor(MAX_LEVEL / LEVEL_STEP), Math.floor(top / LEVEL_STEP)))
  return { cols, rows, firstCol, field, kMax }
}

/**
 * Contours a scalar heightfield with marching squares, stitches segments into polylines,
 * and Chaikin-smooths them into chains.
 */
export function buildChainsFromField(terrain: TerrainField, peaks: Peak[]): Chain[] {
  const { cols, rows, firstCol, field, kMax } = terrain
  const cellMin = new Float32Array((cols - 1) * (rows - 1))
  const cellMax = new Float32Array((cols - 1) * (rows - 1))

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
    }
  }

  const hCount = rows * (cols - 1)
  const total = hCount + (rows - 1) * cols
  const nb0 = new Int32Array(total).fill(-1)
  const nb1 = new Int32Array(total).fill(-1)
  const ex = new Float32Array(total)
  const ey = new Float32Array(total)
  const seen = new Uint8Array(total)
  let touched: number[] = []

  const link = (a: number, b: number) => {
    if (nb0[a] < 0) {
      nb0[a] = b
      touched.push(a)
    } else nb1[a] = b
    if (nb0[b] < 0) {
      nb0[b] = a
      touched.push(b)
    } else nb1[b] = a
  }

  const chains: Chain[] = []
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
        const cx = c * STEP
        const cy = r * STEP
        // Global edge ids: top, right, bottom, left.
        const topE = r * (cols - 1) + c
        const bottom = (r + 1) * (cols - 1) + c
        const right = hCount + r * cols + c + 1
        const left = hCount + r * cols + c
        ex[topE] = cx + ((level - a) / (b - a)) * STEP
        ey[topE] = cy
        ex[bottom] = cx + ((level - d) / (cc - d)) * STEP
        ey[bottom] = cy + STEP
        ex[right] = cx + STEP
        ey[right] = cy + ((level - b) / (cc - b)) * STEP
        ex[left] = cx
        ey[left] = cy + ((level - a) / (d - a)) * STEP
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
      if (ids.length < 3) return
      let pts: number[] = []
      for (const id of ids) pts.push(ex[id], ey[id])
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
      chains.push({
        pts: Float32Array.from(pts),
        cum,
        len,
        closed,
        level: k,
        rank,
        delay: 0.5 * rank + ((chains.length * 0.6180339) % 1) * 0.1,
        nearPeak: near,
      })
    }

    const walk = (start: number) => {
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
      return ids
    }
    for (const start of touched) if (!seen[start] && nb1[start] < 0) emit(walk(start), false)
    for (const start of touched) if (!seen[start]) emit(walk(start), true)
    for (const id of touched) {
      nb0[id] = -1
      nb1[id] = -1
      seen[id] = 0
    }
    touched = []
  }
  return chains
}

export function buildChains(width: number, height: number, x0: number, peaks: Peak[], scene: SceneId = 'watcloud'): Chain[] {
  return buildChainsFromField(buildTerrainField(width, height, x0, peaks, scene), peaks)
}

/**
 * Allocation-free marching squares contour renderer for 60fps scalar-field morph frames.
 * Appends `ctx.moveTo`/`ctx.lineTo` segments onto the active path for levels matching `mode`.
 */
export function strokeFieldContours(
  ctx: CanvasRenderingContext2D,
  field: Float32Array,
  cols: number,
  rows: number,
  firstCol: number,
  kMax: number,
  mode: 'normal' | 'strong' | 'all',
) {
  for (let k = 1; k <= kMax; k++) {
    const isStrong = k % 5 === 0
    if (mode === 'normal' && isStrong) continue
    if (mode === 'strong' && !isStrong) continue
    const level = k * LEVEL_STEP
    for (let r = 0; r < rows - 1; r++) {
      const cy = r * STEP
      const rowOff = r * cols
      for (let c = firstCol; c < cols - 1; c++) {
        const f = rowOff + c
        const a = field[f]
        const b = field[f + 1]
        const cc = field[f + cols + 1]
        const d = field[f + cols]
        const minV = a < b ? (a < cc ? (a < d ? a : d) : cc < d ? cc : d) : b < cc ? (b < d ? b : d) : cc < d ? cc : d
        if (minV > level) continue
        const maxV = a > b ? (a > cc ? (a > d ? a : d) : cc > d ? cc : d) : b > cc ? (b > d ? b : d) : cc > d ? cc : d
        if (maxV <= level) continue
        const code = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (cc >= level ? 4 : 0) | (d >= level ? 8 : 0)
        if (code === 0 || code === 15) continue
        const cx = c * STEP
        const tx = cx + (b !== a ? ((level - a) / (b - a)) * STEP : 0)
        const bx = cx + (cc !== d ? ((level - d) / (cc - d)) * STEP : 0)
        const ry = cy + (cc !== b ? ((level - b) / (cc - b)) * STEP : 0)
        const ly = cy + (d !== a ? ((level - a) / (d - a)) * STEP : 0)
        switch (code) {
          case 1:
          case 14:
            ctx.moveTo(cx, ly)
            ctx.lineTo(tx, cy)
            break
          case 2:
          case 13:
            ctx.moveTo(tx, cy)
            ctx.lineTo(cx + STEP, ry)
            break
          case 3:
          case 12:
            ctx.moveTo(cx, ly)
            ctx.lineTo(cx + STEP, ry)
            break
          case 4:
          case 11:
            ctx.moveTo(cx + STEP, ry)
            ctx.lineTo(bx, cy + STEP)
            break
          case 5:
            ctx.moveTo(cx, ly)
            ctx.lineTo(tx, cy)
            ctx.moveTo(cx + STEP, ry)
            ctx.lineTo(bx, cy + STEP)
            break
          case 6:
          case 9:
            ctx.moveTo(tx, cy)
            ctx.lineTo(bx, cy + STEP)
            break
          case 7:
          case 8:
            ctx.moveTo(cx, ly)
            ctx.lineTo(bx, cy + STEP)
            break
          case 10:
            ctx.moveTo(tx, cy)
            ctx.lineTo(cx + STEP, ry)
            ctx.moveTo(cx, ly)
            ctx.lineTo(bx, cy + STEP)
            break
          default:
        }
      }
    }
  }
}

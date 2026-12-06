import { applyContentMask } from './mask'
import type { BackdropFactory, BackdropFrame } from './types'
import { anyPointed, mulberry32, rgba } from './util'

const BUNDLE_LANES = 3
const CURVES = 2 * BUNDLE_LANES + 2
const LANE_GAP = 16
const MAX_PARTICLES = 640
const SAMPLES = 32
const IDLE_RATE = 14
const BUSY_RATE = 30
const FADE_SECONDS = 2.4
const PRESIM_SECONDS = 8
const HEADLIGHT_DARK: [number, number, number] = [255, 244, 224]
const TAIL_DARK: [number, number, number] = [238, 150, 84]
const TAIL_LIGHT: [number, number, number] = [214, 120, 60]

export const createLightTrails: BackdropFactory = () => {
  let key = ''
  // Bezier control points per curve: x0 y0 x1 y1 x2 y2 x3 y3.
  const curves = new Float32Array(CURVES * 8)
  const lengths = new Float32Array(CURVES)
  // +1 travels start to end with headlights, -1 end to start with tail lights.
  const direction = new Int8Array(CURVES)

  const curveOf = new Uint8Array(MAX_PARTICLES)
  const along = new Float32Array(MAX_PARTICLES)
  const speed = new Float32Array(MAX_PARTICLES)
  const prevX = new Float32Array(MAX_PARTICLES)
  const prevY = new Float32Array(MAX_PARTICLES)
  const alive = new Uint8Array(MAX_PARTICLES)
  let cursor = 0
  let spawnDebt = 0
  const rng = mulberry32(2024)

  let layer: HTMLCanvasElement | null = null
  let layerCtx: CanvasRenderingContext2D | null = null
  let primed = false

  let bx = 0
  let by = 0
  function bezier(c: number, u: number) {
    const o = c * 8
    const v = 1 - u
    const a = v * v * v
    const b = 3 * v * v * u
    const d = 3 * v * u * u
    const e = u * u * u
    bx = a * curves[o] + b * curves[o + 2] + d * curves[o + 4] + e * curves[o + 6]
    by = a * curves[o + 1] + b * curves[o + 3] + d * curves[o + 5] + e * curves[o + 7]
  }

  function set(c: number, dir: number, pts: number[]) {
    for (let i = 0; i < 8; i++) curves[c * 8 + i] = pts[i]
    direction[c] = dir
  }

  function bundle(c0: number, x0: number, y0: number, x3: number, y3: number, h: number) {
    const dx = x3 - x0
    const dy = y3 - y0
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    for (let lane = 0; lane < BUNDLE_LANES; lane++) {
      const off = (lane - (BUNDLE_LANES - 1) / 2) * LANE_GAP
      const ox = nx * off
      const oy = ny * off
      set(c0 + lane, lane % 2 === 0 ? 1 : -1, [
        x0 + ox,
        y0 + oy,
        x0 + dx / 3 + ox,
        y0 + dy / 3 - 0.1 * h + oy,
        x0 + (2 * dx) / 3 + ox,
        y0 + (2 * dy) / 3 + 0.06 * h + oy,
        x3 + ox,
        y3 + oy,
      ])
    }
  }

  function layout(frame: BackdropFrame, scale: number) {
    const next = `${frame.w}x${frame.h}:${frame.contentRight}:${scale}`
    if (next === key) return
    key = next
    primed = false
    alive.fill(0)
    const { w, h, contentRight: cr } = frame
    const reach = cr - 120

    bundle(0, w + 40, 0.18 * h, reach, 0.62 * h, h)
    bundle(BUNDLE_LANES, w + 40, 0.52 * h, reach, 0.95 * h, h)

    const span = w - cr
    let x0 = w + 40
    let y0 = 0.86 * h
    let x3 = cr + 0.45 * span
    let y3 = 0.3 * h
    set(2 * BUNDLE_LANES, 1, [
      x0, y0,
      x0 - 0.05 * (x0 - x3), y0 - 0.55 * (y0 - y3),
      x3 + 0.3 * (x0 - x3), y3 - 0.1 * h,
      x3, y3,
    ])
    x0 = cr + 0.75 * span
    y0 = -40
    x3 = reach
    y3 = 0.4 * h
    set(2 * BUNDLE_LANES + 1, -1, [
      x0, y0,
      x0 + 0.04 * (x0 - x3), y0 + 0.5 * (y3 - y0),
      x3 + 0.3 * (x0 - x3), y3 + 0.02 * h,
      x3, y3,
    ])

    for (let c = 0; c < CURVES; c++) {
      let length = 0
      bezier(c, 0)
      let lx = bx
      let ly = by
      for (let i = 1; i <= SAMPLES; i++) {
        bezier(c, i / SAMPLES)
        length += Math.hypot(bx - lx, by - ly)
        lx = bx
        ly = by
      }
      lengths[c] = length
    }

    layer = document.createElement('canvas')
    layer.width = Math.max(1, Math.round(w * scale))
    layer.height = Math.max(1, Math.round(h * scale))
    layerCtx = layer.getContext('2d')
  }

  function spawn() {
    const i = cursor
    cursor = (cursor + 1) % MAX_PARTICLES
    const c = Math.floor(rng() * CURVES)
    curveOf[i] = c
    along[i] = direction[c] > 0 ? 0 : 1
    speed[i] = 140 + rng() * 180
    bezier(c, along[i])
    prevX[i] = bx
    prevY[i] = by
    alive[i] = 1
  }

  function step(frame: BackdropFrame, dt: number, rate: number, scale: number) {
    if (!layerCtx || !layer) return
    const lc = layerCtx
    const { dark, colors } = frame

    lc.setTransform(scale, 0, 0, scale, 0, 0)
    lc.globalCompositeOperation = 'destination-out'
    lc.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt / FADE_SECONDS)})`
    lc.fillRect(0, 0, frame.w, frame.h)
    lc.globalCompositeOperation = dark ? 'lighter' : 'source-over'

    spawnDebt += rate * dt
    while (spawnDebt >= 1) {
      spawnDebt -= 1
      spawn()
    }

    lc.lineCap = 'round'
    for (let pass = 0; pass < 2; pass++) {
      const heads = pass === 0
      lc.beginPath()
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (!alive[i]) continue
        const c = curveOf[i]
        const dir = direction[c]
        if ((dir > 0) !== heads) continue
        along[i] += (dir * speed[i] * dt) / lengths[c]
        if (along[i] >= 1 || along[i] <= 0) {
          alive[i] = 0
          continue
        }
        bezier(c, along[i])
        lc.moveTo(prevX[i], prevY[i])
        lc.lineTo(bx, by)
        prevX[i] = bx
        prevY[i] = by
      }
      const color = heads
        ? dark ? HEADLIGHT_DARK : colors.ink
        : dark ? TAIL_DARK : TAIL_LIGHT
      const coreAlpha = heads && !dark ? 0.45 : 0.75
      lc.lineWidth = 6
      lc.strokeStyle = rgba(color, 0.1)
      lc.stroke()
      lc.lineWidth = 1.8
      lc.strokeStyle = rgba(color, coreAlpha)
      lc.stroke()
    }
    lc.globalCompositeOperation = 'source-over'
  }

  return {
    draw(frame) {
      const { ctx } = frame
      const scale = ctx.canvas.width / Math.max(1, frame.w)
      layout(frame, scale)
      if (!layer) return

      if (frame.still) {
        if (!primed) {
          primed = true
          for (let i = 0; i < PRESIM_SECONDS * 30; i++) step(frame, 1 / 30, IDLE_RATE, scale)
        }
      } else {
        primed = true
        const busy = frame.pressed || anyPointed(frame)
        step(frame, Math.min(frame.dt, 0.05), busy ? BUSY_RATE : IDLE_RATE, scale)
      }

      ctx.drawImage(layer, 0, 0, frame.w, frame.h)
      applyContentMask(frame)
    },
  }
}

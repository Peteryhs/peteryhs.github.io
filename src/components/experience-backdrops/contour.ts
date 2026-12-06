import { applyContentMask } from './mask'
import type { BackdropAnchor, BackdropFactory, BackdropFrame } from './types'
import { approach, createNoise, findAnchor, formatTenure, rgba } from './util'

const STEP = 14
const LEVEL_STEP = 0.085
const RIDGE_ANGLE = (-18 * Math.PI) / 180
const SOLID = [] as number[]
const DASH = [3, 5]

interface Peak {
  id: 'watcloud' | 'hacktheridge'
  x: number
  y: number
  amp: number
}

// Marching-squares scratch state, module level so the hot loop allocates nothing.
let px = 0
let py = 0

export const createContour: BackdropFactory = () => {
  const noise = createNoise(7)
  let cols = 0
  let rows = 0
  let field = new Float32Array(0)
  let cellMin = new Float32Array(0)
  let cellMax = new Float32Array(0)
  const amps = { watcloud: 0.9, hacktheridge: 0.9 }

  const peaks: Peak[] = [
    { id: 'watcloud', x: 0, y: 0, amp: 0.9 },
    { id: 'hacktheridge', x: 0, y: 0, amp: 0.9 },
  ]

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

  function edgePoint(edge: number, x0: number, y0: number, a: number, b: number, c: number, d: number, level: number) {
    switch (edge) {
      case 0: // top, tl-tr
        px = x0 + ((level - a) / (b - a)) * STEP
        py = y0
        break
      case 1: // right, tr-br
        px = x0 + STEP
        py = y0 + ((level - b) / (c - b)) * STEP
        break
      case 2: // bottom, bl-br
        px = x0 + ((level - d) / (c - d)) * STEP
        py = y0 + STEP
        break
      default: // left, tl-bl
        px = x0
        py = y0 + ((level - a) / (d - a)) * STEP
    }
  }

  function segment(ctx: CanvasRenderingContext2D, e1: number, e2: number, x0: number, y0: number, a: number, b: number, c: number, d: number, level: number) {
    edgePoint(e1, x0, y0, a, b, c, d, level)
    ctx.moveTo(px, py)
    edgePoint(e2, x0, y0, a, b, c, d, level)
    ctx.lineTo(px, py)
  }

  // Edges: 0 top, 1 right, 2 bottom, 3 left.
  function cellSegments(ctx: CanvasRenderingContext2D, code: number, x0: number, y0: number, a: number, b: number, c: number, d: number, level: number) {
    switch (code) {
      case 1: case 14: segment(ctx, 3, 0, x0, y0, a, b, c, d, level); break
      case 2: case 13: segment(ctx, 0, 1, x0, y0, a, b, c, d, level); break
      case 3: case 12: segment(ctx, 3, 1, x0, y0, a, b, c, d, level); break
      case 4: case 11: segment(ctx, 1, 2, x0, y0, a, b, c, d, level); break
      case 5:
        segment(ctx, 3, 0, x0, y0, a, b, c, d, level)
        segment(ctx, 1, 2, x0, y0, a, b, c, d, level)
        break
      case 6: case 9: segment(ctx, 0, 2, x0, y0, a, b, c, d, level); break
      case 7: case 8: segment(ctx, 3, 2, x0, y0, a, b, c, d, level); break
      case 10:
        segment(ctx, 0, 1, x0, y0, a, b, c, d, level)
        segment(ctx, 3, 2, x0, y0, a, b, c, d, level)
        break
      default:
    }
  }

  function strokeLevels(
    frame: BackdropFrame,
    c0: number,
    c1: number,
    r0: number,
    r1: number,
    alphaScale: number,
  ) {
    const { ctx, colors, dark } = frame
    const base = dark ? 0.2 : 0.17
    const maxLevel = 2.4
    for (let k = 1; k * LEVEL_STEP < maxLevel; k++) {
      const level = k * LEVEL_STEP
      const index = k % 5 === 0
      ctx.beginPath()
      let any = false
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          const i = r * (cols - 1) + c
          if (cellMin[i] > level || cellMax[i] <= level) continue
          const f = r * cols + c
          const a = field[f]
          const b = field[f + 1]
          const cc = field[f + cols + 1]
          const d = field[f + cols]
          const code = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (cc >= level ? 4 : 0) | (d >= level ? 8 : 0)
          if (code === 0 || code === 15) continue
          any = true
          cellSegments(ctx, code, c * STEP, r * STEP, a, b, cc, d, level)
        }
      }
      if (!any) continue
      ctx.lineWidth = index ? 1.3 : 1
      ctx.strokeStyle = rgba(colors.ink, (index ? 0.34 : base) * alphaScale)
      ctx.stroke()
    }
  }

  function peakX(frame: BackdropFrame, which: Peak['id']) {
    const span = frame.w - frame.contentRight
    return frame.contentRight + (which === 'watcloud' ? 0.42 : 0.6) * span
  }

  function triangle(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.beginPath()
    ctx.moveTo(x, y - 4)
    ctx.lineTo(x - 3.5, y + 3)
    ctx.lineTo(x + 3.5, y + 3)
    ctx.closePath()
    ctx.fill()
  }

  return {
    draw(frame) {
      const { ctx, w, h, t, dt, colors, still } = frame
      const anchors = frame.anchors
      const cr = frame.contentRight

      cols = Math.ceil(w / STEP) + 1
      rows = Math.ceil(h / STEP) + 1
      if (field.length !== cols * rows) {
        field = new Float32Array(cols * rows)
        cellMin = new Float32Array((cols - 1) * (rows - 1))
        cellMax = new Float32Array((cols - 1) * (rows - 1))
      }

      let upcoming: BackdropAnchor | undefined
      for (const anchor of anchors) if (anchor.upcoming) upcoming = anchor

      for (const peak of peaks) {
        const anchor = findAnchor(anchors, peak.id)
        peak.x = peakX(frame, peak.id)
        peak.y = anchor ? anchor.y : h / 2
        const target = anchor && (anchor.pointed || anchor.active) ? 1.45 : 0.9
        amps[peak.id] = still ? target : approach(amps[peak.id], target, dt, 0.35)
        peak.amp = amps[peak.id]
      }

      const firstCol = Math.max(0, Math.floor((cr - 60) / STEP))
      for (let r = 0; r < rows; r++) {
        const y = r * STEP
        for (let c = firstCol; c < cols; c++) {
          const x = c * STEP
          let f =
            0.55 * noise(x / 420, y / 420 + t * 0.012) + 0.25 * noise(x / 170, y / 170 - t * 0.02)
          f += gaussian(peaks[0], x, y) + gaussian(peaks[1], x, y)
          field[r * cols + c] = f
        }
      }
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

      ctx.lineCap = 'butt'
      ctx.lineJoin = 'round'
      ctx.setLineDash(SOLID)
      strokeLevels(frame, firstCol, cols - 1, 0, rows - 1, 1)

      if (upcoming) {
        const cx = (peaks[0].x + peaks[1].x) / 2
        const cy = upcoming.y
        const radius = 260
        const c0 = Math.max(firstCol, Math.floor((cx - radius) / STEP))
        const c1 = Math.min(cols - 1, Math.ceil((cx + radius) / STEP))
        const r0 = Math.max(0, Math.floor((cy - radius) / STEP))
        const r1 = Math.min(rows - 1, Math.ceil((cy + radius) / STEP))
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, Math.PI * 2)
        ctx.clip()
        ctx.clearRect(cx - radius, cy - radius, radius * 2, radius * 2)
        ctx.setLineDash(DASH)
        strokeLevels(frame, c0, c1, r0, r1, 0.6)
        ctx.restore()
      }

      ctx.setLineDash(SOLID)
      ctx.font = '10px "DM Mono", monospace'
      ctx.textBaseline = 'middle'
      for (const peak of peaks) {
        const anchor = findAnchor(anchors, peak.id)
        const lit = !!anchor && (anchor.pointed || anchor.active)
        ctx.fillStyle = lit ? rgba(colors.accent, 1) : rgba(colors.ink, 0.55)
        triangle(ctx, peak.x, peak.y)
        ctx.fillStyle = rgba(colors.ink, 0.55)
        const tenure = formatTenure(anchor ? anchor.months : null)
        ctx.fillText(
          peak.id === 'watcloud' ? `WATcloud · ${tenure}` : `the Ridge · ${tenure}`,
          peak.x + 10,
          peak.y,
        )
      }

      applyContentMask(frame)
    },
  }
}

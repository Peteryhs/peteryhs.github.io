import { applyContentMask } from './mask'
import type { BackdropFactory, BackdropFrame, RGB } from './types'
import { clamp, easeOutCubic, findAnchor, mulberry32, rgba } from './util'

const CELL = 11
const PITCH = 14
const SCROLL = 5
const TRIM_CELLS = 4
const COOL: RGB = [150, 160, 200]

interface Job {
  start: number
  len: number
  tone: number
}

interface Lane {
  rng: () => number
  jobs: Job[]
  next: number
  speed: number
  edge: number
}

interface Tone {
  ink: boolean
  accent: boolean
  alpha: number
}

const TONES: Tone[] = [
  { ink: true, accent: false, alpha: 0.05 },
  { ink: true, accent: false, alpha: 0.08 },
  { ink: true, accent: false, alpha: 0.12 },
  { ink: false, accent: true, alpha: 0.45 },
  { ink: false, accent: true, alpha: 0.7 },
  { ink: false, accent: false, alpha: 0.26 },
]
const TONE_CUMULATIVE = [0.26, 0.5, 0.68, 0.78, 0.84, 1]

function pickTone(rng: () => number): number {
  const r = rng()
  for (let i = 0; i < TONE_CUMULATIVE.length; i++) if (r < TONE_CUMULATIVE[i]) return i
  return TONE_CUMULATIVE.length - 1
}

export const createQuilt: BackdropFactory = () => {
  let lanes: Lane[] = []
  let laneCount = 0
  let styleKey = ''
  const styles: string[] = ['', '', '', '', '', '']
  const flashRng = mulberry32(99)
  let trim = 0
  let flash = { lane: 0, cell: 0, at: -10 }
  let nextFlash = 2.5
  let storyKey = ''
  let storyStart = 0

  function makeLanes(count: number) {
    lanes = []
    for (let i = 0; i < count; i++) {
      const rng = mulberry32(1000 + i * 17)
      lanes.push({ rng, jobs: [], next: -2, speed: 1 + (rng() * 2 - 1) * 0.12, edge: rng() * 220 })
    }
    laneCount = count
  }

  function fill(lane: Lane, untilCell: number) {
    while (lane.next < untilCell) {
      const gap = 1 + Math.floor(lane.rng() * 4)
      const len = 2 + Math.floor(lane.rng() * 8)
      lane.jobs.push({ start: lane.next + gap, len, tone: pickTone(lane.rng) })
      lane.next += gap + len
    }
  }

  function restyle(frame: BackdropFrame) {
    const { colors, dark } = frame
    const key = `${colors.ink}|${colors.accent}|${dark}`
    if (key === styleKey) return
    styleKey = key
    for (let i = 0; i < TONES.length; i++) {
      const tone = TONES[i]
      if (tone.ink) styles[i] = rgba(colors.ink, tone.alpha)
      else if (tone.accent) styles[i] = rgba(colors.accent, tone.alpha)
      else styles[i] = rgba(COOL, dark ? 0.24 : tone.alpha)
    }
  }

  function cellRect(ctx: CanvasRenderingContext2D, x: number, y: number) {
    if (ctx.roundRect) ctx.roundRect(x, y, CELL, CELL, 2)
    else ctx.rect(x, y, CELL, CELL)
  }

  return {
    draw(frame) {
      const { ctx, w, h, t, colors, still } = frame
      const x0 = frame.contentRight + 60
      const rows = Math.ceil(h / PITCH) + 1
      if (rows !== laneCount) makeLanes(rows)
      restyle(frame)

      const watcloud = findAnchor(frame.anchors, 'watcloud')
      const watcloudOpen = !!watcloud && watcloud.active
      const story = watcloudOpen ? frame.storyId : null
      if (story !== storyKey) {
        storyKey = story ?? ''
        storyStart = t
      }
      const trimTarget = story === 'storage-governance' ? 1 : 0
      trim = still ? trimTarget : trim + (trimTarget - trim) * (1 - Math.exp(-frame.dt / 0.12))

      let stallLane = -1
      let stallLag = 0
      let stallActive = false
      if (story === 'ci-reliability' && watcloud) {
        stallLane = clamp(Math.floor(watcloud.y / PITCH), 0, rows - 1)
        const phase = (t - storyStart) % 6
        const stallFor = 2.4
        const catchUp = 0.8
        if (phase < stallFor) {
          stallLag = phase
          stallActive = true
        } else if (phase < stallFor + catchUp) {
          stallLag = stallFor * (1 - easeOutCubic((phase - stallFor) / catchUp))
        }
      }

      if (story === 'on-call-monitoring' && t >= nextFlash) {
        nextFlash = t + 2.5
        const lane = Math.floor(flashRng() * rows)
        const visible = Math.ceil((w - x0) / PITCH)
        flash = { lane, cell: Math.floor(flashRng() * visible), at: t }
      }

      let hoverLane = -1
      let hoverCell = 0
      if (frame.pointer) {
        hoverLane = Math.floor(frame.pointer.y / PITCH)
      }

      ctx.save()
      ctx.beginPath()
      ctx.rect(x0 - PITCH, 0, w - x0 + PITCH, h)
      ctx.clip()

      for (let li = 0; li < rows; li++) {
        const lane = lanes[li]
        const rowShift = li % 2 === 1 ? PITCH / 2 : 0
        let scroll = SCROLL * lane.speed * t
        if (li === stallLane) scroll -= SCROLL * lane.speed * stallLag
        const first = Math.floor(scroll / PITCH) - 1
        const last = Math.ceil((scroll + (w - x0)) / PITCH) + 1
        fill(lane, last + 2)
        while (lane.jobs.length > 1 && lane.jobs[0].start + lane.jobs[0].len < first - 2) lane.jobs.shift()
        const y = li * PITCH
        const originX = x0 + rowShift - scroll

        if (li === hoverLane && frame.pointer) {
          hoverCell = Math.floor((frame.pointer.x - originX) / PITCH)
        }

        let headDone = false
        for (let ji = 0; ji < lane.jobs.length; ji++) {
          const job = lane.jobs[ji]
          const jx = originX + job.start * PITCH
          if (jx > w || jx + job.len * PITCH < x0 + lane.edge) continue
          const isHead = li === stallLane && !headDone && jx >= x0 + lane.edge + 40
          if (isHead) headDone = true

          const trimmed = trim > 0.01 && job.len > TRIM_CELLS
          const solidCells = trimmed ? TRIM_CELLS : job.len

          if (isHead && stallActive) {
            const pulse = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(t * Math.PI * 4))
            ctx.fillStyle = rgba(colors.accent, pulse)
          } else {
            ctx.fillStyle = styles[job.tone]
          }
          ctx.beginPath()
          for (let c = 0; c < solidCells; c++) cellRect(ctx, jx + c * PITCH, y)
          ctx.fill()

          if (isHead && stallActive) {
            ctx.lineWidth = 1
            ctx.strokeStyle = rgba(colors.accent, 1)
            ctx.strokeRect(jx - 2.5, y - 2.5, job.len * PITCH - 3 + 5, CELL + 5)
          }

          if (trimmed) {
            ctx.globalAlpha = 1 - trim
            ctx.beginPath()
            for (let c = TRIM_CELLS; c < job.len; c++) cellRect(ctx, jx + c * PITCH, y)
            ctx.fill()
            ctx.globalAlpha = trim
            ctx.lineWidth = 1
            ctx.strokeStyle = styles[job.tone]
            ctx.beginPath()
            for (let c = TRIM_CELLS; c < job.len; c++) cellRect(ctx, jx + c * PITCH + 0.5, y + 0.5)
            ctx.stroke()
            ctx.globalAlpha = 1
          }

          if (li === hoverLane && hoverCell >= job.start && hoverCell < job.start + job.len) {
            ctx.fillStyle = rgba(colors.ink, 0.25)
            ctx.beginPath()
            for (let c = 0; c < job.len; c++) cellRect(ctx, jx + c * PITCH, y)
            ctx.fill()
          }
        }

        if (story === 'on-call-monitoring' && li === flash.lane) {
          const p = (t - flash.at) / 0.5
          if (p >= 0 && p < 1) {
            const cellIndex = Math.floor(scroll / PITCH) + flash.cell
            ctx.fillStyle = rgba(colors.accent, 0.9 * (1 - p))
            ctx.beginPath()
            cellRect(ctx, originX + cellIndex * PITCH, y)
            ctx.fill()
          }
        }
      }
      ctx.restore()

      applyContentMask(frame)
    },
  }
}

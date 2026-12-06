import { applyContentMask } from './mask'
import type { BackdropFactory, BackdropFrame, RGB } from './types'
import { anyPointed, approach, formatTenure, mulberry32, rgba } from './util'

const STAR_COUNT = 520
const SPIN = 0.035
const REST_LENGTH = 0.3
const EXPOSED_LENGTH = 0.85

export const createStarTrails: BackdropFactory = () => {
  let key = ''
  let styleKey = ''
  let poleX = 0
  let poleY = 0
  const radius = new Float32Array(STAR_COUNT)
  const theta0 = new Float32Array(STAR_COUNT)
  const lineWidth = new Float32Array(STAR_COUNT)
  const useAccent = new Uint8Array(STAR_COUNT)
  const brightness = new Float32Array(STAR_COUNT)
  const styles: string[] = new Array(STAR_COUNT).fill('')
  let exposure = REST_LENGTH

  function layout(frame: BackdropFrame) {
    const nextKey = `${frame.w}x${frame.h}:${frame.contentRight}`
    if (nextKey === key) return
    key = nextKey
    styleKey = ''
    poleX = frame.contentRight + 0.78 * (frame.w - frame.contentRight)
    poleY = 0.16 * frame.h
    const rng = mulberry32(31)
    for (let i = 0; i < STAR_COUNT; i++) {
      radius[i] = 20 + 880 * Math.sqrt(rng())
      theta0[i] = rng() * Math.PI * 2
      brightness[i] = 0.22 + rng() * 0.58
      useAccent[i] = rng() < 0.12 ? 1 : 0
      lineWidth[i] = rng() < 0.12 ? 1.7 : 1
    }
  }

  function restyle(ink: RGB, accent: RGB) {
    const next = `${ink}|${accent}`
    if (next === styleKey) return
    styleKey = next
    for (let i = 0; i < STAR_COUNT; i++) {
      styles[i] = rgba(useAccent[i] ? accent : ink, brightness[i])
    }
  }

  return {
    draw(frame) {
      const { ctx, t, dt, colors, still } = frame
      layout(frame)
      restyle(colors.ink, colors.accent)

      const target = frame.pressed || anyPointed(frame) ? EXPOSED_LENGTH : REST_LENGTH
      exposure = still
        ? REST_LENGTH
        : approach(exposure, target, dt, target > exposure ? 0.9 : 1.6)

      const spin = -SPIN * t
      ctx.lineCap = 'round'
      for (let i = 0; i < STAR_COUNT; i++) {
        const head = theta0[i] + spin
        ctx.beginPath()
        ctx.arc(poleX, poleY, radius[i], head, head + exposure, false)
        ctx.lineWidth = lineWidth[i]
        ctx.strokeStyle = styles[i]
        ctx.stroke()
      }

      ctx.fillStyle = rgba(colors.ink, 0.9)
      ctx.fillRect(poleX - 6.5, poleY - 1, 13, 2)
      ctx.fillRect(poleX - 1, poleY - 6.5, 2, 13)

      ctx.font = '10px "DM Mono", monospace'
      ctx.textBaseline = 'middle'
      for (const anchor of frame.anchors) {
        if (anchor.upcoming || anchor.months === null) continue
        const ex = frame.contentRight + 70
        const ey = anchor.y
        const r = Math.hypot(ex - poleX, ey - poleY)
        const end = Math.atan2(ey - poleY, ex - poleX)
        let extent = Math.min(2.4, anchor.months * 0.05)
        if (anchor.id === 'watcloud') extent += 0.01 * Math.sin(t * 0.6)
        const lit = anchor.pointed || anchor.active
        ctx.beginPath()
        ctx.arc(poleX, poleY, r, end, end + extent, false)
        ctx.lineWidth = 2
        ctx.strokeStyle = lit ? rgba(colors.accent, 0.9) : rgba(colors.ink, 0.5)
        ctx.stroke()
        ctx.fillStyle = lit ? rgba(colors.accent, 1) : rgba(colors.ink, 0.5)
        ctx.beginPath()
        ctx.arc(ex, ey, 2.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = rgba(colors.ink, 0.7)
        ctx.fillText(formatTenure(anchor.months), ex + 12, ey)
      }

      applyContentMask(frame)
    },
  }
}

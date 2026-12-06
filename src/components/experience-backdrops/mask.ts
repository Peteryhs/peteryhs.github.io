import type { BackdropFrame } from './types'

/** Keeps art off the text: erase left of the content column, and fade the top and bottom edges. */
export function applyContentMask(frame: BackdropFrame, fade = 90) {
  const { ctx, w, h, contentRight } = frame
  const fadeEnd = contentRight + 140
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'

  if (fadeEnd > 0) {
    const gradient = ctx.createLinearGradient(0, 0, fadeEnd, 0)
    const solidUntil = Math.min(1, Math.max(0, (contentRight - 40) / fadeEnd))
    gradient.addColorStop(0, 'rgba(0,0,0,1)')
    gradient.addColorStop(solidUntil, 'rgba(0,0,0,1)')
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, Math.min(w, fadeEnd), h)
  }

  const edge = Math.min(fade, h / 2)
  const top = ctx.createLinearGradient(0, 0, 0, edge)
  top.addColorStop(0, 'rgba(0,0,0,1)')
  top.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = top
  ctx.fillRect(0, 0, w, edge)

  const bottom = ctx.createLinearGradient(0, h - edge, 0, h)
  bottom.addColorStop(0, 'rgba(0,0,0,0)')
  bottom.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.fillStyle = bottom
  ctx.fillRect(0, h - edge, w, edge)

  ctx.restore()
}

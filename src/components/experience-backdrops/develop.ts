import { applyContentMask } from './mask'
import type { BackdropFactory } from './types'
import { clamp, easeOutCubic, findAnchor, mulberry32, rgba } from './util'

// Demo only: stand-in photographs from /public until real Experience photos exist.
const IMAGES = ['/photos-bund.jpg', '/photos-palace.jpg', '/photos-cityscape.png']
const CELL = 4
const DOT = 3
const DEVELOP_SECONDS = 2.6
const FADE_SECONDS = 0.5

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
]

interface Sampled {
  index: number
  cols: number
  rows: number
  lum: Float32Array
}

export const createDevelop: BackdropFactory = (requestRedraw) => {
  const images: (HTMLImageElement | null)[] = IMAGES.map(() => null)
  const loading = new Set<number>()
  let sampled: Sampled | null = null
  let noise = new Float32Array(0)
  let noiseCols = 0

  let shown = -1
  let progress = 0
  let startedAt = -1
  let fadeStart = -1
  let wanted = -1

  function load(index: number) {
    if (images[index] || loading.has(index)) return
    loading.add(index)
    const image = new Image()
    image.onload = () => {
      images[index] = image
      loading.delete(index)
      requestRedraw?.()
    }
    image.onerror = () => loading.delete(index)
    image.src = IMAGES[index]
  }

  function sample(index: number, cols: number, rows: number): Sampled | null {
    if (sampled && sampled.index === index && sampled.cols === cols && sampled.rows === rows) return sampled
    const image = images[index]
    if (!image || cols < 1 || rows < 1) return null
    const canvas = document.createElement('canvas')
    canvas.width = cols
    canvas.height = rows
    const sctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!sctx) return null
    const scale = Math.max(cols / image.naturalWidth, rows / image.naturalHeight)
    const dw = image.naturalWidth * scale
    const dh = image.naturalHeight * scale
    sctx.drawImage(image, (cols - dw) / 2, (rows - dh) / 2, dw, dh)
    const data = sctx.getImageData(0, 0, cols, rows).data
    const lum = new Float32Array(cols * rows)
    for (let i = 0; i < lum.length; i++) {
      lum[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255
    }
    let lo = 1
    let hi = 0
    for (let i = 0; i < lum.length; i++) {
      if (lum[i] < lo) lo = lum[i]
      if (lum[i] > hi) hi = lum[i]
    }
    const range = Math.max(0.001, hi - lo)
    for (let i = 0; i < lum.length; i++) lum[i] = Math.pow((lum[i] - lo) / range, 0.9)
    sampled = { index, cols, rows, lum }
    return sampled
  }

  return {
    draw(frame) {
      const { ctx, w, h, t, colors, dark, still } = frame
      const active = frame.anchors.find((anchor) => anchor.active)
      const hacktheridge = active?.id === 'hacktheridge'
      wanted = ((frame.storyIndex < 0 ? 0 : frame.storyIndex) + (hacktheridge ? 1 : 0)) % IMAGES.length
      load(wanted)

      if (shown === -1 || still) {
        if (shown !== wanted) {
          shown = wanted
          startedAt = -1
          fadeStart = -1
        }
      } else if (wanted !== shown && fadeStart < 0) {
        fadeStart = t
      }

      let fade = 1
      if (fadeStart >= 0 && !still) {
        fade = 1 - (t - fadeStart) / FADE_SECONDS
        if (fade <= 0) {
          shown = wanted
          startedAt = -1
          fadeStart = -1
          fade = 1
        }
      }

      const left = frame.contentRight + 40
      const width = Math.max(0, w - left)
      const height = Math.min(0.82 * h, width * 1.15)
      const cols = Math.floor(width / CELL)
      const rows = Math.floor(height / CELL)
      const data = sample(shown, cols, rows)
      if (!data) return

      if (still) progress = 1
      else {
        if (startedAt < 0) startedAt = t
        progress = easeOutCubic((t - startedAt) / DEVELOP_SECONDS)
      }

      if (noiseCols !== cols * rows) {
        noiseCols = cols * rows
        noise = new Float32Array(noiseCols)
        const rng = mulberry32(77)
        for (let i = 0; i < noise.length; i++) noise[i] = rng()
      }

      const cy = active ? active.y : h / 2
      const top = clamp(cy - height / 2, 0, Math.max(0, h - height))

      ctx.fillStyle = rgba(colors.ink, (dark ? 0.4 : 0.42) * fade)
      ctx.beginPath()
      for (let r = 0; r < rows; r++) {
        const threshRow = BAYER[r & 7]
        for (let c = 0; c < cols; c++) {
          const lum = data.lum[r * cols + c]
          const threshold = (threshRow[c & 7] + 0.5) / 64
          const on = dark ? lum >= threshold : lum < threshold
          if (!on) continue
          const rank = dark ? 1 - lum : lum
          if (progress < rank * 0.8 + noise[r * cols + c] * 0.2) continue
          ctx.rect(left + c * CELL, top + r * CELL, DOT, DOT)
        }
      }
      ctx.fill()

      applyContentMask(frame)
    },
  }
}

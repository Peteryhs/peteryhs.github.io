import { useEffect, useRef, type ReactNode } from 'react'
import {
  BUCKET_COLS,
  BUCKET_ROWS,
  bucketPose,
  buildGlyphMask,
  CELL,
  createSim,
  isAsleep,
  paintSim,
  PAD_BOTTOM,
  PAD_SIDE,
  padTop,
  setPointer,
  settleSim,
  startLap,
  stepSim,
  wake,
  type BucketPose,
  type GrowthMaterial,
  type GrowthSim,
} from './headingGrowthEngine'
import { discover } from '../hooks/secrets'
import { readThemeColors, watchTheme } from './themeColors'

/** Classic 16x16 Minecraft iron/water bucket texture, tilted smoothly via CSS when pouring. */
function MinecraftBucket() {
  return (
    <svg className="heading-growth-bucket-svg" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {/* Dark outer rim & tapered iron pail outline */}
      <path
        className="bucket-outline"
        d="M4 1h8v1h2v3h-1v4h-1v3h-1v2H5v-2H4V9H3V5H2V2h2V1z"
      />
      {/* Rim highlight */}
      <path className="bucket-rim" d="M4 2h8v1h1v2h-1v1H4V5H3V3h1V2z" />
      {/* Empty hollow interior (hidden when full/tipped) */}
      <g className="bucket-empty-mouth">
        <path fill="#2d3036" d="M4 3h8v1H4z" />
        <path fill="#43474f" d="M5 4h6v1H5z" />
      </g>
      {/* Multi-tone Minecraft water filling the oval mouth */}
      <g className="bucket-water-mouth">
        <path fill="#2558d4" d="M4 3h8v1H4z" />
        <path fill="#3370eb" d="M5 3h5v1H5zM4 4h8v1H4z" />
        <path fill="#5698f8" d="M6 3h3v1H6zM5 4h5v1H5z" />
        <rect fill="#9fd0ff" x="6" y="4" width="2" height="1" />
      </g>
      {/* Front rim lip */}
      <path className="bucket-rim-front" d="M4 5h8v1H4z" />
      {/* Tapered iron body */}
      <path className="bucket-iron-mid" d="M4 6h8v3h-1v3h-1v1H6v-1H5V9H4V6z" />
      {/* Bright left specular highlight */}
      <path className="bucket-iron-light" d="M4 6h2v3H5v2H4V6zm1 3h1v3H5V9z" />
      {/* Shaded right iron */}
      <path className="bucket-iron-shade" d="M10 6h2v3h-1v3h-1v1H9v-1h1V6z" />
    </svg>
  )
}

const TICK_MS = 1000 / 30
const LAP_EVERY_MS = 8000
const SEEDS: Record<GrowthMaterial, number> = { flowers: 11, current: 23, water: 37, fireflies: 41, xp: 53 }

export function HeadingGrowth({
  material,
  children,
}: {
  material: GrowthMaterial
  children: ReactNode
}) {
  const rootRef = useRef<HTMLSpanElement | null>(null)
  const textRef = useRef<HTMLSpanElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const bucketRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    const root = rootRef.current
    const text = textRef.current
    const canvas = canvasRef.current
    const heading = root?.closest('h2') ?? null
    if (!root || !text || !canvas || typeof IntersectionObserver === 'undefined') return
    const ctx = () => canvas.getContext('2d')

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced && material === 'current') return
    const finePointer = window.matchMedia('(pointer: fine)').matches
    let theme = readThemeColors()
    let sim: GrowthSim | null = null
    let image: ImageData | null = null
    let pixels: Uint32Array | null = null
    let started = false
    let onScreen = false
    let disposed = false
    let building = 0
    let raf = 0
    let last = 0
    let acc = 0

    let lastPose: BucketPose | null = null
    const syncBucket = () => {
      const el = bucketRef.current
      if (!el || !sim || !sim.bucket) return
      const pose = bucketPose(sim)
      if (pose !== lastPose) {
        lastPose = pose
        el.dataset.pose = pose
      }
      el.style.left = `${sim.bucket.col0 * CELL - PAD_SIDE}px`
      el.style.top = `${sim.bucket.row0 * CELL - padTop(material)}px`
      el.style.width = `${BUCKET_COLS * CELL}px`
      el.style.height = `${BUCKET_ROWS * CELL}px`
      el.style.opacity = '1'
    }

    const paint = () => {
      const target = ctx()
      if (!sim || !image || !pixels || !target) return
      paintSim(sim, pixels, theme)
      target.putImageData(image, 0, 0)
      syncBucket()
    }

    const frame = (now: number) => {
      raf = 0
      if (!sim || disposed || !onScreen || document.hidden) return
      if (!last) last = now
      acc += now - last
      last = now
      let ticks = 0
      while (acc >= TICK_MS && ticks < 3) {
        stepSim(sim)
        acc -= TICK_MS
        ticks++
      }
      if (acc > TICK_MS * 3) acc = 0
      if (ticks) paint()
      if (isAsleep(sim)) last = 0
      else raf = requestAnimationFrame(frame)
    }

    let lapTimer = 0
    const syncLapTimer = () => {
      const wanted = material === 'current' && started && onScreen && !document.hidden && !reduced
      if (wanted && !lapTimer) {
        lapTimer = window.setInterval(() => {
          if (!sim || sim.runners.length === 0) return
          startLap(sim, Math.floor(sim.rng() * sim.runners.length), 1)
          schedule()
        }, LAP_EVERY_MS)
      } else if (!wanted && lapTimer) {
        window.clearInterval(lapTimer)
        lapTimer = 0
      }
    }

    const schedule = () => {
      if (raf || !sim || !started || !onScreen || document.hidden || reduced || isAsleep(sim)) return
      last = 0
      acc = 0
      raf = requestAnimationFrame(frame)
    }

    const build = async (settleNow: boolean) => {
      const id = ++building
      if (document.fonts?.ready) await document.fonts.ready
      if (disposed || id !== building) return
      const rootRect = root.getBoundingClientRect()
      if (!rootRect.width || !rootRect.height) return

      const probe = document.createElement('span')
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      text.appendChild(probe)
      const baseline = probe.getBoundingClientRect().bottom - rootRect.top
      probe.remove()

      const style = getComputedStyle(text)
      const top = padTop(material)
      const cols = Math.ceil((rootRect.width + PAD_SIDE * 2) / CELL)
      const rows = Math.ceil((rootRect.height + top + PAD_BOTTOM) / CELL)
      const solid = buildGlyphMask({
        text: text.textContent ?? '',
        font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
        letterSpacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing,
        x: PAD_SIDE + (text.getBoundingClientRect().left - rootRect.left),
        baseline: top + baseline,
        cols,
        rows,
      })

      sim = createSim(
        material,
        cols,
        rows,
        solid,
        Math.floor(top / CELL),
        Math.floor((top + rootRect.height) / CELL),
        SEEDS[material],
      )
      canvas.width = cols
      canvas.height = rows
      canvas.style.top = `${-top}px`
      canvas.style.width = `${cols * CELL}px`
      canvas.style.height = `${rows * CELL}px`
      image = new ImageData(cols, rows)
      pixels = new Uint32Array(image.data.buffer)
      if (material === 'xp') sim.onComplete = () => discover('levelup')
      if (reduced || settleNow) settleSim(sim)
      paint()
      schedule()
    }

    const begin = () => {
      if (started) return
      started = true
      syncLapTimer()
      void build(reduced)
    }
    if (reduced) begin()

    const intersection = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          onScreen = entry.isIntersecting
          if (entry.intersectionRatio >= 0.6) begin()
        }
        syncLapTimer()
        if (onScreen) schedule()
      },
      { threshold: [0, 0.6] },
    )
    intersection.observe(root)

    const resize =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (sim) void build(isAsleep(sim))
          })
    resize?.observe(text)

    const onFontsDone = () => {
      if (sim) void build(isAsleep(sim))
    }
    document.fonts?.addEventListener?.('loadingdone', onFontsDone)

    const onPointerMove = (event: PointerEvent) => {
      if (!sim) return
      const box = canvas.getBoundingClientRect()
      setPointer(sim, {
        col: Math.floor((event.clientX - box.left) / CELL),
        row: Math.floor((event.clientY - box.top) / CELL),
      })
      wake(sim)
      schedule()
    }
    const onPointerLeave = () => {
      if (!sim) return
      setPointer(sim, null)
      schedule()
    }
    let touchTimer = 0
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !sim) return
      onPointerMove(event)
      window.clearTimeout(touchTimer)
      touchTimer = window.setTimeout(onPointerLeave, 1200)
    }
    const onVisibility = () => {
      syncLapTimer()
      schedule()
    }
    document.addEventListener('visibilitychange', onVisibility)
    // The water bucket floats above the heading box, so its hover region is the whole canvas.
    const wholeCanvas = material === 'water'
    let inside = false
    const overCanvas = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    }
    const onWindowMove = (event: PointerEvent) => {
      if (overCanvas(event)) {
        inside = true
        onPointerMove(event)
      } else if (inside) {
        inside = false
        onPointerLeave()
      }
    }
    const onWindowDown = (event: PointerEvent) => {
      if (overCanvas(event)) onPointerDown(event)
    }
    if (!reduced) {
      if (wholeCanvas) {
        if (finePointer) window.addEventListener('pointermove', onWindowMove, { passive: true })
        window.addEventListener('pointerdown', onWindowDown, { passive: true })
      } else {
        if (finePointer) {
          heading?.addEventListener('pointermove', onPointerMove)
          heading?.addEventListener('pointerleave', onPointerLeave)
        }
        heading?.addEventListener('pointerdown', onPointerDown)
      }
    }

    const unwatchTheme = watchTheme(() => {
      theme = readThemeColors()
      paint()
    })

    return () => {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      if (lapTimer) window.clearInterval(lapTimer)
      intersection.disconnect()
      resize?.disconnect()
      document.fonts?.removeEventListener?.('loadingdone', onFontsDone)
      heading?.removeEventListener('pointermove', onPointerMove)
      heading?.removeEventListener('pointerleave', onPointerLeave)
      heading?.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onWindowMove)
      window.removeEventListener('pointerdown', onWindowDown)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearTimeout(touchTimer)
      unwatchTheme()
    }
  }, [material])

  return (
    <span ref={rootRef} className="heading-growth">
      <span ref={textRef} className="heading-growth-text">
        {children}
      </span>
      <canvas ref={canvasRef} aria-hidden="true" />
      {material === 'water' && (
        <span ref={bucketRef} className="heading-growth-bucket" data-pose="upright" aria-hidden="true">
          <MinecraftBucket />
        </span>
      )}
    </span>
  )
}

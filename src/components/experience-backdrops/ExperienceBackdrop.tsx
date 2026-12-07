import { memo, useEffect, useRef } from 'react'
import { discover, hasFound } from '../../hooks/secrets'
import { readThemeColors, watchTheme } from '../themeColors'
import {
  buildChainsFromField,
  buildTerrainField,
  strokeFieldContours,
  tracePath,
  type Chain,
  type Peak,
  type SceneId,
  type TerrainField,
} from './geometry'
import { createGlints } from './glints'
import type { BackdropStore } from './store'
import { clamp, easeOutCubic, rgba } from './util'

const REVEAL_SECONDS = 2.4
const MORPH_SECONDS = 0.65
const EXTRA_HEIGHT = 600
const REBUILD_DELAY = 200
const PEAK_REACH = 30
const INTERACTIVE = 'a, button, input, textarea, select, [role="button"], .bento-card'
const SCENES: readonly SceneId[] = ['watcloud', 'hacktheridge']

const peakIndex = (id: string | null) => (id === 'watcloud' ? 0 : id === 'hacktheridge' ? 1 : -1)
const sceneFor = (id: string | null): SceneId => (id === 'hacktheridge' ? 'hacktheridge' : 'watcloud')
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * The Experience map. Both terrains (WATonomous and Hack the Ridge) are built once per width;
 * switching roles morphs the scalar heightfield smoothly between them on the static canvases
 * and swaps the glint palette/chains at the midpoint without re-rendering React.
 */
export const ExperienceBackdrop = memo(function ExperienceBackdrop({ store }: { store: BackdropStore }) {
  const hostRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return
    const canvases = host.querySelectorAll('canvas')
    const flagLayer = host.querySelector('.experience-flags') as HTMLElement | null
    const linesCanvas = canvases[0]
    const glowCanvas = canvases[1]
    const glintCanvas = canvases[2]
    const linesCtx = linesCanvas?.getContext('2d')
    const glowCtx = glowCanvas?.getContext('2d')
    const glintCtx = glintCanvas?.getContext('2d')
    if (!linesCtx || !glowCtx || !glintCtx || !flagLayer) return

    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduced = reducedQuery.matches
    const debug = (() => {
      try {
        return localStorage.getItem('expbg-debug') === '1'
      } catch {
        return false
      }
    })()

    let theme = readThemeColors()
    let currentScene: SceneId = sceneFor(store.get().activeId)
    const glints = createGlints()
    glints.setTheme(theme.dark, theme.ink, currentScene)

    const fields: Partial<Record<SceneId, TerrainField>> = {}
    const sceneChains: Record<SceneId, Chain[]> = { watcloud: [], hacktheridge: [] }
    let morphField = new Float32Array(0)
    let peaks: Peak[] = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]
    let drawn = new Float32Array(0)
    let spanFrom = new Float32Array(0)
    let spanTo = new Float32Array(0)
    let x0 = 0
    let mapHeight = 0
    let builtWidth = 0
    let built = false
    let drawInDone = false
    let revealStart = -1
    let morphValue = currentScene === 'hacktheridge' ? 1 : 0
    let morphFrom = morphValue
    let morphTarget = morphValue
    let morphStart = -1
    let morphSwapped = true
    let visible = false
    let raf = 0
    let last = 0
    let rebuildTimer = 0
    let focus = -1
    let pointed = false
    const planted = [false, false]
    const buffers: Record<string, HTMLCanvasElement> = {}
    const flags: HTMLElement[] = []
    let frameMs = 0
    let frameCount = 0
    let reportAt = 0

    const scales = () => {
      const dpr = window.devicePixelRatio || 1
      return { lines: Math.min(dpr, 2), glow: Math.min(dpr, 1.5), glints: Math.min(dpr, 1.5) }
    }

    /** Strokes one style class of chains; `from`/`to` hold the arc-length span per chain (null = whole chain). */
    function strokeClass(
      ctx: CanvasRenderingContext2D,
      chains: Chain[],
      index: boolean,
      lineWidth: number,
      style: string,
      from: Float32Array | null,
      to: Float32Array | null,
    ) {
      ctx.beginPath()
      for (let i = 0; i < chains.length; i++) {
        const chain = chains[i]
        if ((chain.level % 5 === 0) !== index) continue
        const a = from ? from[i] : 0
        const b = to ? to[i] : chain.len
        if (b > a) tracePath(ctx, chain, a, b)
      }
      ctx.lineWidth = lineWidth
      ctx.strokeStyle = style
      ctx.stroke()
    }

    function drawLines(ctx: CanvasRenderingContext2D, chains: Chain[]) {
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      const normal = rgba(theme.ink, theme.dark ? 0.2 : 0.16)
      const strong = rgba(theme.ink, 0.32)
      strokeClass(ctx, chains, false, 1, normal, null, null)
      strokeClass(ctx, chains, true, 1.3, strong, null, null)
    }

    function glowStyle(t: number): string {
      const a = theme.dark ? [98, 176, 246, 0.58] : [56, 132, 212, 0.5]
      const b = theme.dark ? [238, 150, 84, 0.6] : [214, 120, 60, 0.55]
      const r = Math.round(a[0] + (b[0] - a[0]) * t)
      const g = Math.round(a[1] + (b[1] - a[1]) * t)
      const bl = Math.round(a[2] + (b[2] - a[2]) * t)
      const al = (a[3] + (b[3] - a[3]) * t).toFixed(3)
      return `rgba(${r},${g},${bl},${al})`
    }

    function drawGlow(ctx: CanvasRenderingContext2D, chains: Chain[], t: number) {
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (const chain of chains) tracePath(ctx, chain, 0, chain.len)
      ctx.lineWidth = 1.4
      ctx.strokeStyle = glowStyle(t)
      ctx.stroke()
    }

    function drawMorphFrame(t: number) {
      const wat = fields.watcloud
      const htr = fields.hacktheridge
      if (!wat || !htr) return
      const f0 = wat.field
      const f1 = htr.field
      for (let i = 0; i < morphField.length; i++) morphField[i] = f0[i] + (f1[i] - f0[i]) * t
      const kMax = Math.max(wat.kMax, htr.kMax)
      const s = scales()

      linesCtx!.setTransform(1, 0, 0, 1, 0, 0)
      linesCtx!.clearRect(0, 0, linesCanvas.width, linesCanvas.height)
      linesCtx!.setTransform(s.lines, 0, 0, s.lines, -x0 * s.lines, 0)
      linesCtx!.lineCap = 'round'
      linesCtx!.lineJoin = 'round'
      linesCtx!.beginPath()
      strokeFieldContours(linesCtx!, morphField, wat.cols, wat.rows, wat.firstCol, kMax, 'normal')
      linesCtx!.lineWidth = 1
      linesCtx!.strokeStyle = rgba(theme.ink, theme.dark ? 0.2 : 0.16)
      linesCtx!.stroke()

      linesCtx!.beginPath()
      strokeFieldContours(linesCtx!, morphField, wat.cols, wat.rows, wat.firstCol, kMax, 'strong')
      linesCtx!.lineWidth = 1.3
      linesCtx!.strokeStyle = rgba(theme.ink, 0.32)
      linesCtx!.stroke()

      glowCtx!.setTransform(1, 0, 0, 1, 0, 0)
      glowCtx!.clearRect(0, 0, glowCanvas.width, glowCanvas.height)
      glowCtx!.setTransform(s.glow, 0, 0, s.glow, -x0 * s.glow, 0)
      glowCtx!.lineCap = 'round'
      glowCtx!.lineJoin = 'round'
      glowCtx!.beginPath()
      strokeFieldContours(glowCtx!, morphField, wat.cols, wat.rows, wat.firstCol, kMax, 'all')
      glowCtx!.lineWidth = 1.4
      glowCtx!.strokeStyle = glowStyle(t)
      glowCtx!.stroke()
    }

    /** Draws a layer offscreen and swaps it in synchronously, so a rebuild never shows a blank frame. */
    function paintLayer(name: string, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, scale: number, width: number, draw: (ctx: CanvasRenderingContext2D) => void) {
      const buffer = (buffers[name] ??= document.createElement('canvas'))
      buffer.width = Math.round(width * scale)
      buffer.height = Math.round(mapHeight * scale)
      const bctx = buffer.getContext('2d')
      if (!bctx) return
      bctx.setTransform(scale, 0, 0, scale, -x0 * scale, 0)
      draw(bctx)
      if (canvas.width !== buffer.width || canvas.height !== buffer.height) {
        canvas.width = buffer.width
        canvas.height = buffer.height
      } else ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(buffer, 0, 0)
    }

    function paintSettledLayers() {
      const cssWidth = host!.clientWidth - x0
      const s = scales()
      const chains = sceneChains[currentScene]
      paintLayer('glow', glowCanvas, glowCtx!, s.glow, cssWidth, (ctx) => drawGlow(ctx, chains, morphTarget))
      paintLayer('lines', linesCanvas, linesCtx!, s.lines, cssWidth, (ctx) => drawLines(ctx, chains))
    }

    function sizeCanvas(canvas: HTMLCanvasElement, width: number) {
      canvas.style.left = `${x0}px`
      canvas.style.width = `${width}px`
      canvas.style.height = `${mapHeight}px`
    }

    function updateFlags() {
      const activePeak = currentScene === 'hacktheridge' ? 1 : 0
      for (let i = 0; i < 2; i++) {
        let flag = flags[i]
        if (!flag) {
          flag = document.createElement('span')
          flag.className = 'experience-flag'
          flagLayer!.appendChild(flag)
          flags[i] = flag
        }
        flag.style.left = `${peaks[i].x - 1}px`
        flag.style.top = `${peaks[i].y - 14}px`
        flag.classList.toggle('is-planted', planted[i] && i === activePeak)
      }
    }

    function applyState() {
      const { activeId, hoveredId } = store.get()
      const nextScene = sceneFor(activeId)
      const nextTarget = nextScene === 'hacktheridge' ? 1 : 0
      if (nextScene !== currentScene) {
        currentScene = nextScene
        if (reduced || !built) {
          morphValue = morphFrom = morphTarget = nextTarget
          morphSwapped = true
          glints.setScenePalette(currentScene)
          if (built) {
            glintCtx!.setTransform(1, 0, 0, 1, 0, 0)
            glintCtx!.clearRect(0, 0, glintCanvas.width, glintCanvas.height)
            glints.setChains(sceneChains[currentScene], peaks)
            paintSettledLayers()
            updateFlags()
          }
        } else {
          drawInDone = true
          host!.classList.add('is-ready')
          morphFrom = morphValue
          morphTarget = nextTarget
          morphStart = -1
          morphSwapped = false
          sync()
        }
      }
      const hover = peakIndex(hoveredId)
      const active = peakIndex(activeId)
      focus = hover >= 0 ? hover : active
      pointed = hover >= 0
      host!.classList.toggle('is-hover', hover >= 0)
      host!.classList.toggle('is-active', hover < 0 && active >= 0)
      if (focus >= 0 && built && morphValue === morphTarget) {
        host!.style.setProperty('--peak-x', `${peaks[focus].x}px`)
        host!.style.setProperty('--peak-y', `${peaks[focus].y}px`)
      }
    }

    function build(first: boolean) {
      const width = host!.clientWidth
      if (width < 1) return
      const hostBox = host!.getBoundingClientRect()
      const showcase = host!.parentElement?.querySelector('.experience-showcase')
      const contentRight = showcase ? showcase.getBoundingClientRect().right - hostBox.left : 0
      mapHeight = Math.ceil((host!.clientHeight + EXTRA_HEIGHT) / 100) * 100
      const span = width - contentRight
      const panelY = (id: string) => {
        const el = document.getElementById(`experience-panel-${id}`)
        if (!el) return mapHeight / 2
        const box = el.getBoundingClientRect()
        return box.top + box.height / 2 - hostBox.top
      }
      peaks = [
        { x: contentRight + 0.42 * span, y: panelY('watcloud') },
        { x: contentRight + 0.6 * span, y: panelY('hacktheridge') },
      ]
      x0 = Math.max(0, Math.floor((contentRight - 60) / 10) * 10)
      host!.style.setProperty('--content-right', `${contentRight}px`)
      currentScene = sceneFor(store.get().activeId)
      morphValue = morphFrom = morphTarget = currentScene === 'hacktheridge' ? 1 : 0
      morphSwapped = true

      for (const sceneId of SCENES) {
        const terrain = buildTerrainField(width, mapHeight, x0, peaks, sceneId)
        fields[sceneId] = terrain
        sceneChains[sceneId] = buildChainsFromField(terrain, peaks)
      }
      morphField = new Float32Array(fields.watcloud!.field.length)
      builtWidth = width
      built = true

      const cssWidth = width - x0
      const s = scales()
      const chains = sceneChains[currentScene]
      sizeCanvas(linesCanvas, cssWidth)
      sizeCanvas(glowCanvas, cssWidth)
      sizeCanvas(glintCanvas, cssWidth)
      paintLayer('glow', glowCanvas, glowCtx!, s.glow, cssWidth, (ctx) => drawGlow(ctx, chains, morphTarget))

      if (first && !reduced) {
        linesCanvas.width = Math.round(cssWidth * s.lines)
        linesCanvas.height = Math.round(mapHeight * s.lines)
        drawn = new Float32Array(chains.length)
        spanFrom = new Float32Array(chains.length)
        spanTo = new Float32Array(chains.length)
        drawInDone = false
        revealStart = -1
      } else {
        paintLayer('lines', linesCanvas, linesCtx!, s.lines, cssWidth, (ctx) => drawLines(ctx, chains))
        drawInDone = true
        host!.classList.add('is-ready')
      }
      glintCanvas.width = Math.round(cssWidth * s.glints)
      glintCanvas.height = Math.round(mapHeight * s.glints)
      glints.setScenePalette(currentScene)
      glints.setChains(chains, peaks)
      if (first && hasFound('summit')) planted[0] = planted[1] = true
      updateFlags()
      applyState()
    }

    function advanceDrawIn(now: number) {
      if (revealStart < 0) revealStart = now
      const reveal = clamp((now - revealStart) / (REVEAL_SECONDS * 1000), 0, 1)
      const s = scales().lines
      const chains = sceneChains[currentScene]
      linesCtx!.setTransform(s, 0, 0, s, -x0 * s, 0)
      linesCtx!.lineCap = 'butt'
      linesCtx!.lineJoin = 'round'
      for (let i = 0; i < chains.length; i++) {
        const chain = chains[i]
        const fraction = easeOutCubic(clamp((reveal - chain.delay) / 0.4, 0, 1))
        spanFrom[i] = drawn[i]
        spanTo[i] = fraction * chain.len
        if (spanTo[i] > drawn[i]) drawn[i] = spanTo[i]
      }
      const normal = rgba(theme.ink, theme.dark ? 0.2 : 0.16)
      const strong = rgba(theme.ink, 0.32)
      strokeClass(linesCtx!, chains, false, 1, normal, spanFrom, spanTo)
      strokeClass(linesCtx!, chains, true, 1.3, strong, spanFrom, spanTo)
      if (reveal >= 1) {
        drawInDone = true
        const cssWidth = host!.clientWidth - x0
        paintLayer('lines', linesCanvas, linesCtx!, s, cssWidth, (ctx) => drawLines(ctx, chains))
        host!.classList.add('is-ready')
      }
    }

    function loop(now: number) {
      raf = 0
      if (!visible || document.hidden || reduced || !built) return
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      if (!drawInDone) advanceDrawIn(now)

      let glintFade = 1
      if (morphValue !== morphTarget) {
        if (morphStart < 0) morphStart = now
        const p = clamp((now - morphStart) / (MORPH_SECONDS * 1000), 0, 1)
        const eased = easeInOutCubic(p)
        morphValue = morphFrom + (morphTarget - morphFrom) * eased
        glintFade = Math.abs(2 * p - 1)
        if (p >= 0.5 && !morphSwapped) {
          morphSwapped = true
          glintCtx!.setTransform(1, 0, 0, 1, 0, 0)
          glintCtx!.clearRect(0, 0, glintCanvas.width, glintCanvas.height)
          glints.setScenePalette(currentScene)
          glints.setChains(sceneChains[currentScene], peaks)
          updateFlags()
        }
        if (p >= 1) {
          morphValue = morphTarget
          glintFade = 1
          paintSettledLayers()
          if (focus >= 0) {
            host!.style.setProperty('--peak-x', `${peaks[focus].x}px`)
            host!.style.setProperty('--peak-y', `${peaks[focus].y}px`)
          }
        } else {
          drawMorphFrame(morphValue)
          const px = peaks[0].x + (peaks[1].x - peaks[0].x) * morphValue
          const py = peaks[0].y + (peaks[1].y - peaks[0].y) * morphValue
          host!.style.setProperty('--peak-x', `${px}px`)
          host!.style.setProperty('--peak-y', `${py}px`)
        }
      }

      const start = debug ? performance.now() : 0
      const s = scales().glints
      glintCtx!.setTransform(s, 0, 0, s, -x0 * s, 0)
      const reveal = drawInDone ? 1 : clamp((now - revealStart) / (REVEAL_SECONDS * 1000), 0, 1)
      glints.frame(glintCtx!, dt, clamp((reveal - 0.7) / 0.3, 0, 1) * glintFade, focus, pointed)
      if (debug) {
        frameMs += performance.now() - start
        frameCount++
        if (now - reportAt > 2000) {
          if (frameCount) console.log(`[expbg] glint frame ${(frameMs / frameCount).toFixed(3)} ms over ${frameCount} frames`)
          frameMs = 0
          frameCount = 0
          reportAt = now
        }
      }
      raf = requestAnimationFrame(loop)
    }

    function sync() {
      const run = visible && !document.hidden && !reduced && built
      if (run && !raf) {
        last = 0
        raf = requestAnimationFrame(loop)
      } else if (!run && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const scheduleRebuild = () => {
      window.clearTimeout(rebuildTimer)
      rebuildTimer = window.setTimeout(() => {
        build(false)
        sync()
      }, REBUILD_DELAY)
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!built) return
      if (Math.abs(host.clientWidth - builtWidth) > 1 || host.clientHeight > mapHeight) scheduleRebuild()
    })
    resizeObserver.observe(host)

    const intersection = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting)
      if (visible && !built) build(true)
      sync()
    })
    intersection.observe(host)

    const onVisibility = () => sync()
    document.addEventListener('visibilitychange', onVisibility)

    const unsubscribe = store.subscribe(applyState)
    const unwatchTheme = watchTheme(() => {
      theme = readThemeColors()
      glints.setTheme(theme.dark, theme.ink, currentScene)
      if (!built) return
      if (drawInDone && morphValue === morphTarget) paintSettledLayers()
    })

    const onClick = (event: MouseEvent) => {
      if (!built || !host.clientWidth) return
      const target = event.target as Element | null
      if (target?.closest(INTERACTIVE)) return
      const box = host.getBoundingClientRect()
      const x = event.clientX - box.left
      const y = event.clientY - box.top
      const activePeak = currentScene === 'hacktheridge' ? 1 : 0
      if (Math.hypot(x - peaks[activePeak].x, y - peaks[activePeak].y) > PEAK_REACH) return
      discover('summit')
      planted[activePeak] = true
      updateFlags()
    }
    window.addEventListener('click', onClick)

    if (reduced) {
      host.classList.add('is-ready')
    }

    return () => {
      window.clearTimeout(rebuildTimer)
      if (raf) cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('click', onClick)
      unsubscribe()
      unwatchTheme()
      flags.forEach((flag) => flag.remove())
    }
  }, [store])

  return (
    <div ref={hostRef} className="experience-backdrop" aria-hidden="true">
      <canvas />
      <canvas className="experience-backdrop-glow" />
      <canvas />
      <div className="experience-flags" />
    </div>
  )
})

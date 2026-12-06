import { useEffect, useRef } from 'react'
import { readThemeColors, watchTheme, type ThemeColors } from '../themeColors'
import type { ExperienceId } from '../ExperienceSection'
import { createContour } from './contour'
import { createDevelop } from './develop'
import { createLightTrails } from './lighttrails'
import { createQuilt } from './quilt'
import { createStarTrails } from './startrails'
import type {
  BackdropAnchor,
  BackdropFactory,
  BackdropFrame,
  BackdropItem,
  BackdropKind,
  BackdropRenderer,
} from './types'

const FACTORIES: Record<Exclude<BackdropKind, 'none'>, BackdropFactory> = {
  contour: createContour,
  startrails: createStarTrails,
  quilt: createQuilt,
  lighttrails: createLightTrails,
  develop: createDevelop,
}

export interface ExperienceBackdropProps {
  kind: BackdropKind
  items: BackdropItem[]
  activeId: ExperienceId | null
  hoveredId: ExperienceId | null
  storyId: string | null
  storyIndex: number
}

type LiveState = Omit<ExperienceBackdropProps, 'kind'>

export function ExperienceBackdrop({ kind, ...state }: ExperienceBackdropProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const liveRef = useRef<LiveState>(state)
  const redrawRef = useRef<(() => void) | null>(null)
  liveRef.current = state

  useEffect(() => {
    redrawRef.current?.()
  }, [state.activeId, state.hoveredId, state.storyId, state.storyIndex, state.items])

  useEffect(() => {
    const host = hostRef.current
    const canvas = canvasRef.current
    const factory = kind === 'none' ? null : FACTORIES[kind]
    const ctx = canvas?.getContext('2d')
    if (!host || !canvas || !ctx || !factory) return

    let renderer: BackdropRenderer | null = null
    let colors: ThemeColors = readThemeColors()
    let width = 0
    let height = 0
    let dpr = 1
    let elapsed = 0
    let last = 0
    let raf = 0
    let visible = true
    let still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let pressed = false
    let pointerClient: { x: number; y: number } | null = null
    let disposed = false

    const anchors: BackdropAnchor[] = liveRef.current.items.map((item) => ({
      id: item.id,
      y: 0,
      h: 0,
      active: false,
      pointed: false,
      months: item.months,
      upcoming: item.upcoming,
    }))
    const pointerOut = { x: 0, y: 0 }
    const frame: BackdropFrame = {
      ctx,
      w: 0,
      h: 0,
      t: 0,
      dt: 0,
      dark: colors.dark,
      colors,
      contentRight: 0,
      anchors,
      pointer: null,
      pressed: false,
      storyId: null,
      storyIndex: -1,
      still,
    }

    const build = () => {
      renderer?.dispose?.()
      renderer = factory(requestRedraw)
    }

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = host.clientWidth
      height = host.clientHeight
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
    }

    const measure = () => {
      const live = liveRef.current
      const box = host.getBoundingClientRect()
      const showcase = host.parentElement?.querySelector('.experience-showcase')
      frame.w = width
      frame.h = height
      frame.colors = colors
      frame.dark = colors.dark
      frame.still = still
      frame.contentRight = showcase ? showcase.getBoundingClientRect().right - box.left : 0
      frame.pressed = pressed
      frame.storyId = live.storyId
      frame.storyIndex = live.storyIndex
      for (let i = 0; i < anchors.length; i++) {
        const anchor = anchors[i]
        const panel = document.getElementById(`experience-panel-${anchor.id}`)
        if (panel) {
          const rect = panel.getBoundingClientRect()
          anchor.y = rect.top + rect.height / 2 - box.top
          anchor.h = rect.height
        }
        anchor.active = anchor.id === live.activeId
        anchor.pointed = anchor.id === live.hoveredId
      }
      if (pointerClient) {
        const x = pointerClient.x - box.left
        const y = pointerClient.y - box.top
        if (x >= 0 && y >= 0 && x <= width && y <= height) {
          pointerOut.x = x
          pointerOut.y = y
          frame.pointer = pointerOut
        } else frame.pointer = null
      } else frame.pointer = null
    }

    const render = (dt: number) => {
      if (!renderer || width < 1 || height < 1) return
      measure()
      frame.dt = dt
      frame.t = still ? 0 : elapsed
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.setLineDash([])
      renderer.draw(frame)
    }

    const loop = (now: number) => {
      raf = 0
      if (disposed || still || !visible || document.hidden) return
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      elapsed += dt
      render(dt)
      raf = requestAnimationFrame(loop)
    }

    const sync = () => {
      if (still || !visible || document.hidden) {
        if (raf) cancelAnimationFrame(raf)
        raf = 0
        last = 0
        if (still) render(0)
        return
      }
      if (!raf) raf = requestAnimationFrame(loop)
    }

    function requestRedraw() {
      if (disposed) return
      if (still) render(0)
    }
    redrawRef.current = requestRedraw

    build()
    resize()

    const resizeObserver = new ResizeObserver(() => {
      resize()
      requestRedraw()
    })
    resizeObserver.observe(host)

    const intersection =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting)
            sync()
          })
    intersection?.observe(host)

    const onVisibility = () => sync()
    document.addEventListener('visibilitychange', onVisibility)

    const onPointerMove = (event: PointerEvent) => {
      pointerClient = { x: event.clientX, y: event.clientY }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return
      const box = host.getBoundingClientRect()
      if (
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom
      ) {
        pressed = true
      }
    }
    const onPointerUp = () => {
      pressed = false
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    window.addEventListener('pointercancel', onPointerUp, { passive: true })

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => {
      still = motionQuery.matches
      build()
      sync()
    }
    motionQuery.addEventListener?.('change', onMotion)

    const unwatchTheme = watchTheme(() => {
      colors = readThemeColors()
      requestRedraw()
    })

    sync()

    return () => {
      disposed = true
      redrawRef.current = null
      if (raf) cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      intersection?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      motionQuery.removeEventListener?.('change', onMotion)
      unwatchTheme()
      renderer?.dispose?.()
    }
  }, [kind])

  if (kind === 'none') return null

  return (
    <div ref={hostRef} className="experience-backdrop" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  )
}

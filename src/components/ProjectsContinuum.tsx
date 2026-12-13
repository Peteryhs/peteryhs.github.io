import { useEffect, useRef, useState } from 'react'
import { useBackdropLoop } from '../hooks/useBackdropLoop'
import { useActiveProjectHover } from '../hooks/projectHover'
import { readThemeColors, watchTheme, type ThemeColors } from './themeColors'

// Zoom-out depth per project: pathways, signals, solar system, deep space.
const SCALE_STEPS: Record<string, number> = {
  'openwebui-agentic-tooling': 0,
  'ai-detector': 1,
  'sun-systems': 2,
  'hermes-contributions': 3,
}

const STAR_COUNT = 170
const CONSTELLATION_STARS = 16
const STARLIGHT: [number, number, number] = [242, 238, 232]

interface Mote {
  x: number
  y: number
  rank: number
  radius: number
  phase: number
  speed: number
}

function buildMotes(): Mote[] {
  let seed = 0x51ed270b
  const rand = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0
    return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296
  }
  return Array.from({ length: STAR_COUNT }, () => ({
    x: rand(),
    y: rand(),
    rank: rand(),
    radius: rand() < 0.2 ? 1.6 : 1.1,
    phase: rand() * Math.PI * 2,
    speed: 0.6 + rand() * 1.1,
  }))
}

// Hermes's constellation: links between the brightest motes on the right half.
function buildLinks(motes: Mote[]): Array<[number, number]> {
  const picks = motes
    .map((mote, index) => ({ mote, index }))
    .filter(({ mote }) => mote.x > 0.45)
    .sort((a, b) => b.mote.radius - a.mote.radius || a.mote.x - b.mote.x)
    .slice(0, CONSTELLATION_STARS)
    .sort((a, b) => a.mote.x - b.mote.x)
  const links: Array<[number, number]> = []
  for (let i = 1; i < picks.length; i++) {
    const a = picks[i - 1].mote
    const b = picks[i].mote
    if (Math.hypot(a.x - b.x, a.y - b.y) < 0.26) links.push([picks[i - 1].index, picks[i].index])
  }
  return links
}
export function ProjectsContinuum() {
  const active = useActiveProjectHover()
  const [mounted, setMounted] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const running = useBackdropLoop(Boolean(active))
  const targetRef = useRef({ depth: 0, slug: null as string | null })
  const sceneRef = useRef<{ start: () => void; stop: () => void; redrawStatic: () => void } | null>(null)

  const step = active ? SCALE_STEPS[active] ?? 0 : null
  if (active) targetRef.current = { depth: step ?? 0, slug: active }

  useEffect(() => {
    if (active) setMounted(true)
  }, [active])

  useEffect(() => {
    if (!mounted) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const motes = buildMotes()
    const links = buildLinks(motes)
    const fades = new Float32Array(motes.length)
    const isHermes = () => targetRef.current.slug === 'hermes-contributions'
    let constellationAlpha = isHermes() ? 1 : 0
    let theme: ThemeColors = readThemeColors()
    let width = 0
    let height = 0
    let depth = targetRef.current.depth
    let raf = 0
    let last = 0
    let looping = false

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = canvas.clientWidth || window.innerWidth
      height = canvas.clientHeight || window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height)
      const [r, g, b] = theme.dark ? STARLIGHT : theme.ink
      const color = `rgb(${r}, ${g}, ${b})`
      const cx = width * 0.78
      const cy = height * 0.5
      const scale = 1.22 - depth * 0.075
      const visible = 0.78 + (depth / 3) * 0.22

      ctx.fillStyle = color
      const t = now * 0.001
      const px = (mote: Mote) => cx + (mote.x * width - cx) * scale
      const py = (mote: Mote) => cy + (mote.y * height - cy) * scale

      if (constellationAlpha > 0.01) {
        ctx.strokeStyle = color
        ctx.lineWidth = 0.75
        for (const [from, to] of links) {
          const a = motes[from]
          const b = motes[to]
          const fade = Math.min(
            Math.max(0, Math.min(1, (visible - a.rank) / 0.12)),
            Math.max(0, Math.min(1, (visible - b.rank) / 0.12)),
          )
          if (fade <= 0) continue
          ctx.globalAlpha = constellationAlpha * fade * (theme.dark ? 0.22 : 0.16)
          ctx.beginPath()
          ctx.moveTo(px(a) + a.radius / 2, py(a) + a.radius / 2)
          ctx.lineTo(px(b) + b.radius / 2, py(b) + b.radius / 2)
          ctx.stroke()
        }
      }

      for (let i = 0; i < motes.length; i++) {
        const mote = motes[i]
        const fade = Math.max(0, Math.min(1, (visible - mote.rank) / 0.12))
        fades[i] = fade
        if (fade <= 0) continue
        const x = px(mote)
        const y = py(mote)
        const twinkle = reduceMotion ? 0.7 : 0.45 + 0.4 * Math.sin(t * mote.speed + mote.phase)
        ctx.globalAlpha = fade * twinkle * (theme.dark ? 0.85 : 0.7)
        ctx.fillRect(Math.round(x), Math.round(y), mote.radius, mote.radius)
      }
      ctx.globalAlpha = 1
    }

    const frame = (now: number) => {
      if (!looping) return
      const dt = Math.min(0.064, (now - last) / 1000 || 0.016)
      last = now
      depth += (targetRef.current.depth - depth) * (1 - Math.exp(-dt * 4.5))
      constellationAlpha += ((isHermes() ? 1 : 0) - constellationAlpha) * (1 - Math.exp(-dt * 5))
      draw(now)
      raf = requestAnimationFrame(frame)
    }

    const redraw = () => {
      depth = targetRef.current.depth
      constellationAlpha = isHermes() ? 1 : 0
      draw(performance.now())
    }
    const start = () => {
      if (reduceMotion) {
        redraw()
        return
      }
      if (looping || document.hidden) return
      looping = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const stop = () => {
      looping = false
      cancelAnimationFrame(raf)
    }
    sceneRef.current = { start, stop, redrawStatic: () => reduceMotion && redraw() }

    resize()
    const onResize = () => {
      resize()
      if (reduceMotion) redraw()
    }
    const resizeObserver = new ResizeObserver(onResize)
    resizeObserver.observe(canvas)
    const unwatchTheme = watchTheme(() => {
      theme = readThemeColors()
      if (reduceMotion) redraw()
    })
    const onVisibility = () => {
      if (document.hidden) stop()
      else if (sceneRef.current && wantRunning.current) start()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stop()
      sceneRef.current = null
      resizeObserver.disconnect()
      unwatchTheme()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [mounted])

  const wantRunning = useRef(false)
  wantRunning.current = running

  useEffect(() => {
    if (running) sceneRef.current?.start()
    else sceneRef.current?.stop()
  }, [running, mounted])

  useEffect(() => {
    sceneRef.current?.redrawStatic()
  }, [active])

  if (typeof document === 'undefined' || !mounted) return null

  return (
    <div
      className={`projects-continuum-backdrop hover-backdrop${active ? ' is-active' : ''}`}
      data-scale-step={step ?? undefined}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="projects-continuum-canvas" />
    </div>
  )
}

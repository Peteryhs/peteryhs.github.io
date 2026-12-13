import React, { useEffect, useRef } from 'react'
import { readThemeColors, watchTheme, type ThemeColors } from './themeColors'

export interface StarProps {
  x: number
  y: number
  radius: number
  opacity: number
  twinkleSpeed: number | null
}

export interface StarBackgroundProps {
  starDensity?: number
  allStarsTwinkle?: boolean
  twinkleProbability?: number
  minTwinkleSpeed?: number
  maxTwinkleSpeed?: number
  className?: string
  style?: React.CSSProperties
  /** When false the twinkle loop stops; stars are kept for the next start. */
  running?: boolean
}

const CONSTELLATION_STARS = 16

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STARLIGHT: [number, number, number] = [242, 238, 232]

export const StarsBackground: React.FC<StarBackgroundProps> = ({
  starDensity = 0.00018,
  allStarsTwinkle = true,
  twinkleProbability = 0.75,
  minTwinkleSpeed = 0.6,
  maxTwinkleSpeed = 1.4,
  className = '',
  style,
  running = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const starsRef = useRef<StarProps[]>([])
  const linksRef = useRef<Array<[number, number]>>([])
  const themeRef = useRef<ThemeColors | null>(null)
  const loopRef = useRef<{ start: () => void; stop: () => void } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    themeRef.current = readThemeColors()
    let animationFrameId = 0
    let stopped = true
    let lastW = 0
    let lastH = 0

    const initAndResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = canvas.clientWidth || window.innerWidth
      const height = canvas.clientHeight || window.innerHeight
      if (width === lastW && height === lastH) return
      lastW = width
      lastH = height

      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const area = width * height
      const numStars = Math.max(40, Math.floor(area * starDensity))

      const rand = mulberry32(0x4e6f75 + numStars)
      const newStars: StarProps[] = []
      for (let i = 0; i < numStars; i++) {
        const shouldTwinkle = !reduceMotion && (allStarsTwinkle || rand() < twinkleProbability)
        newStars.push({
          x: rand() * width,
          y: rand() * height,
          radius: rand() * 0.9 + 0.6,
          opacity: rand() * 0.5 + 0.4,
          twinkleSpeed: shouldTwinkle
            ? minTwinkleSpeed + rand() * (maxTwinkleSpeed - minTwinkleSpeed)
            : null,
        })
      }
      starsRef.current = newStars

      // A faint constellation among the brightest stars on the right, echoing the routing tree.
      const picks = newStars
        .map((star, index) => ({ star, index }))
        .filter(({ star }) => star.x > width * 0.45)
        .sort((a, b) => b.star.radius - a.star.radius || a.index - b.index)
        .slice(0, CONSTELLATION_STARS)
        .sort((a, b) => a.star.x - b.star.x)
      const links: Array<[number, number]> = []
      for (let i = 1; i < picks.length; i++) {
        const a = picks[i - 1].star
        const b = picks[i].star
        if (Math.hypot(a.x - b.x, a.y - b.y) < width * 0.32) links.push([picks[i - 1].index, picks[i].index])
      }
      linksRef.current = links
    }

    initAndResize()

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = canvas.width / dpr
      const h = canvas.height / dpr

      ctx.clearRect(0, 0, w, h)
      const stars = starsRef.current
      const now = Date.now() * 0.001
      const theme = themeRef.current ?? readThemeColors()
      const [r, g, b] = theme.dark ? STARLIGHT : theme.ink
      const color = `rgb(${r}, ${g}, ${b})`
      ctx.fillStyle = color

      ctx.globalAlpha = theme.dark ? 0.16 : 0.13
      ctx.strokeStyle = color
      ctx.lineWidth = 0.75
      ctx.beginPath()
      for (const [from, to] of linksRef.current) {
        const a = stars[from]
        const bb = stars[to]
        if (!a || !bb) continue
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(bb.x, bb.y)
      }
      ctx.stroke()

      for (let i = 0; i < stars.length; i++) {
        const star = stars[i]
        ctx.globalAlpha = star.opacity
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()

        if (star.twinkleSpeed !== null) {
          star.opacity = 0.25 + Math.abs(Math.sin(now / star.twinkleSpeed) * 0.7)
        }
      }
      ctx.globalAlpha = 1
    }

    const render = () => {
      if (stopped) return
      draw()
      animationFrameId = requestAnimationFrame(render)
    }

    loopRef.current = {
      start: () => {
        if (reduceMotion) {
          draw()
          return
        }
        if (!stopped) return
        stopped = false
        render()
      },
      stop: () => {
        stopped = true
        cancelAnimationFrame(animationFrameId)
      },
    }

    const handleResize = () => {
      requestAnimationFrame(initAndResize)
    }

    window.addEventListener('resize', handleResize)
    const ro = new ResizeObserver(handleResize)
    ro.observe(canvas)
    const unwatchTheme = watchTheme(() => {
      themeRef.current = readThemeColors()
      if (reduceMotion) draw()
    })

    return () => {
      unwatchTheme()
      loopRef.current?.stop()
      loopRef.current = null
      window.removeEventListener('resize', handleResize)
      ro.disconnect()
    }
  }, [starDensity, allStarsTwinkle, twinkleProbability, minTwinkleSpeed, maxTwinkleSpeed])

  useEffect(() => {
    if (running) loopRef.current?.start()
    else loopRef.current?.stop()
  }, [running, starDensity, allStarsTwinkle, twinkleProbability, minTwinkleSpeed, maxTwinkleSpeed])

  return (
    <canvas
      ref={canvasRef}
      className={`stars-background-canvas ${className}`}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        pointerEvents: 'none',
        ...style,
      }}
      aria-hidden="true"
    />
  )
}

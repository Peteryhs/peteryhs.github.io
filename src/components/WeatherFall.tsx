import { useEffect, useRef } from 'react'
import type { WeatherMood } from '../hooks/waterlooWeather'

/** Pixel snow or rain over a scene. Renders nothing in dry weather and stops off screen. */
export function WeatherFall({ mood }: { mood: WeatherMood }) {
  const ref = useRef<HTMLDivElement>(null)
  const falling = mood === 'snow' || mood === 'rain'

  useEffect(() => {
    const el = ref.current
    if (!falling || !el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      el.toggleAttribute('data-active', entries.some((entry) => entry.isIntersecting))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [falling])

  if (!falling) return null
  return (
    <div ref={ref} className={`weather-fall is-${mood}`} aria-hidden="true">
      <i className="weather-fall-near" />
      <i className="weather-fall-far" />
    </div>
  )
}

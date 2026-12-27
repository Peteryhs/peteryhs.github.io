import { useSyncExternalStore } from 'react'

export type WeatherMood = 'clear' | 'rain' | 'fog' | 'wind' | 'snow' | 'dusk'

export interface WeatherInfo {
  mood: WeatherMood
  desc: string
  label: string
  tempC: number | null
  /** Snow is falling, or enough of it is lying on the ground to see. */
  snowy: boolean
}

const CACHE_KEY = 'peter-waterloo-weather-v2'
const CACHE_TTL_MS = 30 * 60 * 1000
const SNOW_COVER_M = 0.02

const DEBUG_DESC: Record<WeatherMood, string> = {
  clear: 'Clear',
  rain: 'Rain',
  fog: 'Mist',
  wind: 'Windy',
  snow: 'Snow',
  dusk: 'Clear Night',
}

/** What to show until live weather arrives, or if it never does. */
export function getDefaultWeather(): WeatherInfo {
  const hour = new Date().getHours()
  const night = hour >= 18 || hour < 6
  return {
    mood: night ? 'dusk' : 'clear',
    desc: night ? 'Dusk' : 'Clear',
    label: `Waterloo · ${night ? 'Dusk' : 'Clear'}`,
    tempC: null,
    snowy: false,
  }
}

function classifyWmoWeather(code: number, windKmh: number, isDay: number): { mood: WeatherMood; desc: string } {
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { mood: 'snow', desc: 'Snow' }
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) {
    return { mood: 'rain', desc: 'Rain' }
  }
  if ([45, 48].includes(code)) return { mood: 'fog', desc: 'Mist' }
  if (windKmh >= 24) return { mood: 'wind', desc: 'Windy' }
  if (code === 3) return { mood: 'fog', desc: 'Overcast' }
  if (!isDay) return { mood: 'dusk', desc: 'Clear Night' }
  return { mood: 'clear', desc: code === 0 ? 'Clear' : 'Partly Cloudy' }
}

export interface OpenMeteoCurrent {
  temperature_2m?: number
  weather_code?: number
  wind_speed_10m?: number
  is_day?: number
  snow_depth?: number | null
}

export function parseWeather(current: OpenMeteoCurrent | undefined): WeatherInfo | null {
  if (!current || typeof current.weather_code !== 'number') return null
  const tempC = typeof current.temperature_2m === 'number' ? Math.round(current.temperature_2m) + 0 : null
  const { mood, desc } = classifyWmoWeather(current.weather_code, current.wind_speed_10m ?? 0, current.is_day ?? 1)
  return {
    mood,
    desc,
    label: tempC !== null ? `Waterloo · ${tempC}°C · ${desc}` : `Waterloo · ${desc}`,
    tempC,
    snowy: mood === 'snow' || (current.snow_depth ?? 0) >= SNOW_COVER_M,
  }
}

/** localStorage.setItem('weather-debug', 'snow') previews any mood without waiting for it. */
function readDebugWeather(): WeatherInfo | null {
  try {
    const mood = localStorage.getItem('weather-debug') as WeatherMood | null
    if (!mood || !Object.hasOwn(DEBUG_DESC, mood)) return null
    const desc = DEBUG_DESC[mood]
    return { mood, desc, label: `Waterloo · ${desc}`, tempC: mood === 'snow' ? -4 : 12, snowy: mood === 'snow' }
  } catch {
    return null
  }
}

async function loadWeather(): Promise<WeatherInfo | null> {
  const debug = readDebugWeather()
  if (debug) return debug

  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null') as { ts: number; info: WeatherInfo } | null
    if (cached?.info?.mood && Date.now() - cached.ts < CACHE_TTL_MS) return cached.info
  } catch {
    // Storage is unavailable; fetch instead.
  }

  try {
    const res = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=43.4643&longitude=-80.5204&current=temperature_2m,weather_code,wind_speed_10m,is_day,snow_depth&timezone=America%2FToronto',
    )
    if (!res.ok) return null
    const info = parseWeather(((await res.json()) as { current?: OpenMeteoCurrent }).current)
    if (!info) return null
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), info }))
    } catch {
      // Storage is unavailable; keep it for this page only.
    }
    return info
  } catch {
    return null
  }
}

let weather = getDefaultWeather()
let requested = false
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  if (!requested) {
    requested = true
    void loadWeather().then((info) => {
      if (!info) return
      weather = info
      listeners.forEach((notify) => notify())
    })
  }
  return () => {
    listeners.delete(listener)
  }
}

/** Live Waterloo weather, requested once and shared by every scene that reacts to it. */
export function useWaterlooWeather(): WeatherInfo {
  return useSyncExternalStore(subscribe, () => weather, () => weather)
}

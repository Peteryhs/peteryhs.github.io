import { useEffect, useState } from 'react'

const ZONE = 'America/Toronto'

export type PeterState = 'asleep' | 'late' | 'awake'

export interface PeterClock {
  hour: string
  minute: string
  state: PeterState
}

export function peterState(hour: number): PeterState {
  if (hour < 7) return 'asleep'
  return hour >= 23 ? 'late' : 'awake'
}

function read(): PeterClock {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00'
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  return { hour, minute, state: peterState(Number(hour)) }
}

/** Peter's local time. The contact clock and the cabin window both follow it. */
export function usePeterClock(): PeterClock {
  const [now, setNow] = useState(read)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow((current) => {
        const next = read()
        return next.hour === current.hour && next.minute === current.minute ? current : next
      })
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [])

  return now
}

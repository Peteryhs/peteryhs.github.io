import { useRef } from 'react'
import { usePeterClock, type PeterState } from '../hooks/peterClock'
import { useOffscreenPause } from '../hooks/useOffscreenPause'

const GUESS: Record<PeterState, string> = {
  asleep: 'I’m probably asleep',
  late: 'I should be asleep',
  awake: 'I’m probably awake',
}

/** What time it is for Peter, so a visitor knows whether a reply is likely soon. */
export function LocalClock() {
  const { hour, minute, state } = usePeterClock()
  const ref = useRef<HTMLParagraphElement>(null)
  useOffscreenPause(ref)

  return (
    <p ref={ref} className="contact-clock">
      It’s{' '}
      <span className="contact-clock-time">
        {hour}
        <span className="contact-clock-colon">:</span>
        {minute}
      </span>{' '}
      for me, so {GUESS[state]}.
    </p>
  )
}

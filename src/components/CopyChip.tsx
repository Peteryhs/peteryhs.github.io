import { useEffect, useRef, useState, type ReactNode } from 'react'
import { writeClipboard } from '../hooks/clipboard'

const COPIED_MS = 1800

/** Copies `value` on click and swaps its label in place, the way the hero's Email block does. */
export function CopyChip({
  value,
  rest,
  done = 'Copied!',
  label,
  className = '',
}: {
  value: string
  rest: ReactNode
  done?: ReactNode
  /** Accessible name, e.g. "Copy Minecraft username". */
  label: string
  className?: string
}) {
  // The last result's text stays put while the chip flips back, so a failure never turns into "Copied!".
  const [feedback, setFeedback] = useState({ visible: false, ok: true })
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <>
      <button
        type="button"
        className={`swap copy-chip ${className}`.trim()}
        data-flipped={feedback.visible}
        aria-label={label}
        onClick={async (e) => {
          e.stopPropagation()
          const ok = await writeClipboard(value)
          setFeedback({ visible: true, ok })
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setFeedback((previous) => ({ ...previous, visible: false })), COPIED_MS)
        }}
      >
        <span className="swap-face swap-rest">{rest}</span>
        <span className="swap-face swap-alt">{feedback.ok ? done : 'Copy failed'}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {feedback.visible ? (feedback.ok ? 'Copied to clipboard' : 'Copy failed') : ''}
      </span>
    </>
  )
}

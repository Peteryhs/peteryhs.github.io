import { useEffect, useState } from 'react'
import { useBackdropLoop } from '../hooks/useBackdropLoop'
import { ShootingStars } from './ShootingStars'

export interface HermesStarsBackdropProps {
  isActive: boolean
}

export function HermesStarsBackdrop({ isActive }: HermesStarsBackdropProps) {
  // Mount once on first hover and keep the starfield; later hovers only fade
  // it in and restart the loops, instead of regenerating every star.
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (isActive) setMounted(true)
  }, [isActive])
  const running = useBackdropLoop(isActive)

  if (typeof document === 'undefined' || !mounted) return null

  return (
    <div
      className={`hermes-stars-backdrop hover-backdrop${isActive ? ' is-active' : ''}`}
      aria-hidden="true"
    >
      {/* Warm shooting stars */}
      <ShootingStars
        minSpeed={14}
        maxSpeed={34}
        minDelay={800}
        maxDelay={2600}
        starWidth={16}
        starHeight={1.5}
        running={running}
      />
    </div>
  )
}

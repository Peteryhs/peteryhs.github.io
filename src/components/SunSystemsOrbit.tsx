import { useEffect, useRef, useState } from 'react'

export interface SunSystemsOrbitProps {
  isActive: boolean
}

export function SunSystemsOrbit({ isActive }: SunSystemsOrbitProps) {
  // Mount once on first hover, then keep the scene alive and just fade it with a
  // CSS class. Re-mounting the SVG rig on every hover was the lag.
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (isActive) setMounted(true)
  }, [isActive])

  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!mounted || !root) return
    const measure = () => {
      const card = document.querySelector<HTMLElement>('[data-project-card="sun-systems"]')
      if (!card) return
      const host = root.getBoundingClientRect()
      const rect = card.getBoundingClientRect()
      root.style.setProperty('--sun-orbit-y', `${Math.round(rect.top - host.top + rect.height / 2)}px`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => observer.disconnect()
  }, [mounted])

  if (typeof document === 'undefined' || !mounted) return null

  return (
        <div
          ref={rootRef}
          className={`sun-systems-backdrop-root${isActive ? ' is-active' : ''}`}
          aria-hidden="true"
        >
          {/* Clean Vector Orbiting Logo Rig (Strictly No Glow, sits below cards) */}
          <div className="sun-systems-orbit-positioner">
            <svg
              className="sun-systems-orbit-svg"
              viewBox="0 0 260 260"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Clean Orbit Guide Path */}
              <circle
                cx="130"
                cy="130"
                r="92"
                fill="none"
                strokeWidth="1.5"
                className="sun-systems-orbit-track"
              />

              {/* Central Sun Cube */}
              <rect
                x="96"
                y="96"
                width="68"
                height="68"
                fill="#f2b800"
              />

              {/* Rotating Orbit System with the 3 Satellites */}
              <g className="sun-systems-satellites-orbit-group">
                {/* Blue Satellite */}
                <rect
                  x="50.9"
                  y="39.5"
                  width="40"
                  height="40"
                  fill="#2662d6"
                  className="satellite-cube"
                />

                {/* Red Satellite */}
                <rect
                  x="200.6"
                  y="94.0"
                  width="40"
                  height="40"
                  fill="#c3372b"
                  className="satellite-cube"
                />

                {/* Green Satellite */}
                <rect
                  x="78.5"
                  y="196.5"
                  width="40"
                  height="40"
                  fill="#3aa86b"
                  className="satellite-cube"
                />
              </g>
            </svg>
          </div>

          {/* Right-Edge Depth of Field Blur Lens (Out of focus effect) */}
          <div className="sun-systems-dof-blur-edge" aria-hidden="true" />
        </div>
  )
}

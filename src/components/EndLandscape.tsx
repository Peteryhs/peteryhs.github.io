import { useEffect, useRef, type ReactNode } from 'react'
import { usePeterClock } from '../hooks/peterClock'
import { useWaterlooWeather } from '../hooks/waterlooWeather'
import { WeatherFall } from './WeatherFall'

/** A ridge, with a line of snow along everything facing up when Waterloo has some. */
function Ridge({ fill, snowy, clip, children }: { fill: string; snowy: boolean; clip?: string; children: ReactNode }) {
  return (
    <>
      {snowy && <g clipPath={clip}><g className="end-snow" transform="translate(0 -1)">{children}</g></g>}
      <g fill={fill}>{children}</g>
    </>
  )
}

// The sky occupies the full poem. The stepped ridgelines meet the footer at
// the same colour, so the last few words can float clear of the horizon.
export function EndLandscape() {
  const scene = useRef<HTMLDivElement>(null)
  const { state } = usePeterClock()
  const { mood, snowy } = useWaterlooWeather()

  useEffect(() => {
    const landscape = scene.current
    const valley = landscape?.querySelector('.end-valley')
    if (!landscape || !valley || typeof IntersectionObserver === 'undefined') return
    let visible = false
    const sync = () => landscape.toggleAttribute('data-active', visible && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(valley)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      landscape.removeAttribute('data-active')
    }
  }, [])

  return (
    <div ref={scene} className="end-landscape" data-mood={mood} aria-hidden="true">
      <svg className="end-sky" width="100%" height="100%">
        <defs>
          <path d="M0 0h3v3H0Z" id="end-spark" />
          <path id="end-star" d="M-1-6h2v4h2v1h3v2H3v1H1v4h-2V2h-2V1h-3v-2h3v-1h2Z" />
        </defs>
        <use href="#end-star" x="18%" y="45%" />
        <use href="#end-star" x="78%" y="26%" />
        <use href="#end-star" x="85%" y="56%" />
        <use href="#end-star" x="36%" y="7%" />
        <use href="#end-star" x="66%" y="78%" />
        <g opacity=".7">
          <use href="#end-spark" x="3%" y="46%" />
          <use href="#end-spark" x="9%" y="31%" />
          <use href="#end-spark" x="14%" y="5%" />
          <use href="#end-spark" x="24%" y="80%" />
          <use href="#end-spark" x="12%" y="55%" />
          <use href="#end-spark" x="25%" y="24%" />
          <use href="#end-spark" x="29%" y="63%" />
          <use href="#end-spark" x="39%" y="76%" />
          <use href="#end-spark" x="62%" y="4%" />
          <use href="#end-spark" x="75%" y="51%" />
          <use href="#end-spark" x="87%" y="43%" />
          <use href="#end-spark" x="93%" y="64%" />
          <use href="#end-spark" x="91%" y="20%" />
          <use href="#end-spark" x="96%" y="36%" />
        </g>
      </svg>
      <div className="end-sun" />
      <svg className="end-valley" viewBox="0 0 320 52" preserveAspectRatio="none" shapeRendering="crispEdges">
        <defs>
          <path id="end-pine" d="M0 0v-2h-3v-1h1v-2h1v-1h-1v-1h1v-2h1v-3h1v3h1v2h1v1H2v1h1v2h1v1H1v2Z" />
          {/* Everything but the open water, so no snow lies across the sun. */}
          <clipPath id="end-shores"><path d="M0 0h137v52H0zM189 0h131v52H189z" /></clipPath>
          <linearGradient id="end-lake">
            <stop offset="24%" stopColor="var(--end-mid)" />
            <stop offset="41%" stopColor="var(--end-water)" />
            <stop offset="50%" stopColor="#ffda76" />
            <stop offset="59%" stopColor="var(--end-water)" />
            <stop offset="76%" stopColor="var(--end-mid)" />
          </linearGradient>
        </defs>
        {/* Narrow bands of light above the ridges. */}
        <g fill="var(--end-cloud)">
          <path d="M0 13h19v-2h16v2h8v1h14v1H0zM52 18h22v-2h6v1h7v1h9v1H52zM86 22h15v1H86zM212 17h16v-1h11v-2h13v2h7v1h10v1h-57zM257 21h19v1h-19zM287 10h8V8h18v1h7v2h-33z" />
          <path d="M105 30h20v1h-20zM128 26h13v1h-13zM173 31h23v1h-23zM207 24h12v1h-12z" />
        </g>
        <Ridge fill="var(--end-far)" snowy={snowy} clip="url(#end-shores)"><path d="M0 20h15v-3h9v-3h8v2h8v4h6v3h8v3h13v2h7v-3h7v-2h6v2h5v3h8v3h6v2h7v2h7v-2h6v2h5v2h6v1h52v-2h9v-3h5v-3h5v-2h5v2h5v2h9v-3h9v-4h6v-3h5v-3h8v2h7v4h8v2h9v-3h8v-3h7v-3h5v-2h9v-3h12v40H0Z" /></Ridge>
        <Ridge fill="var(--end-mid)" snowy={snowy} clip="url(#end-shores)"><path d="M0 17h6v2h5v3h5v2h5v3h8v-2h6v-2h9v3h4v3h9v3h5v2h7v-1h11v-2h6v3h6v2h10v2h8v2h10v1h21v1h44v-1h12v-2h8v-2h6v-2h13v-2h6v-2h5v-2h10v2h6v1h9v-2h6v-3h7v-2h6v-4h6v-2h4v-3h8v4h6v2h9v-2h8v33H0Z" /></Ridge>
        {/* The water picks up the ridge colours on either side of the sun. */}
        <path fill="url(#end-lake)" d="M0 38h320v14H0z" />
        <path fill="var(--end-mid)" opacity=".32" d="M83 39h27v1H83zM105 42h23v1h-23zM121 46h12v1h-12zM193 39h17v1h-17zM201 43h12v1h-12zM187 47h12v1h-12z" />
        <path fill="#fff2a8" opacity=".48" d="M132 38h56v1h-56zM141 41h33v1h-33zM151 44h21v1h-21zM154 48h12v1h-12z" />
        <g className="end-reflection" stroke="#fffde0">
          <path d="M148 38.5h25" />
          <path d="M147 41.5h21" />
          <path d="M155 44.5h14" />
          <path d="M155 48.5h9" />
        </g>
        <g fill="#ffe6a0" className="end-glints">
          <path d="M126 40h6v1h-6zM183 44h5v1h-5z" />
          <path d="M138 45h5v1h-5z" />
        </g>
        <Ridge fill="var(--end-near)" snowy={snowy}>
          <path d="M0 25h6v3h9v1h7v2h8v2h5v2h6v2h14v-2h6v1h9v2h7v2h11v1h13v2h18v1h15v1h-20v7H0ZM320 24h-9v2h-8v3h-7v2h-10v2h-6v3h-7v2h-9v-1h-10v-2h-6v2h-8v3h-13v2h-8v1h-12v2h-18v1h23v6h108Z" />
          <use href="#end-pine" x="17" y="31" />
          <use href="#end-pine" x="28" y="35" />
          <use href="#end-pine" transform="translate(53 38) scale(.55)" />
          <use href="#end-pine" x="62" y="38" />
          <use href="#end-pine" x="68" y="40" transform="translate(17 10) scale(.75)" />
          <use href="#end-pine" transform="translate(86 42) scale(.45)" />
          <use href="#end-pine" transform="translate(91 42) scale(.6)" />
          <use href="#end-pine" transform="translate(244 38) scale(.7)" />
          <use href="#end-pine" x="253" y="38" />
          <use href="#end-pine" transform="translate(261 38) scale(.6)" />
          <use href="#end-pine" x="282" y="37" />
          <use href="#end-pine" x="300" y="31" />
        </Ridge>
        {/* A single cabin across the lake. Its lights follow Peter's clock: on while he is
            up, one left on late at night, and out while he sleeps. */}
        <g className="end-cabin" data-peter={state}>
          <path fill="var(--end-near)" d="M226 35h13v6h-13z" />
          <path fill="currentColor" d="M224 35v-1h2v-1h2v-1h2v-1h5v1h1v-3h2v5h2v1h1v1h-17zM232 37h2v3h-2z" />
          {snowy && <path className="end-snow" d="M224 34v-1h2v-1h2v-1h2v-1h5v1h-4v1h-2v1h-2v1zM236 28h2v1h-2z" />}
          <path className="end-window" d="M227 37h3v2h-3z" />
          <path className={`end-window ${state === 'late' ? 'is-out' : ''}`.trim()} d="M236 37h2v2h-2z" />
          <g className="end-smoke" fill="#fff3d9">
            {[0, 1].map((i) => (
              <path key={i} d={state === 'asleep' ? 'M236 25h3v1h-1v1h1v1h-3v-1h1v-1h-1z' : 'M236 27h2v2h-2z'} />
            ))}
          </g>
        </g>
        <Ridge fill="var(--end-ground)" snowy={snowy}>
          <path d="M0 32h7v3h6v2h8v2h10v-1h8v2h10v3h9v1h16v2h14v1h18v1h20v1h16v1h39v-1h23v-1h10v-1h16v-2h16v-1h11v-2h12v-3h9v1h10v-2h6v-3h10v-2h8v-2h8v22H0Z" />
          <use href="#end-pine" transform="translate(5 36) scale(1.7)" />
          <use href="#end-pine" x="12" y="38" />
          <use href="#end-pine" x="35" y="40" />
          <use href="#end-pine" transform="translate(43 42) scale(.75)" />
          <use href="#end-pine" transform="translate(76 47) scale(.6)" />
          <use href="#end-pine" transform="translate(265 44) scale(.75)" />
          <use href="#end-pine" transform="translate(274 41) scale(1.15)" />
          <use href="#end-pine" x="309" y="37" />
          <use href="#end-pine" transform="translate(316 34) scale(1.6)" />
        </Ridge>
      </svg>
      <WeatherFall mood={mood} />
    </div>
  )
}

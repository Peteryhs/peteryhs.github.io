import { useEffect, useRef, useState } from 'react'
import { canStealCursor, returnCursor, stealCursor } from '../hooks/cursorHeist'
import { discover, gooseReward, useSecrets } from '../hooks/secrets'
import { useWaterlooWeather } from '../hooks/waterlooWeather'

// 26 x 22 pixel Canada goose, facing left. K head and neck, E eye, k upper bill, j lower bill,
// W white, B wing, D wing shadow, F feather edge, T breast, t belly shadow, L leg.
const GOOSE = [
  '....KKKKK.................',
  '...KKKKKK.................',
  '..kKEKKKK.................',
  'kkkKKWWKK.................',
  '.jjKWWWKK.................',
  '....KWWKK.................',
  '.....KKKK.................',
  '.....KKKK.................',
  '.....KKKK.................',
  '.....KKKK....DDDD.........',
  '.....KKKKK.DDBBBBDDD......',
  '....KKKKKKDBBBBBBBBBDD....',
  '....TKKKKBBFBBFBBFBBBBD...',
  '...TTTKKTBBBFBBFBBFBBBDKK.',
  '...TTTTTTBDBBFBBFBBFDDKKKK',
  '...TTTTTTTBDDBBBBDDDDWKKK.',
  '....TTTTTTTTDDDDDTWWWWW...',
  '.....tTTTTTTTTTTTWWWWW....',
  '.......tttTTTTtttWW.......',
  '.........L....L...........',
  '.........L....L...........',
  '.......LLL..LLL...........',
]

/** One path per tone, merging each horizontal run of pixels. */
const TONES = [...new Set(GOOSE.join('').replaceAll('.', ''))].map((tone) => ({
  tone,
  d: GOOSE.flatMap((row, y) =>
    [...row.matchAll(new RegExp(`${tone}+`, 'g'))].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`),
  ).join(''),
}))
const HONKS = ['HONK', 'HONK!', 'honk?', 'HONK!!']
const ROYAL_HONKS = ['ROYAL HONK', 'HONK, PEASANT', 'WE HONK']
const SPOTS = [12, 30, 48, 66, 84]

// Every third honk it takes the cursor dot and makes a run for it.
const STEAL_EVERY = 3
const DASHES = [10, 88, 26, 74, 44]
const DASH_MS = 760
const GRAB_MS = 520
const HONK_MS = 700

/** A Waterloo goose standing on the footer rule. It honks, then waddles off somewhere else. */
export function FooterGoose() {
  const [spot, setSpot] = useState(66)
  const [facingRight, setFacingRight] = useState(false)
  const [honk, setHonk] = useState<{ text: string; id: number } | null>(null)
  const [thief, setThief] = useState(false)
  const [shaken, setShaken] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)
  const count = useRef(0)
  const lines = useRef(0)
  const honkTimer = useRef(0)
  const moveTimer = useRef(0)
  const { mood, snowy } = useWaterlooWeather()
  const reward = gooseReward(useSecrets().found.size)

  useEffect(
    () => () => {
      window.clearTimeout(honkTimer.current)
      window.clearTimeout(moveTimer.current)
      returnCursor({ x: 0, y: 0 })
    },
    [],
  )

  const say = (text: string) => {
    setHonk({ text, id: ++lines.current })
    window.clearTimeout(honkTimer.current)
    honkTimer.current = window.setTimeout(() => setHonk(null), HONK_MS)
  }

  const goTo = (next: number, from: number) => {
    setFacingRight(next > from)
    setSpot(next)
  }

  const letGo = (text: string) => {
    window.clearTimeout(moveTimer.current)
    const goose = svgRef.current
    const rule = goose?.closest('.site-footer')?.getBoundingClientRect()
    if (goose && rule?.width) {
      const box = goose.getBoundingClientRect()
      // Caught mid-dash: stop right here rather than finishing the run.
      setSpot(((box.left + box.width / 2 - rule.left) / rule.width) * 100)
      returnCursor({ x: goose.dataset.facing === 'right' ? box.right + 4 : box.left - 4, y: box.top + 8 })
    } else {
      returnCursor({ x: 0, y: 0 })
    }
    setThief(false)
    say(text)
  }

  const dash = (step: number, from: number) => {
    if (step === DASHES.length) {
      letGo('ok, ok')
      return
    }
    goTo(DASHES[step], from)
    moveTimer.current = window.setTimeout(() => dash(step + 1, DASHES[step]), DASH_MS)
  }

  const onHonk = () => {
    if (thief) {
      letGo('FINE.')
      return
    }
    discover('honk')
    setShaken(true)
    window.clearTimeout(moveTimer.current)
    const n = count.current++
    if (n % STEAL_EVERY === STEAL_EVERY - 1 && canStealCursor()) {
      stealCursor()
      discover('heist')
      setThief(true)
      say('MINE!')
      moveTimer.current = window.setTimeout(() => dash(0, spot), GRAB_MS)
      return
    }
    const honks = reward.complete ? ROYAL_HONKS : HONKS
    say(honks[n % honks.length])
    moveTimer.current = window.setTimeout(() => {
      const elsewhere = SPOTS.filter((s) => Math.abs(s - spot) > 8)
      goTo(elsewhere[Math.floor(Math.random() * elsewhere.length)], spot)
    }, HONK_MS)
  }

  const raining = mood === 'rain'

  return (
    <button
      type="button"
      className={`footer-goose ${thief ? 'is-thief' : ''}`.trim()}
      style={{ left: `${spot}%` }}
      aria-label={thief ? 'The goose has your cursor. Click to catch it.' : 'A goose. Click to honk.'}
      onClick={onHonk}
    >
      {honk && (
        <span key={honk.id} className="footer-goose-honk" data-over={raining ? 'umbrella' : reward.crown ? 'crown' : undefined} aria-hidden="true">
          {honk.text}
          {reward.complete && !thief && (
            <>
              <i className="goose-spark goose-spark-1" />
              <i className="goose-spark goose-spark-2" />
              <i className="goose-spark goose-spark-3" />
            </>
          )}
        </span>
      )}
      <svg
        ref={svgRef}
        className={`footer-goose-svg ${honk ? 'is-honking' : ''}`}
        data-facing={facingRight ? 'right' : 'left'}
        viewBox="0 0 26 22"
        shapeRendering="crispEdges"
        aria-hidden="true"
        focusable="false"
      >
        {TONES.map(({ tone, d }) => (
          <path key={tone} className={`goose-${tone}`} d={d} />
        ))}
        {reward.scarf && (
          <g className="goose-scarf">
            <path d="M4 7h6v2h-6zM8 9h2v4h-2z" />
            <path className="goose-scarf-stripe" d="M5 7h1v2h-1zM8 7h1v2h-1zM8 10h2v1h-2zM8 12h2v1h-2z" />
          </g>
        )}
        {snowy && (
          <path
            className={`goose-snow ${shaken ? 'is-shaken' : ''}`}
            d={`${reward.crown ? '' : 'M4-1h4v1h1v1h-6v-1h1z'}M13 8h4v1h3v1h2v1h-3v-1h-3v-1h-3v1h-2v-1h2z`}
          />
        )}
        {raining && (
          <g className="goose-umbrella">
            <path className="goose-umbrella-pole" d="M12-12h1v22h-1z" />
            <path className="goose-umbrella-top" d="M9-11h7v1h3v1h2v1h1v2h-1v-1h-3v1h-1v-1h-3v1h-3v-1h-3v1h-1v-1h-3v1h-1v-2h1v-1h2v-1h3z" />
            <path className="goose-umbrella-rib" d="M11-11h1v1h-1v3h-1v-3h1zM13-11h1v1h1v3h-1v-3h-1z" />
          </g>
        )}
        {reward.crown && (
          <g className="goose-crown">
            <path d="M6-4h1v1h-1zM4-3h1v1h1v-1h1v1h1v-1h1v3h-5z" />
            <path className="goose-crown-band" d="M4-1h5v1h-5z" />
            <path className="goose-crown-gem" d="M6-2h1v1h-1z" />
          </g>
        )}
        {thief && <circle className="goose-loot" cx="-2" cy="4" r="2.5" shapeRendering="auto" />}
      </svg>
      <span className="sr-only" role="status" aria-live="polite">
        {honk ? 'Honk' : ''}
      </span>
    </button>
  )
}

import { AnimatePresence, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { photos } from '../content/photos'
import { discover } from '../hooks/secrets'
import { PolaroidPrint, type Print } from './PolaroidPrint'

interface CameraDevice {
  id: string
  name: string
  label: string
}

const GEAR_DEVICES: CameraDevice[] = [
  {
    id: 'luna-ultra',
    name: 'Insta360 Luna Ultra',
    label: 'Insta360 Luna Ultra',
  },
  {
    id: 'x5',
    name: 'Insta360 X5',
    label: 'Insta360 X5',
  },
  {
    id: 'a5000',
    name: 'Sony Alpha 5000',
    label: 'Sony Alpha 5000',
  },
  {
    id: 'p10-pro',
    name: 'Pixel 10 Pro',
    label: 'Pixel 10 Pro',
  },
]

interface PixelSpriteSpec {
  grid: readonly string[]
  palette: Record<string, string>
}

interface PixelRun {
  x: number
  y: number
  w: number
  fill: string
}

function compileRuns(spec: PixelSpriteSpec): { width: number; height: number; runs: PixelRun[] } {
  const height = spec.grid.length
  const width = spec.grid[0]?.length ?? 0
  const runs: PixelRun[] = []

  for (let y = 0; y < height; y++) {
    const row = spec.grid[y]
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      const fill = spec.palette[ch]
      if (!fill) {
        x++
        continue
      }
      let w = 1
      while (x + w < row.length && row[x + w] === ch) {
        w++
      }
      runs.push({ x, y, w, fill })
      x += w
    }
  }

  return { width, height, runs }
}

function PixelSpriteSvg({
  compiled,
  className = '',
}: {
  compiled: { width: number; height: number; runs: PixelRun[] }
  className?: string
}) {
  return (
    <svg
      className={`gear-vector-svg gear-pixel-svg ${className}`.trim()}
      viewBox={`0 0 ${compiled.width} ${compiled.height}`}
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {compiled.runs.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  )
}

// 1. Insta360 Luna Ultra (20x34 tall pocket gimbal proportions, warm pastel palette)
const LUNA_ULTRA_SPRITE = compileRuns({
  palette: {
    k: '#30352f', // site warm charcoal-olive ink (--ci-ink)
    d: '#57524b', // warm umber-charcoal shadow
    m: '#7a736a', // warm graphite-taupe body
    s: '#a69e92', // warm stone bevel
    h: '#d8d0c3', // parchment mist highlight
    w: '#fff9e9', // site warm cream specular (--ci-paper)
    g: '#3d565e', // deep muted teal glass
    c: '#82b5c4', // photography icon dusty teal
    l: '#c4e0e6', // airy sea-glass glint
    r: '#ee896f', // photography icon warm coral
    R: '#f4a88f', // soft peach-coral highlight/rec
    b: '#95b9cc', // soft muted sky OLED
    o: '#f5c65c', // site warm honey-gold sunset
    v: '#5d6b73', // warm slate horizon silhouette
  },
  grid: [
    '....kkkkkkkkkkkk....',
    '...khhhhhhhhhhhhk...',
    '..kshddddddddddmsk..',
    '..ksdgggkrkgggddsk..',
    '..ksdgwcgdkgwcgddk..',
    '..ksdglggdkglggddk..',
    '..kmdgggdddgggddmk..',
    '...ksmmmmmmmmmmsk...',
    '........kshk........',
    '........ksmk........',
    '.......kshhsk.......',
    '.......ksmmsk.......',
    '....kkkkkkkkkkkk....',
    '...kskRbbbbbbbksk...',
    '...kskbbbwobbbksk...',
    '...kskbbboooobksk...',
    '...kskvvooovvvksk...',
    '...kskvvvvvvvvksk...',
    '....ksmmmmmmmmsk....',
    '......kshmmmhsk.....',
    '......ksmshhsmk.....',
    '......ksmmmmmmk.....',
    '......ksmrrmmmk.....',
    '......ksmrrmdmk.....',
    '......ksmmmmdsk.....',
    '......rsmmmmdmr.....',
    '......ksmRmmddk.....',
    '......ksmmmmmmk.....',
    '......ksmmmmmmk.....',
    '......ksmmddmmk.....',
    '......ksmmmmmmk.....',
    '......kdddddddmk....',
    '.......kmmmmmmsk....',
    '........kkkkkkk.....',
  ],
})

// 2. Insta360 X5 (18x34 tall 360 camera, cohesive pastel slate & aqua palette)
const INSTA_X5_SPRITE = compileRuns({
  palette: {
    O: '#30352f', // site warm charcoal-olive ink
    H: '#cbc3b6', // warm parchment rim highlight
    M: '#7c756c', // warm matte taupe-graphite body
    D: '#5d574f', // muted warm umber shadow
    K: '#44403b', // warm dark bezel
    R: '#d8d0c3', // brushed warm pewter ring
    G: '#385057', // deep muted teal glass
    B: '#5d8e9c', // photography dusty teal depth
    C: '#94c7d1', // soft sea-glass glint & LED
    W: '#fff9e9', // site warm cream catchlight
    S: '#5c6a73', // warm slate-teal screen
    T: '#768891', // soft screen sheen
    U: '#95a9b3', // light screen reflection
    A: '#ee896f', // photography icon warm coral shutter
    E: '#c96f59', // deeper terracotta-coral shade
    Q: '#ddd5c7', // warm sand-silver menu button
  },
  grid: [
    '...OOOOOOOOOOOO...',
    '..OHHHHHHHHHHHMO..',
    '.OHMMMDDRRDDMMMDO.',
    '.OHMMDRRRRRRDMMDO.',
    '.OHMDRGGBBBGRDMDO.',
    '.OHMRGWCGGBGGDMDO.',
    '.OHMRGCGGGGGGDMDO.',
    '.OHMRGBGGGGGBDMDO.',
    '.OHMRGGGGGBCGDMDO.',
    '.OHMDDGBBBBGDDMDO.',
    '.OHMMDDDDDDDDMMDO.',
    '.OHMMMDDDDDDMMMDO.',
    '.OHMMMMMMMMMMMMDO.',
    '.OHMKKKKKKKKKKMDO.',
    '.OHMKUTTSSSSSKMDO.',
    '.OHMKTTSSSSSSKMDO.',
    '.OHMKTSSSSSSSKMDOO',
    '.OHMKSSSSSSTSKMDOH',
    '.OHMKSSSSSTTSKMDOO',
    '.OHMKSSSSTTSSKMDO.',
    '.OHMKSSSTTSSSKMDOO',
    '.OHMKSSTTSSSUKMDOH',
    '.OHMKSSSSSSSUKMDOO',
    '.OHMKSSSSSSSSKMDO.',
    '.OHMKKKKKKKKKKMDO.',
    '.OHMKKRKRKRKKKMDO.',
    '.OHMKKKKKKKKKKMDO.',
    '.OHMMMMMMMMMMMMDO.',
    '.OHMKAAKMMKQQKMDO.',
    '.OHMKEEKMMKRRKMDO.',
    '.OHMMMMMMMMMMMMDO.',
    '.OHMMMMCCCCMMMMDO.',
    '..ODDDDDDDDDDDDO..',
    '...OOOOOOOOOOOO...',
  ],
})

// 3. Sony Alpha 5000 (34x22 flat-top mirrorless camera, warm pastel gunmetal & peach-orange Alpha badge)
const SONY_A5000_SPRITE = compileRuns({
  palette: {
    k: '#30352f', // site warm charcoal-olive ink
    b: '#736d64', // warm graphite-stone body
    m: '#8f877d', // warm taupe bevel
    h: '#c7bfb2', // warm parchment highlight
    g: '#59544c', // soft textured warm grip
    t: '#756e65', // grip cross-hatch highlight
    s: '#cfc7b9', // brushed champagne-pewter ring
    l: '#f2ece1', // warm ivory-silver shine
    d: '#45413b', // recessed baffle & groove
    v: '#486770', // dusty teal optical glass
    c: '#82b5c4', // photography icon dusty teal coating
    a: '#b7dce3', // soft sea-glass bounce
    w: '#fff9e9', // site warm cream specular
    o: '#f0a068', // warm apricot-amber Alpha badge
  },
  grid: [
    '..................................',
    '....kkk...........................',
    '...klslsk..........kkkk...........',
    '..kshmhmkhhhhkkkkkkllllkkkkkkkkk..',
    '.khhhhhhhddddhhklllbbbblllkhhhhhk.',
    '.kmmmmmmdshsmmkllbbbbbbbbllkmmmmk.',
    'skhgtgtmdbbbbkllbbddddddbbllkoomks',
    'hkmtgtgmdblbkllbdddssssdddblskbmkh',
    '.khgtgtmdbbbklbbdsscccvssdbbskbmk.',
    '.kmtgtgmdbbbksbddswwcvvvsddbskbmk.',
    '.khgtgtmdbbksbbdhcacvvvvvhdbbskmk.',
    '.kmtgtgmdbbksbbdhcvvddvvvhdbbskmk.',
    '.khgtgtmdbbksdddhvvvddvcvhdddskmk.',
    '.kmtgtgmdbbksdddhvvvvvacvhdddskmk.',
    '.khgtgtmdbbbksdddhvvcacvhdddskbmk.',
    '.kmtgtgmdbbbksdddhhvvcvhhdddskbmk.',
    '.khgtgtmdbdbkssddddhhhhddddllkbmk.',
    '.kmtgtgmdbhbbkssddddddddddllkbbmk.',
    '.khgtgtmdbbbbbkssddddddddllkbbbmk.',
    '.kmggggmdmmmmmmksssddddlllkmmmmmk.',
    '..kkkkkkkkkkkkkkkkksssskkkkkkkkk..',
    '...................kkkk...........',
  ],
})

// 4. Google Pixel 10 Pro (20x34 pastel Moonstone periwinkle-slate finish)
const PIXEL_10_PRO_SPRITE = compileRuns({
  palette: {
    O: '#30352f', // site warm charcoal-olive ink
    H: '#fff9e9', // warm cream aluminum highlight
    M: '#d6dde2', // soft muted silver-moonstone frame
    m: '#a8b3bc', // soft moonstone frame shadow
    B: '#a2b2be', // pastel Moonstone dusty slate-blue glass back
    b: '#b9c7d1', // airy Moonstone diagonal glass sheen
    S: '#8797a4', // soft under-bar cast shadow
    R: '#ebf0f3', // diamond-cut metallic rim highlight
    r: '#aeb9c2', // camera rim shadow
    A: '#92a2af', // Moonstone body-matched right visor accent
    V: '#3f454a', // warm dark slate glass visor
    v: '#575f66', // visor sheen
    L: '#2e3338', // lens aperture
    C: '#82b5c4', // photography icon dusty teal reflection
    W: '#fff9e9', // warm cream specular
    P: '#69747e', // periscope squircle bezel
    F: '#f5cc70', // site warm honey flash dot
    T: '#5d666e', // temperature sensor dot
    G: '#cad4dc', // subtle Moonstone metallic G
    g: '#e7edf0', // top-left G sheen
  },
  grid: [
    '..OOOOOOOOOOOOOOOO..',
    '.OHHHHHHHHHHHHHHHMO.',
    'OHMBBbbBBBBBBBBBBMmO',
    'OMBBbbBBBBBBBBBBBBmO',
    'OMBRRRRRRRRRRRRRRBmO',
    'OMRRVvvvvvvvvVAAArmO',
    'OMRVvWCvWCvPWPvFArmO',
    'OMRVvCLvCLvPLPvTArmO',
    'OMRRVVVVVVVVVVAAArmO',
    'OMBRrrrrrrrrrrrrrBmO',
    'OMBSSSSSSSSSSSSSSBmO',
    'OMBBBBBBBBBBBBbbBBmO',
    'OMBBBBBBBBBBBbbBBBmO',
    'OMBBBBBBBBBBbbBBBBmO',
    'OMBBBBBBBBBbbBBBBBmO',
    'OMBBBBBBBBbbBBBBBBmO',
    'OMBBBBBBgGGGBBBBBBmO',
    'OMBBBBBgBBBBBBBBBBmO',
    'OMBBBBBGBBGGGBBBBBmO',
    'OMBBBBBGBBBBGBBBBBmO',
    'OMBBBBBBGGGGBBBBBBmO',
    'OMBBBBbbBBBBBBBBBBmO',
    'OMBBBbbBBBBBBBBBBBmO',
    'OMBBbbBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBBmO',
    'OMBBBBBBBBBBBBBBBSmO',
    'OMBBBBBBBBBBBBBBSSmO',
    'OMmmmmmmmmmmmmmmmmmO',
    '.OmmmmmmmmmmmmmmmmO.',
    '..OOOOOOOOOOOOOOOO..',
  ],
})

export function LunaUltraVector({ className = '' }: { className?: string }) {
  return <PixelSpriteSvg compiled={LUNA_ULTRA_SPRITE} className={className} />
}

export function InstaX5Vector({ className = '' }: { className?: string }) {
  return <PixelSpriteSvg compiled={INSTA_X5_SPRITE} className={className} />
}

export function SonyA5000Vector({ className = '' }: { className?: string }) {
  return <PixelSpriteSvg compiled={SONY_A5000_SPRITE} className={className} />
}

export function PixelProVector({ className = '' }: { className?: string }) {
  return <PixelSpriteSvg compiled={PIXEL_10_PRO_SPRITE} className={className} />
}

// Dynamic Icon Switcher
export function GearDeviceIcon({ id, className = '' }: { id: string; className?: string }) {
  switch (id) {
    case 'luna-ultra':
      return <LunaUltraVector className={className} />
    case 'x5':
      return <InstaX5Vector className={className} />
    case 'a5000':
      return <SonyA5000Vector className={className} />
    case 'p10-pro':
    default:
      return <PixelProVector className={className} />
  }
}

// Build smooth 3D-projected helical turns for a true-to-life coiled 3.5mm TRS audio cable.
function buildHelixArcs(
  cx: number,
  y0: number,
  radius: number,
  pitch: number,
  tilt: number,
  turns: number,
) {
  const sample = (tStart: number, tEnd: number, steps: number) => {
    let d = ''
    for (let i = 0; i <= steps; i++) {
      const th = tStart + ((tEnd - tStart) * i) / steps
      const x = (cx + radius * Math.cos(th)).toFixed(2)
      const y = (y0 + (pitch / (2 * Math.PI)) * th + tilt * Math.sin(th)).toFixed(2)
      d += `${i === 0 ? 'M' : ' L'}${x} ${y}`
    }
    return d
  }

  const back: string[] = []
  const front: string[] = []
  const mask: string[] = []

  for (let k = 0; k < turns; k++) {
    const base = k * 2 * Math.PI
    // Keep the outer left/right silhouette turns at full strength; only the recessed rear diagonal dims.
    const frontStart = k === 0 ? base : base - 0.36
    front.push(sample(frontStart, base + Math.PI + 0.36, 20))
    mask.push(sample(base + 0.24, base + Math.PI - 0.24, 14))
    back.push(sample(base + Math.PI, base + 2 * Math.PI, 18))
  }

  // Bring the final outer right turn back to full strength right before the bottom lead begins.
  const endTheta = turns * 2 * Math.PI
  const exitRim = sample(endTheta - 0.36, endTheta, 6)
  const yEnd = y0 + turns * pitch
  return { back, front, mask, exitRim, yEnd }
}

const COIL_CX = 42
const COIL_R = 9
const COIL_Y0 = 76
const COIL_HELIX = buildHelixArcs(COIL_CX, COIL_Y0, COIL_R, 11.5, 4.1, 7)

// 5. Microphone Coiled Wire Connector (on-camera shotgun mic coiled 3.5mm TRS patch cable)
// 1) Straight 3.5mm TRS output plug + ribbed strain-relief boot on the Photography card
// 2) True 3D helical coiled audio cable with front/back overlap depth
// 3) 90° right-angle 3.5mm TRS headphone jack (with TRS insulator bands) into the Gear Dock
export function MicrophoneCoiledWire({ className = '' }: { className?: string }) {
  const rightEdge = COIL_CX + COIL_R
  // Top lead exits the straight plug horizontally and curves C1-smoothly into the first coil tangent.
  const topLead = `M 30.5 44 H 36 C 45.5 44, ${rightEdge} 51, ${rightEdge} 64 V ${COIL_Y0}`
  // Bottom lead exits the last coil turn vertically and S-curves cleanly onto the right-angle boot axis.
  const bottomLead = `M ${rightEdge} ${COIL_HELIX.yEnd} C ${rightEdge} ${COIL_HELIX.yEnd + 10}, ${COIL_CX} ${COIL_HELIX.yEnd + 11}, ${COIL_CX} ${COIL_HELIX.yEnd + 22} V 186`

  return (
    <div className={`mic-wire-connector-wrapper ${className}`} aria-hidden="true">
      <svg
        className="mic-coiled-cable-svg"
        viewBox="0 0 68 260"
        preserveAspectRatio="xMinYMid meet"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 1. Top Straight 3.5mm TRS Output Plug seated flush on Photography Card (x=0, y=44) */}
        <g className="mic-card-base">
          {/* Recessed 3.5mm jack socket bezel on card edge */}
          <path
            d="M 0 36.5 H 2.4 A 1.2 1.2 0 0 1 3.6 37.7 V 50.3 A 1.2 1.2 0 0 1 2.4 51.5 H 0 Z"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Stepped metallic plug shoulder */}
          <rect
            x="3.6"
            y="40.6"
            width="3.8"
            height="6.8"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.35"
          />
          {/* Cylindrical molded plug barrel with subtle knurled grip grooves */}
          <rect
            x="7.4"
            y="38.5"
            width="13"
            height="11"
            rx="2"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.45"
          />
          <line x1="10.8" y1="40.8" x2="10.8" y2="47.2" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          <line x1="13.9" y1="40.8" x2="13.9" y2="47.2" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          <line x1="17.0" y1="40.8" x2="17.0" y2="47.2" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          {/* Tapered 3-rib flexible strain-relief boot */}
          <path
            d="M 20.4 40.5 L 30.5 42.2 V 45.8 L 20.4 47.5 Z"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <line x1="23.4" y1="41.3" x2="23.4" y2="46.7" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
          <line x1="26.1" y1="41.7" x2="26.1" y2="46.3" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
          <line x1="28.5" y1="42.0" x2="28.5" y2="46.0" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
        </g>

        {/* 2. Coiled Audio Cable — back loops first, then front loops with paper knockout for 3D depth */}
        <g className="mic-cable-back" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.46">
          {COIL_HELIX.back.map((d, i) => (
            <path key={`back-${i}`} d={d} />
          ))}
        </g>

        <g className="mic-cable-knockout" stroke="var(--paper)" strokeWidth="4.2" strokeLinecap="butt">
          {COIL_HELIX.mask.map((d, i) => (
            <path key={`mask-${i}`} d={d} />
          ))}
        </g>

        <g className="mic-cable-stroke" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">
          <path d={topLead} />
          {COIL_HELIX.front.map((d, i) => (
            <path key={`front-${i}`} d={d} />
          ))}
          <path d={COIL_HELIX.exitRim} />
          <path d={bottomLead} />
        </g>

        {/* 3. Bottom 90° Right-Angle 3.5mm TRS Headphone Jack plugged into Gear Dock (x=0, y=216) */}
        <g className="mic-l-connector-plug">
          {/* Vertical tapered 3-rib flexible strain-relief boot */}
          <path
            d="M 40.2 186 H 43.8 L 45.4 200 H 38.6 Z"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <line x1="40.0" y1="189.8" x2="44.0" y2="189.8" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
          <line x1="39.6" y1="193.3" x2="44.4" y2="193.3" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />
          <line x1="39.2" y1="196.8" x2="44.8" y2="196.8" stroke="currentColor" strokeWidth="0.9" opacity="0.6" />

          {/* Unified molded 90° right-angle plug housing */}
          <path
            d="M 37.4 200 H 46.6 A 1.4 1.4 0 0 1 48 201.4 V 218.5 A 3.5 3.5 0 0 1 44.5 222 H 23.4 A 1.4 1.4 0 0 1 22 220.6 V 211.4 A 1.4 1.4 0 0 1 23.4 210 H 36 A 1.4 1.4 0 0 0 37.4 208.6 Z"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Subtle grip ribs on the horizontal barrel + corner relief mark */}
          <line x1="26.4" y1="212.4" x2="26.4" y2="219.6" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          <line x1="29.8" y1="212.4" x2="29.8" y2="219.6" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          <line x1="33.2" y1="212.4" x2="33.2" y2="219.6" stroke="currentColor" strokeWidth="0.9" opacity="0.5" strokeLinecap="round" />
          <circle cx="42" cy="216" r="1.45" stroke="currentColor" strokeWidth="0.9" opacity="0.38" />

          {/* Stepped metallic plug shoulder */}
          <rect
            x="16.8"
            y="212.2"
            width="5.2"
            height="7.6"
            rx="0.9"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.35"
          />

          {/* 3.5mm TRS metallic shaft with two signature Tip-Ring-Sleeve insulator bands */}
          <rect
            x="3.6"
            y="213.8"
            width="13.2"
            height="4.4"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.35"
          />
          <rect x="7.4" y="213.8" width="1.6" height="4.4" fill="currentColor" />
          <rect x="11.4" y="213.8" width="1.6" height="4.4" fill="currentColor" />

          {/* Recessed 3.5mm MIC-IN socket bezel flush at Gear Dock right edge (x=0) */}
          <path
            d="M 0 208.5 H 2.4 A 1.2 1.2 0 0 1 3.6 209.7 V 222.3 A 1.2 1.2 0 0 1 2.4 223.5 H 0 Z"
            fill="var(--bento-bg)"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <line x1="1.7" y1="211.2" x2="1.7" y2="220.8" stroke="currentColor" strokeWidth="0.85" opacity="0.45" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  )
}

const MAX_PRINTS = 3
const PRINT_POSES = [
  { driftX: -10, tilt: -5 },
  { driftX: 24, tilt: 4 },
  { driftX: -34, tilt: -2 },
]
let shots = 0

// 6. Camera Gear Card Component
export function CameraGearDock({
  className = '',
  standalone = false,
  id,
  onClick,
}: {
  className?: string
  standalone?: boolean
  id?: string
  onClick?: () => void
}) {
  const [activeDevice, setActiveDevice] = useState<string | null>(null)
  const [prints, setPrints] = useState<Print[]>([])
  const [flash, setFlash] = useState(0)
  const dockRef = useRef<HTMLDivElement>(null)
  const shutterRef = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion() ?? false

  // The Sony works: it flashes and prints the next photo. Old prints make room for new ones.
  const takePhoto = () => {
    const dock = dockRef.current?.getBoundingClientRect()
    const camera = shutterRef.current?.querySelector('.gear-vector-box')?.getBoundingClientRect()
    if (!dock || !camera) return
    discover('shutter')
    const shot = shots++
    setFlash(shot + 1)
    setPrints((list) => [
      ...list.slice(1 - MAX_PRINTS),
      {
        id: shot,
        photo: photos[shot % photos.length],
        x: camera.left + camera.width / 2 - dock.left,
        y: camera.bottom - dock.top,
        ...PRINT_POSES[shot % PRINT_POSES.length],
      },
    ])
  }

  const putAway = (id: number, byKeyboard: boolean) => {
    setPrints((list) => list.filter((print) => print.id !== id))
    if (byKeyboard) shutterRef.current?.focus()
  }

  return (
    <div
      ref={dockRef}
      id={id || (!standalone ? 'hobbies-gear' : undefined)}
      className={`gear-dock-card ${className} ${standalone ? 'is-standalone is-clickable' : ''}`}
      onClick={(e) => {
        // If clicking background or not on a device button
        if (standalone && onClick && (e.target as HTMLElement).closest('.gear-device-item, .polaroid') === null) {
          onClick()
        }
      }}
    >
      <div className="gear-devices-row">
        {GEAR_DEVICES.map((device) => {
          const isSelected = activeDevice === device.id
          if (device.id === 'a5000') {
            return (
              <button
                key={device.id}
                ref={shutterRef}
                type="button"
                className="gear-device-item gear-shutter"
                aria-label={`${device.label}. Click to take a photo.`}
                onClick={(e) => {
                  e.stopPropagation()
                  takePhoto()
                }}
              >
                <span className="gear-vector-box" title="Take a photo">
                  <GearDeviceIcon id={device.id} className="device-icon" />
                  {flash > 0 && <span key={flash} className="gear-flash" aria-hidden="true" />}
                </span>
                <span className="gear-device-label">{device.label}</span>
              </button>
            )
          }
          return (
            <button
              key={device.id}
              type="button"
              className={`gear-device-item ${isSelected ? 'is-active' : ''}`}
              aria-pressed={isSelected}
              onClick={(e) => {
                e.stopPropagation()
                setActiveDevice(isSelected ? null : device.id)
              }}
            >
              <span className="gear-vector-box" title={device.name}>
                <GearDeviceIcon id={device.id} className="device-icon" />
              </span>
              <span className="gear-device-label">{device.label}</span>
            </button>
          )
        })}
      </div>
      <AnimatePresence>
        {prints.map((print) => (
          <PolaroidPrint
            key={print.id}
            print={print}
            reduce={reduce}
            onPutAway={(byKeyboard) => putAway(print.id, byKeyboard)}
          />
        ))}
      </AnimatePresence>
      <span className="sr-only" role="status" aria-live="polite">
        {flash > 0 ? `Printed photo ${flash}` : ''}
      </span>
    </div>
  )
}

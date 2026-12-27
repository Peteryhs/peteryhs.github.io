import { useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/outfit'
import '../src/index.css'
import '../src/details.css'
import './site-image.css'
import { EndLandscape } from '../src/components/EndLandscape'
import { FooterGoose } from '../src/components/FooterGoose'
import { HeadingGrowth } from '../src/components/HeadingGrowth'
import { MinecraftMountain } from '../src/components/MinecraftMountain'

// The homepage link preview: the closing sunset with something from every
// section in it, drawn by the site's own components. share-images.mjs takes
// the picture at 1280px wide, where one art pixel (3.75px here) is exactly 4.

type Cell = [x: number, y: number]
const cells = (list: Cell[]) => list.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('')

const STARS: Cell[] = [[4, 44], [20, 27], [36, 36], [49, 15], [68, 5], [78, 26], [62, 43], [72, 60], [39, 57]]
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [6, 2], [2, 8]]
const SPARKS: Cell[] = [[198, 6], [186, 47], [291, 30], [240, 77], [307, 54], [298, 97], [176, 24], [62, 80], [24, 90], [108, 74], [150, 70], [88, 96], [12, 72], [313, 12]]
const TWINKLES: Cell[] = [[271, 80], [44, 74], [194, 68]]

/** Every other pixel of a line, like a star chart. */
function dotted([x0, y0]: Cell, [x1, y1]: Cell): Cell[] {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  return Array.from({ length: steps }, (_, i): Cell => [Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps)]).filter((_, i) => i % 2 === 0)
}

function Sky() {
  return (
    <svg className="og-sky" viewBox="0 0 320 168" shapeRendering="crispEdges">
      <path fill="#ffda86" opacity=".6" d={cells(SPARKS)} />
      {TWINKLES.map(([x, y]) => (
        <g key={x} fill="#ffda86">
          <path opacity=".5" d={`M${x - 2} ${y}h5v1h-5zM${x} ${y - 2}h1v5h-1z`} />
          <path d={`M${x - 1} ${y}h3v1h-3zM${x} ${y - 1}h1v3h-1z`} />
        </g>
      ))}
      <g transform="translate(217 14)">
        <path fill="#8d8795" d={cells(LINKS.flatMap(([a, b]) => dotted(STARS[a], STARS[b])))} />
        {STARS.map(([x, y], i) => {
          const size = i % 3 ? 2 : 3
          return <rect key={i} x={x - 1} y={y - 1} width={size} height={size} fill={i === 3 ? '#f2b800' : '#f2eee8'} />
        })}
      </g>
    </svg>
  )
}

const RADIUS = 37
const RING = Array.from({ length: Math.ceil(RADIUS / Math.SQRT2) }, (_, a) => {
  const b = Math.round(Math.sqrt(RADIUS ** 2 - (a + 0.5) ** 2) - 0.5)
  return [[a, b], [b, a]].flatMap(([x, y]): Cell[] => [[x, y], [-1 - x, y], [x, -1 - y], [-1 - x, -1 - y]])
}).flat()

/** Sun Systems: its cubes orbit the setting sun, which lights the side facing it. */
function Orbit() {
  const ref = useRef<SVGSVGElement>(null)
  // It belongs between the sun and the hills, which are one component.
  useLayoutEffect(() => {
    document.querySelector('.end-sun')?.after(ref.current!)
  }, [])
  return (
    <svg ref={ref} className="og-orbit" viewBox="-60 -60 120 120" shapeRendering="crispEdges">
      {/* It dissolves in the haze before it reaches the goose and the cabin. */}
      <linearGradient id="og-haze" gradientUnits="userSpaceOnUse" x1="0" y1="-16" x2="0" y2="-1">
        <stop offset="0" stopColor="#fff3d9" stopOpacity=".85" />
        <stop offset="1" stopColor="#fff3d9" stopOpacity="0" />
      </linearGradient>
      <path fill="url(#og-haze)" d={cells(RING)} />
      <path fill="#2662d6" d="M-37-28h14v14h-14z" />
      <path fill="#1d4cab" d="M-37-28h14v1h-13v13h-1z" />
      <path fill="#79a4ff" d="M-24-27h1v13h-13v-1h12z" />
      <path fill="#c3372b" d="M29-19h14v14H29z" />
      <path fill="#96271f" d="M29-19h14v14h-1v-13H29z" />
      <path fill="#ff8a6b" d="M29-18h1v12h12v1H29z" />
      <path fill="#3aa86b" d="M3-43h14v14H3z" />
      <path fill="#2b8252" d="M3-43h14v14h-1v-13H3z" />
      <path fill="#8fe0aa" d="M3-42h1v12h12v1H3z" />
    </svg>
  )
}
const SVG = 'http://www.w3.org/2000/svg'
const BLOCK = 18
/** One art pixel in the mountain's own units. */
const DOT = BLOCK / 5

/** The Minecraft mountain, moved in among the hills and lit by the sunset. */
function Mountain() {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const art = ref.current!.querySelector('svg')!
    const layer = document.createElementNS(SVG, 'g')
    layer.setAttribute('class', 'minecraft-mountain-frame og-mountain')
    const blocks = [...art.querySelectorAll('.minecraft-mountain-block')].map((b) => [Number(b.getAttribute('x')), Number(b.getAttribute('y'))])
    const solid = new Set(blocks.map(String))
    // The site's flowers and embers use finer pixels than this scene.
    art.querySelectorAll('.minecraft-mountain-flowers, .minecraft-mountain-embers').forEach((detail) => detail.remove())
    const draw = (d: string, fill: string, first = false) => {
      const path = document.createElementNS(SVG, 'path')
      path.setAttribute('d', d)
      path.setAttribute('fill', fill)
      art[first ? 'prepend' : 'append'](path)
    }
    // The cave is a hole, so it needs a dark back wall.
    draw('M108 126h108v72H108z', '#1e1428', true)
    draw(blocks.map(([x, y]) => `M${x} ${y}h${BLOCK}v${BLOCK}h-${BLOCK}z`).join(''), 'url(#og-dusk)')
    // The sun is low on the left, so it only reaches the first block of each row.
    const lit = blocks.filter(([x, y]) => y < 198 && !blocks.some(([bx, by]) => by === y && bx < x))
    draw(lit.map(([x, y]) => `M${x} ${y}h${DOT}v${BLOCK}h-${DOT}z`).join(''), '#ffc27a')
    draw('M36 54h252v162H36z', 'url(#og-lava)')
    const dots = (list: Cell[], fill: string) => draw(list.map(([x, y]) => `M${x * DOT} ${y * DOT}h${DOT}v${DOT}h-${DOT}z`).join(''), fill)
    for (const [col, petal] of [[2, '#f0c553'], [4, '#e8705c'], [14, '#e5dfe6'], [17, '#c9ab58']] as const) {
      const x = col * 5 + 2
      const y = Math.min(...blocks.filter(([bx]) => bx === col * BLOCK).map(([, by]) => by)) / DOT - 1
      dots([[x, y]], '#3f7a38')
      dots([[x, y - 3], [x - 1, y - 2], [x + 1, y - 2], [x, y - 1]], petal)
      dots([[x, y - 2]], '#fff0b0')
    }
    dots([[36, 50], [47, 47], [55, 51]], '#ffcc4d')
    dots([[41, 46], [51, 43], [44, 52]], '#ff7a2a')
    // Placed in valley units, where one unit is one art pixel. The site's own class would stretch it.
    art.removeAttribute('class')
    for (const [name, value] of Object.entries({ x: 214, y: -19, width: 110, height: 65 })) art.setAttribute(name, String(value))
    layer.append(art)
    // A spit of land, so the mountain and the cabin both stand on something.
    const shore = document.createElementNS(SVG, 'path')
    shore.setAttribute('d', 'M183 46v-1h4v-1h5v-1h17v-1h4v-2h3v-1h5v1h6v2h7v2h8v4h-59z')
    shore.setAttribute('fill', 'var(--end-near)')
    layer.append(shore)
    const valley = document.querySelector('.end-valley')!
    valley.querySelector('.end-cabin')!.before(layer)
    // Plant the front pines firmly in the ground, and let the sun catch the near shore.
    valley.querySelectorAll('g:last-of-type > use').forEach((pine) => pine.setAttribute('y', String(Number(pine.getAttribute('y') ?? 0) + 1)))
    const rim = document.createElementNS(SVG, 'path')
    rim.setAttribute('d', 'M126 49h16v1h39v-1h23v1h-22v1h-41v-1h-15z')
    rim.setAttribute('fill', '#86acff')
    valley.append(rim)
  }, [])
  return (
    <>
      <div ref={ref} hidden><MinecraftMountain /></div>
      <svg className="og-defs">
        <linearGradient id="og-dusk" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="330" y2="120">
          <stop offset="0" stopColor="#ff9d5c" stopOpacity=".34" />
          <stop offset=".45" stopColor="#5b4683" stopOpacity=".34" />
          <stop offset="1" stopColor="#2f3a7c" stopOpacity=".72" />
        </linearGradient>
        <radialGradient id="og-lava" gradientUnits="userSpaceOnUse" cx="162" cy="200" r="96">
          <stop offset="0" stopColor="#ff8a2a" stopOpacity=".6" />
          <stop offset="1" stopColor="#ff8a2a" stopOpacity="0" />
        </radialGradient>
      </svg>
    </>
  )
}

// Two pixels down for each one out, so the legs stay even.
const LEGS = Array.from({ length: 16 }, (_, i) => Math.floor(i / 2) + 3)

const TUFT: Cell[] = [[0, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2], [2, 3], [3, 2], [3, 3], [4, 1]]
const SPROUT: Cell[] = [[0, 1], [1, 2], [1, 3], [2, 1]]
const GRASS: Cell[] = [[12, 8], [97, 3], [104, 9], [139, 6], [168, 10], [199, 4], [226, 9], [248, 2], [276, 8], [303, 3]]

/** The Sony from behind, photographing this very sunset. It has focused on the goose. */
function Camera() {
  return (
    <svg className="og-camera" viewBox="0 0 48 49" shapeRendering="crispEdges">
      <path className="og-shade" d="M4 47h42v1H4zM0 48h38v1H0z" />
      <path fill="#262a2c" d={`${LEGS.map((x, i) => `M${23 - x} ${31 + i}h2v1h-2zM${23 + x} ${31 + i}h2v1h-2z`).join('')}M23 32h2v15h-2zM18 28h12v2H18zM20 30h8v2h-8z`} />
      <path fill="#8a6a5c" d={`${LEGS.map((x, i) => `M${24 + x} ${31 + i}h1v1h-1z`).join('')}M24 33h1v14h-1zM29 28h1v2h-1z`} />
      <path fill="#262a2c" d="M37 0h7v1h1v3h1v1h1v22h-1v1H2v-1H1V5h1V4h13V2h1V1h13v1h1v2h6V1h1z" />
      <path fill="#cfc7b9" d="M38 1h5v1h-5z" />
      <path fill="#7d746f" d="M37 2h7v2h-7zM16 2h13v2H16zM2 5h44v1H2z" />
      <path fill="#5d5659" d="M2 6h44v20H2z" />
      <path fill="#4a454b" d="M2 26h44v1H2z" />
      <path fill="#ffc98a" d="M16 2h13v1H16zM3 5h33v1H3zM45 5h1v21h-1zM43 1h1v2h-1z" />
      <path fill="#1d1c22" d="M4 7h32v19H4z" />
      <g transform="translate(5 8)">
        <path fill="#2b2945" d="M0 0h30v17H0z" />
        <path fill="#614264" d="M0 4h30v4H0z" />
        <path fill="#b8656a" d="M0 7h30v2H0zM16 6h14v1H16z" />
        <path fill="#f09a5e" d="M0 9h30v3H0zM18 7h10v2H18z" />
        <path fill="#8d6a93" d="M0 7h3v1h4v1h5v1h4v1h3v1H0zM30 7h-2v2h-2v2h-2v1h6z" />
        <path fill="#ffb765" d="M0 11h30v5H0z" />
        <path fill="#fffde4" d="M20 6h5v5h-5zM19 12h7v1h-7zM21 14h3v1h-3z" />
        <path fill="#2662d6" d="M0 13h2v1h3v1h8v1h17v1H0zM30 11h-2v2h-2v2h-3v1h7z" />
        <path fill="#5b93ff" d="M17 3h2v2h-2z" />
        <path fill="#3aa86b" d="M22 1h2v2h-2z" />
        <path fill="#e0483a" d="M27 4h2v2h-2z" />
        <path fill="#241d2e" d="M6 6h3v2h-1v2h5v1h1v1h-1v1H7v-3H6V8H5V7h1z" />
        <path fill="#fff9e9" d="M3 7h2v2H3zM7 7h1v1H7zM12 12h1v1h-1z" />
        <path fill="#fffaf0" d="M1 4h3v1H2v2H1zM13 4h3v3h-1V5h-2zM1 12h1v2h2v1H1zM15 12h1v3h-3v-1h2z" />
      </g>
      <path fill="#a69e92" d="M39 13h4v1h1v4h-1v1h-4v-1h-1v-4h1zM38 9h2v1h-2zM38 22h2v1h-2zM42 22h2v1h-2z" />
      <path fill="#3b383d" d="M40 15h2v2h-2z" />
      <path fill="#ee896f" d="M42 9h2v1h-2z" />
    </svg>
  )
}

function Scene() {
  return (
    <div className="og bottom-ending">
      <EndLandscape />
      <Orbit />
      <Sky />
      <svg className="og-flag" viewBox="0 0 9 12" shapeRendering="crispEdges">
        <path fill="#f2eee8" d="M0 0h1v12H0z" />
        <path fill="#ee896f" d="M1 0h4v1h3v1H7v1h1v1H5v1H1z" />
        <path fill="#c4604f" d="M1 4h4v1H1zM5 3h3v1H5z" />
      </svg>
      <Mountain />
      <svg className="og-grass" viewBox="0 0 320 16" shapeRendering="crispEdges">
        {/* Overlaps the valley so no seam shows between them. */}
        <path fill="var(--end-ground)" d="M0-2h320v18H0z" />
        <path className="og-shade" d={cells(GRASS.flatMap(([x, y], i) => (i % 3 === 1 ? SPROUT : TUFT).map(([dx, dy]): Cell => [x + dx, y + dy])))} />
      </svg>
      <Camera />
      <div className="og-goose">
        <FooterGoose />
        {/* Sunlight along its back, and the water it sits in. */}
        <svg className="og-goose-light" viewBox="0 0 26 22" shapeRendering="crispEdges">
          <path fill="#ffd08a" d="M8 0h1v10H8zM9 10h1v1H9zM13 9h4v1h-4zM17 10h3v1h-3zM20 11h2v1h-2zM22 12h1v1h-1zM23 13h2v1h-2zM25 14h1v1h-1z" />
          <path fill="#4a3a63" d="M4 18h18v1H4zM7 20h12v1H7z" opacity=".75" />
          <path fill="#ffe9b0" d="M0 19h8v1H0zM12 19h13v1H12zM20 21h7v1h-7z" />
        </svg>
        <svg className="og-letter" viewBox="0 0 11 8" shapeRendering="crispEdges">
          <path fill="#fff9e9" d="M0 0h11v8H0z" />
          <path fill="#cbb994" d="M0 0h1v1h1v1h1v1h1v1h3v-1h1v-1h1v-1h1v-1h1v1h-1v1h-1v1h-1v1h-1v1h-3v-1h-1v-1h-1v-1h-1v-1h-1zM0 7h11v1H0z" />
          <path fill="#d95f53" d="M5 4h1v1h-1z" />
        </svg>
      </div>
      <header>
        <h2><HeadingGrowth material="flowers">Peter Shao</HeadingGrowth></h2>
        <p>Computer Engineering at Waterloo</p>
      </header>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Scene />)

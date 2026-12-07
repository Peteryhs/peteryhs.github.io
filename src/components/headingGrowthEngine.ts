export type GrowthMaterial = 'flowers' | 'current' | 'water' | 'fireflies' | 'xp'

export const CELL = 3
export const PAD_TOP = 36
export const PAD_TOP_WATER = 84
export const PAD_BOTTOM = 12
export const PAD_SIDE = 18

/** The water bucket and its stream need more headroom above the word than the other materials. */
export const padTop = (material: GrowthMaterial) => (material === 'water' ? PAD_TOP_WATER : PAD_TOP)

export const EMPTY = 0
export const SOLID = 1
export const STEM = 3
export const FLOWER = 4

const FLOW_EVERY = 3
const WATER_HOVER_RADIUS = 10
const ORB_COUNT = 9
const ORB_GRAVITY = 0.06
const ORB_MAX_FALL = 0.9
const ORB_RESTITUTION = 0.35
const ORB_MAX_CHASE = 1.4
const CHASE_RADIUS = 14
const COLLECT_RADIUS = 1.5
const SPARK_TICKS = 8
const SLEEP_AFTER = 40
const FLOWER_HOVER_RADIUS = 10
const FLY_HOVER_RADIUS = 9
const STEM_SITES = 22
const GRASS_SITES = 30
const GROW_EVERY = 4
const REGROW_TICKS = 120
const RUNNER_TRAIL = 7
const MIN_LOOP = 20
const MAX_RUNNERS = 12
const FLY_COUNT = 7
const FLY_SPEED = 0.35

interface Bucket {
  /** Top-left cell of the BUCKET_COLS x BUCKET_ROWS footprint the bucket (upright or tipped) lives in. */
  col0: number
  row0: number
}

interface Source {
  idx: number
  placed: boolean
  placedAt: number
  /** Scripted manifold path from the bucket mouth to this source cell (the last entry). */
  branch: number[]
}

export type BucketPose = 'tipped' | 'upright' | 'full'

export const bucketPose = (sim: { pouring: boolean; scooped: boolean }): BucketPose =>
  sim.pouring ? 'tipped' : sim.scooped ? 'full' : 'upright'

export const BUCKET_COLS = 14
export const BUCKET_ROWS = 12
/** Column of the tipped sprite's lip; the stream falls from the cell below it. */
const BUCKET_LIP_COL = 0
const TRUNK_CELLS = 3
const SPLIT_CLEARANCE = 10
const POUR_START = 30
const REPLACE_DELAY = 60
const SCOOP_BUCKET_RADIUS = 8
const SCOOP_TRUNK_RADIUS = 4

interface Droplet {
  x: number
  y: number
  vx: number
  vy: number
  ttl: number
}

interface Orb {
  x: number
  y: number
  vx: number
  vy: number
  mode: 'fall' | 'rest' | 'chase'
  bounced: boolean
  startAt: number
  period: number
  phase: number
  restY: number
  gone: boolean
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  ttl: number
}

interface Stem {
  cells: number[]
  target: number
  startTick: number
  nextAt: number
  grass: boolean
  done: boolean
  tone: number
  petalTone: number
  flower: FlowerHead | null
}

interface FlowerHead {
  cells: number[]
  bud: boolean
  missing: number
  regrowAt: number
  dropped: boolean
}

interface Petal {
  x: number
  y: number
  phase: number
  tone: number
}

interface Runner {
  loop: number
  pos: number
  dir: number
  remaining: number
}

interface Fly {
  x: number
  y: number
  vx: number
  vy: number
  period: number
  phase: number
  rest: number
  boost: boolean
}

export interface GrowthSim {
  material: GrowthMaterial
  cols: number
  rows: number
  state: Uint8Array
  /** Per-cell colour pick: stem green or flower colour. */
  tone: Uint8Array
  highest: Int16Array
  lowest: Int16Array
  textTop: number
  textBottom: number
  rng: () => number
  tick: number
  idle: number
  pointer: { col: number; row: number } | null
  still: boolean
  // water
  water: Uint8Array
  waterFall: Uint8Array
  sources: Source[]
  droplets: Droplet[]
  bucket: Bucket | null
  /** Number of leading manifold cells shared by every branch (the trunk). */
  trunkLen: number
  pouring: boolean
  scooped: boolean
  /** Manifold cells [drain, front) of each branch hold water; the front moves out from the mouth. */
  front: number
  drain: number
  pourAt: number
  replaceAt: number
  /** Water floor: rows from floorRow down are solid for water between floorFrom and floorTo. */
  floorRow: number
  floorFrom: number
  floorTo: number
  /** Bucket footprint and manifold cells: water never flows into them. */
  bucketBlock: Uint8Array
  // xp
  orbs: Orb[]
  sparks: Spark[]
  collected: number
  doneAt: number
  onComplete?: () => void
  // flowers
  stems: Stem[]
  petals: Petal[]
  // current
  loops: number[][]
  runners: Runner[]
  // fireflies
  flies: Fly[]
}

export function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Draws `text` offscreen and marks a cell solid when at least 35% of its pixels are inked. */
export function buildGlyphMask(opts: {
  text: string
  font: string
  letterSpacing: string
  x: number
  baseline: number
  cols: number
  rows: number
}): Uint8Array {
  const width = opts.cols * CELL
  const height = opts.rows * CELL
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const solid = new Uint8Array(opts.cols * opts.rows)
  if (!ctx) return solid
  ctx.font = opts.font
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = opts.letterSpacing
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#000'
  ctx.fillText(opts.text, opts.x, opts.baseline)
  const data = ctx.getImageData(0, 0, width, height).data
  const need = Math.ceil(CELL * CELL * 0.35)
  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      let count = 0
      for (let y = 0; y < CELL; y++) {
        for (let x = 0; x < CELL; x++) {
          if (data[((r * CELL + y) * width + c * CELL + x) * 4 + 3] > 128) count++
        }
      }
      if (count >= need) solid[r * opts.cols + c] = 1
    }
  }
  return solid
}

/**
 * Closed loops of empty cells hugging the letters, found by walking the cracks between solid and
 * empty cells (outer outlines and the inner outlines of counters).
 */
export function traceOutlines(state: Uint8Array, cols: number, rows: number): number[][] {
  const vw = cols + 1
  const isSolid = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && state[r * cols + c] === SOLID
  // Directed edges keep the solid on their right: dir 0 east, 1 south, 2 west, 3 north.
  const out = new Map<number, number[]>()
  const edges: { from: number; to: number; cell: number }[] = []
  const add = (x0: number, y0: number, x1: number, y1: number, r: number, c: number) => {
    const cell = r >= 0 && r < rows && c >= 0 && c < cols ? r * cols + c : -1
    const edge = { from: y0 * vw + x0, to: y1 * vw + x1, cell }
    edges.push(edge)
    const list = out.get(edge.from)
    if (list) list.push(edges.length - 1)
    else out.set(edge.from, [edges.length - 1])
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!isSolid(r, c)) continue
      if (!isSolid(r - 1, c)) add(c, r, c + 1, r, r - 1, c)
      if (!isSolid(r, c + 1)) add(c + 1, r, c + 1, r + 1, r, c + 1)
      if (!isSolid(r + 1, c)) add(c + 1, r + 1, c, r + 1, r + 1, c)
      if (!isSolid(r, c - 1)) add(c, r + 1, c, r, r, c - 1)
    }
  }
  const used = new Uint8Array(edges.length)
  const loops: number[][] = []
  for (let start = 0; start < edges.length; start++) {
    if (used[start]) continue
    const cells: number[] = []
    let e = start
    while (e >= 0 && !used[e]) {
      used[e] = 1
      const cell = edges[e].cell
      if (cell >= 0 && cells[cells.length - 1] !== cell) cells.push(cell)
      const next = out.get(edges[e].to)
      e = next ? (next.find((n) => !used[n]) ?? -1) : -1
    }
    if (cells.length > 1 && cells[0] === cells[cells.length - 1]) cells.pop()
    if (cells.length >= MIN_LOOP) loops.push(cells)
  }
  return loops
}

export function createSim(
  material: GrowthMaterial,
  cols: number,
  rows: number,
  solid: Uint8Array,
  textTop: number,
  textBottom: number,
  seed = 1,
): GrowthSim {
  const state = new Uint8Array(cols * rows)
  for (let i = 0; i < state.length; i++) if (solid[i]) state[i] = SOLID
  const highest = new Int16Array(cols).fill(-1)
  const lowest = new Int16Array(cols).fill(-1)
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (!solid[r * cols + c]) continue
      if (highest[c] < 0) highest[c] = r
      lowest[c] = r
    }
  }
  const rng = mulberry32(seed)
  const sim: GrowthSim = {
    material,
    cols,
    rows,
    state,
    tone: new Uint8Array(cols * rows),
    highest,
    lowest,
    textTop,
    textBottom,
    rng,
    tick: 0,
    idle: 0,
    pointer: null,
    still: false,
    water: new Uint8Array(cols * rows),
    waterFall: new Uint8Array(cols * rows),
    sources: [],
    droplets: [],
    bucket: null,
    trunkLen: 0,
    pouring: false,
    scooped: false,
    front: 0,
    drain: 0,
    pourAt: POUR_START,
    replaceAt: -1,
    floorRow: rows,
    floorFrom: 0,
    floorTo: -1,
    bucketBlock: new Uint8Array(cols * rows),
    orbs: [],
    sparks: [],
    collected: 0,
    doneAt: -1,
    stems: [],
    petals: [],
    loops: [],
    runners: [],
    flies: [],
  }

  if (material === 'water') initWater(sim)
  if (material === 'xp') dropOrbs(sim)
  if (material === 'flowers') initFlowers(sim)
  if (material === 'current') initCurrent(sim)
  if (material === 'fireflies') initFlies(sim)
  return sim
}

/** Columns whose highest letter cell leaves an empty cell above it, in seeded order. */
function exposedColumns(sim: GrowthSim): number[] {
  const list: number[] = []
  for (let c = 0; c < sim.cols; c++) {
    const t = sim.highest[c]
    if (t >= 1 && sim.state[(t - 1) * sim.cols + c] === EMPTY) list.push(c)
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(sim.rng() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function initFlowers(sim: GrowthSim) {
  const { rng } = sim
  const columns = exposedColumns(sim)
  const picked: number[] = []
  for (const c of columns) {
    if (picked.length >= STEM_SITES) break
    if (picked.every((p) => Math.abs(p - c) >= 3)) picked.push(c)
  }
  const stemCols = new Set(picked)
  const grass = columns.filter((c) => !stemCols.has(c)).slice(0, GRASS_SITES)
  for (const c of picked) {
    sim.stems.push({
      cells: [],
      target: 2 + Math.floor(rng() * 5),
      startTick: Math.floor(rng() * 90),
      nextAt: 0,
      grass: false,
      done: false,
      tone: rng() < 0.5 ? 0 : 1,
      petalTone: Math.floor(rng() * 3),
      flower: null,
    })
    sim.stems[sim.stems.length - 1].cells.push(-(c + 1))
  }
  for (const c of grass) {
    sim.stems.push({
      cells: [-(c + 1)],
      target: 1,
      startTick: Math.floor(rng() * 60),
      nextAt: 0,
      grass: true,
      done: false,
      tone: rng() < 0.5 ? 0 : 1,
      petalTone: 0,
      flower: null,
    })
  }
}

function initCurrent(sim: GrowthSim) {
  const loops = traceOutlines(sim.state, sim.cols, sim.rows)
  loops.sort((a, b) => b.length - a.length)
  sim.loops = loops.slice(0, MAX_RUNNERS)
  sim.runners = sim.loops.map((loop, i) => ({
    loop: i,
    pos: Math.floor(sim.rng() * loop.length),
    dir: sim.rng() < 0.5 ? -1 : 1,
    remaining: 2 * loop.length,
  }))
}

function initFlies(sim: GrowthSim) {
  const { cols, rows, state, rng } = sim
  for (let n = 0; n < FLY_COUNT; n++) {
    let x = cols / 2
    let y = rows / 2
    for (let tries = 0; tries < 60; tries++) {
      const cx = Math.floor(rng() * cols)
      const cy = Math.floor(rng() * rows)
      if (state[cy * cols + cx] === EMPTY) {
        x = cx + 0.5
        y = cy + 0.5
        break
      }
    }
    sim.flies.push({
      x,
      y,
      vx: (rng() - 0.5) * 0.3,
      vy: (rng() - 0.5) * 0.3,
      period: 2 + rng() * 2,
      phase: rng() * Math.PI * 2,
      rest: 0,
      boost: false,
    })
  }
}

export function isAsleep(sim: GrowthSim): boolean {
  return sim.idle >= SLEEP_AFTER
}

export function wake(sim: GrowthSim) {
  sim.idle = 0
}

export function startLap(sim: GrowthSim, runner: number, laps = 1) {
  const r = sim.runners[runner]
  if (!r) return
  r.remaining = Math.max(r.remaining, laps * sim.loops[r.loop].length)
  wake(sim)
}

export function setPointer(sim: GrowthSim, pointer: { col: number; row: number } | null) {
  const was = sim.pointer
  sim.pointer = pointer
  if (was && !pointer && sim.material === 'water' && sim.scooped) sim.replaceAt = sim.tick + REPLACE_DELAY
  if (was && !pointer && sim.material === 'flowers') {
    for (const stem of sim.stems) {
      if (!stem.flower) continue
      stem.flower.dropped = false
      if (stem.flower.missing >= 0) stem.flower.regrowAt = sim.tick + REGROW_TICKS
    }
  }
  wake(sim)
}


function placeSource(sim: GrowthSim, source: Source) {
  source.placed = true
  source.placedAt = sim.tick
  sim.water[source.idx] = 8
  sim.waterFall[source.idx] = 0
}

/** Lays the bucket and its splash-on-impact manifold over the given source columns, or returns false if they do not fit. */
function layoutWater(sim: GrowthSim, columns: number[]): boolean {
  const { cols, rows, highest } = sim
  const left = columns[0]
  const right = columns[columns.length - 1]
  const trunkCol = columns.length === 3 ? columns[1] : Math.round((left + right) / 2)
  let minTop = Infinity
  for (let c = left; c <= right; c++) if (highest[c] >= 0) minTop = Math.min(minTop, highest[c])
  const trunkStart = minTop - SPLIT_CLEARANCE
  const middleSourceRow = highest[trunkCol] >= 0 ? highest[trunkCol] - 2 : minTop - 2
  const impactRow = middleSourceRow - 1
  const row0 = trunkStart - BUCKET_ROWS
  const col0 = trunkCol - BUCKET_LIP_COL
  if (impactRow < trunkStart || row0 < 0 || col0 < 0 || col0 + BUCKET_COLS > cols || row0 + BUCKET_ROWS > rows) return false
  for (let r = row0; r < row0 + BUCKET_ROWS; r++) {
    for (let c = col0; c < col0 + BUCKET_COLS; c++) if (sim.state[r * cols + c] === SOLID) return false
  }
  const isClear = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < cols && sim.state[r * cols + c] !== SOLID
  const trunk: number[] = []
  for (let r = trunkStart; r <= impactRow; r++) {
    if (!isClear(r, trunkCol)) return false
    trunk.push(r * cols + trunkCol)
  }
  const middleIdx = middleSourceRow * cols + trunkCol
  const ordered = columns.slice().sort((a, b) => Math.abs(a - trunkCol) - Math.abs(b - trunkCol))
  const sources: Source[] = []

  for (const c of ordered) {
    const sourceRow = highest[c] - 2
    if (sourceRow <= trunkStart) return false
    const branch = trunk.slice()
    if (c === trunkCol) {
      if (!isClear(sourceRow, c)) return false
      branch.push(sourceRow * cols + c)
    } else {
      const dxTotal = Math.abs(c - trunkCol)
      const stepX = c > trunkCol ? 1 : -1
      const arcApex = Math.max(trunkStart + 1, Math.min(impactRow, sourceRow) - 3)
      const ctrlRow = Math.max(trunkStart, 2 * arcApex - 0.5 * (impactRow + sourceRow))
      const targetRowAt = (col: number) => {
        const t = Math.abs(col - trunkCol) / dxTotal
        return (1 - t) * (1 - t) * impactRow + 2 * (1 - t) * t * ctrlRow + t * t * sourceRow
      }
      const visited = new Set(branch)
      let curC = trunkCol
      let curR = impactRow
      // Step horizontally off the trunk at impact so the splash never climbs back up the waterfall.
      if (!isClear(curR, curC + stepX) || curR * cols + (curC + stepX) === middleIdx) return false
      curC += stepX
      branch.push(curR * cols + curC)
      visited.add(curR * cols + curC)

      const maxSteps = dxTotal + rows * 2
      let steps = 0
      while ((curC !== c || curR !== sourceRow) && steps < maxSteps) {
        steps++
        const moves: [number, number][] = []
        if (curC !== c) moves.push([curC + stepX, curR])
        if (curR > trunkStart) moves.push([curC, curR - 1])
        if (curR < rows - 1) moves.push([curC, curR + 1])

        let bestMove: [number, number] | null = null
        let bestScore = Infinity
        for (const [nc, nr] of moves) {
          const idx = nr * cols + nc
          if (!isClear(nr, nc) || visited.has(idx) || idx === middleIdx) continue
          const score =
            curC === c
              ? Math.abs(nr - sourceRow)
              : Math.abs(nr - targetRowAt(nc)) + (nc === curC ? 0.15 : 0)
          if (score < bestScore) {
            bestScore = score
            bestMove = [nc, nr]
          }
        }
        if (!bestMove) return false
        ;[curC, curR] = bestMove
        const idx = curR * cols + curC
        branch.push(idx)
        visited.add(idx)
      }
      if (curC !== c || curR !== sourceRow) return false
    }
    sources.push({ idx: sourceRow * cols + c, placed: false, placedAt: -1, branch })
  }
  sim.sources = sources
  sim.bucket = { col0, row0 }
  sim.trunkLen = trunk.length
  for (let r = row0; r < row0 + BUCKET_ROWS; r++) {
    for (let c = col0; c < col0 + BUCKET_COLS; c++) sim.bucketBlock[r * cols + c] = 1
  }
  for (const source of sources) {
    for (let i = 0; i < source.branch.length - 1; i++) sim.bucketBlock[source.branch[i]] = 1
  }
  return true
}

function initWater(sim: GrowthSim) {
  const { cols, highest, lowest } = sim
  let first = cols
  let last = -1
  const tally = new Map<number, number>()
  for (let c = 0; c < cols; c++) {
    if (lowest[c] < 0) continue
    if (c < first) first = c
    last = c
    tally.set(lowest[c], (tally.get(lowest[c]) ?? 0) + 1)
  }
  let baseline = Math.floor(sim.textBottom)
  let best = 0
  for (const [row, n] of tally) {
    if (n > best || (n === best && row > baseline)) {
      best = n
      baseline = row
    }
  }
  sim.floorRow = Math.min(sim.rows - 1, baseline + 2)
  sim.floorFrom = first - 4
  sim.floorTo = last + 4

  const pool = exposedColumns(sim).filter((c) => highest[c] >= 8 && highest[c] - 2 < sim.floorRow)
  const span = Math.max(0, last - first)
  const pickNearest = (candidates: number[], target: number) => {
    let bestCol = candidates[0]
    let bestDist = Infinity
    for (const c of candidates) {
      const dist = Math.abs(c - target)
      if (dist < bestDist) {
        bestDist = dist
        bestCol = c
      }
    }
    return bestCol
  }
  const picked: number[] = []
  if (pool.length) {
    const center = pickNearest(pool, first + Math.round(span * 0.47))
    picked.push(center)
    const leftPool = pool.filter((c) => c < center)
    const rightPool = pool.filter((c) => c > center)
    if (leftPool.length) picked.push(pickNearest(leftPool, first + Math.round(span * 0.24)))
    if (rightPool.length) picked.push(pickNearest(rightPool, first + Math.round(span * 0.71)))
  }
  let columns = picked.sort((a, b) => a - b)
  while (columns.length && !layoutWater(sim, columns)) {
    if (columns.length === 1) {
      columns = []
      break
    }
    // Drop the outermost source under the tallest letter: it is the one pushing the stream up.
    columns = highest[columns[0]] <= highest[columns[columns.length - 1]] ? columns.slice(1) : columns.slice(0, -1)
  }
}

/** One Minecraft-style flow step: fall first, then spread sideways one level lower, and dry up when unfed. */
function flowWater(sim: GrowthSim): boolean {
  const { cols, rows, state, water, waterFall } = sim
  const next = new Uint8Array(water.length)
  const nextFall = new Uint8Array(water.length)
  const isSource = new Set<number>()
  for (const source of sim.sources) if (source.placed) isSource.add(source.idx)
  const open = (r: number, c: number) =>
    r >= 0 &&
    r < rows &&
    c >= 0 &&
    c < cols &&
    state[r * cols + c] !== SOLID &&
    !sim.bucketBlock[r * cols + c] &&
    !(r >= sim.floorRow && c >= sim.floorFrom && c <= sim.floorTo)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      const level = water[i]
      if (level === 0) continue
      const above = r > 0 ? water[i - cols] : 0
      const left = c > 0 ? water[i - 1] : 0
      const right = c < cols - 1 ? water[i + 1] : 0
      const fed = isSource.has(i) || above > 0 || left > level || right > level
      const keep = fed ? level : level - 1
      if (keep > next[i]) {
        next[i] = keep
        nextFall[i] = waterFall[i]
      }
      if (r === rows - 1) {
        next[i] = 0
        continue
      }
      const below = i + cols
      if (open(r + 1, c) && water[below] === 0) {
        next[below] = 8
        nextFall[below] = 1
      } else if (water[below] > 0 && waterFall[below] === 1) {
        continue
      } else if (level > 1) {
        for (const dc of [-1, 1]) {
          const n = i + dc
          if (open(r, c + dc) && !waterFall[n] && water[n] < level - 1 && next[n] < level - 1) {
            next[n] = level - 1
            nextFall[n] = 0
          }
        }
      }
    }
  }
  for (let c = 0; c < cols; c++) {
    next[(rows - 1) * cols + c] = 0
    nextFall[(rows - 1) * cols + c] = 0
  }
  for (const source of sim.sources) {
    if (source.placed) {
      next[source.idx] = 8
      nextFall[source.idx] = 0
    }
  }
  let changed = false
  for (let i = 0; i < water.length; i++) {
    if (water[i] !== next[i] || waterFall[i] !== nextFall[i]) changed = true
    water[i] = next[i]
    waterFall[i] = nextFall[i]
  }
  return changed
}

function stepWater(sim: GrowthSim): boolean {
  const { pointer, cols, bucket } = sim
  if (!bucket) return false

  if (pointer && !sim.scooped) {
    const bucketCol = bucket.col0 + BUCKET_COLS / 2
    const bucketRow = bucket.row0 + BUCKET_ROWS / 2
    let hit = Math.hypot(pointer.col - bucketCol, pointer.row - bucketRow) <= SCOOP_BUCKET_RADIUS
    const trunk = sim.sources[0]?.branch ?? []
    for (let i = 0; i < sim.trunkLen && !hit; i++) {
      const dr = Math.floor(trunk[i] / cols) - pointer.row
      const dc = (trunk[i] % cols) - pointer.col
      if (dr * dr + dc * dc <= SCOOP_TRUNK_RADIUS * SCOOP_TRUNK_RADIUS) hit = true
    }
    if (hit) {
      sim.pouring = false
      sim.scooped = true
      sim.drain = 0
      sim.replaceAt = -1
    }
  }

  const maxLen = Math.max(0, ...sim.sources.map((source) => source.branch.length))
  if (!sim.pouring && !sim.scooped && !pointer && sim.tick >= sim.pourAt) {
    sim.pouring = true
    sim.front = 0
    sim.drain = 0
  }
  if (sim.scooped && !pointer && sim.replaceAt >= 0 && sim.tick >= sim.replaceAt && sim.drain >= maxLen) {
    sim.scooped = false
    sim.pouring = true
    sim.front = 0
    sim.drain = 0
    sim.replaceAt = -1
  }

  if (sim.tick % FLOW_EVERY === 0) {
    if (sim.pouring) {
      sim.front = Math.min(maxLen + 1, sim.front + 1)
      sim.sources.forEach((source, i) => {
        if (!source.placed && sim.front >= source.branch.length && (i === 0 || sim.sources[0].placed)) placeSource(sim, source)
      })
    } else if (sim.scooped) {
      sim.drain = Math.min(maxLen + 1, sim.drain + 1)
      for (const source of sim.sources) if (source.placed && sim.drain >= source.branch.length - 1) source.placed = false
    }
    flowWater(sim)
  }

  if (!sim.still) {
    if (sim.pouring) {
      for (const source of sim.sources) {
        if (!source.placed || sim.droplets.length >= 18 || sim.rng() >= 0.35) continue
        sim.droplets.push({
          x: (source.idx % cols) + 0.5,
          y: Math.floor(source.idx / cols) + 0.5,
          vx: (sim.rng() - 0.5) * 0.45,
          vy: -0.25 - sim.rng() * 0.25,
          ttl: 8 + Math.floor(sim.rng() * 6),
        })
      }
    }
    for (const droplet of sim.droplets) {
      droplet.vy += 0.1
      droplet.x += droplet.vx
      droplet.y += droplet.vy
      droplet.ttl--
    }
    sim.droplets = sim.droplets.filter(
      (d) =>
        d.ttl > 0 &&
        d.x >= 0 &&
        d.x < cols &&
        d.y >= 0 &&
        d.y < sim.floorRow &&
        sim.state[Math.floor(d.y) * cols + Math.floor(d.x)] !== SOLID,
    )
  }
  return true
}

function dropOrbs(sim: GrowthSim) {
  const { cols, rng } = sim
  const columns = exposedColumns(sim)
  sim.orbs = []
  for (let i = 0; i < ORB_COUNT; i++) {
    const c = columns[i % Math.max(1, columns.length)] ?? Math.floor(cols / 2)
    sim.orbs.push({
      x: c + 0.5,
      y: 0.5,
      vx: 0,
      vy: 0,
      mode: 'fall',
      bounced: false,
      startAt: sim.tick + Math.floor(rng() * 60),
      period: 1.6 + rng() * 0.8,
      phase: rng() * Math.PI * 2,
      restY: 0,
      gone: false,
    })
  }
  sim.collected = 0
  sim.doneAt = -1
}

const solidAtXp = (sim: GrowthSim, x: number, y: number) => {
  const c = Math.floor(x)
  const r = Math.floor(y)
  if (c < 0 || c >= sim.cols || r >= sim.rows) return true
  if (r < 0) return false
  return sim.state[r * sim.cols + c] === SOLID
}

function stepOrbs(sim: GrowthSim): boolean {
  const { pointer } = sim
  for (const orb of sim.orbs) {
    if (orb.gone || sim.tick < orb.startAt) continue
    let chasing = false
    if (pointer) {
      const dx = pointer.col + 0.5 - orb.x
      const dy = pointer.row + 0.5 - orb.y
      const d = Math.hypot(dx, dy)
      if (d <= COLLECT_RADIUS) {
        orb.gone = true
        sim.collected++
        for (let k = 0; k < 4; k++) {
          const angle = (k / 4) * Math.PI * 2 + Math.PI / 4
          sim.sparks.push({ x: orb.x, y: orb.y, vx: (Math.cos(angle) * 3) / SPARK_TICKS, vy: (Math.sin(angle) * 3) / SPARK_TICKS, ttl: SPARK_TICKS })
        }
        if (sim.collected === ORB_COUNT) sim.doneAt = sim.tick
        continue
      }
      if (d < CHASE_RADIUS) {
        chasing = true
        const accel = 0.05 * (1 + 2 * (1 - d / CHASE_RADIUS))
        orb.vx += (dx / d) * accel
        orb.vy += (dy / d) * accel
        const speed = Math.hypot(orb.vx, orb.vy)
        if (speed > ORB_MAX_CHASE) {
          orb.vx *= ORB_MAX_CHASE / speed
          orb.vy *= ORB_MAX_CHASE / speed
        }
        orb.mode = 'chase'
        orb.bounced = false
      }
    }
    if (!chasing && orb.mode === 'chase') {
      orb.mode = 'fall'
      orb.vx *= 0.5
    }
    if (orb.mode === 'rest') continue
    if (orb.mode === 'fall') orb.vy = Math.min(ORB_MAX_FALL, orb.vy + ORB_GRAVITY)
    // Axis-separated collision so orbs slide along the letters.
    if (solidAtXp(sim, orb.x + orb.vx, orb.y)) orb.vx = 0
    else orb.x += orb.vx
    if (solidAtXp(sim, orb.x, orb.y + orb.vy)) {
      if (orb.mode === 'fall' && orb.vy > 0) {
        if (!orb.bounced && orb.vy > 0.25) {
          orb.vy = -orb.vy * ORB_RESTITUTION
          orb.bounced = true
        } else {
          orb.mode = 'rest'
          orb.vx = 0
          orb.vy = 0
          orb.restY = Math.floor(orb.y + 0.5) - 0.5
          orb.y = orb.restY
        }
      } else orb.vy = 0
    } else orb.y += orb.vy
  }
  for (const spark of sim.sparks) {
    spark.x += spark.vx
    spark.y += spark.vy
    spark.ttl--
  }
  sim.sparks = sim.sparks.filter((s) => s.ttl > 0)
  if (sim.doneAt >= 0 && sim.collected === ORB_COUNT) {
    if (sim.doneAt === sim.tick) sim.onComplete?.()
    if (sim.tick - sim.doneAt >= 90) dropOrbs(sim)
  }
  return true
}

function restOrbs(sim: GrowthSim) {
  const columns = exposedColumns(sim)
  sim.orbs.forEach((orb, i) => {
    const c = columns[i % Math.max(1, columns.length)]
    if (c === undefined) return
    orb.x = c + 0.5
    orb.restY = sim.highest[c] - 1 + 0.5
    orb.y = orb.restY
    orb.mode = 'rest'
    orb.startAt = 0
  })
}

const plusOffsets = (cols: number) => [-cols, 1, cols, -1]

function bloom(sim: GrowthSim, stem: Stem) {
  const { cols, rows, state, tone } = sim
  const top = stem.cells[stem.cells.length - 1]
  const tr = Math.floor(top / cols)
  const tc = top % cols
  const free = (r: number, c: number) => r >= 0 && r < rows && c >= 0 && c < cols && state[r * cols + c] === EMPTY
  const cells: number[] = []
  if (stem.cells.length >= 4) {
    const cr = tr - 2
    if (!free(cr, tc)) return
    const centre = cr * cols + tc
    state[centre] = FLOWER
    tone[centre] = 3
    cells.push(centre)
    for (const off of plusOffsets(cols)) {
      const i = centre + off
      const r = Math.floor(i / cols)
      const c = i % cols
      if (Math.abs(c - tc) <= 1 && free(r, c)) {
        state[i] = FLOWER
        tone[i] = stem.petalTone
        cells.push(i)
      } else cells.push(-1)
    }
    stem.flower = { cells, bud: false, missing: -1, regrowAt: 0, dropped: false }
  } else if (free(tr - 1, tc)) {
    const i = (tr - 1) * cols + tc
    state[i] = FLOWER
    tone[i] = stem.petalTone
    stem.flower = { cells: [i], bud: true, missing: -1, regrowAt: 0, dropped: false }
  }
}

function stepFlowers(sim: GrowthSim): boolean {
  const { cols, rows, state, tone, rng, pointer } = sim
  let active = false

  for (const stem of sim.stems) {
    if (stem.done) continue
    active = true
    if (sim.tick < stem.startTick) continue
    if (stem.cells.length === 1 && stem.cells[0] < 0) {
      const c = -stem.cells[0] - 1
      const t = sim.highest[c]
      const i = (t - 1) * cols + c
      if (t < 1 || state[i] !== EMPTY) {
        stem.done = true
        stem.cells.length = 0
        continue
      }
      stem.cells[0] = i
      state[i] = STEM
      tone[i] = stem.tone
      stem.nextAt = sim.tick + GROW_EVERY
      if (stem.grass) stem.done = true
      continue
    }
    if (sim.tick < stem.nextAt) continue
    if (stem.cells.length >= stem.target) {
      stem.done = true
      bloom(sim, stem)
      continue
    }
    const head = stem.cells[stem.cells.length - 1]
    const r = Math.floor(head / cols)
    const c = head % cols
    let nextCol = c
    if (rng() < 0.2) {
      const nc = c + (rng() < 0.5 ? -1 : 1)
      if (nc >= 0 && nc < cols && r >= 1 && state[(r - 1) * cols + nc] === EMPTY) nextCol = nc
    }
    if (r < 1 || state[(r - 1) * cols + nextCol] !== EMPTY) {
      stem.done = true
      bloom(sim, stem)
      continue
    }
    const i = (r - 1) * cols + nextCol
    state[i] = STEM
    tone[i] = stem.tone
    stem.cells.push(i)
    stem.nextAt = sim.tick + GROW_EVERY
  }

  for (const stem of sim.stems) {
    const flower = stem.flower
    if (!flower || flower.bud) continue
    if (pointer && flower.missing < 0 && !flower.dropped) {
      const centre = flower.cells[0]
      const dr = Math.floor(centre / cols) - pointer.row
      const dc = (centre % cols) - pointer.col
      if (dr * dr + dc * dc <= FLOWER_HOVER_RADIUS * FLOWER_HOVER_RADIUS) {
        const open = [0, 1, 2, 3].filter((k) => flower.cells[k + 1] >= 0)
        if (open.length) {
          const k = open[Math.floor(rng() * open.length)]
          const cell = flower.cells[k + 1]
          sim.petals.push({ x: cell % cols, y: Math.floor(cell / cols), phase: rng() * 6, tone: tone[cell] })
          state[cell] = EMPTY
          flower.missing = k
          flower.dropped = true
          active = true
        }
      }
    } else if (!pointer && flower.missing >= 0 && sim.tick >= flower.regrowAt) {
      const cell = flower.cells[flower.missing + 1]
      if (cell >= 0 && state[cell] === EMPTY) {
        state[cell] = FLOWER
        tone[cell] = stem.petalTone
      }
      flower.missing = -1
      active = true
    } else if (flower.missing >= 0) active = true
  }

  if (sim.petals.length) {
    active = true
    for (const petal of sim.petals) {
      petal.phase += 0.35
      petal.x += Math.sin(petal.phase) * 0.3
      petal.y += 0.4
    }
    sim.petals = sim.petals.filter((p) => p.y < rows)
  }
  return active
}

function stepCurrent(sim: GrowthSim): boolean {
  let active = false
  const fast = sim.pointer !== null
  for (const runner of sim.runners) {
    const len = sim.loops[runner.loop].length
    if (fast) runner.remaining = Math.max(runner.remaining, len * 0.5)
    if (runner.remaining <= 0) continue
    active = true
    const step = fast ? 2 : 1
    runner.pos = (((runner.pos + runner.dir * step) % len) + len) % len
    runner.remaining -= step
  }
  return active
}

function solidAt(sim: GrowthSim, x: number, y: number): boolean {
  const c = Math.floor(x)
  const r = Math.floor(y)
  if (c < 0 || r < 0 || c >= sim.cols || r >= sim.rows) return false
  return sim.state[r * sim.cols + c] === SOLID
}

function stepFlies(sim: GrowthSim): boolean {
  const { cols, rows, rng, pointer } = sim
  for (const fly of sim.flies) {
    let kicked = false
    if (pointer) {
      const dx = fly.x - pointer.col
      const dy = fly.y - pointer.row
      const d = Math.hypot(dx, dy)
      if (d < FLY_HOVER_RADIUS && d > 0.001) {
        fly.vx += (dx / d) * 0.35
        fly.vy += (dy / d) * 0.35
        fly.rest = 0
        fly.boost = true
        kicked = true
      }
    }
    if (fly.rest > 0) {
      fly.rest--
      if (fly.rest === 0) {
        fly.vx = (rng() - 0.5) * 0.2
        fly.vy = -0.15
      }
      continue
    }
    fly.vx += (rng() - 0.5) * 0.12
    fly.vy += (rng() - 0.5) * 0.12
    const margin = 4
    if (fly.x < margin) fly.vx += 0.04
    if (fly.x > cols - margin) fly.vx -= 0.04
    if (fly.y < margin) fly.vy += 0.04
    if (fly.y > rows - margin) fly.vy -= 0.04
    const speed = Math.hypot(fly.vx, fly.vy)
    if (speed > FLY_SPEED) {
      const limit = kicked ? 0.8 : fly.boost ? Math.max(FLY_SPEED, speed * 0.9) : FLY_SPEED
      const scale = Math.min(limit, speed) / speed
      fly.vx *= scale
      fly.vy *= scale
    }
    if (fly.boost && speed <= FLY_SPEED) fly.boost = false
    if (solidAt(sim, fly.x + fly.vx, fly.y)) fly.vx = -fly.vx
    else fly.x += fly.vx
    if (solidAt(sim, fly.x, fly.y + fly.vy)) fly.vy = -fly.vy
    else fly.y += fly.vy
    fly.x = Math.min(cols - 0.5, Math.max(0.5, fly.x))
    fly.y = Math.min(rows - 0.5, Math.max(0.5, fly.y))

    const c = Math.floor(fly.x)
    const r = Math.floor(fly.y)
    if (sim.highest[c] === r + 1 && rng() < 0.02) {
      fly.rest = 60 + Math.floor(rng() * 90)
      fly.vx = 0
      fly.vy = 0
    }
  }
  return true
}

/** One 30 Hz simulation tick. */
export function stepSim(sim: GrowthSim) {
  sim.tick++
  let active = false
  if (sim.material === 'water') active = stepWater(sim)
  else if (sim.material === 'xp') active = stepOrbs(sim)
  else if (sim.material === 'flowers') active = stepFlowers(sim)
  else if (sim.material === 'current') active = stepCurrent(sim)
  else active = stepFlies(sim)
  if (active) sim.idle = 0
  else sim.idle++
}

/** Fireflies perch on seeded letter tops and stop blinking; everything else runs to its end state. */
export function settleSim(sim: GrowthSim, maxTicks = 6000) {
  if (sim.material === 'fireflies') {
    sim.still = true
    const columns = exposedColumns(sim)
    sim.flies.forEach((fly, i) => {
      const c = columns[i % Math.max(1, columns.length)]
      if (c === undefined) return
      fly.x = c + 0.5
      fly.y = sim.highest[c] - 0.5
      fly.rest = 1
    })
    sim.idle = SLEEP_AFTER
    return
  }
  if (sim.material === 'xp') {
    sim.still = true
    restOrbs(sim)
    sim.idle = SLEEP_AFTER
    return
  }
  if (sim.material === 'water') {
    sim.still = true
    for (let i = 0; i < 600; i++) stepSim(sim)
    sim.idle = SLEEP_AFTER
    return
  }
  for (let i = 0; i < maxTicks && !isAsleep(sim); i++) stepSim(sim)
}

export interface GrowthTheme {
  dark: boolean
  ink: [number, number, number]
  accent: [number, number, number]
}

const hex = (value: string): [number, number, number] => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
]

const GREENS_LIGHT = [hex('#5f8f4e'), hex('#7cab5f')]
const GREENS_DARK = [hex('#6fa35c'), hex('#93c276')]
const FLOWER_COLORS = [hex('#e76f51'), hex('#f4a8b8'), hex('#8fa8e0'), hex('#f2c84b')]
const CURRENT_LIGHT: [number, number, number] = [214, 120, 60]
const CURRENT_DARK: [number, number, number] = [238, 150, 84]
const CURRENT_HEAD: [number, number, number] = [255, 244, 224]
const FLY_LIGHT: [number, number, number] = [214, 150, 40]
const FLY_DARK: [number, number, number] = [255, 225, 120]

const pack = (r: number, g: number, b: number, a: number) =>
  (Math.round(a * 255) << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)

function paintAt(sim: GrowthSim, out: Uint32Array, col: number, row: number, value: number) {
  if (col < 0 || row < 0 || col >= sim.cols || row >= sim.rows) return
  const i = row * sim.cols + col
  if (sim.state[i] === SOLID) return
  out[i] = value
}

function paintFlowers(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  const { cols, pointer } = sim
  const greens = theme.dark ? GREENS_DARK : GREENS_LIGHT
  for (const stem of sim.stems) {
    if (stem.cells.length === 0 || stem.cells[0] < 0) continue
    let sway = 0
    if (pointer) {
      const top = stem.cells[stem.cells.length - 1]
      const dr = Math.floor(top / cols) - pointer.row
      const dc = (top % cols) - pointer.col
      if (dr * dr + dc * dc <= FLOWER_HOVER_RADIUS * FLOWER_HOVER_RADIUS) sway = dc >= 0 ? 1 : -1
    }
    const half = Math.floor(stem.cells.length / 2)
    stem.cells.forEach((cell, j) => {
      const g = greens[stem.tone]
      paintAt(sim, out, (cell % cols) + (j >= half ? sway : 0), Math.floor(cell / cols), pack(g[0], g[1], g[2], 1))
    })
    const flower = stem.flower
    if (!flower) continue
    flower.cells.forEach((cell, k) => {
      if (cell < 0) return
      if (!flower.bud && k > 0 && flower.missing === k - 1) return
      const tone = flower.bud ? stem.petalTone : k === 0 ? 3 : stem.petalTone
      const c = FLOWER_COLORS[tone]
      paintAt(sim, out, (cell % cols) + sway, Math.floor(cell / cols), pack(c[0], c[1], c[2], 1))
    })
  }
  for (const petal of sim.petals) {
    const c = FLOWER_COLORS[petal.tone % 3]
    paintAt(sim, out, Math.floor(petal.x), Math.floor(petal.y), pack(c[0], c[1], c[2], 1))
  }
}

function paintCurrent(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  const color = theme.dark ? CURRENT_DARK : CURRENT_LIGHT
  for (const runner of sim.runners) {
    if (runner.remaining <= 0) continue
    const loop = sim.loops[runner.loop]
    const len = loop.length
    for (let j = 0; j < RUNNER_TRAIL; j++) {
      const cell = loop[(((runner.pos - runner.dir * j) % len) + len) % len]
      const alpha = 1 - 0.9 * (j / (RUNNER_TRAIL - 1))
      const c = j === 0 && theme.dark ? CURRENT_HEAD : color
      out[cell] = pack(c[0], c[1], c[2], alpha)
    }
  }
}

function paintFlies(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  const c = theme.dark ? FLY_DARK : FLY_LIGHT
  for (const fly of sim.flies) {
    const blink = sim.still ? 1 : 0.15 + 0.85 * (0.5 + 0.5 * Math.sin((sim.tick / 30 / fly.period) * Math.PI * 2 + fly.phase))
    const core = 0.9 * blink
    const col = Math.floor(fly.x)
    const row = Math.floor(fly.y)
    paintAt(sim, out, col, row, pack(c[0], c[1], c[2], core))
    const halo = pack(c[0], c[1], c[2], core * 0.25)
    paintAt(sim, out, col - 1, row, halo)
    paintAt(sim, out, col + 1, row, halo)
    paintAt(sim, out, col, row - 1, halo)
    paintAt(sim, out, col, row + 1, halo)
  }
}

const WATER_DEEP = hex('#1f50cc')
const WATER_MID = hex('#2f6de2')
const WATER_BRIGHT = hex('#4f92f7')
const WATER_CREST = hex('#96ccff')
const ORB_A = hex('#9be83a')
const ORB_B = hex('#eaff4f')
const SPARK = hex('#f2d84b')

function paintWater(sim: GrowthSim, out: Uint32Array) {
  const { cols } = sim
  const step = sim.still ? 0 : Math.floor(sim.tick / 3)
  for (let i = 0; i < sim.water.length; i++) {
    const level = sim.water[i]
    if (level === 0) continue
    const r = Math.floor(i / cols)
    const c = i % cols
    let tone = WATER_MID
    let alpha = sim.waterFall[i] ? 0.88 : 0.56 + 0.045 * level
    if (sim.waterFall[i]) {
      const ty = (((r - step) % 4) + 4) % 4
      const tx = (((c + (r & 1)) % 4) + 4) % 4
      if (tx === 1 && ty === 0) {
        tone = WATER_CREST
        alpha = 0.94
      } else if ((tx === 1 && ty <= 2) || (tx === 3 && ty >= 2)) {
        tone = WATER_BRIGHT
      } else if (tx === 0) {
        tone = WATER_DEEP
      }
    } else {
      const tx = (((c + step) % 4) + 4) % 4
      const ty = (((r + (step >> 1)) % 4) + 4) % 4
      if (tx === 0 && ty === 0 && level >= 4) tone = WATER_CREST
      else if ((tx + ty) % 4 === 0) tone = WATER_BRIGHT
      else if (level >= 7 && (tx + ty) % 4 === 2) tone = WATER_DEEP
    }
    out[i] = pack(tone[0], tone[1], tone[2], Math.min(1, Math.max(0.12, alpha)))
  }
  sim.sources.forEach((source) => {
    const end = Math.min(sim.front, source.branch.length - 1)
    for (let i = sim.drain; i < end; i++) {
      const cell = source.branch[i]
      const r = Math.floor(cell / cols)
      const c = cell % cols
      const flow = (((i - step) % 4) + 4) % 4
      if (i < sim.trunkLen) {
        for (let dx = 0; dx < 3; dx++) {
          const pc = c + dx
          if (pc < 0 || pc >= cols) continue
          const target = r * cols + pc
          if (sim.state[target] === SOLID) continue
          const isCenter = dx === 1
          const tone =
            isCenter && flow === 0
              ? WATER_CREST
              : isCenter || flow === 1
                ? WATER_BRIGHT
                : dx === 2
                  ? WATER_DEEP
                  : WATER_MID
          out[target] = pack(tone[0], tone[1], tone[2], isCenter ? 0.96 : 0.86)
        }
      } else {
        const tone = flow === 0 ? WATER_CREST : flow <= 1 ? WATER_BRIGHT : WATER_MID
        if (sim.state[cell] !== SOLID) out[cell] = pack(tone[0], tone[1], tone[2], 0.9)
        if (i < sim.trunkLen + 4 && r > 0) {
          const above = (r - 1) * cols + c
          if (sim.state[above] !== SOLID && !sim.bucketBlock[above]) {
            out[above] = pack(WATER_BRIGHT[0], WATER_BRIGHT[1], WATER_BRIGHT[2], 0.65)
          }
        }
      }
    }
  })
  if (!sim.still) {
    for (const droplet of sim.droplets) {
      const tone = droplet.ttl > 8 ? WATER_CREST : WATER_BRIGHT
      paintAt(sim, out, Math.floor(droplet.x), Math.floor(droplet.y), pack(tone[0], tone[1], tone[2], Math.min(0.95, droplet.ttl / 10)))
    }
  }
}

function paintOrbs(sim: GrowthSim, out: Uint32Array) {
  for (const orb of sim.orbs) {
    if (orb.gone || sim.tick < orb.startAt) continue
    const swing = sim.still ? 0 : Math.sin((sim.tick / 30 / orb.period) * Math.PI * 2 + orb.phase)
    const y = orb.mode === 'rest' ? orb.restY + 0.4 * swing : orb.y
    const t = sim.still ? 0 : 0.5 + 0.5 * swing
    const r = ORB_A[0] + (ORB_B[0] - ORB_A[0]) * t
    const g = ORB_A[1] + (ORB_B[1] - ORB_A[1]) * t
    const b = ORB_A[2] + (ORB_B[2] - ORB_A[2]) * t
    const col = Math.floor(orb.x)
    const row = Math.floor(y)
    paintAt(sim, out, col, row, pack(r, g, b, 1))
    const halo = pack(r, g, b, 0.3)
    paintAt(sim, out, col - 1, row, halo)
    paintAt(sim, out, col + 1, row, halo)
    paintAt(sim, out, col, row - 1, halo)
    paintAt(sim, out, col, row + 1, halo)
  }
  for (const spark of sim.sparks) {
    paintAt(sim, out, Math.floor(spark.x), Math.floor(spark.y), pack(SPARK[0], SPARK[1], SPARK[2], spark.ttl / SPARK_TICKS))
  }
}

/** Writes one RGBA pixel per cell (little-endian packed) for `putImageData`. */
export function paintSim(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  out.fill(0)
  if (sim.material === 'water') paintWater(sim, out)
  else if (sim.material === 'xp') paintOrbs(sim, out)
  else if (sim.material === 'flowers') paintFlowers(sim, out, theme)
  else if (sim.material === 'current') paintCurrent(sim, out, theme)
  else paintFlies(sim, out, theme)
}

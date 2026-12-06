export type GrowthMaterial = 'flowers' | 'current' | 'sand' | 'fireflies'

export const CELL = 3
export const PAD_TOP = 36
export const PAD_BOTTOM = 12
export const PAD_SIDE = 18

export const EMPTY = 0
export const SOLID = 1
export const GRAIN = 2
export const STEM = 3
export const FLOWER = 4

const SAND_LIMIT = 90
const SAND_PER_TICK = 1
const SLEEP_AFTER = 40
const HOVER_RADIUS = 8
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
  /** Per-cell colour pick: sand lightness step, stem green, flower colour. */
  tone: Uint8Array
  /** Direction of a knocked-loose grain: -1, 0 or 1. */
  loose: Int8Array
  highest: Int16Array
  lowest: Int16Array
  baseline: number
  floorRow: number
  textTop: number
  textBottom: number
  rng: () => number
  tick: number
  idle: number
  pointer: { col: number; row: number } | null
  still: boolean
  // sand
  spawned: number
  pour: number[]
  floorOpen: boolean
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
  const tally = new Map<number, number>()
  for (let c = 0; c < cols; c++) if (lowest[c] >= 0) tally.set(lowest[c], (tally.get(lowest[c]) ?? 0) + 1)
  let baseline = Math.floor(textBottom)
  let best = 0
  for (const [row, n] of tally) {
    if (n > best || (n === best && row > baseline)) {
      best = n
      baseline = row
    }
  }

  const rng = mulberry32(seed)
  const sim: GrowthSim = {
    material,
    cols,
    rows,
    state,
    tone: new Uint8Array(cols * rows),
    loose: new Int8Array(cols * rows),
    highest,
    lowest,
    baseline,
    floorRow: Math.min(rows - 1, baseline + 1),
    textTop,
    textBottom,
    rng,
    tick: 0,
    idle: 0,
    pointer: null,
    still: false,
    spawned: 0,
    pour: [],
    floorOpen: false,
    stems: [],
    petals: [],
    loops: [],
    runners: [],
    flies: [],
  }

  if (material === 'sand') initSand(sim, solid)
  if (material === 'flowers') initFlowers(sim)
  if (material === 'current') initCurrent(sim)
  if (material === 'fireflies') initFlies(sim)
  return sim
}

function initSand(sim: GrowthSim, solid: Uint8Array) {
  const { cols, rows, highest, rng } = sim
  let first = cols
  let last = -1
  for (let c = 0; c < cols; c++) {
    if (highest[c] < 0) continue
    if (c < first) first = c
    last = c
  }
  const count = (c: number) => {
    let n = 0
    for (let r = 0; r < rows; r++) if (solid[r * cols + c]) n++
    return n
  }
  const inner: { c: number; n: number; k: number }[] = []
  for (let c = first + 2; c <= last - 2; c++) inner.push({ c, n: count(c), k: rng() })
  inner.sort((a, b) => a.n - b.n || a.k - b.k)
  for (const candidate of inner) {
    if (sim.pour.every((p) => Math.abs(p - candidate.c) >= 8)) sim.pour.push(candidate.c)
    if (sim.pour.length === 2) break
  }
  if (sim.pour.length === 0) sim.pour.push(Math.floor(cols / 2))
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
  if (sim.material === 'sand') sim.floorOpen = pointer !== null
  if (was && !pointer && sim.material === 'flowers') {
    for (const stem of sim.stems) {
      if (!stem.flower) continue
      stem.flower.dropped = false
      if (stem.flower.missing >= 0) stem.flower.regrowAt = sim.tick + REGROW_TICKS
    }
  }
  wake(sim)
}

function move(sim: GrowthSim, from: number, to: number) {
  sim.state[to] = GRAIN
  sim.tone[to] = sim.tone[from]
  sim.loose[to] = sim.loose[from]
  sim.state[from] = EMPTY
  sim.loose[from] = 0
}

function knock(sim: GrowthSim): number {
  const { pointer, cols, rows, state, loose } = sim
  if (!pointer) return 0
  let knocked = 0
  const r0 = Math.max(0, pointer.row - HOVER_RADIUS)
  const r1 = Math.min(rows - 1, pointer.row + HOVER_RADIUS)
  const c0 = Math.max(0, pointer.col - HOVER_RADIUS)
  const c1 = Math.min(cols - 1, pointer.col + HOVER_RADIUS)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * cols + c
      if (state[i] !== GRAIN || loose[i] !== 0) continue
      const dr = r - pointer.row
      const dc = c - pointer.col
      if (dr * dr + dc * dc > HOVER_RADIUS * HOVER_RADIUS) continue
      const dir = sim.rng() < 0.5 ? -1 : 1
      loose[i] = dir
      knocked++
      const nc = c + 2 * dir
      if (nc >= 0 && nc < cols && state[r * cols + nc] === EMPTY && state[r * cols + c + dir] === EMPTY) {
        move(sim, i, r * cols + nc)
      }
    }
  }
  return knocked
}

function fall(sim: GrowthSim): boolean {
  const { cols, rows, state, loose, rng } = sim
  let moved = false
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      if (state[i] !== GRAIN) continue
      if (r === rows - 1) {
        if (sim.floorOpen || sim.floorRow < rows - 1) {
          state[i] = EMPTY
          loose[i] = 0
          moved = true
        } else loose[i] = 0
        continue
      }
      if (r === sim.floorRow && !sim.floorOpen) {
        loose[i] = 0
        continue
      }
      const below = i + cols
      const dir = loose[i]
      if (state[below] === EMPTY) {
        move(sim, i, below)
        moved = true
        continue
      }
      const first = dir !== 0 ? dir : rng() < 0.5 ? -1 : 1
      let placed = false
      for (let k = 0; k < 2 && !placed; k++) {
        const d = k === 0 ? first : -first
        const nc = c + d
        if (nc >= 0 && nc < cols && state[below - c + nc] === EMPTY) {
          move(sim, i, below - c + nc)
          placed = true
          moved = true
        }
        if (dir !== 0) break
      }
      if (!placed && dir !== 0) {
        const nc = c + dir
        if (nc >= 0 && nc < cols && state[r * cols + nc] === EMPTY) {
          move(sim, i, r * cols + nc)
          moved = true
        } else loose[i] = 0
      }
    }
  }
  return moved
}

function stepSand(sim: GrowthSim): boolean {
  const { state, tone, rng } = sim
  let active = false
  const hovering = sim.pointer !== null
  if (hovering) {
    const knocked = knock(sim)
    if (knocked > 0) {
      sim.spawned = Math.max(0, sim.spawned - knocked)
      active = true
    }
  }
  if (!hovering && sim.spawned < SAND_LIMIT) {
    active = true
    for (let n = 0; n < SAND_PER_TICK; n++) {
      const c = sim.pour[sim.spawned % sim.pour.length]
      if (state[c] === EMPTY) {
        state[c] = GRAIN
        tone[c] = Math.floor(rng() * 17)
        sim.spawned++
      }
    }
  }
  return fall(sim) || active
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
  if (sim.material === 'sand') active = stepSand(sim)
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

const clamp255 = (v: number) => Math.min(255, Math.max(0, v))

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

/** Writes one RGBA pixel per cell (little-endian packed) for `putImageData`. */
export function paintSim(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  out.fill(0)
  if (sim.material === 'sand') {
    const { state, tone } = sim
    for (let i = 0; i < state.length; i++) {
      if (state[i] !== GRAIN) continue
      const k = 1 + ((tone[i] - 8) / 8) * 0.08
      out[i] = pack(
        clamp255(theme.accent[0] * k),
        clamp255(theme.accent[1] * k),
        clamp255(theme.accent[2] * k),
        1,
      )
    }
  } else if (sim.material === 'flowers') paintFlowers(sim, out, theme)
  else if (sim.material === 'current') paintCurrent(sim, out, theme)
  else paintFlies(sim, out, theme)
}

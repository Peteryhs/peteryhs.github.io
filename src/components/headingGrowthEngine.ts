export type GrowthMaterial = 'snow' | 'moss' | 'sand'

export const CELL = 3
export const PAD_TOP = 30
export const PAD_BOTTOM = 12
export const PAD_SIDE = 18

export const EMPTY = 0
export const SOLID = 1
export const GRAIN = 2
export const MOSS = 3
export const FLOWER = 4
export const VINE = 5

const SNOW_LIMIT = 420
const SNOW_STICK = 0.85
const SNOW_DEPTH = 3
const SAND_LIMIT = 170
const MOSS_LIMIT = 220
const MOSS_FLOWER_AT = 120
const TOP_WEIGHT = 3
const VINE_SHARE = 0.35
const MAX_FLOWERS = 5
const FLOWER_TRIES = 400
const SLEEP_AFTER = 40
const KNOCK_RADIUS = 8
const REBLOOM_TICKS = 45

interface Flower {
  col: number
  row: number
  tone: number
  closed: boolean
  reopenAt: number
}

export interface GrowthSim {
  material: GrowthMaterial
  cols: number
  rows: number
  state: Uint8Array
  /** Per-cell colour pick: moss green, flower head, or sand lightness step. */
  tone: Uint8Array
  /** Direction of a knocked-loose grain: -1, 0 or 1. */
  loose: Int8Array
  highest: Int16Array
  lowest: Int16Array
  vineMax: Uint8Array
  spawnCols: number[]
  baseline: number
  floorRow: number
  textTop: number
  textBottom: number
  rng: () => number
  tick: number
  idle: number
  spawned: number
  pour: number[]
  mossCount: number
  growthDone: boolean
  flowers: Flower[]
  flowerTries: number
  pointer: { col: number; row: number } | null
  floorOpen: boolean
  lastWasVine: boolean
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
  const vineMax = new Uint8Array(cols)
  for (let c = 0; c < cols; c++) {
    if (lowest[c] >= 0 && rng() < VINE_SHARE) vineMax[c] = 1 + Math.floor(rng() * 5)
  }
  const spawnCols: number[] = []
  for (let c = 0; c < cols; c++) {
    if (highest[c] >= 0 || (c > 0 && highest[c - 1] >= 0) || (c < cols - 1 && highest[c + 1] >= 0)) {
      spawnCols.push(c)
    }
  }
  const pour: number[] = []
  if (material === 'sand') {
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
      if (pour.every((p) => Math.abs(p - candidate.c) >= 8)) pour.push(candidate.c)
      if (pour.length === 2) break
    }
    if (pour.length === 0) pour.push(Math.floor(cols / 2))
  }
  return {
    material,
    cols,
    rows,
    state,
    tone: new Uint8Array(cols * rows),
    loose: new Int8Array(cols * rows),
    highest,
    lowest,
    vineMax,
    spawnCols,
    baseline,
    floorRow: Math.min(rows - 1, baseline + 1),
    textTop,
    textBottom,
    rng,
    tick: 0,
    idle: 0,
    spawned: 0,
    pour,
    mossCount: 0,
    growthDone: false,
    flowers: [],
    flowerTries: 0,
    pointer: null,
    floorOpen: false,
    lastWasVine: false,
  }
}

export function isAsleep(sim: GrowthSim): boolean {
  return sim.idle >= SLEEP_AFTER
}

export function wake(sim: GrowthSim) {
  sim.idle = 0
}

export function setPointer(sim: GrowthSim, pointer: { col: number; row: number } | null) {
  const was = sim.pointer
  sim.pointer = pointer
  if (sim.material === 'sand') sim.floorOpen = pointer !== null
  if (was && !pointer && sim.material === 'moss') {
    for (const flower of sim.flowers) {
      if (flower.closed) flower.reopenAt = sim.tick + REBLOOM_TICKS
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
  const r0 = Math.max(0, pointer.row - KNOCK_RADIUS)
  const r1 = Math.min(rows - 1, pointer.row + KNOCK_RADIUS)
  const c0 = Math.max(0, pointer.col - KNOCK_RADIUS)
  const c1 = Math.min(cols - 1, pointer.col + KNOCK_RADIUS)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * cols + c
      if (state[i] !== GRAIN || loose[i] !== 0) continue
      const dr = r - pointer.row
      const dc = c - pointer.col
      if (dr * dr + dc * dc > KNOCK_RADIUS * KNOCK_RADIUS) continue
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
  const { cols, rows, state, loose, rng, material } = sim
  let moved = false
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c
      if (state[i] !== GRAIN) continue
      if (r === rows - 1) {
        if (material === 'snow' || sim.floorOpen || sim.floorRow < rows - 1) {
          state[i] = EMPTY
          loose[i] = 0
          moved = true
        } else loose[i] = 0
        continue
      }
      if (material === 'sand' && r === sim.floorRow && !sim.floorOpen) {
        loose[i] = 0
        continue
      }
      const below = i + cols
      const dir = loose[i]
      if (state[below] === EMPTY) {
        let dest = below
        if (material === 'snow' && dir === 0 && rng() < 0.08) {
          const nc = c + (rng() < 0.5 ? -1 : 1)
          if (nc >= 0 && nc < cols && state[below - c + nc] === EMPTY) dest = below - c + nc
        }
        move(sim, i, dest)
        moved = true
        continue
      }
      if (material === 'snow' && dir === 0) {
        let depth = 0
        let j = below
        while (j < state.length && state[j] === GRAIN) {
          depth++
          j += cols
        }
        const full = depth >= SNOW_DEPTH && j < state.length && state[j] === SOLID
        if (!full && rng() < SNOW_STICK) continue
        if (full) {
          const nc = c + (rng() < 0.5 ? -1 : 1)
          if (nc >= 0 && nc < cols && state[below - c + nc] === EMPTY) move(sim, i, below - c + nc)
          else state[i] = EMPTY
          moved = true
          continue
        }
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

function stepGrains(sim: GrowthSim): boolean {
  const { cols, state, tone, rng } = sim
  let active = false
  const hovering = sim.pointer !== null
  if (hovering) {
    const knocked = knock(sim)
    if (knocked > 0) {
      sim.spawned = Math.max(0, sim.spawned - knocked)
      active = true
    }
  }

  const limit = sim.material === 'snow' ? SNOW_LIMIT : SAND_LIMIT
  if (!hovering && sim.spawned < limit) {
    active = true
    if (sim.material === 'snow') {
      const c = sim.spawnCols[Math.floor(rng() * sim.spawnCols.length)]
      if (c !== undefined && state[c] === EMPTY) {
        state[c] = GRAIN
        tone[c] = Math.floor(rng() * 17)
        sim.spawned++
      }
    } else {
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

/** Picks uniformly among eligible top cells (weight 3) and vine cells (weight 1). */
function pickMoss(sim: GrowthSim): number {
  let total = 0
  for (let c = 0; c < sim.cols; c++) {
    if (topCell(sim, c) >= 0) total += TOP_WEIGHT
    if (vineCell(sim, c) >= 0) total += 1
  }
  if (total === 0) return -1
  let pick = sim.rng() * total
  for (let c = 0; c < sim.cols; c++) {
    const top = topCell(sim, c)
    if (top >= 0) {
      pick -= TOP_WEIGHT
      if (pick <= 0) {
        sim.lastWasVine = false
        return top
      }
    }
    const vine = vineCell(sim, c)
    if (vine >= 0) {
      pick -= 1
      if (pick <= 0) {
        sim.lastWasVine = true
        return vine
      }
    }
  }
  return -1
}

/** The next cell a column's exposed top can take (at most two stacked above the letter). */
function topCell(sim: GrowthSim, c: number): number {
  const t = sim.highest[c]
  if (t < 1) return -1
  const { cols, state } = sim
  const first = (t - 1) * cols + c
  if (state[first] === EMPTY) return first
  if (state[first] === MOSS && t >= 2 && state[first - cols] === EMPTY) return first - cols
  return -1
}

/** The next cell of a vine hanging below the lowest letter cell of a column. */
function vineCell(sim: GrowthSim, c: number): number {
  const l = sim.lowest[c]
  const max = sim.vineMax[c]
  if (l < 0 || max === 0) return -1
  const { cols, rows, state } = sim
  for (let k = 1; k <= max; k++) {
    const r = l + k
    if (r >= rows) return -1
    const i = r * cols + c
    if (state[i] === EMPTY) return i
    if (state[i] !== VINE) return -1
  }
  return -1
}

function stepMoss(sim: GrowthSim): boolean {
  const { cols, state, rng } = sim
  let changed = false

  if (!sim.growthDone && rng() < 0.5) {
    if (sim.mossCount >= MOSS_LIMIT) sim.growthDone = true
    else {
      const i = pickMoss(sim)
      if (i < 0) sim.growthDone = true
      else {
        state[i] = sim.lastWasVine ? VINE : MOSS
        sim.tone[i] = rng() < 0.5 ? 0 : 1
        sim.mossCount++
        if (sim.mossCount >= MOSS_LIMIT) sim.growthDone = true
        changed = true
      }
    }
  }

  if (
    sim.mossCount > MOSS_FLOWER_AT &&
    sim.flowers.length < MAX_FLOWERS &&
    sim.flowerTries < FLOWER_TRIES &&
    rng() < 0.2
  ) {
    sim.flowerTries++
    const i = Math.floor(rng() * state.length)
    const r = Math.floor(i / cols)
    const c = i % cols
    if (
      state[i] === MOSS &&
      r >= 1 &&
      state[i - cols] === EMPTY &&
      sim.flowers.every((f) => Math.abs(f.col - c) > 5)
    ) {
      const tone = Math.floor(rng() * 3)
      state[i - cols] = FLOWER
      sim.tone[i - cols] = tone
      sim.flowers.push({ col: c, row: r - 1, tone, closed: false, reopenAt: 0 })
      changed = true
    }
  }

  const pointer = sim.pointer
  for (const flower of sim.flowers) {
    const head = flower.row * cols + flower.col
    if (pointer && !flower.closed) {
      const dr = flower.row - pointer.row
      const dc = flower.col - pointer.col
      if (dr * dr + dc * dc <= KNOCK_RADIUS * KNOCK_RADIUS) {
        flower.closed = true
        flower.reopenAt = Number.POSITIVE_INFINITY
        state[head] = EMPTY
        changed = true
      }
    } else if (flower.closed && !pointer && sim.tick >= flower.reopenAt) {
      flower.closed = false
      if (state[head] === EMPTY) state[head] = FLOWER
      changed = true
    }
  }

  const pending =
    !sim.growthDone ||
    (sim.mossCount > MOSS_FLOWER_AT && sim.flowers.length < MAX_FLOWERS && sim.flowerTries < FLOWER_TRIES) ||
    sim.flowers.some((f) => f.closed)
  return changed || pending
}

/** One 30 Hz simulation tick. */
export function stepSim(sim: GrowthSim) {
  sim.tick++
  const active = sim.material === 'moss' ? stepMoss(sim) : stepGrains(sim)
  if (active) sim.idle = 0
  else sim.idle++
}

export function settleSim(sim: GrowthSim, maxTicks = 6000) {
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

const MOSS_LIGHT = [hex('#5f8f4e'), hex('#7cab5f')]
const MOSS_DARK = [hex('#6fa35c'), hex('#93c276')]
const FLOWERS = [hex('#f2c84b'), hex('#e76f51'), hex('#f4f1de')]

const pack = (r: number, g: number, b: number, a: number) =>
  (Math.round(a * 255) << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)

const clamp255 = (v: number) => Math.min(255, Math.max(0, v))

/** Writes one RGBA pixel per cell (little-endian packed) for `putImageData`. */
export function paintSim(sim: GrowthSim, out: Uint32Array, theme: GrowthTheme) {
  const { state, tone } = sim
  const moss = theme.dark ? MOSS_DARK : MOSS_LIGHT
  for (let i = 0; i < state.length; i++) {
    const s = state[i]
    if (s === EMPTY || s === SOLID) {
      out[i] = 0
    } else if (s === GRAIN) {
      if (sim.material === 'snow') {
        const jitter = ((tone[i] - 8) / 8) * 0.08
        out[i] = theme.dark
          ? pack(242, 238, 232, Math.min(1, 0.85 + jitter))
          : pack(theme.ink[0], theme.ink[1], theme.ink[2], 0.34 + jitter)
      } else {
        const k = 1 + ((tone[i] - 8) / 8) * 0.08
        out[i] = pack(
          clamp255(theme.accent[0] * k),
          clamp255(theme.accent[1] * k),
          clamp255(theme.accent[2] * k),
          1,
        )
      }
    } else if (s === MOSS || s === VINE) {
      const c = moss[tone[i] & 1]
      out[i] = pack(c[0], c[1], c[2], 1)
    } else {
      const c = FLOWERS[tone[i] % FLOWERS.length]
      out[i] = pack(c[0], c[1], c[2], 1)
    }
  }
}

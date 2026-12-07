import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EMPTY,
  FLOWER,
  SOLID,
  STEM,
  BUCKET_COLS,
  BUCKET_ROWS,
  bucketPose,
  createSim,
  isAsleep,
  setPointer,
  settleSim,
  startLap,
  stepSim,
  traceOutlines,
} from '../src/components/headingGrowthEngine.ts'

const COLS = 80
const ROWS = 40

function letters() {
  // A 30-cell wide, 4-cell tall ledge, plus a hollow block (a counter) to the right.
  const solid = new Uint8Array(COLS * ROWS)
  for (let r = 22; r < 26; r++) for (let c = 15; c < 45; c++) solid[r * COLS + c] = 1
  for (let r = 16; r < 28; r++) {
    for (let c = 50; c < 66; c++) {
      const inside = r >= 19 && r < 25 && c >= 54 && c < 62
      if (!inside) solid[r * COLS + c] = 1
    }
  }
  return solid
}

const count = (sim, value) => sim.state.reduce((n, s) => n + (s === value ? 1 : 0), 0)
const make = (material, seed = 3) => createSim(material, COLS, ROWS, letters(), 14, 30, seed)

test('flowers grow only from exposed letter tops and stay out of the letters', () => {
  const sim = make('flowers')
  settleSim(sim)
  assert.ok(isAsleep(sim))
  const grown = sim.stems.filter((s) => !s.grass && s.cells.length > 0)
  assert.ok(grown.length > 5 && grown.length <= 22)
  assert.ok(sim.stems.filter((s) => s.grass && s.cells.length > 0).length <= 30)
  const firstCols = grown.map((s) => s.cells[0] % COLS).sort((a, b) => a - b)
  for (let i = 1; i < firstCols.length; i++) assert.ok(firstCols[i] - firstCols[i - 1] >= 3)
  for (const stem of grown) {
    const first = stem.cells[0]
    const c = first % COLS
    assert.equal(Math.floor(first / COLS) + 1, sim.highest[c], 'stem starts on the column top')
    assert.ok(stem.cells.length <= 6)
    for (const cell of stem.cells) assert.equal(sim.state[cell], STEM)
  }
  assert.equal(count(sim, SOLID), count(createSim('current', COLS, ROWS, letters(), 14, 30), SOLID))
  assert.ok(count(sim, FLOWER) > 0)
})

test('tall stems carry a plus-shaped flower and short ones a bud', () => {
  const sim = make('flowers', 8)
  settleSim(sim)
  for (const stem of sim.stems) {
    if (!stem.flower) continue
    assert.equal(stem.flower.bud, stem.cells.length < 4)
    assert.equal(stem.flower.cells.length, stem.flower.bud ? 1 : 5)
  }
})

test('hovering drops one petal per flower and it regrows after the pointer leaves', () => {
  const sim = make('flowers', 8)
  settleSim(sim)
  const target = sim.stems.find((s) => s.flower && !s.flower.bud)
  if (!target) return
  const centre = target.flower.cells[0]
  setPointer(sim, { col: centre % COLS, row: Math.floor(centre / COLS) })
  for (let i = 0; i < 5; i++) stepSim(sim)
  assert.ok(target.flower.missing >= 0)
  const missingCell = target.flower.cells[target.flower.missing + 1]
  assert.equal(sim.state[missingCell], EMPTY)
  assert.ok(sim.petals.length >= 1)
  const petalsBefore = sim.petals.length
  for (let i = 0; i < 20; i++) stepSim(sim)
  assert.equal(sim.petals.length, petalsBefore, 'one petal per flower per hover')
  setPointer(sim, null)
  settleSim(sim)
  assert.equal(target.flower.missing, -1)
  assert.equal(sim.petals.length, 0)
  assert.equal(sim.state[missingCell], FLOWER)
})

test('outlines trace one closed loop per letter outline and counter', () => {
  const solid = letters()
  const state = solid.map((v) => (v ? SOLID : EMPTY))
  const loops = traceOutlines(state, COLS, ROWS)
  assert.equal(loops.length, 3)
  for (const loop of loops) {
    assert.ok(loop.length >= 20)
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i]
      const b = loop[(i + 1) % loop.length]
      assert.equal(state[a], EMPTY)
      assert.ok(Math.abs((a % COLS) - (b % COLS)) <= 1 && Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS)) <= 1)
    }
  }
})

test('runners do two laps, park, and run again when asked', () => {
  const sim = make('current')
  assert.equal(sim.runners.length, 3)
  settleSim(sim)
  assert.ok(isAsleep(sim))
  for (const runner of sim.runners) assert.ok(runner.remaining <= 0)
  startLap(sim, 0, 1)
  assert.ok(!isAsleep(sim))
  const pos = sim.runners[0].pos
  stepSim(sim)
  assert.notEqual(sim.runners[0].pos, pos)
  setPointer(sim, { col: 20, row: 20 })
  stepSim(sim)
  for (const runner of sim.runners) assert.ok(runner.remaining > 0)
})

test('fireflies keep to open cells at a gentle speed and perch on letter tops when settled', () => {
  const sim = make('fireflies', 5)
  assert.equal(sim.flies.length, 7)
  for (let i = 0; i < 600; i++) {
    stepSim(sim)
    for (const fly of sim.flies) {
      assert.notEqual(sim.state[Math.floor(fly.y) * COLS + Math.floor(fly.x)], SOLID)
      assert.ok(Math.hypot(fly.vx, fly.vy) <= 0.351)
    }
  }
  assert.ok(!isAsleep(sim))
  settleSim(sim)
  for (const fly of sim.flies) {
    const c = Math.floor(fly.x)
    assert.equal(Math.floor(fly.y) + 1, sim.highest[c])
  }
})

const WATER_ROWS = 64
const WATER_SHIFT = 24

/** A letter-spaced word shifted down so the bucket and its splash have room above it. */
function waterLetters() {
  const solid = new Uint8Array(COLS * WATER_ROWS)
  const blocks = [
    [22, 28, 41, 49],
    [33, 39, 42, 49],
    [43, 49, 42, 49],
    [52, 57, 41, 49],
  ]
  for (const [c0, c1, r0, r1] of blocks) {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) solid[r * COLS + c] = 1
  }
  return solid
}

const makeWater = (seed = 5) => createSim('water', COLS, WATER_ROWS, waterLetters(), 38, 54, seed)

const neighbours = (a, b) => Math.abs(a - b) === COLS || (Math.abs(a - b) === 1 && Math.floor(a / COLS) === Math.floor(b / COLS))

test('one bucket sits in bounds above the word and overlaps no letter cell', () => {
  const sim = makeWater()
  assert.ok(sim.bucket)
  assert.equal(sim.sources.length, 3)
  const { col0, row0 } = sim.bucket
  assert.ok(col0 >= 0 && col0 + BUCKET_COLS <= COLS && row0 >= 0 && row0 + BUCKET_ROWS <= WATER_ROWS)
  for (let r = row0; r < row0 + BUCKET_ROWS; r++) {
    for (let c = col0; c < col0 + BUCKET_COLS; c++) assert.notEqual(sim.state[r * COLS + c], SOLID)
  }
})

test('the manifold is one contiguous path from the bucket mouth to every source, clear of the letters', () => {
  const sim = makeWater()
  const { col0, row0 } = sim.bucket
  const mouth = (row0 + BUCKET_ROWS) * COLS + col0
  for (const source of sim.sources) {
    assert.equal(source.branch[0], mouth)
    assert.equal(source.branch[source.branch.length - 1], source.idx)
    for (let i = 0; i < source.branch.length; i++) {
      assert.notEqual(sim.state[source.branch[i]], SOLID)
      if (i > 0) assert.ok(neighbours(source.branch[i - 1], source.branch[i]), 'cells touch edge to edge')
    }
    for (let i = 0; i < sim.trunkLen; i++) assert.equal(source.branch[i], sim.sources[0].branch[i])
  }
  const cols = sim.sources.map((source) => source.idx % COLS).sort((x, y) => x - y)
  assert.ok(cols[1] - cols[0] >= 8 && cols[2] - cols[1] >= 8)
  const impactRow = Math.floor(sim.sources[0].branch[sim.trunkLen - 1] / COLS)
  assert.equal(impactRow, Math.floor(sim.sources[0].idx / COLS) - 1)
  const outer = sim.sources.slice(1)
  for (const source of outer) {
    const arc = source.branch.slice(sim.trunkLen)
    assert.ok(arc.some((cell) => Math.floor(cell / COLS) < impactRow))
  }
})

test('the middle source places first, the outer ones a beat later', () => {
  const sim = makeWater()
  for (let i = 0; i < 400 && !sim.sources.every((source) => source.placed); i++) stepSim(sim)
  assert.ok(sim.sources.every((source) => source.placed))
  const [middle, ...rest] = sim.sources
  const centre = sim.sources.map((source) => source.idx % COLS).sort((x, y) => x - y)[1]
  assert.equal(middle.idx % COLS, centre)
  for (const source of rest) assert.ok(source.placedAt >= middle.placedAt)
  assert.equal(bucketPose(sim), 'tipped')
})

test('water falls off the letters, pools under them and drips off the ends', () => {
  const sim = makeWater()
  assert.equal(sim.floorRow, 51)
  settleSim(sim)
  let below = 0
  for (let i = 0; i < sim.water.length; i++) {
    if (!sim.water[i]) continue
    assert.notEqual(sim.state[i], SOLID)
    assert.equal(sim.bucketBlock[i], 0, 'water never enters the bucket or the manifold')
    assert.ok(sim.water[i] >= 1 && sim.water[i] <= 8)
    if (Math.floor(i / COLS) >= sim.floorRow) below++
  }
  assert.ok(below > 0, 'water drips off the ends below the floor row')
  for (let r = sim.floorRow; r < WATER_ROWS; r++) {
    for (let c = sim.floorFrom; c <= sim.floorTo; c++) assert.equal(sim.water[r * COLS + c], 0, 'no water at or below the floor within the text span')
  }
  let pool = 0
  for (let c = 0; c < COLS; c++) if (sim.water[(sim.floorRow - 1) * COLS + c]) pool++
  assert.ok(pool > 0, 'water pools on the row above the floor')
})

test('scooping the bucket drains the manifold, dries every source, and it pours again when put back', () => {
  const sim = makeWater()
  settleSim(sim)
  assert.equal(bucketPose(sim), 'tipped')
  const { col0, row0 } = sim.bucket
  setPointer(sim, { col: col0 + 5, row: row0 + 5 })
  stepSim(sim)
  assert.equal(bucketPose(sim), 'full')
  for (let i = 0; i < 400; i++) stepSim(sim)
  assert.ok(sim.sources.every((source) => !source.placed))
  assert.ok(sim.drain >= Math.max(...sim.sources.map((source) => source.branch.length)))
  for (const source of sim.sources) assert.equal(sim.water[source.idx], 0)
  setPointer(sim, null)
  for (let i = 0; i < 400; i++) stepSim(sim)
  assert.equal(bucketPose(sim), 'tipped')
  assert.ok(sim.sources.every((source) => source.placed))
})

test('a pointer over a source no longer dries it, only the bucket scoops', () => {
  const sim = makeWater()
  settleSim(sim)
  const source = sim.sources[0]
  setPointer(sim, { col: (source.idx % COLS) + 2, row: Math.floor(source.idx / COLS) + 8 })
  for (let i = 0; i < 60; i++) stepSim(sim)
  assert.equal(bucketPose(sim), 'tipped')
  assert.ok(sim.sources.every((s) => s.placed))
})

test('water only spreads one level lower and leaves the grid at the bottom', () => {
  const sim = makeWater()
  settleSim(sim)
  for (let c = 0; c < COLS; c++) assert.equal(sim.water[(WATER_ROWS - 1) * COLS + c], 0)
  for (let r = 0; r < WATER_ROWS; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      const a = sim.water[r * COLS + c]
      const b = sim.water[r * COLS + c + 1]
      if (a && b && !sim.waterFall[r * COLS + c] && !sim.waterFall[r * COLS + c + 1]) assert.ok(Math.abs(a - b) <= 1)
    }
  }
})

test('xp orbs drop onto the letters, can be collected, and a new set drops after the last', () => {
  const sim = make('xp', 6)
  let completed = 0
  sim.onComplete = () => completed++
  assert.equal(sim.orbs.length, 9)
  for (let i = 0; i < 400; i++) stepSim(sim)
  for (const orb of sim.orbs) {
    assert.equal(orb.mode, 'rest')
    assert.equal(sim.state[Math.floor(orb.restY + 1) * COLS + Math.floor(orb.x)], SOLID)
  }
  for (const orb of [...sim.orbs]) {
    setPointer(sim, { col: Math.floor(orb.x), row: Math.floor(orb.restY) })
    stepSim(sim)
  }
  assert.equal(sim.collected, 9)
  assert.ok(sim.sparks.length > 0)
  assert.equal(completed, 1)
  setPointer(sim, null)
  for (let i = 0; i < 100; i++) stepSim(sim)
  assert.equal(sim.orbs.length, 9)
  assert.ok(sim.orbs.every((o) => !o.gone))
  assert.equal(completed, 1)
})

test('xp orbs chase a nearby pointer without entering the letters', () => {
  const sim = make('xp', 6)
  for (let i = 0; i < 400; i++) stepSim(sim)
  setPointer(sim, { col: 30, row: 10 })
  for (let i = 0; i < 120; i++) {
    stepSim(sim)
    for (const orb of sim.orbs) {
      if (orb.gone) continue
      assert.notEqual(sim.state[Math.floor(orb.y) * COLS + Math.floor(orb.x)], SOLID)
      assert.ok(Math.hypot(orb.vx, orb.vy) <= 1.401)
    }
  }
})

test('the simulation is deterministic for a seed', () => {
  for (const material of ['flowers', 'current', 'water', 'fireflies', 'xp']) {
    const a = material === 'water' ? makeWater(4) : make(material, 4)
    const b = material === 'water' ? makeWater(4) : make(material, 4)
    for (let i = 0; i < 400; i++) {
      stepSim(a)
      stepSim(b)
    }
    assert.deepEqual(a.state, b.state)
    assert.deepEqual(a.flies, b.flies)
    assert.deepEqual(a.runners, b.runners)
    assert.deepEqual(a.water, b.water)
    assert.deepEqual(a.orbs, b.orbs)
  }
})

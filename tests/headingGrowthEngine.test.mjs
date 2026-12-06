import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EMPTY,
  FLOWER,
  GRAIN,
  MOSS,
  SOLID,
  VINE,
  createSim,
  isAsleep,
  settleSim,
  setPointer,
  stepSim,
} from '../src/components/headingGrowthEngine.ts'

const COLS = 70
const ROWS = 34

function letters() {
  // A 30-cell wide, 4-cell tall ledge, plus a hollow block (a counter) to the right.
  const solid = new Uint8Array(COLS * ROWS)
  for (let r = 14; r < 18; r++) for (let c = 12 + 3; c < 45; c++) solid[r * COLS + c] = 1
  for (let r = 10; r < 18; r++) {
    for (let c = 50; c < 60; c++) {
      const inside = r >= 12 && r < 16 && c >= 52 && c < 58
      if (!inside) solid[r * COLS + c] = 1
    }
  }
  return solid
}

const count = (sim, value) => sim.state.reduce((n, s) => n + (s === value ? 1 : 0), 0)

test('snow rests on the letters, never deeper than three flakes', () => {
  const sim = createSim('snow', COLS, ROWS, letters(), 10, 22, 3)
  settleSim(sim)
  assert.ok(isAsleep(sim))
  assert.ok(count(sim, GRAIN) > 30)
  for (let c = 0; c < COLS; c++) assert.notEqual(sim.state[(ROWS - 1) * COLS + c], GRAIN)
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS - 1; r++) {
      if (sim.state[r * COLS + c] !== SOLID || sim.state[(r - 1) * COLS + c] !== GRAIN) continue
      let depth = 0
      for (let k = r - 1; k >= 0 && sim.state[k * COLS + c] === GRAIN; k--) depth++
      assert.ok(depth <= 3, `column ${c} stack is ${depth}`)
    }
  }
  for (let i = 0; i < sim.state.length; i++) {
    if (sim.state[i] === GRAIN) assert.notEqual(sim.state[i + COLS], EMPTY, 'resting flake is supported')
  }
})

test('snow only falls in columns that hold letters', () => {
  const sim = createSim('snow', COLS, ROWS, letters(), 10, 22, 3)
  for (const c of sim.spawnCols) assert.ok(c >= 14 && c <= 60)
})

test('sand rests on the baseline floor and the floor opens while hovered', () => {
  const sim = createSim('sand', COLS, ROWS, letters(), 10, 22, 5)
  assert.equal(sim.baseline, 17)
  assert.equal(sim.floorRow, 18)
  settleSim(sim)
  assert.equal(count(sim, GRAIN), 170)
  for (let i = 0; i < sim.state.length; i++) {
    if (sim.state[i] !== GRAIN) continue
    assert.ok(Math.floor(i / COLS) <= sim.floorRow)
    if (Math.floor(i / COLS) < sim.floorRow) assert.notEqual(sim.state[i + COLS], EMPTY, 'resting grain is supported')
  }
  setPointer(sim, { col: 20, row: 18 })
  for (let i = 0; i < 200; i++) stepSim(sim)
  assert.ok(count(sim, GRAIN) < 170)
  setPointer(sim, null)
  settleSim(sim)
  assert.ok(isAsleep(sim))
})

test('moss only crowns exposed letter tops or hangs from letter feet', () => {
  const sim = createSim('moss', COLS, ROWS, letters(), 10, 22, 9)
  settleSim(sim)
  assert.ok(isAsleep(sim))
  const moss = count(sim, MOSS) + count(sim, VINE)
  assert.ok(moss > 0 && moss <= 220)
  assert.ok(sim.flowers.length <= 5)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const s = sim.state[r * COLS + c]
      if (s === MOSS) {
        assert.ok(sim.highest[c] >= 0 && r < sim.highest[c] && r >= sim.highest[c] - 2, `top moss at ${r},${c}`)
        for (let k = 0; k < r; k++) assert.notEqual(sim.state[k * COLS + c], SOLID)
      } else if (s === VINE) {
        assert.ok(sim.lowest[c] >= 0 && r > sim.lowest[c] && r <= sim.lowest[c] + sim.vineMax[c], `vine at ${r},${c}`)
      } else if (s === FLOWER) {
        assert.equal(sim.state[(r + 1) * COLS + c], MOSS)
      }
    }
  }
  for (let r = 12; r < 16; r++) for (let c = 52; c < 58; c++) assert.equal(sim.state[r * COLS + c], EMPTY)
})

test('hovering closes flowers and they bloom again after the pointer leaves', () => {
  const sim = createSim('moss', COLS, ROWS, letters(), 10, 22, 9)
  settleSim(sim)
  if (sim.flowers.length === 0) return
  const flower = sim.flowers[0]
  setPointer(sim, { col: flower.col, row: flower.row })
  stepSim(sim)
  assert.equal(sim.state[flower.row * COLS + flower.col], EMPTY)
  setPointer(sim, null)
  for (let i = 0; i < 60; i++) stepSim(sim)
  assert.equal(sim.state[flower.row * COLS + flower.col], FLOWER)
})

test('the simulation is deterministic for a seed', () => {
  for (const material of ['snow', 'sand', 'moss']) {
    const a = createSim(material, COLS, ROWS, letters(), 10, 22, 4)
    const b = createSim(material, COLS, ROWS, letters(), 10, 22, 4)
    settleSim(a)
    settleSim(b)
    assert.deepEqual(a.state, b.state)
  }
})

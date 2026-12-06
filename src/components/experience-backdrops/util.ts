export function mulberry32(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const rgba = (c: readonly number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export const smoothstep = (t: number) => t * t * (3 - 2 * t)

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)

/** 2D value noise in 0..1 with smoothstep interpolation. */
export function createNoise(seed: number): (x: number, y: number) => number {
  const rng = mulberry32(seed)
  const size = 256
  const table = new Float32Array(size * size)
  for (let i = 0; i < table.length; i++) table[i] = rng()
  const at = (ix: number, iy: number) => table[((iy & 255) << 8) | (ix & 255)]
  return (x, y) => {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const fx = smoothstep(x - ix)
    const fy = smoothstep(y - iy)
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx
    const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx
    return top + (bottom - top) * fy
  }
}

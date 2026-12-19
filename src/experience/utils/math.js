export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** Frame-rate independent exponential approach. */
export const damp = (current, target, lambda, dt) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt))

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

/** Small seeded generator (mulberry32): the arrangement is identical on every visit. */
export function createRandom(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    /** Symmetric jitter in [-amount, amount]. */
    jitter: (amount) => (next() * 2 - 1) * amount,
    pick: (list) => list[Math.floor(next() * list.length)],
  }
}

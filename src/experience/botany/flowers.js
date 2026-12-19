import { GOLDEN_ANGLE, createRandom, lerp, smoothstep } from '../utils/math.js'
import { cupPetal, throatShade } from './petal.js'
import { bakeSheets } from './surface.js'

/** All flower heads are normalised to a radius of about 1 when fully open. */

/** Garden rose: a tight spiral heart that loosens into broad, rolled-back petals. */
export function createRose({ seed = 1, petals = 34, openness = 1 } = {}) {
  const rnd = createRandom(seed)
  const sheets = []
  for (let i = 0; i < petals; i++) {
    const s = i / (petals - 1)
    const outer = smoothstep(0.45, 1, s)
    sheets.push({
      angle: i * GOLDEN_ANGLE + rnd.jitter(0.16),
      phase: 1 - s,
      tone: lerp(0.0, 0.95, s) + rnd.jitter(0.09),
      ao: throatShade(lerp(0.62, 0.5, s), lerp(0.98, 0.8, s)),
      nu: 12,
      nv: 10,
      shape: cupPetal({
        cup: 0.024 + 0.345 * s ** 1.08,
        height: lerp(0.5, 0.45, s ** 1.3) + rnd.jitter(0.014),
        width: lerp(0.085, 0.4, s ** 0.78),
        flare: (0.004 + 0.2 * outer ** 1.4) * openness + rnd.jitter(0.014 * s),
        droop: 0.2 * outer ** 1.5 * openness,
        wrap: lerp(1, 1.16, s),
        lip: 0.075 * smoothstep(0.55, 1, s),
        spiral: lerp(0.012, 0.02, s),
        round: lerp(0.3, 0.2, s),
        taper: lerp(0.3, 0.2, s),
        cusp: 0.02 * smoothstep(0.4, 1, s),
        ruffle: 0.011 * s,
        ruffles: 4,
        seed: rnd.range(0, 6),
        budHeight: 0.92,
      }),
    })
  }
  return bakeSheets(sheets, { scale: 1 / 0.6 })
}

/** Peony: broad guard petals holding a dense, ruffled heart. */
export function createPeony({ seed = 1, fullness = 1 } = {}) {
  const rnd = createRandom(seed)
  const rings = [
    // count, cup, height, width, flare, ruffle, tone, droop
    [6, 0.05, 0.47, 0.12, 0.0, 0.026, 0.0, 0],
    [9, 0.12, 0.52, 0.14, -0.01, 0.034, 0.1, 0],
    [11, 0.2, 0.54, 0.155, -0.015, 0.038, 0.25, 0],
    [12, 0.285, 0.53, 0.175, -0.015, 0.038, 0.42, 0],
    [11, 0.365, 0.49, 0.22, 0.0, 0.032, 0.62, 0.01],
    [9, 0.43, 0.44, 0.31, 0.05, 0.02, 0.85, 0.04],
    [7, 0.47, 0.36, 0.37, 0.12, 0.016, 1.0, 0.1],
  ]
  const sheets = []
  rings.forEach(([count, cup, height, width, flare, ruffle, tone, droop], ring) => {
    const s = ring / (rings.length - 1)
    const n = Math.round(count * (s < 0.8 ? fullness : 1))
    const offset = rnd.range(0, 6.28)
    for (let i = 0; i < n; i++) {
      sheets.push({
        angle: offset + (i / n) * Math.PI * 2 + rnd.jitter(0.24),
        phase: (1 - s) * 0.85 + rnd.range(0, 0.15),
        tone: tone + rnd.jitter(0.12),
        ao: throatShade(lerp(0.66, 0.5, s), lerp(1, 0.85, s)),
        nu: 12,
        nv: 8,
        shape: cupPetal({
          cup: cup * (1 + rnd.jitter(0.12)),
          height: height * (1 + rnd.jitter(0.1 * (1 - s * 0.6))),
          width: width * (1 + rnd.jitter(0.1)),
          flare: flare + rnd.jitter(0.025),
          droop,
          wrap: lerp(1.15, 1.3, s),
          lip: -0.02 * s,
          round: 0.3,
          notch: rnd.range(0.02, 0.1) * (1 - s * 0.5),
          ruffle: ruffle * rnd.range(0.7, 1.25),
          ruffles: rnd.range(3.6, 5.4),
          seed: rnd.range(0, 6.28),
          bud: 0.4,
        }),
      })
    }
  })
  return bakeSheets(sheets, { scale: 1 / 0.58 })
}

/** Tulip: three inner and three outer petals closing into an egg-shaped cup. */
export function createTulip({ seed = 1, openness = 0.5 } = {}) {
  const rnd = createRandom(seed)
  const sheets = []
  for (let i = 0; i < 6; i++) {
    const outer = i >= 3
    const size = 1 + rnd.jitter(0.045)
    const lean = rnd.range(-0.02, 0.03) + openness * 0.07
    const bend = rnd.jitter(0.05)
    const ripple = rnd.range(0, 6.28)
    sheets.push({
      angle: (i / 3) * Math.PI * 2 + (outer ? Math.PI / 3 : 0) + rnd.jitter(0.1),
      phase: outer ? rnd.range(0, 0.2) : rnd.range(0.45, 0.7),
      tone: (outer ? 0.82 : 0.55) + rnd.jitter(0.12),
      ao: (u, v) => lerp(0.62, 1, smoothstep(0, 0.5, v)) * (outer ? 1 : 0.9),
      nu: 12,
      nv: 14,
      shape: (u, v, b) => {
        const e = Math.abs(u)
        const belly = Math.sin(Math.PI * (0.02 + 0.72 * v ** 0.8))
        const r =
          (outer ? 0.315 : 0.285) * belly * lerp(0.62, 1, b) + lean * b * v ** 3
        const y = 0.94 * size * (v ** 1.06 - 0.05 * (1 - v)) * lerp(0.84, 1, b)
        // Broad shoulders, softly pointed tip.
        const outline = Math.sin(Math.PI * Math.min(0.1 + 0.9 * v ** 1.05, 1)) ** 0.56
        const w = 0.36 * size * Math.max(outline, 0.015) * lerp(0.85, 1, b)
        const rho = Math.max(r * 1.1, 0.09)
        const phi = clampAngle((u * w) / rho)
        const crease = -0.014 * Math.exp(-((u / 0.16) ** 2)) * smoothstep(0.05, 0.4, v)
        const edge = 0.028 * b * e ** 3 * v * v + 0.008 * Math.sin(u * 3 + ripple + v * 4) * v
        const out = crease + edge
        return [
          (rho + out) * Math.sin(phi) + bend * v * v * 0.5,
          y - 0.04 * e * e * v,
          r - rho * (1 - Math.cos(phi)) + out * Math.cos(phi),
        ]
      },
    })
  }
  return bakeSheets(sheets, { scale: 1 / 0.62 })
}

const clampAngle = (x) => Math.min(Math.max(x, -2.2), 2.2)

/** Small wax-flower: five rounded petals around a pollen button. */
export function createBlossom({ seed = 1, petals = 5 } = {}) {
  const rnd = createRandom(seed)
  const sheets = []
  for (let i = 0; i < petals; i++) {
    const size = 1 + rnd.jitter(0.08)
    sheets.push({
      angle: (i / petals) * Math.PI * 2 + rnd.jitter(0.1),
      phase: (i / petals) * 0.5,
      tone: 0.8 + rnd.jitter(0.2),
      ao: (u, v) => lerp(0.72, 1, smoothstep(0, 0.5, v)),
      nu: 5,
      nv: 7,
      shape: (u, v, b) => {
        const a = lerp(0.12, 1.12, b)
        const k = lerp(-0.5, 0.35, b)
        const z = 0.05 + ((Math.cos(a) - Math.cos(a + k * v)) / k) * size
        const y = ((Math.sin(a + k * v) - Math.sin(a)) / k) * size
        const w = 0.47 * size * Math.max(Math.sin(Math.PI * Math.min(0.07 + 0.93 * v ** 1.15, 1)), 0) ** 0.55
        const tip = v * v * u * u * 0.08
        const bowl = u * u * 0.12 * v
        return [u * w, y * (1 - tip) + bowl, z * (1 - tip) - bowl * 0.3]
      },
    })
  }
  sheets.push({
    tone: 2,
    nu: 8,
    nv: 3,
    phase: 0.5,
    shape: (u, v, b) => {
      const th = v * 1.7
      const r = 0.17 * lerp(0.5, 1, b)
      const a = -u * Math.PI
      return [r * Math.sin(th) * Math.sin(a), 0.07 + r * Math.cos(th), r * Math.sin(th) * Math.cos(a)]
    },
  })
  return bakeSheets(sheets)
}

/** Green cup of sepals underneath roses and peonies. */
export function createCalyx() {
  const sheets = []
  for (let i = 0; i < 5; i++) {
    sheets.push({
      angle: (i / 5) * Math.PI * 2,
      phase: 0.1 * i,
      tone: 0.5,
      nu: 4,
      nv: 7,
      shape: (u, v, b) => {
        const r = 0.05 + 0.4 * v ** 0.7 * lerp(0.5, 1, b) + 0.14 * b * v ** 2
        const y = -0.09 + 0.36 * v ** 1.3 * lerp(1.25, 0.12, b)
        const w = 0.21 * Math.max(1 - v, 0) ** 0.75 + 0.002
        return [u * w, y, r - u * u * w * 0.5]
      },
    })
  }
  return bakeSheets(sheets)
}

/** A single fallen petal, lying almost flat. */
export function createLoosePetal() {
  return bakeSheets([
    {
      tone: 0.8,
      nu: 8,
      nv: 8,
      shape: (u, v) => {
        const w = 0.46 * Math.sin(Math.PI * (0.09 + 0.74 * v ** 0.9)) ** 0.7
        const len = v * (1 - 0.14 * u * u * v)
        return [u * w, 0.14 * u * u + 0.3 * (v - 0.45) ** 2, -(len - 0.5)]
      },
    },
  ])
}

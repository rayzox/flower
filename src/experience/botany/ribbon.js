import { lerp, smoothstep } from '../utils/math.js'
import { bakeSheets } from './surface.js'

/** Pleated silk band around the gathered stems. Index order follows the wrap direction. */
export function createBand({ radius = 0.26, height = 0.27 } = {}) {
  const turns = 1.04
  const geometry = bakeSheets([
    {
      tone: 0.6,
      nu: 8,
      nv: 96,
      shape: (u, v) => {
        const a = v * Math.PI * 2 * turns + 0.15
        const pleat = 0.007 * Math.sin(u * 7 + Math.sin(a * 2) * 1.4)
        const r = radius * (1 + 0.1 * u * u) + pleat + v * 0.012
        return [Math.sin(a) * r, (-u * height) / 2 + 0.018 * Math.sin(a * 2 + 1), Math.cos(a) * r]
      },
      ao: (u) => lerp(1, 0.86, u * u),
    },
  ])
  return geometry
}

/** Two soft loops, two trailing ends and a knot. The knot sits at the origin, facing +z. */
export function createBow() {
  const sheets = []
  for (const side of [-1, 1]) {
    const len = side < 0 ? 0.47 : 0.43
    const tilt = side < 0 ? 0.2 : 0.3
    sheets.push({
      phase: side < 0 ? 0 : 0.2,
      tone: 0.75,
      nu: 6,
      nv: 30,
      ao: (u, v) => lerp(0.55, 1, smoothstep(0, 0.3, Math.sin(Math.PI * v))),
      shape: (u, v, b) => {
        const out = Math.sin(Math.PI * v)
        const open = lerp(0.06, 1, b)
        const x = len * out ** 0.85 * open
        const z = 0.05 + 0.135 * Math.sin(2 * Math.PI * v) * open + 0.05 * out
        const w = (0.03 + 0.088 * smoothstep(0, 0.75, out)) * lerp(0.4, 1, b)
        const y = x * tilt - 0.17 * x * x * b - 0.05 * Math.sin(2 * Math.PI * v) * open
        const crumple = 0.012 * Math.sin(u * 5 + v * 5) * (1 - out)
        return [side * (x - u * w * 0.18), y + u * w, z + crumple]
      },
    })
    const drop = side < 0 ? 0.74 : 0.6
    sheets.push({
      phase: side < 0 ? 0.65 : 0.85,
      tone: 0.6,
      nu: 6,
      nv: 24,
      ao: (u, v) => lerp(0.6, 1, smoothstep(0, 0.22, v)),
      shape: (u, v, b) => {
        // Swallow-tail cut at the very end.
        const t = v * (1 - 0.075 * (1 - Math.abs(u)) * smoothstep(0.75, 1, v))
        const L = drop * lerp(0.05, 1, b)
        const w = 0.028 + 0.056 * smoothstep(0, 0.35, t)
        const sway = Math.sin(t * 5.2 + (side < 0 ? 0 : 1.1))
        const twist = 0.55 * Math.sin(t * 4.4 + side)
        const x = side * (0.03 + 0.2 * t ** 0.9 * b) + 0.028 * sway * t
        const z = 0.06 + 0.065 * Math.sin(t * 6 + side * 0.8) * t * b + 0.05 * t
        return [x + u * w * Math.cos(twist), -0.02 - L * t + u * w * 0.12 * side, z + u * w * Math.sin(twist)]
      },
    })
  }
  sheets.push({
    phase: 0,
    tone: 0.9,
    nu: 10,
    nv: 8,
    shape: (u, v, b) => {
      const a = u * 1.9
      const y = (v - 0.5) * 2
      const r = 0.062 * Math.sqrt(1 - 0.55 * y * y) * lerp(0.6, 1, b)
      return [Math.sin(a) * r * 1.05, y * 0.068, 0.045 + Math.cos(a) * r + 0.006 * Math.sin(u * 9)]
    },
  })
  return bakeSheets(sheets)
}

import { lerp } from '../utils/math.js'
import { bakeSheets } from './surface.js'

/**
 * Leaves start pressed against the stem, folded along the midrib, then swing out,
 * arch and open flat. Local frame: +y along the stem, +z away from it. Length = 1.
 */
function createLeaf({ width, belly, point, angle, arch, fold, wave = 0, stalk = 0, nu = 6, nv = 12 }) {
  return bakeSheets([
    {
      tone: 0.5,
      nu,
      nv,
      ao: (u, v) => lerp(0.68, 1, Math.min(v * 2.4, 1)),
      shape: (u, v, b) => {
        const a = lerp(0.06, angle, b)
        const k = lerp(-0.25, arch, b) || 1e-3
        const th = a + k * v
        const z = (Math.cos(a) - Math.cos(th)) / k
        const y = (Math.sin(th) - Math.sin(a)) / k
        const blade = Math.max((v - stalk) / (1 - stalk), 0)
        const w =
          width * Math.sin(Math.PI * Math.min(blade, 1) ** belly) ** point * lerp(0.7, 1, b) + 0.007
        const f = lerp(1.25, fold, b)
        const x = u * w * Math.cos(f)
        const up =
          Math.abs(u) ** 1.25 * w * Math.sin(f) + wave * b * Math.sin(v * 9 + u * 1.6) * u * u * v
        return [x, y + up * Math.sin(th), z - up * Math.cos(th)]
      },
    },
  ])
}

export const createBroadLeaf = () =>
  createLeaf({ width: 0.215, belly: 0.78, point: 0.85, angle: 0.62, arch: 0.95, fold: 0.36, wave: 0.028, stalk: 0.06 })

export const createBladeLeaf = () =>
  createLeaf({ width: 0.098, belly: 0.72, point: 0.8, angle: 0.26, arch: 0.8, fold: 0.6, wave: 0.018, nv: 14 })

export const createRoundLeaf = () =>
  createLeaf({ width: 0.4, belly: 0.86, point: 0.58, angle: 0.95, arch: 0.35, fold: 0.16, stalk: 0.13, nv: 9 })

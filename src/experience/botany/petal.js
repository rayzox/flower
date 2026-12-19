import { clamp, lerp, smoothstep } from '../utils/math.js'

/**
 * A cupped petal that hugs the flower axis and can flare, roll and ruffle.
 * The same description yields the bud pose (b = 0) and the open pose (b = 1).
 */
export function cupPetal({
  cup, //            how far from the axis the petal stands
  height, //         how tall it is
  width, //          half width, measured along the surface
  flare = 0, //      tips lean outwards (+) or close inwards (-)
  droop = 0, //      tips fall back down
  wrap = 1.1, //     1 wraps tightly around the axis, larger is flatter
  lip = 0, //        side edges roll back
  spiral = 0, //     one edge tucks under the neighbouring petal
  round = 0.3, //    how much the corners are rounded off
  taper = 0.3, //    how much the rim narrows
  cusp = 0, //       little point in the middle of the rim
  notch = 0, //      little cleft in the middle of the rim
  ruffle = 0,
  ruffles = 7,
  seed = 0,
  lift = 0,
  bud = 0.36, //     cup size while closed
  budHeight = 0.86,
}) {
  return (u, v, b) => {
    const e = Math.abs(u)
    const t =
      v * (1 - round * e ** 2.3 + cusp * Math.exp(-((u / 0.3) ** 2)) - notch * Math.exp(-((u / 0.22) ** 2)))

    const C = cup * lerp(bud, 1, b)
    const F = lerp(-cup * bud * 0.5, flare, b)
    const H = height * lerp(budHeight, 1, b)

    const r = 0.012 + C * t ** 0.62 + F * t ** 3 + spiral * u * lerp(0.6, 1, b)
    let y = lift + H * t ** 1.12 - droop * b * t ** 4
    // Broadest at two thirds, then drawn in so the rim is a curve without corners.
    const w =
      width * lerp(0.34, 1, smoothstep(0, 0.62, v)) * (1 - taper * smoothstep(0.62, 1, v) ** 1.6) * lerp(0.82, 1, b)

    const rho = Math.max(Math.abs(r) * lerp(1, wrap, b), 0.022)
    const phi = clamp((u * w) / rho, -2.6, 2.6)
    const s = Math.sin(phi)
    const c = Math.cos(phi)

    const roll = lip * b * e ** 4 * t * t
    const wave =
      ruffle * lerp(0.45, 1, b) * t ** 2.4 * (0.45 + 0.55 * e) *
      (Math.sin(u * ruffles + seed) + 0.35 * Math.sin(u * ruffles * 1.7 + seed * 2.1))
    const out = roll + wave

    y -= roll * 0.55
    y += wave * 0.45
    return [rho * s + out * s, y, r - rho * (1 - c) + out * c]
  }
}

/** Darkens the throat of a petal, where light rarely reaches. */
export const throatShade = (depth, reach = 0.75) => (u, v) =>
  lerp(1 - depth, 1, smoothstep(0, reach, v)) * lerp(1, 0.94, u * u)

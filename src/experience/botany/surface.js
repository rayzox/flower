import { BufferAttribute, BufferGeometry } from 'three'

/**
 * Every petal, leaf and ribbon in the piece is a parametric sheet
 *
 *     shape(u, v, b) -> [x, y, z]     u ∈ [-1, 1] across, v ∈ [0, 1] along,
 *                                     b ∈ [0, 1] how far it has opened
 *
 * The sheet is sampled closed, half open and fully open. The three poses are
 * stored side by side in one geometry and the vertex shader blends between them
 * (see bloomMaterial.js), so a whole flower opens petal by petal in one draw call.
 *
 * @typedef {object} Sheet
 * @property {(u:number, v:number, b:number) => number[]} shape
 * @property {number} [angle]  rotation around the flower axis (y)
 * @property {number} [phase]  0 opens first, 1 opens last
 * @property {number} [tone]   0 heart colour, 1 outer colour, 2 pollen
 * @property {(u:number, v:number) => number} [ao] baked occlusion
 * @property {number} [nu]
 * @property {number} [nv]
 */

const POSES = [0, 0.5, 1]
const EPS = 1e-3

/** @param {Sheet[]} sheets */
export function bakeSheets(sheets, { scale = 1 } = {}) {
  let vertexCount = 0
  let indexCount = 0
  for (const s of sheets) {
    s.nu ??= 8
    s.nv ??= 8
    vertexCount += (s.nu + 1) * (s.nv + 1)
    indexCount += s.nu * s.nv * 6
  }

  const positions = POSES.map(() => new Float32Array(vertexCount * 3))
  const normals = POSES.map(() => new Float32Array(vertexCount * 3))
  const petal = new Float32Array(vertexCount * 4)
  const occlusion = new Float32Array(vertexCount)
  const index = new Uint32Array(indexCount)

  let vertex = 0
  let cursor = 0
  for (const { shape, angle = 0, phase = 0, tone = 1, ao, nu, nv } of sheets) {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const first = vertex

    for (let j = 0; j <= nv; j++) {
      const v = j / nv
      for (let i = 0; i <= nu; i++) {
        const u = (i / nu) * 2 - 1

        POSES.forEach((b, k) => {
          const p = shape(u, v, b)
          const n = sheetNormal(shape, u, v, b)
          const o = vertex * 3
          positions[k][o] = (p[0] * cos + p[2] * sin) * scale
          positions[k][o + 1] = p[1] * scale
          positions[k][o + 2] = (p[2] * cos - p[0] * sin) * scale
          normals[k][o] = n[0] * cos + n[2] * sin
          normals[k][o + 1] = n[1]
          normals[k][o + 2] = n[2] * cos - n[0] * sin
        })

        petal.set([phase, u, v, tone], vertex * 4)
        occlusion[vertex] = ao ? ao(u, v) : 1
        vertex++
      }
    }

    const row = nu + 1
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = first + j * row + i
        index.set([a, a + 1, a + row + 1, a, a + row + 1, a + row], cursor)
        cursor += 6
      }
    }
  }

  const geometry = new BufferGeometry()
  geometry.setIndex(new BufferAttribute(index, 1))
  geometry.setAttribute('position', new BufferAttribute(positions[2], 3))
  geometry.setAttribute('normal', new BufferAttribute(normals[2], 3))
  geometry.setAttribute('aPosClosed', new BufferAttribute(positions[0], 3))
  geometry.setAttribute('aPosHalf', new BufferAttribute(positions[1], 3))
  geometry.setAttribute('aNrmClosed', new BufferAttribute(normals[0], 3))
  geometry.setAttribute('aNrmHalf', new BufferAttribute(normals[1], 3))
  geometry.setAttribute('aPetal', new BufferAttribute(petal, 4))
  geometry.setAttribute('aOcclusion', new BufferAttribute(occlusion, 1))
  return geometry
}

/** Normal from the surface function itself, so shading stays smooth to the petal edge. */
function sheetNormal(shape, u, v, b) {
  const vv = Math.min(Math.max(v, 0.012), 0.988)
  const uu = Math.min(Math.max(u, -0.985), 0.985)
  const a = shape(uu - EPS, vv, b)
  const c = shape(uu + EPS, vv, b)
  const d = shape(uu, vv - EPS, b)
  const e = shape(uu, vv + EPS, b)
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2]
  const vx = e[0] - d[0], vy = e[1] - d[1], vz = e[2] - d[2]
  const x = uy * vz - uz * vy
  const y = uz * vx - ux * vz
  const z = ux * vy - uy * vx
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}

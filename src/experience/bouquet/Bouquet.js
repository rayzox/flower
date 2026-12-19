import { Group, Matrix4, Quaternion, Vector3 } from 'three'
import { BloomPool } from '../botany/BloomPool.js'
import { StemPool, bezierPoint, bezierTangent } from '../botany/StemPool.js'
import { createBloomDepthMaterial, createBloomMaterial, createSharedUniforms } from '../botany/bloomMaterial.js'
import {
  createBlossom, createCalyx, createLoosePetal, createPeony, createRose, createTulip,
} from '../botany/flowers.js'
import { createBladeLeaf, createBroadLeaf, createRoundLeaf } from '../botany/leaves.js'
import { createBand, createBow } from '../botany/ribbon.js'
import { clamp, createRandom, damp, lerp, smoothstep } from '../utils/math.js'
import { FLOWERS, FORM, GREENERY, SPRAYS } from './arrangement.js'
import { GREENS, PETALS, RIBBON, vary } from './palette.js'

const UP = new Vector3(0, 1, 0)
const NECK_T = 0.34 // where along each stem the ribbon holds it
const BAND_RADIUS = 0.235

const tmp = {
  pos: new Vector3(), dir: new Vector3(), neck: new Vector3(), tan: new Vector3(),
  side: new Vector3(), x: new Vector3(), a: new Vector3(), scale: new Vector3(),
  q: new Quaternion(), q2: new Quaternion(), m: new Matrix4(), local: new Matrix4(),
}

/**
 * Owns every plant in the piece. Each stem is a node with a `state` object that the
 * timeline animates; `update` turns those few numbers into curves and matrices.
 */
export class Bouquet {
  constructor() {
    this.group = new Group()
    this.shared = createSharedUniforms()
    this.random = createRandom(20)

    const { shared } = this
    this.materials = {
      petal: createBloomMaterial('petal', shared),
      leaf: createBloomMaterial('leaf', shared),
      ribbon: createBloomMaterial('ribbon', shared),
      depth: createBloomDepthMaterial(shared),
    }
    const pool = (geometry, material) => new BloomPool(geometry, this.materials[material], this.materials.depth)
    this.pools = {
      rose: [pool(createRose({ seed: 3 }), 'petal'), pool(createRose({ seed: 11, petals: 27, openness: 0.72 }), 'petal')],
      peony: [pool(createPeony({ seed: 5 }), 'petal'), pool(createPeony({ seed: 23, fullness: 0.85 }), 'petal')],
      tulip: [pool(createTulip({ seed: 2, openness: 0.35 }), 'petal'), pool(createTulip({ seed: 9, openness: 0.75 }), 'petal')],
      blossom: [pool(createBlossom({ seed: 4 }), 'petal')],
      petal: [pool(createLoosePetal(), 'petal')],
      calyx: [pool(createCalyx(), 'leaf')],
      broad: [pool(createBroadLeaf(), 'leaf')],
      blade: [pool(createBladeLeaf(), 'leaf')],
      round: [pool(createRoundLeaf(), 'leaf')],
      band: [pool(createBand({ radius: BAND_RADIUS }), 'ribbon')],
      bow: [pool(createBow(), 'ribbon')],
    }
    this.stems = new StemPool(shared)

    this.nodes = []
    this.flowers = []
    this.sprays = []
    this.greenery = []
    this.compose()

    for (const p of this.allPools()) p.build(this.group)
    this.stems.build(this.group)
    this.bandIndexCount = this.pools.band[0].geometry.index.count
    this.reset()
  }

  *allPools() {
    for (const list of Object.values(this.pools)) yield* list
  }

  // ── Composition ────────────────────────────────────────────────────────────

  compose() {
    const r = this.random
    const placed = this.relax(
      FLOWERS.map((f) => ({ ...f, dir: domeDirection(f), center: new Vector3() })),
    )

    const used = { rose: 0, peony: 0, tulip: 0 }
    placed.forEach((f) => {
      const variants = this.pools[f.type]
      const pool = variants[used[f.type]++ % variants.length]
      const colors = vary(PETALS[f.color], r)
      const tulip = f.type === 'tulip'

      const dir = f.dir.clone().addScaledVector(UP, tulip ? 0.75 : 0.28)
      if (!f.back) dir.z += 0.35 // the front row is turned towards the viewer
      dir.normalize()
      const node = this.addNode({
        target: f.center.clone().addScaledVector(dir, -f.size * (tulip ? 0.7 : 0.32)),
        dir,
        radius: tulip ? 0.034 : 0.031,
        tone: r.range(0.1, 0.4),
      })
      Object.assign(node, {
        type: f.type,
        size: f.size,
        order: f.order,
        hero: !!f.hero,
        twist: r.range(0, Math.PI * 2),
        head: pool.add({ ...colors, seed: r.range(0, 6) }),
        calyx: tulip ? null : this.pools.calyx[0].add({ ...vary(GREENS.botanical, r) }),
        center: new Vector3(),
        hover: 0,
        hoverTarget: 0,
      })
      node.state.scale = 0
      node.state.bloom = 0
      node.state.pulse = 0

      const leaves = tulip ? 2 : 3
      for (let i = 0; i < leaves; i++) {
        this.addLeaf(node, {
          pool: this.pools[tulip ? 'blade' : 'broad'][0],
          t: tulip ? lerp(0.4, 0.56, i) : lerp(0.43, 0.63, i / 2) + r.jitter(0.035),
          azimuth: Math.atan2(f.dir.x, f.dir.z) + (i % 2 ? 1 : -1) * r.range(0.4, 1.5),
          length: tulip ? r.range(0.85, 1.05) : r.range(0.4, 0.56),
          color: vary(r.pick([GREENS.deep, GREENS.botanical]), r),
        })
      }
      this.flowers.push(node)
    })
    this.flowers.sort((a, b) => a.order - b.order)

    GREENERY.forEach((g) => {
      const eucalyptus = g.type === 'eucalyptus'
      const d = domeDirection(g)
      const dir = d.clone().addScaledVector(UP, eucalyptus ? 0.4 : 0.1).normalize()
      const node = this.addNode({
        target: onDome(d, eucalyptus ? g.reach : g.reach * 0.8),
        dir,
        radius: 0.02,
        tip: 0.007,
        tone: eucalyptus ? 0.75 : 0.35,
      })
      const azimuth = Math.atan2(d.x, d.z)
      if (eucalyptus) {
        const pairs = 8
        for (let i = 0; i < pairs; i++) {
          const k = i / (pairs - 1)
          for (const side of [-1, 1]) {
            this.addLeaf(node, {
              pool: this.pools.round[0],
              t: lerp(0.6, 0.99, k) + side * 0.008,
              azimuth: azimuth + side * (Math.PI / 2) + (i % 2 ? 0.75 : -0.45) + r.jitter(0.25),
              length: lerp(0.4, 0.18, k ** 1.2) * r.range(0.88, 1.12),
              color: vary(GREENS[g.color], r),
            })
          }
        }
      } else {
        // [position on stem, spread, length]
        const fan = [[0.99, 0, 0.56], [0.88, 1.05, 0.54], [0.8, -1.05, 0.54], [0.66, 0.5, 0.5], [0.56, -0.5, 0.46]]
        fan.forEach(([t, spread, length]) =>
          this.addLeaf(node, {
            pool: this.pools.broad[0],
            t,
            azimuth: azimuth + spread + r.jitter(0.2),
            length: length * r.range(0.9, 1.1),
            color: vary(GREENS[g.color], r),
          }),
        )
      }
      this.greenery.push(node)
    })

    SPRAYS.forEach((s) => {
      const d = domeDirection(s)
      const dir = d.clone().addScaledVector(UP, 0.35).normalize()
      const node = this.addNode({ target: onDome(d, s.reach * 0.93), dir, radius: 0.014, tip: 0.009, tone: 0.8 })
      node.twigs = []
      const count = 7
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + r.jitter(0.3)
        const spread = 0.1 + 0.17 * Math.sqrt(i / count)
        node.twigs.push({
          offset: new Vector3(Math.cos(a) * spread, r.range(0.13, 0.31) - spread * 0.25, Math.sin(a) * spread),
          stem: this.stems.add({ base: 0.008, tip: 0.006, tone: 0.9 }),
          flower: this.pools.blossom[0].add({ ...vary(PETALS[s.color], r, 1.4), seed: r.range(0, 6) }),
          size: r.range(0.06, 0.092),
          openness: i > 4 ? r.range(0.25, 0.5) : r.range(0.85, 1),
          delay: i / count,
        })
      }
      node.state.flower = 0
      this.sprays.push(node)
    })

    this.ribbon = {
      band: this.pools.band[0].add(RIBBON),
      bow: this.pools.bow[0].add(RIBBON),
      state: { wrap: 0, bow: 0 },
    }

    // Three petals let go at the very end.
    this.fallen = [
      { from: [0.5, -0.3, 0.95], to: [0.82, 0.72], size: 0.21, turn: 2.2, color: 'blush' },
      { from: [-0.35, -0.2, 1.05], to: [-0.62, 0.98], size: 0.19, turn: -1.7, color: 'dustyPink' },
      { from: [0.1, -0.4, 1.1], to: [0.3, 1.2], size: 0.16, turn: 3.6, color: 'warmWhite' },
    ].map((p) => ({ ...p, handle: this.pools.petal[0].add(vary(PETALS[p.color], r)), state: { fall: 0 } }))
  }

  addNode({ target, dir, radius, tip = radius * 0.72, tone }) {
    const r = this.random
    const planar = Math.hypot(target.x, target.z)
    const heading = Math.atan2(target.x, target.z)
    const spread = clamp(planar / 1.1)

    // Hand-tied: stems cross at the neck and fan out again below it.
    const foot = heading + Math.PI + 0.55
    const base = new Vector3(Math.sin(foot), 0, Math.cos(foot)).multiplyScalar(lerp(0.12, 0.5, spread) + r.jitter(0.05))
    base.y = FORM.ground
    const ring = heading + 0.9
    const neck = new Vector3(Math.sin(ring), 0, Math.cos(ring)).multiplyScalar(lerp(0.03, BAND_RADIUS - 0.05, spread))
    neck.y = FORM.neck

    // Before they are gathered the stems stand apart, looser and more upright.
    const drift = heading + r.jitter(0.35)
    const loose = new Vector3(Math.sin(drift), 0, Math.cos(drift)).multiplyScalar(planar * 1.26 + r.range(0.12, 0.3))
    loose.y = target.y + r.range(-0.3, 0.12)
    loose.z *= 0.9

    const node = {
      stem: this.stems.add({ base: radius, tip, tone }),
      base,
      neck,
      neckLoose: neck.clone().multiplyScalar(2.1).setY(FORM.neck),
      target,
      dir,
      loose,
      dirLoose: dir.clone().addScaledVector(UP, 0.9).normalize(),
      seed: r.range(0, 100),
      leaves: [],
      state: { grow: 0, gather: 0 },
    }
    this.nodes.push(node)
    return node
  }

  addLeaf(node, { pool, t, azimuth, length, color }) {
    node.leaves.push({
      t,
      length,
      out: new Vector3(Math.sin(azimuth), 0, Math.cos(azimuth)),
      handle: pool.add({ ...color, seed: this.random.range(0, 6) }),
      state: { open: 0 },
    })
  }

  /** Nudges flower heads apart along the dome until they touch but hardly intersect. */
  relax(list) {
    const place = (f) => f.center.copy(onDome(f.dir, 1 + (0.45 - f.size) * 0.25))
    list.forEach(place)
    const push = new Vector3()
    for (let step = 0; step < 60; step++) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i]
          const b = list[j]
          const reach = (f) => f.size * (f.type === 'tulip' ? 0.68 : 0.77)
          push.subVectors(a.center, b.center)
          const gap = reach(a) + reach(b) - push.length()
          if (gap <= 0) continue
          push.normalize().multiplyScalar(gap * 0.22)
          a.dir.addScaledVector(push, a.hero ? 0.35 : 1).normalize()
          b.dir.addScaledVector(push, b.hero ? -0.35 : -1).normalize()
          place(a)
          place(b)
        }
      }
    }
    return list
  }

  // ── State ──────────────────────────────────────────────────────────────────

  /** Back to nothing. */
  reset() {
    this.setAll(0)
  }

  /** Straight to the finished bouquet (reduced motion). */
  complete() {
    this.setAll(1)
  }

  setAll(x) {
    for (const n of this.nodes) {
      n.state.grow = n.state.gather = x
      if ('bloom' in n.state) Object.assign(n.state, { scale: x, bloom: x, pulse: 0 })
      if ('flower' in n.state) n.state.flower = x
      for (const l of n.leaves) l.state.open = x
    }
    Object.assign(this.ribbon.state, { wrap: x, bow: x })
    for (const p of this.fallen) p.state.fall = x
    for (const f of this.flowers) f.hover = f.hoverTarget = 0
  }

  // ── Frame update ───────────────────────────────────────────────────────────

  /**
   * @param {number} time seconds
   * @param {number} dt
   * @param {{sway:number, view:Vector3}} env view: direction to the camera in bouquet space
   */
  update(time, dt, { sway, view }) {
    this.shared.uTime.value = time
    this.shared.uFlutter.value = sway

    let crowd = 0
    for (const f of this.flowers) crowd += f.state.gather * f.state.bloom
    this.shared.uCrowding.value = clamp(crowd / this.flowers.length)

    for (const node of this.nodes) this.updateNode(node, time, dt, sway, view)
    this.updateRibbon()
    this.updateFallen()

    for (const p of this.allPools()) p.sync()
    this.stems.sync()
  }

  updateNode(node, time, dt, sway, view) {
    const { stem, state, seed } = node
    const { pos, dir, neck, tan } = tmp
    const g = state.gather

    pos.lerpVectors(node.loose, node.target, g)
    dir.lerpVectors(node.dirLoose, node.dir, g).normalize()
    neck.lerpVectors(node.neckLoose, node.neck, g)

    // Air: slow, never in step, a little wider while the stems stand apart.
    const air = sway * lerp(0.03, 0.011, g)
    const dx = Math.sin(time * 0.62 + seed) + 0.5 * Math.sin(time * 1.13 + seed * 2.3)
    const dz = Math.cos(time * 0.51 + seed * 1.7)
    pos.x += dx * air
    pos.z += dz * air
    dir.x += dx * air * 0.9
    dir.z += dz * air * 0.9

    if (node.head) {
      node.hover = damp(node.hover, node.hoverTarget, 6, dt)
      pos.addScaledVector(dir, node.hover * 0.055)
      dir.lerp(view, node.hover * 0.14)
    }
    dir.normalize()

    // Cubic through foot, neck and flower, arriving along the flower's own axis.
    const t = NECK_T
    const s = 1 - t
    stem.p0.copy(node.base)
    stem.p3.copy(pos)
    stem.p2.copy(pos).addScaledVector(dir, -0.36 * pos.distanceTo(neck))
    stem.p1
      .copy(neck)
      .addScaledVector(stem.p0, -s * s * s)
      .addScaledVector(stem.p2, -3 * s * t * t)
      .addScaledVector(stem.p3, -t * t * t)
      .multiplyScalar(1 / (3 * s * s * t))
    stem.grow = state.grow

    if (node.head) {
      bezierPoint(stem, state.grow, pos)
      bezierTangent(stem, Math.max(state.grow, 0.001), tan)
      tmp.q.setFromUnitVectors(UP, tan)
      tmp.q2.setFromAxisAngle(UP, node.twist + node.hover * 0.1 + (1 - state.bloom) * -0.7)
      tmp.q.multiply(tmp.q2)
      const size = node.size * state.scale * (1 + node.hover * 0.045)
      node.head.matrix.compose(pos, tmp.q, tmp.scale.setScalar(size))
      node.head.bloom = state.bloom + node.hover * 0.07
      node.head.pulse = state.pulse
      node.center.copy(pos).addScaledVector(tan, size * (node.type === 'tulip' ? 0.75 : 0.35))
      if (node.calyx) {
        node.calyx.matrix.compose(pos, tmp.q, tmp.scale.setScalar(size * 0.92))
        node.calyx.bloom = state.bloom
      }
    }

    for (const leaf of node.leaves) this.updateLeaf(stem, leaf, time, seed, sway)
    if (node.twigs) this.updateTwigs(node)
  }

  updateLeaf(stem, leaf, time, seed, sway) {
    const open = leaf.state.open
    if (open <= 0) {
      leaf.handle.matrix.makeScale(0, 0, 0)
      return
    }
    const { pos, tan, side, x } = tmp
    bezierPoint(stem, leaf.t, pos)
    bezierTangent(stem, leaf.t, tan)
    side.copy(leaf.out).addScaledVector(tan, -leaf.out.dot(tan)).normalize()
    tan.addScaledVector(side, 0.02 * sway * Math.sin(time * 0.9 + seed + leaf.t * 20)).normalize()
    x.crossVectors(tan, side).normalize()
    side.crossVectors(x, tan)
    const size = leaf.length * smoothstep(0, 0.75, open) ** 0.8
    leaf.handle.matrix.makeBasis(x, tan, side).scale(tmp.scale.setScalar(size)).setPosition(pos)
    leaf.handle.bloom = open
  }

  updateTwigs(node) {
    const { stem, state } = node
    const { pos, tan, dir } = tmp
    bezierPoint(stem, state.grow, pos)
    bezierTangent(stem, Math.max(state.grow, 0.001), tan)
    tmp.q.setFromUnitVectors(UP, tan)
    for (const twig of node.twigs) {
      const p = clamp((state.flower * 1.6 - twig.delay * 0.6) / 1)
      const reach = smoothstep(0, 0.6, p)
      const open = smoothstep(0.3, 1, p)
      const s = twig.stem
      dir.copy(twig.offset).applyQuaternion(tmp.q)
      s.p0.copy(pos)
      s.p1.copy(pos).addScaledVector(tan, 0.07)
      s.p3.copy(pos).add(dir)
      s.p2.copy(s.p3).addScaledVector(dir, -0.35)
      s.grow = reach
      tmp.a.subVectors(s.p3, s.p2).normalize()
      tmp.q2.setFromUnitVectors(UP, tmp.a)
      bezierPoint(s, reach, tmp.a)
      twig.flower.matrix.compose(tmp.a, tmp.q2, tmp.scale.setScalar(twig.size * smoothstep(0.2, 0.75, p)))
      twig.flower.bloom = open * twig.openness
    }
  }

  updateRibbon() {
    const { band, bow, state } = this.ribbon
    const visible = state.wrap > 0 ? 1 : 0
    band.bloom = 1
    band.matrix.makeScale(visible, visible, visible).setPosition(0, FORM.neck, 0)
    const rows = Math.round((this.bandIndexCount / 48) * state.wrap)
    this.pools.band[0].geometry.setDrawRange(0, rows * 48)

    bow.bloom = state.bow
    const size = 0.98 * smoothstep(0, 0.35, state.bow)
    bow.matrix.makeRotationZ(0.05).scale(tmp.scale.setScalar(size))
    bow.matrix.setPosition(0.04, FORM.neck + 0.01, BAND_RADIUS - 0.01)
  }

  updateFallen() {
    for (const p of this.fallen) {
      const k = p.state.fall
      if (k <= 0) {
        p.handle.matrix.makeScale(0, 0, 0)
        continue
      }
      // Rocks from side to side, and settles as it nears the ground.
      const rock = Math.sin(k * 9 + p.turn) * Math.sin(Math.PI * k)
      tmp.pos.set(
        lerp(p.from[0], p.to[0], k) + rock * 0.2,
        lerp(p.from[1], FORM.ground + 0.012, k),
        lerp(p.from[2], p.to[1], k),
      )
      tmp.q.setFromAxisAngle(tmp.x.set(0, 0, 1), rock * 0.8 + (1 - k) * 0.8)
      tmp.q2.setFromAxisAngle(UP, p.turn * (0.4 + 0.6 * k))
      tmp.q2.multiply(tmp.q)
      p.handle.matrix.compose(tmp.pos, tmp.q2, tmp.scale.setScalar(p.size * smoothstep(0, 0.12, k)))
      p.handle.bloom = 1
    }
  }

  dispose() {
    for (const p of this.allPools()) p.dispose()
    this.stems.dispose()
    for (const m of Object.values(this.materials)) m.dispose()
    this.group.removeFromParent()
  }
}

function domeDirection({ x, y, back }) {
  const l = Math.max(Math.hypot(x, y), 1)
  const nx = x / l
  const ny = y / l
  const z = Math.sqrt(Math.max(1 - nx * nx - ny * ny, 0)) * (back ? -1 : 1)
  return new Vector3(nx, ny, z).normalize()
}

function onDome(dir, reach) {
  const { y, rx, ry, rz } = FORM.dome
  return new Vector3(dir.x * rx, dir.y * ry, dir.z * rz).multiplyScalar(reach).add(new Vector3(0, y, 0))
}

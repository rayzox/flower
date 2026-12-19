import gsap from 'gsap'
import { Matrix4, Raycaster, Vector2, Vector3 } from 'three'
import { clamp, damp } from './utils/math.js'

const YAW_LIMIT = 0.95
const PITCH_LIMIT = 0.2
const CLICK_SLOP = 6

/**
 * Pointer behaviour once the bouquet is complete: parallax, constrained turning,
 * and single flowers that answer to hover and click. Everything fades in through
 * `presence`, so nothing jumps when the assembly hands over.
 */
export class Interaction {
  constructor(element, camera, bouquet, { reducedMotion, onReplay }) {
    this.element = element
    this.camera = camera
    this.bouquet = bouquet
    this.reducedMotion = reducedMotion
    this.onReplay = onReplay

    this.enabled = false
    this.presence = 0
    this.pointer = new Vector2()
    this.pointerActive = false
    this.parallax = new Vector2()
    this.turn = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 }
    this.drag = null
    this.hovered = null
    this.lastTap = { time: 0, x: 0, y: 0 }

    this.raycaster = new Raycaster()
    this.inverse = new Matrix4()
    this.hit = new Vector3()

    this.events = new AbortController()
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: this.events.signal })
    on(element, 'pointerdown', this.onDown)
    on(window, 'pointermove', this.onMove)
    on(window, 'pointerup', this.onUp)
    on(window, 'pointercancel', this.onCancel)
    on(window, 'blur', this.onCancel)
    on(document.documentElement, 'pointerleave', this.onLeave)
    on(window, 'keydown', this.onKey)
  }

  setEnabled(enabled) {
    this.enabled = enabled
    if (enabled) return
    this.drag = null
    this.setHovered(null)
    this.turn.targetYaw = this.turn.targetPitch = 0
  }

  /** Forget everything, used while the canvas is faded out before a replay. */
  reset() {
    this.setEnabled(false)
    this.presence = 0
    Object.assign(this.turn, { yaw: 0, pitch: 0 })
    for (const f of this.bouquet.flowers) gsap.killTweensOf(f.state, 'pulse')
  }

  setPointer(e) {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
    this.pointerActive = e.pointerType !== 'touch'
  }

  onDown = (e) => {
    if (e.button !== 0 || this.drag) return
    this.setPointer(e)
    const { targetYaw, targetPitch } = this.turn
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: targetYaw, pitch: targetPitch, moved: false }
  }

  onMove = (e) => {
    const { drag } = this
    if (drag && e.pointerId !== drag.id) return
    this.setPointer(e)
    if (!drag || !this.enabled) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < CLICK_SLOP) return
    drag.moved = true
    this.setHovered(null)
    const span = Math.min(window.innerWidth, 900)
    this.turn.targetYaw = resist(drag.yaw + (dx / span) * 2.6, YAW_LIMIT)
    this.turn.targetPitch = resist(drag.pitch + (dy / span) * 1.1, PITCH_LIMIT)
  }

  onUp = (e) => {
    const { drag, turn } = this
    if (!drag || e.pointerId !== drag.id) return
    this.drag = null
    turn.targetYaw = clamp(turn.targetYaw, -YAW_LIMIT, YAW_LIMIT)
    turn.targetPitch = 0 // always comes back upright
    if (drag.moved || !this.enabled) return

    const flower = this.pick()
    if (flower) this.bloom(flower)
    else if (e.pointerType === 'touch') this.detectDoubleTap(e)
  }

  onCancel = () => {
    if (!this.drag) return
    this.drag = null
    this.turn.targetYaw = clamp(this.turn.targetYaw, -YAW_LIMIT, YAW_LIMIT)
    this.turn.targetPitch = 0
  }

  onLeave = () => {
    this.pointerActive = false
    this.setHovered(null)
  }

  onKey = (e) => {
    if (e.key.toLowerCase() !== 'r' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    this.onReplay()
  }

  /** Touch screens have no R key: double tap beside the bouquet instead. */
  detectDoubleTap(e) {
    const { time, x, y } = this.lastTap
    if (e.timeStamp - time < 380 && Math.hypot(e.clientX - x, e.clientY - y) < 40) {
      this.lastTap.time = 0
      this.onReplay()
    } else {
      this.lastTap = { time: e.timeStamp, x: e.clientX, y: e.clientY }
    }
  }

  /** Nearest flower under the pointer, tested against one sphere per head. */
  pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const ray = this.raycaster.ray.applyMatrix4(this.inverse.copy(this.bouquet.group.matrixWorld).invert())
    let nearest = null
    let best = Infinity
    for (const f of this.bouquet.flowers) {
      const radius = f.size * (f.type === 'tulip' ? 0.66 : 0.84)
      const along = this.hit.subVectors(f.center, ray.origin).dot(ray.direction)
      const missSq = ray.distanceSqToPoint(f.center)
      if (missSq > radius * radius) continue
      const distance = along - Math.sqrt(radius * radius - missSq)
      if (distance < best) {
        best = distance
        nearest = f
      }
    }
    return nearest
  }

  setHovered(flower) {
    if (this.hovered === flower) return
    if (this.hovered) this.hovered.hoverTarget = 0
    this.hovered = flower
    if (flower) flower.hoverTarget = 1
    this.element.style.cursor = flower ? 'pointer' : ''
  }

  /** Petals draw in and open again, from the heart outwards. */
  bloom(flower) {
    gsap.killTweensOf(flower.state, 'pulse')
    gsap.fromTo(
      flower.state,
      { pulse: 0 },
      {
        pulse: 1,
        duration: this.reducedMotion ? 1.2 : 2,
        ease: 'sine.out',
        onComplete: () => (flower.state.pulse = 0),
      },
    )
  }

  update(dt) {
    this.presence = damp(this.presence, this.enabled ? 1 : 0, 1.4, dt)
    const follow = this.reducedMotion || !this.pointerActive || this.drag?.moved ? 0 : this.presence
    this.parallax.x = damp(this.parallax.x, this.pointer.x * follow, 2.4, dt)
    this.parallax.y = damp(this.parallax.y, this.pointer.y * follow, 2.4, dt)

    const speed = this.drag ? 9 : 3.2
    this.turn.yaw = damp(this.turn.yaw, this.turn.targetYaw, speed, dt)
    this.turn.pitch = damp(this.turn.pitch, this.turn.targetPitch, speed, dt)

    if (this.enabled && this.pointerActive && !this.drag) this.setHovered(this.pick())
  }

  dispose() {
    this.events.abort()
    this.setHovered(null)
    for (const f of this.bouquet.flowers) gsap.killTweensOf(f.state)
  }
}

/** Free inside the limit, increasingly stiff beyond it. */
function resist(value, limit) {
  const over = Math.abs(value) - limit
  if (over <= 0) return value
  return Math.sign(value) * (limit + 0.22 * (1 - Math.exp(-over * 2)))
}

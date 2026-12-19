import gsap from 'gsap'
import { NeutralToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { Bouquet } from './bouquet/Bouquet.js'
import { FORM } from './bouquet/arrangement.js'
import { Interaction } from './interaction.js'
import { createGround } from './stage/ground.js'
import { createLighting } from './stage/lighting.js'
import { createAssemblyTimeline } from './timeline.js'
import { lerp } from './utils/math.js'

const FOV = 24
const ELEVATION = 0.15 // camera looks slightly down on the flowers
const MAX_PIXEL_RATIO = 2

/**
 * Ties renderer, bouquet, choreography and interaction together.
 * Throws when WebGL is not available; the Vue layer shows the fallback.
 */
export class Experience {
  constructor(canvas, { reducedMotion = false } = {}) {
    this.canvas = canvas
    this.reducedMotion = reducedMotion

    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0) // the ivory ground belongs to the page
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.toneMappingExposure = 1

    this.scene = new Scene()
    this.camera = new PerspectiveCamera(FOV, 1, 0.5, 60)
    this.lighting = createLighting(this.renderer, this.scene)
    this.bouquet = new Bouquet()
    this.scene.add(this.bouquet.group)
    this.ground = createGround(this.bouquet.flowers.length)
    this.scene.add(this.ground.mesh)

    this.shot = { yaw: 0, push: 0, lift: 0 }
    this.view = new Vector3()
    this.lookAt = new Vector3()
    this.time = 0
    this.contextLost = false
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    this.meter = { frames: 0, elapsed: 0 }

    this.interaction = new Interaction(canvas, this.camera, this.bouquet, {
      reducedMotion,
      onReplay: () => this.replay(),
    })

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(canvas.parentElement)
    canvas.addEventListener('webglcontextlost', this.onContextLost)
    canvas.addEventListener('webglcontextrestored', this.onContextRestored)

    this.resize()
    // Compile every shader while the screen is still empty, so nothing stutters later.
    this.renderer.compile(this.scene, this.camera)
    this.render()
    gsap.ticker.add(this.tick)
  }

  // ── Playback ───────────────────────────────────────────────────────────────

  play() {
    this.assembly?.kill()
    this.bouquet.reset()
    this.interaction.reset()

    if (this.reducedMotion) {
      // No choreography: the finished bouquet simply fades in.
      this.bouquet.complete()
      Object.assign(this.shot, { yaw: 0, push: 0, lift: 0 })
      gsap.fromTo(this.canvas, { opacity: 0 }, { opacity: 1, duration: 1.4, ease: 'sine.inOut' })
      this.interaction.setEnabled(true)
      return
    }
    this.assembly = createAssemblyTimeline(this.bouquet, this.shot, {
      onSettled: () => this.interaction.setEnabled(true),
    })
    this.assembly.play(0)
  }

  /** Lets the current picture fade, empties the scene and starts over. */
  replay() {
    if (this.fading) return
    this.interaction.setEnabled(false)
    this.fading = gsap.to(this.canvas, {
      opacity: 0,
      duration: 0.8,
      ease: 'sine.inOut',
      onComplete: () => {
        this.fading = null
        this.play()
        if (!this.reducedMotion) gsap.set(this.canvas, { opacity: 1 })
      },
    })
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  tick = (_, deltaMs) => {
    if (this.contextLost) return
    const dt = Math.min(deltaMs / 1000, 0.05)
    this.time += dt
    this.interaction.update(dt)
    this.render(dt)
    this.adaptQuality(deltaMs)
  }

  render(dt = 0) {
    const { bouquet, camera, interaction, shot } = this
    const { parallax, turn } = interaction

    bouquet.group.rotation.y = shot.yaw + turn.yaw + parallax.x * 0.11
    bouquet.group.rotation.x = turn.pitch - parallax.y * 0.025
    bouquet.group.updateMatrixWorld()

    const elevation = ELEVATION - shot.lift * 0.07 + parallax.y * 0.045
    const azimuth = parallax.x * 0.05
    const distance = this.distance * (1 - shot.push * 0.07)
    camera.position.set(
      Math.sin(azimuth) * Math.cos(elevation) * distance,
      this.center + Math.sin(elevation) * distance,
      Math.cos(azimuth) * Math.cos(elevation) * distance,
    )
    camera.lookAt(this.lookAt.set(0, this.center - shot.push * 0.12, 0))
    camera.updateMatrixWorld()

    this.view.copy(camera.position).normalize().applyAxisAngle(camera.up, -bouquet.group.rotation.y)
    bouquet.update(this.time, dt, { sway: this.reducedMotion ? 0 : 1, view: this.view })
    this.ground.update(bouquet, this.lighting.key.position)
    this.renderer.render(this.scene, camera)
  }

  /** Steps the resolution down if the device cannot hold a fluid frame rate. */
  adaptQuality(deltaMs) {
    if (document.hidden || deltaMs > 250) return
    const m = this.meter
    m.frames++
    m.elapsed += deltaMs
    if (m.elapsed < 1500) return
    const average = m.elapsed / m.frames
    m.frames = m.elapsed = 0
    if (average > 24 && this.pixelRatio > 0.9) {
      this.pixelRatio = Math.max(this.pixelRatio * 0.82, 0.9)
      this.resize()
    }
  }

  // ── Framing ────────────────────────────────────────────────────────────────

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas.parentElement
    if (!width || !height) return
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(width, height, false)
    const { camera } = this
    camera.aspect = width / height

    // Fit the height on wide screens and the width on narrow ones.
    const bouquetHeight = FORM.top - FORM.ground
    const portrait = Math.min(Math.max((1.1 - camera.aspect) / 0.6, 0), 1)
    const tan = Math.tan((FOV * Math.PI) / 360)
    const byHeight = bouquetHeight / lerp(0.7, 0.66, portrait) / (2 * tan)
    const byWidth = (FORM.halfWidth * 2) / lerp(0.8, 0.96, portrait) / (2 * tan * camera.aspect)
    this.distance = Math.max(byHeight, byWidth) + 0.6
    this.center = (FORM.top + FORM.ground) / 2 - 0.06
    this.ground.reach = lerp(0.44, 0.16, portrait)
    camera.updateProjectionMatrix()
    if (!this.contextLost) this.render()
  }

  onContextLost = (e) => {
    e.preventDefault()
    this.contextLost = true
    this.assembly?.pause()
    this.lighting.dispose() // its baked studio light does not survive
  }

  onContextRestored = () => {
    this.contextLost = false
    this.lighting = createLighting(this.renderer, this.scene)
    this.resize()
    this.assembly?.resume()
  }

  dispose() {
    gsap.ticker.remove(this.tick)
    this.assembly?.kill()
    gsap.killTweensOf(this.canvas)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored)
    this.interaction.dispose()
    this.bouquet.dispose()
    this.ground.dispose()
    this.lighting.dispose()
    this.renderer.dispose()
  }
}

import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4 } from 'three'

/**
 * Draws every copy of one geometry (a rose variant, a leaf type…) in a single call.
 * Each copy is a light handle whose fields the choreography writes to.
 */
export class BloomPool {
  constructor(geometry, material, depthMaterial) {
    this.geometry = geometry
    this.material = material
    this.depthMaterial = depthMaterial
    this.handles = []
    this.mesh = null
  }

  add({ heart, outer, seed = 0 }) {
    const handle = { matrix: new Matrix4().makeScale(0, 0, 0), bloom: 0, pulse: 0, heart, outer, seed }
    this.handles.push(handle)
    return handle
  }

  build(parent) {
    const n = this.handles.length
    if (!n) return
    const heart = new Float32Array(n * 3)
    const outer = new Float32Array(n * 3)
    this.handles.forEach((h, i) => {
      h.heart.toArray(heart, i * 3)
      h.outer.toArray(outer, i * 3)
    })
    this.state = new InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('aColorHeart', new InstancedBufferAttribute(heart, 3))
    this.geometry.setAttribute('aColorOuter', new InstancedBufferAttribute(outer, 3))
    this.geometry.setAttribute('aState', this.state)

    this.mesh = new InstancedMesh(this.geometry, this.material, n)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.customDepthMaterial = this.depthMaterial
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }

  sync() {
    if (!this.mesh) return
    const matrices = this.mesh.instanceMatrix
    this.handles.forEach((h, i) => {
      h.matrix.toArray(matrices.array, i * 16)
      this.state.setXYZ(i, h.bloom, h.pulse, h.seed)
    })
    matrices.needsUpdate = true
    this.state.needsUpdate = true
  }

  dispose() {
    this.mesh?.removeFromParent()
    this.mesh?.dispose()
    this.geometry.dispose()
  }
}

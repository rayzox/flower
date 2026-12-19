import {
  BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshDepthMaterial, MeshStandardMaterial, Vector3,
} from 'three'

const RADIAL = 7
const LENGTH = 26

/**
 * Stems are tubes evaluated in the vertex shader along a cubic Bézier whose control
 * points change every frame. Growth re-parametrises the curve: the tip travels along
 * its path instead of a finished stem being stretched into place.
 */
const VERTEX_HEAD = /* glsl */ `
  attribute vec3 aP0, aP1, aP2, aP3;
  attribute vec4 aStem;   // grow, base radius, tip radius, tone
  varying float vT;
  varying float vTone;
  varying float vStemY;
  void stemPoint(out vec3 pos, out vec3 nrm) {
    float grow = aStem.x;
    float t = position.y * grow;
    float s = 1.0 - t;
    vec3 c = s*s*s*aP0 + 3.0*s*s*t*aP1 + 3.0*s*t*t*aP2 + t*t*t*aP3;
    vec3 d = normalize(s*s*(aP1-aP0) + 2.0*s*t*(aP2-aP1) + t*t*(aP3-aP2) + vec3(0.0, 1e-5, 0.0));
    vec3 n = normalize(cross(d, vec3(-0.46, -0.72, 0.52)));
    vec3 b = cross(d, n);
    float r = mix(aStem.y, aStem.z, t) * mix(0.45, 1.0, smoothstep(0.0, 1.0, grow));
    r *= sqrt(1.0 - pow(position.y, 14.0)) * step(0.0005, grow);
    r *= 1.0 + 0.16 * exp(-pow((t - 0.62) * 34.0, 2.0)) + 0.1 * exp(-pow((t - 0.16) * 34.0, 2.0));
    nrm = n * position.x + b * position.z;
    pos = c + nrm * r;
    vT = t; vTone = aStem.w; vStemY = pos.y;
  }
`

export class StemPool {
  constructor(shared) {
    this.stems = []
    this.material = new MeshStandardMaterial({ roughness: 0.66 })
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <beginnormal_vertex>', 'vec3 stemP, objectNormal; stemPoint(stemP, objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed = stemP;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vT; varying float vTone; varying float vStemY; uniform float uCrowding;',
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `
          vec3 deep = vec3(0.115, 0.19, 0.085), fresh = vec3(0.3, 0.4, 0.19);
          diffuseColor.rgb = mix(deep, fresh, clamp(vTone + 0.35 * vT, 0.0, 1.0));
          float shade = mix(1.0, mix(1.0, 0.42, smoothstep(-0.75, 0.15, vStemY)), uCrowding);
          diffuseColor.rgb *= shade;`,
        )
    }
    this.material.customProgramCacheKey = () => 'stem'

    this.depthMaterial = new MeshDepthMaterial()
    this.depthMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
        .replace('#include <begin_vertex>', 'vec3 transformed, stemN; stemPoint(transformed, stemN);')
    }
    this.depthMaterial.customProgramCacheKey = () => 'stem-depth'
  }

  add({ base = 0.03, tip = 0.02, tone = 0.4 } = {}) {
    const stem = {
      p0: new Vector3(), p1: new Vector3(), p2: new Vector3(), p3: new Vector3(),
      grow: 0, base, tip, tone,
    }
    this.stems.push(stem)
    return stem
  }

  build(parent) {
    const geometry = (this.geometry = new InstancedBufferGeometry())
    const position = []
    const index = []
    for (let j = 0; j <= LENGTH; j++) {
      for (let i = 0; i <= RADIAL; i++) {
        const a = (i / RADIAL) * Math.PI * 2
        position.push(Math.cos(a), j / LENGTH, Math.sin(a))
        if (j < LENGTH && i < RADIAL) {
          const k = j * (RADIAL + 1) + i
          const up = k + RADIAL + 1
          index.push(k, k + 1, up + 1, k, up + 1, up)
        }
      }
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    geometry.setIndex(index)

    const n = this.stems.length
    geometry.instanceCount = n
    const attribute = (name, size) => {
      const a = new InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(DynamicDrawUsage)
      geometry.setAttribute(name, a)
      return a
    }
    this.points = ['aP0', 'aP1', 'aP2', 'aP3'].map((name) => attribute(name, 3))
    this.info = attribute('aStem', 4)

    this.mesh = new Mesh(geometry, this.material)
    this.mesh.customDepthMaterial = this.depthMaterial
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    parent.add(this.mesh)
  }

  sync() {
    const [a, b, c, d] = this.points
    this.stems.forEach((s, i) => {
      s.p0.toArray(a.array, i * 3)
      s.p1.toArray(b.array, i * 3)
      s.p2.toArray(c.array, i * 3)
      s.p3.toArray(d.array, i * 3)
      this.info.setXYZW(i, s.grow, s.base, s.tip, s.tone)
    })
    for (const p of this.points) p.needsUpdate = true
    this.info.needsUpdate = true
  }

  dispose() {
    this.mesh?.removeFromParent()
    this.geometry?.dispose()
    this.material.dispose()
    this.depthMaterial.dispose()
  }
}

export function bezierPoint(s, t, out) {
  const u = 1 - t
  return out
    .set(0, 0, 0)
    .addScaledVector(s.p0, u * u * u)
    .addScaledVector(s.p1, 3 * u * u * t)
    .addScaledVector(s.p2, 3 * u * t * t)
    .addScaledVector(s.p3, t * t * t)
}

export function bezierTangent(s, t, out) {
  const u = 1 - t
  return out
    .set(0, 0, 0)
    .addScaledVector(s.p0, -u * u)
    .addScaledVector(s.p1, u * u - 2 * u * t)
    .addScaledVector(s.p2, 2 * u * t - t * t)
    .addScaledVector(s.p3, t * t)
    .normalize()
}

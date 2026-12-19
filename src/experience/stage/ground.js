import { Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three'
import { FORM } from '../bouquet/arrangement.js'

const MAX = 20

/**
 * The floor is invisible; only the shadow is drawn. Each flower head casts a blurred
 * disc whose penumbra widens with height, as it would under a very large softbox.
 */
export function createGround(flowerCount) {
  const count = Math.min(flowerCount, MAX)
  const uniforms = {
    uBlobs: { value: Array.from({ length: MAX }, () => new Vector4(0, 0, 1, 0)) },
    uFoot: { value: 0 },
  }
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vGround;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vGround = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uBlobs[${MAX}];   // x, z, radius, density
      uniform float uFoot;
      varying vec2 vGround;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        float light = 1.0;
        for (int i = 0; i < ${count}; i++) {
          vec2 d = (vGround - uBlobs[i].xy) / uBlobs[i].z;
          light *= 1.0 - uBlobs[i].w * exp(-dot(d, d));
        }
        // Contact shadow where the stems stand.
        vec2 f = vGround - vec2(0.05, -0.04);
        float r = dot(f, f);
        light *= 1.0 - uFoot * (0.34 * exp(-r / 0.16) + 0.16 * exp(-r / 0.9));
        float a = (1.0 - light) * 0.52;
        a += (hash(gl_FragCoord.xy) - 0.5) / 255.0;   // hides banding on the pale ground
        gl_FragColor = vec4(0.33, 0.235, 0.17, clamp(a, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new PlaneGeometry(16, 16), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = FORM.ground
  mesh.renderOrder = -1

  const p = new Vector3()
  return {
    mesh,
    /** How far the shadow travels sideways; shortened on narrow screens. */
    reach: 0.44,
    /** Projects every flower head along the light onto the floor. */
    update(bouquet, lightPosition) {
      const { x: lx, y: ly, z: lz } = lightPosition
      let grown = 0
      bouquet.flowers.forEach((f, i) => {
        grown += f.state.grow
        if (i >= count) return
        p.copy(f.center).applyMatrix4(bouquet.group.matrixWorld)
        const h = Math.max(p.y - FORM.ground, 0)
        const radius = f.size * f.state.scale
        uniforms.uBlobs.value[i].set(
          p.x - (lx / ly) * h * this.reach,
          p.z - (lz / ly) * h * this.reach,
          0.25 + radius * 0.9 + h * 0.11,
          0.12 * Math.min(radius / 0.4, 1.2) * (0.45 + 0.55 * f.state.bloom),
        )
      })
      uniforms.uFoot.value = Math.min((grown / bouquet.flowers.length) * 1.6, 1)
    },
    dispose() {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}

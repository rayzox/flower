import { DoubleSide, MeshDepthMaterial, MeshStandardMaterial } from 'three'

/** Uniforms shared by every plant material; updated once per frame. */
export const createSharedUniforms = () => ({
  uTime: { value: 0 },
  uFlutter: { value: 1 },
  /** 0 while the stems stand apart, 1 once gathered: how much the flowers shade each other. */
  uCrowding: { value: 0 },
})

const VERTEX_HEAD = /* glsl */ `
  attribute vec3 aPosClosed, aPosHalf, aNrmClosed, aNrmHalf;
  attribute vec4 aPetal;      // phase, u, v, tone
  attribute float aOcclusion;
  attribute vec3 aColorHeart, aColorOuter;
  attribute vec3 aState;      // bloom, pulse, seed
  uniform float uTime, uFlutter;
  varying vec4 vPetal;
  varying float vOcclusion;
  varying vec3 vHeart, vOuter, vBouquet;

  // Progress of this petal: each one starts a little after its neighbour.
  float petalProgress() {
    const float SPREAD = 0.75;
    float x = clamp(aState.x * (1.0 + SPREAD) - aPetal.x * SPREAD, 0.0, 1.0);
    float b = x * x * (3.0 - 2.0 * x) + max(aState.x - 1.0, 0.0);
    // A click sends one soft wave from the heart to the outer petals.
    float w = (aState.y * 1.9 - (1.0 - aPetal.x) * 0.9) / 1.0;
    float wave = w > 0.0 && w < 1.0 ? sin(w * 3.14159) : 0.0;
    b -= 0.26 * wave * wave * step(0.001, aState.y);
    b += uFlutter * 0.012 * sin(uTime * 1.1 + aPetal.x * 23.0 + aState.z) * x;
    return b;
  }
  // Quadratic through the closed, half-open and open poses.
  vec3 pose(vec3 a, vec3 m, vec3 c, float b) {
    return a * (2.0 * (b - 0.5) * (b - 1.0)) + m * (4.0 * b * (1.0 - b)) + c * (2.0 * b * (b - 0.5));
  }
`

const FRAGMENT_HEAD = /* glsl */ `
  uniform float uCrowding;
  varying vec4 vPetal;
  varying float vOcclusion;
  varying vec3 vHeart, vOuter, vBouquet;

  // Light dies away towards the middle of the bouquet.
  float bouquetShade() {
    vec3 p = (vBouquet - vec3(0.0, 0.42, 0.0)) / vec3(1.42, 1.3, 1.3);
    float d = length(p);
    float inside = smoothstep(0.42, 1.0, d);
    float under = smoothstep(-1.5, 0.3, vBouquet.y);
    return mix(1.0, mix(0.42, 1.0, inside) * mix(0.82, 1.0, under), uCrowding);
  }
`

// Fine lengthwise relief: the silky grain of a petal, or the ribs of a leaf.
const RELIEF = /* glsl */ `
  vec3 reliefNormal(vec3 n, vec3 viewPos, float h) {
    vec3 sx = dFdx(viewPos), sy = dFdy(viewPos);
    vec3 r1 = cross(sy, n), r2 = cross(n, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(max(abs(det), 1e-9) * n - grad);
  }
`
const HEIGHT = {
  petal: 'sin(vPetal.y * 30.0 + sin(vPetal.z * 6.0) * 1.6) * 0.00022 * smoothstep(0.1, 0.5, vPetal.z) + sin(vPetal.y * 11.0 + vPetal.z * 3.0) * 0.0009 * vPetal.z',
  leaf: 'sin(vPetal.z * 34.0 - abs(vPetal.y) * 8.0) * 0.0006 - 0.003 * exp(-vPetal.y * vPetal.y * 90.0)',
  ribbon: '0.0',
}

const SURFACE = {
  petal: /* glsl */ `
    float tone = clamp(vPetal.w, 0.0, 1.0);
    vec3 tint = mix(vHeart, vOuter, clamp(tone * 0.75 + 0.35 * smoothstep(0.1, 1.0, vPetal.z), 0.0, 1.0));
    float rim = smoothstep(0.72, 1.0, max(abs(vPetal.y) * 0.96, vPetal.z));
    tint = mix(tint, mix(tint, vec3(1.0, 0.955, 0.9), 0.42), rim);
    float veins = sin(vPetal.y * 34.0 + sin(vPetal.z * 5.0) * 1.2) * 0.5 + 0.5;
    tint *= 1.0 - 0.045 * veins * smoothstep(0.05, 0.4, vPetal.z) * (1.0 - rim);
    tint = mix(tint, tint * vec3(0.95, 0.93, 0.74), (1.0 - smoothstep(0.0, 0.32, vPetal.z)) * 0.7);
    if (vPetal.w > 1.5) tint = vec3(0.68, 0.45, 0.16);`,
  leaf: /* glsl */ `
    vec3 tint = mix(vHeart, vOuter, 0.25 + 0.6 * vPetal.z);
    float e = abs(vPetal.y);
    float ribs = sin((vPetal.z * 26.0 - e * 7.0)) * 0.5 + 0.5;
    tint *= 1.0 - 0.1 * pow(ribs, 5.0) * smoothstep(0.05, 0.3, e);
    tint = mix(tint, vOuter * 1.35, (1.0 - smoothstep(0.02, 0.11, e)) * 0.5);
    tint = mix(tint, vOuter * 1.15, smoothstep(0.86, 1.0, e) * 0.35);
    if (gl_FrontFacing) tint = mix(tint, vec3(dot(tint, vec3(0.33))) * vec3(1.0, 1.1, 0.95), 0.35) * 1.12;`,
  ribbon: /* glsl */ `
    vec3 tint = mix(vHeart, vOuter, vPetal.w);
    tint *= 1.0 - 0.1 * smoothstep(0.86, 0.9, abs(vPetal.y)) * (1.0 - smoothstep(0.93, 0.96, abs(vPetal.y)));`,
}

const GLOW = { petal: 0.13, leaf: 0.04, ribbon: 0.06 }
const ROUGHNESS = { petal: 0.78, leaf: 0.62, ribbon: 0.46 }

/** @param {'petal'|'leaf'|'ribbon'} kind */
export function createBloomMaterial(kind, shared) {
  const material = new MeshStandardMaterial({ roughness: ROUGHNESS[kind], metalness: 0, side: DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace(
        '#include <beginnormal_vertex>',
        /* glsl */ `
        float bloomB = petalProgress();
        vec3 objectNormal = normalize(pose(aNrmClosed, aNrmHalf, normal, bloomB) + vec3(0.0, 1e-5, 0.0));`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        vec3 transformed = pose(aPosClosed, aPosHalf, position, bloomB);
        vPetal = aPetal; vOcclusion = aOcclusion; vHeart = aColorHeart; vOuter = aColorOuter;
        vBouquet = (instanceMatrix * vec4(transformed, 1.0)).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}${RELIEF}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        ${SURFACE[kind]}
        float shade = vOcclusion * bouquetShade();
        // Occluded petal tissue turns warmer rather than grey.
        diffuseColor.rgb = tint * mix(tint, vec3(1.0), clamp(shade * 0.8 + 0.2, 0.0, 1.0)) * mix(0.5, 1.0, shade);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        // Dissolves before it gets finer than a pixel.
        float grain = 1.0 - smoothstep(0.012, 0.05, fwidth(vPetal.y));
        normal = reliefNormal(normal, -vViewPosition, (${HEIGHT[kind]}) * grain);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        // Light scattered through thin tissue, strongest at grazing angles.
        float graze = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
        totalEmissiveRadiance += tint * shade * ${GLOW[kind].toFixed(3)} * (0.6 + 1.2 * graze);`,
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
        reflectedLight.indirectDiffuse *= mix(0.55, 1.0, shade);
        reflectedLight.indirectSpecular *= shade * shade;`,
      )
  }
  material.customProgramCacheKey = () => `bloom-${kind}`
  return material
}

/** Matching depth pass, so the shadows open together with the petals. */
export function createBloomDepthMaterial(shared) {
  const material = new MeshDepthMaterial({ side: DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = pose(aPosClosed, aPosHalf, position, petalProgress());',
      )
  }
  material.customProgramCacheKey = () => 'bloom-depth'
  return material
}

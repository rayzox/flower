import gsap from 'gsap'
import { createRandom } from './utils/math.js'

/**
 * The assembly, from nothing to a finished bouquet. The stages overlap so that
 * something is always coming to rest while the next thing begins.
 *
 * @param {import('./bouquet/Bouquet.js').Bouquet} bouquet
 * @param {{yaw:number, push:number, lift:number}} shot  camera move, rests at zero
 */
export function createAssemblyTimeline(bouquet, shot, { onSettled } = {}) {
  const r = createRandom(7)
  const { flowers, greenery, sprays, ribbon, fallen } = bouquet
  const tl = gsap.timeline({ paused: true })

  const STEMS = 0.9
  const LEAVES = 2.7
  const FLOWERS = 4.6
  const BLOOM_GAP = 0.44
  const GATHER = 10.6
  const FINISH = 13.2

  // One slow camera move runs underneath everything.
  tl.fromTo(shot, { yaw: -0.62 }, { yaw: 0, duration: 18.4, ease: 'sine.inOut' }, 0)
  tl.fromTo(shot, { push: 1, lift: 1 }, { push: 0, lift: 0, duration: 14.5, ease: 'power2.inOut' }, 0.4)

  // 1 ─ Stems find their way up, the first one alone.
  tl.addLabel('stems', STEMS)
  flowers.forEach(({ state }, i) => {
    const at = i === 0 ? 0 : 0.55 + i * 0.12 + r.jitter(0.12)
    tl.to(state, { grow: 1, duration: r.range(3, 4.1), ease: 'power2.inOut' }, STEMS + at)
  })

  // 2 ─ Leaves unfold from the lower nodes upwards.
  tl.addLabel('leaves', LEAVES)
  flowers.forEach(({ leaves }, i) => {
    leaves.forEach(({ state, t }) => {
      const at = i * 0.1 + (t - 0.4) * 4 + r.range(0, 0.35)
      tl.to(state, { open: 1, duration: r.range(2, 2.9), ease: 'power2.out' }, LEAVES + 0.9 + at)
    })
  })

  // 3 ─ One bud after another swells, then opens. The hero waits for a held breath.
  tl.addLabel('flowers', FLOWERS)
  flowers.forEach(({ state, type, hero }, i) => {
    const at = FLOWERS + 0.3 + i * BLOOM_GAP + r.jitter(0.1) + (hero ? 0.7 : 0)
    const opening = { peony: 4.6, rose: 4, tulip: 3.1 }[type] + (hero ? 0.8 : 0)
    tl.to(state, { scale: 0.62, duration: 1.3, ease: 'power2.out' }, at)
    tl.to(state, { scale: 1, duration: opening * 0.8, ease: 'sine.inOut' }, at + 0.95)
    tl.to(state, { bloom: 1, duration: opening, ease: 'power1.inOut' }, at + 0.6)
  })

  // 4 ─ The loose stems are drawn together, back rows first.
  tl.addLabel('gather', GATHER)
  flowers.forEach(({ state, hero }, i) => {
    const at = GATHER + i * 0.07 + r.range(0, 0.35) + (hero ? 0.2 : 0)
    tl.to(state, { gather: 1, duration: r.range(3, 3.9), ease: 'power2.inOut' }, at)
  })

  // 5 ─ Greenery and small flowers fill the spaces between.
  tl.addLabel('finish', FINISH)
  greenery.forEach(({ state, leaves }, i) => {
    const at = FINISH - 0.5 + (i % 7) * 0.17 + r.range(0, 0.2)
    tl.set(state, { gather: 0.72 }, at)
    tl.to(state, { grow: 1, duration: 2.6, ease: 'power2.out' }, at)
    tl.to(state, { gather: 1, duration: 3.2, ease: 'sine.inOut' }, at)
    leaves.forEach((leaf) => {
      const reach = (leaf.t - 0.55) * 2.2
      tl.to(leaf.state, { open: 1, duration: r.range(1.7, 2.3), ease: 'power2.out' }, at + 0.75 + reach)
    })
  })
  sprays.forEach(({ state }, i) => {
    const at = FINISH + 0.7 + i * 0.14
    tl.set(state, { gather: 0.8 }, at)
    tl.to(state, { grow: 1, duration: 1.9, ease: 'power2.out' }, at)
    tl.to(state, { gather: 1, duration: 2.4, ease: 'sine.inOut' }, at)
    tl.to(state, { flower: 1, duration: 2.5, ease: 'power1.out' }, at + 1.25)
  })

  // The ribbon closes the gesture.
  tl.addLabel('ribbon', FINISH + 2.4)
  tl.to(ribbon.state, { wrap: 1, duration: 1.7, ease: 'power2.inOut' }, 'ribbon')
  tl.to(ribbon.state, { bow: 1, duration: 2.5, ease: 'power2.out' }, 'ribbon+=1.45')

  // Settling: a few petals let go, and the flowers breathe out once.
  tl.addLabel('settle', 'ribbon+=2.9')
  flowers.forEach(({ state }, i) => {
    tl.to(state, { bloom: 0.94, duration: 0.9, ease: 'sine.inOut' }, `settle+=${0.2 + i * 0.025}`)
    tl.to(state, { bloom: 1, duration: 1.6, ease: 'sine.inOut' }, `settle+=${1.1 + i * 0.025}`)
  })
  fallen.forEach(({ state }, i) => {
    tl.to(state, { fall: 1, duration: 2.9 + i * 0.3, ease: 'sine.inOut' }, `settle+=${0.15 + i * 0.6}`)
  })
  tl.call(() => onSettled?.(), null, 'settle+=1.6')

  return tl
}

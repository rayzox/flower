import { Color } from 'three'

const swatch = (heart, outer) => ({ heart: new Color(heart), outer: new Color(outer) })

/** Colours as [heart of the flower, outer petals]. */
export const PETALS = {
  dustyPink: swatch('#bb5f68', '#e2a5a3'),
  blush: swatch('#e2958d', '#f8d8cd'),
  cream: swatch('#f0c48f', '#fbeed6'),
  warmWhite: swatch('#f3dcb6', '#fffaee'),
  peach: swatch('#e0875c', '#f7c6a4'),
  rosewood: swatch('#a5535c', '#cd8788'),
}

export const GREENS = {
  deep: swatch('#2f4a2c', '#4d6b43'),
  botanical: swatch('#41603a', '#68875a'),
  sage: swatch('#78906f', '#a5b698'),
  silver: swatch('#8b9e88', '#b9c6b1'),
}

export const RIBBON = swatch('#d8a89f', '#f2d8cf')

/** A copy with a slight natural drift in hue, saturation and lightness. */
export function vary({ heart, outer }, random, amount = 1) {
  const h = random.jitter(0.009 * amount)
  const s = random.jitter(0.05 * amount)
  const l = random.jitter(0.028 * amount)
  return {
    heart: heart.clone().offsetHSL(h, s, l),
    outer: outer.clone().offsetHSL(h, s, l * 0.7),
  }
}

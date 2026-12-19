/**
 * The composition, drawn as seen from the front.
 * x, y  position on the dome of the bouquet, each in [-1, 1]
 * back  sits on the far half of the dome
 * size  radius of the open flower
 * order when it blooms during the assembly (the hero peony comes last)
 */
export const FLOWERS = [
  // Front
  { type: 'peony', x: -0.16, y: 0.16, size: 0.62, color: 'blush', order: 16, hero: true },
  { type: 'rose', x: 0.43, y: -0.12, size: 0.5, color: 'dustyPink', order: 13 },
  { type: 'rose', x: -0.66, y: -0.22, size: 0.46, color: 'cream', order: 11 },
  { type: 'peony', x: 0.4, y: 0.52, size: 0.54, color: 'warmWhite', order: 14 },
  { type: 'rose', x: -0.5, y: 0.64, size: 0.46, color: 'peach', order: 9 },
  { type: 'rose', x: -0.1, y: -0.44, size: 0.43, color: 'rosewood', order: 15 },
  { type: 'tulip', x: 0.86, y: 0.2, size: 0.37, color: 'blush', order: 7 },
  { type: 'tulip', x: -0.93, y: 0.26, size: 0.37, color: 'dustyPink', order: 8 },
  { type: 'rose', x: 0.8, y: -0.36, size: 0.35, color: 'peach', order: 12 },
  // Crown
  { type: 'tulip', x: 0.04, y: 0.95, size: 0.41, color: 'peach', order: 5 },
  { type: 'tulip', x: 0.66, y: 0.74, size: 0.35, color: 'warmWhite', order: 6, back: true },
  // Back: fills the silhouette and rewards turning the bouquet
  { type: 'rose', x: -0.28, y: 0.78, size: 0.4, color: 'dustyPink', order: 2, back: true },
  { type: 'peony', x: 0.3, y: 0.36, size: 0.5, color: 'blush', order: 0, back: true },
  { type: 'rose', x: -0.6, y: 0.2, size: 0.43, color: 'cream', order: 1, back: true },
  { type: 'rose', x: 0.74, y: -0.08, size: 0.4, color: 'rosewood', order: 3, back: true },
  { type: 'rose', x: -0.08, y: -0.2, size: 0.42, color: 'peach', order: 4, back: true },
  { type: 'tulip', x: -0.72, y: 0.66, size: 0.35, color: 'warmWhite', order: 10, back: true },
]

/** Airy sprays of small flowers; reach is how far they stand out of the dome. */
export const SPRAYS = [
  { x: -0.42, y: -0.5, reach: 1.1, color: 'warmWhite' },
  { x: 0.1, y: 0.56, reach: 1.2, color: 'warmWhite' },
  { x: 0.64, y: 0.22, reach: 1.14, color: 'blush' },
  { x: -0.68, y: 0.28, reach: 1.18, color: 'warmWhite' },
  { x: -0.22, y: 0.86, reach: 1.22, color: 'blush' },
  { x: 0.36, y: 0.9, reach: 1.22, color: 'warmWhite' },
  { x: 0.28, y: -0.58, reach: 1.08, color: 'blush' },
  { x: -0.94, y: -0.06, reach: 1.16, color: 'blush' },
  { x: 0.97, y: -0.1, reach: 1.16, color: 'warmWhite' },
  { x: 0.2, y: 0.1, reach: 1.12, color: 'warmWhite', back: true },
  { x: -0.5, y: -0.1, reach: 1.12, color: 'blush', back: true },
]

/** Greenery. collar: broad leaves under the flowers; filler: the same, deep between them; eucalyptus: long arching branches. */
export const GREENERY = [
  { type: 'eucalyptus', x: -0.9, y: 0.6, reach: 1.42, color: 'sage' },
  { type: 'eucalyptus', x: 0.9, y: 0.54, reach: 1.42, color: 'silver' },
  { type: 'eucalyptus', x: -1.0, y: -0.18, reach: 1.36, color: 'silver' },
  { type: 'eucalyptus', x: 1.0, y: -0.24, reach: 1.38, color: 'sage' },
  { type: 'eucalyptus', x: 0.3, y: 0.97, reach: 1.36, color: 'sage', back: true },
  { type: 'eucalyptus', x: -0.4, y: 0.9, reach: 1.38, color: 'silver', back: true },
  { type: 'collar', x: -0.5, y: -0.6, reach: 1.04, color: 'deep' },
  { type: 'collar', x: 0.02, y: -0.98, reach: 1.0, color: 'botanical' },
  { type: 'collar', x: 0.56, y: -0.6, reach: 1.04, color: 'deep' },
  { type: 'collar', x: -0.86, y: -0.46, reach: 1.06, color: 'botanical' },
  { type: 'collar', x: 0.9, y: -0.48, reach: 1.06, color: 'botanical' },
  { type: 'filler', x: 0.12, y: 0.0, reach: 0.74, color: 'botanical' },
  { type: 'filler', x: 0.18, y: 0.4, reach: 0.74, color: 'deep' },
  { type: 'filler', x: -0.46, y: -0.12, reach: 0.74, color: 'botanical' },
  { type: 'filler', x: -0.56, y: 0.36, reach: 0.74, color: 'deep' },
  { type: 'filler', x: 0.6, y: 0.14, reach: 0.74, color: 'deep' },
  { type: 'filler', x: 0.0, y: 0.7, reach: 0.74, color: 'botanical', back: true },
  { type: 'collar', x: -0.7, y: -0.74, reach: 1.0, color: 'deep' },
  { type: 'collar', x: 0.74, y: -0.74, reach: 1.0, color: 'deep' },
  { type: 'collar', x: 0.4, y: -0.5, reach: 1.04, color: 'deep', back: true },
  { type: 'collar', x: -0.4, y: -0.5, reach: 1.04, color: 'deep', back: true },
]

/** Shared proportions, in scene units. */
export const FORM = {
  ground: -2.05,
  neck: -0.86,
  dome: { y: 0.5, rx: 1.02, ry: 0.93, rz: 0.93 },
  /** Extents used by the camera to frame the piece. */
  top: 2.12,
  halfWidth: 1.54,
}

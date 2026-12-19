import {
  BackSide, BoxGeometry, Color, DirectionalLight, FrontSide, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, PCFShadowMap, PMREMGenerator, Scene,
} from 'three'

/** A daylight studio: one large soft key from the upper left, warm bounce, faint rim. */
export function createLighting(renderer, scene) {
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const environment = createSoftboxEnvironment(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.5

  const group = new Group()

  const key = new DirectionalLight('#fff1e0', 2.95)
  key.position.set(-4.4, 6.2, 3.9)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 5
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.022
  key.shadow.intensity = 0.85
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.7, bottom: -2.7, near: 2, far: 14 })

  const fill = new DirectionalLight('#ffe9e0', 0.6)
  fill.position.set(3, 0.6, 6)

  const rim = new DirectionalLight('#fff6ea', 0.7)
  rim.position.set(2.5, 3.5, -5)

  const ambient = new HemisphereLight('#fffaf2', '#dcb8a0', 0.62)

  group.add(key, fill, rim, ambient)
  scene.add(group)

  return {
    key,
    dispose() {
      key.dispose()
      environment.dispose()
      group.removeFromParent()
      scene.environment = null
    },
  }
}

/** Image-based light rendered from a few glowing panels, so no HDR file is needed. */
function createSoftboxEnvironment(renderer) {
  const room = new Scene()
  const box = new BoxGeometry()
  const materials = []
  const panel = (color, strength, position, scale, side) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: side ?? FrontSide })
    materials.push(material)
    const mesh = new Mesh(box, material)
    mesh.position.set(...position)
    mesh.scale.set(...scale)
    room.add(mesh)
  }
  panel('#e9ddcb', 0.75, [0, 0, 0], [20, 12, 20], BackSide)
  panel('#fff6e8', 6, [-6, 3.5, 5], [0.2, 5, 6])
  panel('#fffaf2', 4, [0, 5.8, 0], [9, 0.2, 9])
  panel('#f7dcd2', 1.6, [8, 1, 2], [0.2, 5, 6])

  const pmrem = new PMREMGenerator(renderer)
  const target = pmrem.fromScene(room, 0.06)
  pmrem.dispose()
  box.dispose()
  materials.forEach((m) => m.dispose())
  return target
}

import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import {
  CANAL_HALF_WIDTH,
  LOOP_LENGTH,
  QUAY_HEIGHT,
  QUAY_WIDTH,
  canalCenterX,
  canalYawAt,
  mulberry32,
} from './constants'
import { buildElmTree, createElmTreeMaterials } from './trees'
import {
  createAmsterdamBench,
  createAmsterdamHouseboat,
  createCurvedBoxStrip,
  createOrnateLamp,
} from './propsCraft'

export interface StreetPropsBuild {
  group: THREE.Group
  mooredBoats: THREE.Group[]
  treeCanopies: THREE.Object3D[]
  lampLights: THREE.PointLight[]
}

export function buildStreetProps(
  textures: ProceduralTextures,
  isNight: boolean,
  seed = 2026
): StreetPropsBuild {
  const rand = mulberry32(seed)
  const group = new THREE.Group()
  const mooredBoats: THREE.Group[] = []
  const treeCanopies: THREE.Object3D[] = []
  const lampLights: THREE.PointLight[] = []

  const quayWallMat = new THREE.MeshStandardMaterial({
    map: textures.quayBrick,
    normalMap: textures.brickNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.9,
  })

  const copingMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x5c616a : 0x82878f,
    roughness: 0.62,
    metalness: 0.12,
  })

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.cobbleRoughness,
    roughness: 0.8,
    metalness: 0.06,
  })

  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0x4b1d1b,
    roughness: 0.42,
    metalness: 0.68,
  })

  const xxxMat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd1,
    roughness: 0.55,
  })

  const elmMats = createElmTreeMaterials(isNight)

  const teakMat = new THREE.MeshStandardMaterial({
    map: textures.teakDeck,
    roughness: 0.48,
    metalness: 0.08,
  })

  const hullColors = [0x1a2c3d, 0x203b2a, 0x5a231f, 0xeae4d6, 0x22252b]
  const hullMats = hullColors.map(
    (c) =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.3,
        metalness: 0.12,
        clearcoat: 0.65,
        clearcoatRoughness: 0.22,
      })
  )
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6e1a, roughness: 0.7 })

  const canalBedMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x040916 : 0x0b1d18,
    roughness: 1.0,
  })

  // Curved canal bed beneath the water
  const bed = new THREE.Mesh(
    createCurvedBoxStrip(0, CANAL_HALF_WIDTH * 2 + 4, 0.2, -1.6, 64),
    canalBedMat
  )
  group.add(bed)

  const bridgeZs = [-72, -24, 24, 72]
  const isNearBridge = (z: number, pad = 6.2) =>
    bridgeZs.some((bz) => Math.abs(z - bz) < pad)

  const bollardGeo = new THREE.CylinderGeometry(0.075, 0.11, 0.78, 10)
  const bollardRingGeo = new THREE.TorusGeometry(0.082, 0.014, 6, 12)
  const bollardCapGeo = new THREE.SphereGeometry(0.078, 10, 8)
  const xxxGeo = new THREE.BoxGeometry(0.055, 0.04, 0.02)

  // Reusable curved tapered hull for realistic moored Amsterdam sloops (zero boxy hulls!)
  const mooredHullShape = new THREE.Shape()
  mooredHullShape.moveTo(0, 2.35)
  mooredHullShape.quadraticCurveTo(0.76, 1.2, 0.78, -0.3)
  mooredHullShape.quadraticCurveTo(0.74, -1.7, 0.52, -2.1)
  mooredHullShape.lineTo(-0.52, -2.1)
  mooredHullShape.quadraticCurveTo(-0.74, -1.7, -0.78, -0.3)
  mooredHullShape.quadraticCurveTo(-0.76, 1.2, 0, 2.35)
  const mooredHullGeo = new THREE.ExtrudeGeometry(mooredHullShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  })
  mooredHullGeo.rotateX(Math.PI * 0.5)
  const tarpMat = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.88 })
  const trashMat = new THREE.MeshStandardMaterial({ color: 0x1a3326, roughness: 0.48, metalness: 0.65 })
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x22201e, roughness: 0.6, metalness: 0.85 })
  const ringGeo = new THREE.TorusGeometry(0.09, 0.022, 6, 12)

  // Build both gracefully curving quays!
  for (const side of [-1, 1] as const) {
    // Curved brick quay wall
    const wall = new THREE.Mesh(
      createCurvedBoxStrip(side * (CANAL_HALF_WIDTH + 0.3), 0.62, QUAY_HEIGHT + 1.5, (QUAY_HEIGHT - 1.5) * 0.5, 96),
      quayWallMat
    )
    wall.receiveShadow = true
    group.add(wall)

    // Curved Belgian bluestone coping rim
    const coping = new THREE.Mesh(
      createCurvedBoxStrip(side * (CANAL_HALF_WIDTH + 0.32), 0.78, 0.14, QUAY_HEIGHT + 0.03, 96),
      copingMat
    )
    coping.receiveShadow = true
    group.add(coping)

    // Curved cobblestone quay deck (trimmed cleanly to HOUSE_LINE_X so it never clips into house fronts!)
    const quay = new THREE.Mesh(
      createCurvedBoxStrip(side * (CANAL_HALF_WIDTH + QUAY_WIDTH * 0.5 + 0.35), QUAY_WIDTH + 0.9, 0.2, QUAY_HEIGHT - 0.07, 96),
      cobbleMat
    )
    quay.receiveShadow = true
    group.add(quay)

    // Amsterdammertjes bollards following the canal curve
    for (let z = -LOOP_LENGTH * 0.5 + 3; z < LOOP_LENGTH * 0.5; z += 5.5) {
      if (isNearBridge(z, 5.5)) continue
      const cx = canalCenterX(z)
      const yaw = canalYawAt(z)
      const b = new THREE.Group()
      b.position.set(cx + side * (CANAL_HALF_WIDTH + 0.65), QUAY_HEIGHT, z)
      b.rotation.y = yaw

      const shaft = new THREE.Mesh(bollardGeo, bollardMat)
      shaft.position.y = 0.39
      shaft.castShadow = true
      b.add(shaft)

      const ring = new THREE.Mesh(bollardRingGeo, bollardMat)
      ring.rotation.x = Math.PI * 0.5
      ring.position.y = 0.72
      b.add(ring)

      const cap = new THREE.Mesh(bollardCapGeo, bollardMat)
      cap.position.y = 0.79
      b.add(cap)

      for (let k = 0; k < 3; k++) {
        const xMark = new THREE.Mesh(xxxGeo, xxxMat)
        xMark.position.set(-side * 0.092, 0.34 + k * 0.12, 0)
        xMark.rotation.y = Math.PI * 0.5
        b.add(xMark)
      }
      group.add(b)
    }

    // Classic Amsterdam canal-side park benches facing the water!
    for (let z = -LOOP_LENGTH * 0.5 + 16; z < LOOP_LENGTH * 0.5; z += 32) {
      if (isNearBridge(z, 8.5)) continue
      const cx = canalCenterX(z)
      const yaw = canalYawAt(z)
      const bench = createAmsterdamBench()
      bench.position.set(cx + side * (CANAL_HALF_WIDTH + 1.85), QUAY_HEIGHT, z)
      bench.rotation.y = yaw + (side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5)
      group.add(bench)

      // Classic Amsterdam dark-green cast-iron trash bin beside select benches
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.84, 10), trashMat)
      bin.position.set(cx + side * (CANAL_HALF_WIDTH + 1.85), QUAY_HEIGHT + 0.42, z + 1.45)
      bin.castShadow = true
      group.add(bin)

      // Wrought-iron mooring ring mounted on the brick quay wall
      const mRing = new THREE.Mesh(ringGeo, ringMat)
      mRing.position.set(cx + side * (CANAL_HALF_WIDTH - 0.02), QUAY_HEIGHT - 0.35, z)
      mRing.rotation.y = yaw + Math.PI * 0.5
      group.add(mRing)
    }

    // Botanical Amsterdam Elm Trees (Iepen)
    let treeIdx = 0
    for (let z = -LOOP_LENGTH * 0.5 + 9; z < LOOP_LENGTH * 0.5; z += 16) {
      if (isNearBridge(z, 7.8)) continue
      const cx = canalCenterX(z)
      const { tree, canopy } = buildElmTree(elmMats, -side, 5000 + side * 100 + treeIdx * 31)
      tree.position.set(cx + side * (CANAL_HALF_WIDTH + 1.45), QUAY_HEIGHT, z + (rand() - 0.5) * 1.2)
      canopy.userData.phase = rand() * Math.PI * 2
      treeCanopies.push(canopy)
      group.add(tree)
      treeIdx++
    }

    // Ornate Amsterdam Kroonlantaarn Streetlamps
    for (let z = -LOOP_LENGTH * 0.5 + 12; z < LOOP_LENGTH * 0.5; z += 24) {
      if (isNearBridge(z, 5.0)) continue
      const cx = canalCenterX(z)
      const yaw = canalYawAt(z)
      const lx = cx + side * (CANAL_HALF_WIDTH + 0.88)
      const lamp = createOrnateLamp(isNight)
      lamp.position.set(lx, QUAY_HEIGHT, z)
      lamp.rotation.y = yaw
      group.add(lamp)

      if (isNight && Math.abs(z) < 60 && side === -1) {
        const pt = new THREE.PointLight(0xffb552, 22, 24, 1.6)
        pt.position.set(lx - side * 0.6, QUAY_HEIGHT + 4.4, z)
        group.add(pt)
        lampLights.push(pt)
      }
    }

    // Iconic Amsterdam Houseboats (Woonboten) + moored sloops following the curve!
    let slot = 0
    for (let z = -LOOP_LENGTH * 0.5 + 11; z < LOOP_LENGTH * 0.5; z += 24) {
      if (isNearBridge(z, 10.5)) continue
      const cx = canalCenterX(z)
      const yaw = canalYawAt(z)

      if (slot % 3 === 1) {
        // Place an authentic Amsterdam Houseboat (Woonboot) tucked cleanly against the quay!
        const hb = createAmsterdamHouseboat(textures, isNight, 800 + side * 50 + slot * 17)
        hb.position.set(cx + side * (CANAL_HALF_WIDTH - 1.38), 0.04, z)
        hb.rotation.y = yaw
        hb.userData.phase = rand() * Math.PI * 2
        group.add(hb)
        mooredBoats.push(hb)
      } else if (rand() > 0.25) {
        const moored = new THREE.Group()
        moored.position.set(cx + side * (CANAL_HALF_WIDTH - 0.96), 0.04, z)
        moored.rotation.y = yaw + (rand() > 0.5 ? 0 : Math.PI)
        moored.userData.phase = rand() * Math.PI * 2

        const hullMat = hullMats[Math.floor(rand() * hullMats.length)]
        const hull = new THREE.Mesh(mooredHullGeo, hullMat)
        hull.position.y = 0.44
        hull.castShadow = true
        moored.add(hull)

        // Braided hemp fender trim + varnished mahogany coaming rail matching player sloep!
        const ropeTrim = new THREE.Mesh(
          new THREE.TorusGeometry(0.78, 0.042, 6, 20),
          new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.95 })
        )
        ropeTrim.rotation.x = Math.PI * 0.5
        ropeTrim.scale.set(1.02, 2.75, 1)
        ropeTrim.position.set(0, 0.38, 0.05)
        moored.add(ropeTrim)

        if (rand() > 0.42) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 3.2), teakMat)
          deck.position.set(0, 0.46, -0.1)
          moored.add(deck)

          // Cozy cream bench cushions + steering console
          const benchCush = new THREE.Mesh(
            new THREE.BoxGeometry(1.02, 0.1, 0.46),
            new THREE.MeshStandardMaterial({ color: isNight ? 0xa49078 : 0xf0e6d2, roughness: 0.82 })
          )
          benchCush.position.set(0, 0.54, 0.85)
          moored.add(benchCush)

          const helmPost = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.45, 0.22),
            new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.4 })
          )
          helmPost.position.set(0, 0.65, -0.55)
          moored.add(helmPost)

          if (!isNight && rand() > 0.35) {
            const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.12), orangeMat)
            cushion.position.set(0.26, 0.63, 0.88)
            cushion.rotation.y = 0.3
            moored.add(cushion)
          }
        } else {
          const tarp = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 3.1, 10, 1, false, 0, Math.PI), tarpMat)
          tarp.rotation.z = Math.PI * 0.5
          tarp.rotation.y = Math.PI * 0.5
          tarp.scale.set(1, 0.38, 1)
          tarp.position.set(0, 0.45, -0.15)
          moored.add(tarp)
        }

        group.add(moored)
        mooredBoats.push(moored)
      }
      slot++
    }
  }

  return { group, mooredBoats, treeCanopies, lampLights }
}

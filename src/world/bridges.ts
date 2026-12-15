import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import {
  BRIDGE_SPACING,
  BRIDGES_PER_LOOP,
  CANAL_HALF_WIDTH,
  LOOP_LENGTH,
  QUAY_HEIGHT,
  canalCenterX,
  canalYawAt,
  mulberry32,
} from './constants'
import { createAmsterdamStreetSign } from './propsCraft'

export interface BridgesBuild {
  group: THREE.Group
  bridgeZs: number[]
  buntingMeshes: THREE.Mesh[]
}

// Detailed authentic Dutch Omafiets bicycle (spokes, mudguards, chain guard, rear rack, wicker basket & tulips!)
function buildDutchBicycle(
  frameColor: number,
  ironMat: THREE.Material,
  tireMat: THREE.Material,
  hasBasket: boolean
): THREE.Group {
  const bike = new THREE.Group()
  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.36, metalness: 0.62 })
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.2, metalness: 0.92 })
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4f2c18, roughness: 0.72 })
  const wickerMat = new THREE.MeshStandardMaterial({ color: 0xa67a44, roughness: 0.92 })
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.028, 8, 22)
  const rimGeo = new THREE.TorusGeometry(0.295, 0.012, 6, 22)
  const fenderGeo = new THREE.TorusGeometry(0.35, 0.018, 6, 14, Math.PI * 0.95)
  const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.58, 4)
  const tubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6)

  for (const wx of [-0.52, 0.52]) {
    const wheelGroup = new THREE.Group()
    wheelGroup.position.set(wx, 0.34, 0)

    wheelGroup.add(new THREE.Mesh(wheelGeo, tireMat))
    wheelGroup.add(new THREE.Mesh(rimGeo, chromeMat))

    // 6 wire spokes per wheel
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat)
      spoke.rotation.z = (s / 6) * Math.PI
      wheelGroup.add(spoke)
    }

    // Curved mudguard (spatbord) arching over top of each wheel
    const fender = new THREE.Mesh(fenderGeo, frameMat)
    fender.rotation.z = 0.05
    wheelGroup.add(fender)

    bike.add(wheelGroup)
  }

  // Classic Omafiets step-through frame
  const seatTube = new THREE.Mesh(tubeGeo, frameMat)
  seatTube.scale.set(1, 0.62, 1)
  seatTube.position.set(-0.18, 0.58, 0)
  seatTube.rotation.z = 0.22
  bike.add(seatTube)

  const downTube = new THREE.Mesh(tubeGeo, frameMat)
  downTube.scale.set(1, 0.74, 1)
  downTube.position.set(0.11, 0.48, 0)
  downTube.rotation.z = -1.02
  bike.add(downTube)

  const upperStay = new THREE.Mesh(tubeGeo, frameMat)
  upperStay.scale.set(0.85, 0.68, 0.85)
  upperStay.position.set(0.12, 0.62, 0)
  upperStay.rotation.z = -1.12
  bike.add(upperStay)

  const fork = new THREE.Mesh(tubeGeo, frameMat)
  fork.scale.set(1, 0.72, 1)
  fork.position.set(0.43, 0.64, 0)
  fork.rotation.z = 0.24
  bike.add(fork)

  // Enclosed Dutch chain guard (kettingkast)
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.05), frameMat)
  chainGuard.position.set(-0.31, 0.34, 0.04)
  bike.add(chainGuard)

  // Rear Dutch luggage rack (bagagedrager)
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.16), ironMat)
  rack.position.set(-0.54, 0.72, 0)
  bike.add(rack)
  const rackStay = new THREE.Mesh(tubeGeo, ironMat)
  rackStay.scale.set(0.6, 0.42, 0.6)
  rackStay.position.set(-0.54, 0.52, 0.06)
  bike.add(rackStay)

  // Swept cruiser handlebars + brown leather grips + chrome headlamp
  const handlebar = new THREE.Mesh(tubeGeo, chromeMat)
  handlebar.scale.set(0.9, 0.48, 0.9)
  handlebar.position.set(0.33, 1.0, 0)
  handlebar.rotation.x = Math.PI * 0.5
  bike.add(handlebar)

  for (const gz of [-0.22, 0.22]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.11, 6), leatherMat)
    grip.rotation.x = Math.PI * 0.5
    grip.position.set(0.31, 1.0, gz)
    bike.add(grip)
  }

  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, 0.065, 8), chromeMat)
  headlamp.rotation.z = Math.PI * 0.5
  headlamp.position.set(0.48, 0.84, 0)
  bike.add(headlamp)

  // Sprung brown leather saddle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.15), leatherMat)
  saddle.position.set(-0.24, 0.93, 0)
  bike.add(saddle)

  // Iconic Dutch front wicker basket with tulips on select bikes!
  if (hasBasket) {
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.3), wickerMat)
    basket.position.set(0.56, 0.86, 0)
    bike.add(basket)

    const tulipMat = new THREE.MeshStandardMaterial({ color: 0xe8482c, roughness: 0.7 })
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f5e2e, roughness: 0.8 })
    const greens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), stemMat)
    greens.position.set(0.56, 0.98, 0)
    bike.add(greens)
    for (const tz of [-0.06, 0, 0.06]) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), tulipMat)
      fl.position.set(0.57, 1.05, tz)
      bike.add(fl)
    }
  }

  return bike
}

export function buildCanalBridges(
  textures: ProceduralTextures,
  isNight: boolean,
  seed = 777
): BridgesBuild {
  const rand = mulberry32(seed)
  const group = new THREE.Group()
  const bridgeZs: number[] = []
  const buntingMeshes: THREE.Mesh[] = []

  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickVariants[0],
    normalMap: textures.brickNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.brickRoughness,
    roughness: 0.88,
    metalness: 0.05,
  })

  const stoneMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x998e7b : 0xcbc0ab,
    roughness: 0.74,
    metalness: 0.05,
  })

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.cobble,
    normalMap: textures.cobbleNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.cobbleRoughness,
    roughness: 0.82,
  })

  const railingMat = new THREE.MeshStandardMaterial({
    color: 0x152920,
    roughness: 0.38,
    metalness: 0.72,
  })

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.9 })

  // Radiant vintage teardrop Edison filament bulb material
  const bulbMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xfff8dc : 0xede6d8,
    emissive: isNight ? new THREE.Color(0xffc95e) : new THREE.Color(0x000000),
    emissiveIntensity: isNight ? 3.8 : 0.0,
    roughness: 0.12,
    transparent: !isNight,
    opacity: isNight ? 1.0 : 0.65,
  })

  const buntingColors = [0xff6a13, 0xff8c2b, 0xae1c28, 0xf7f5ef, 0x21468b, 0xff6a13]
  const buntingMats = buntingColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide })
  )

  const spanHalf = CANAL_HALF_WIDTH + 1.2
  const archHalf = CANAL_HALF_WIDTH - 1.15
  const archHeight = 3.55
  const deckPeak = 4.65
  const bridgeDepth = 6.8

  const bridgeShape = new THREE.Shape()
  bridgeShape.moveTo(-spanHalf, -0.8)
  bridgeShape.lineTo(-spanHalf, QUAY_HEIGHT + 0.2)
  bridgeShape.quadraticCurveTo(0, deckPeak + 1.45, spanHalf, QUAY_HEIGHT + 0.2)
  bridgeShape.lineTo(spanHalf, -0.8)
  bridgeShape.lineTo(archHalf, -0.8)
  const archSegs = 28
  for (let i = 0; i <= archSegs; i++) {
    const theta = (i / archSegs) * Math.PI
    bridgeShape.lineTo(Math.cos(theta) * archHalf, Math.sin(theta) * archHeight)
  }
  bridgeShape.lineTo(-spanHalf, -0.8)

  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: bridgeDepth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  })
  bridgeGeo.translate(0, 0, -bridgeDepth * 0.5)

  // Delicate teardrop Edison glass bulb geometry (replaces oversized spheres!)
  const bulbGeo = new THREE.SphereGeometry(0.056, 10, 10)
  bulbGeo.scale(0.88, 1.38, 0.88)

  const socketGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.06, 6)
  const postGeo = new THREE.BoxGeometry(0.075, 1.02, 0.075)
  const flagTriGeo = new THREE.ConeGeometry(0.24, 0.44, 3)

  // Warm radiant optical halo sprite for Night Edison bulbs
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 64
  const gctx = glowCanvas.getContext('2d')!
  const gr = gctx.createRadialGradient(32, 32, 1, 32, 32, 30)
  gr.addColorStop(0, 'rgba(255,252,225,1.0)')
  gr.addColorStop(0.28, 'rgba(255,204,102,0.58)')
  gr.addColorStop(0.62, 'rgba(255,160,55,0.18)')
  gr.addColorStop(1, 'rgba(255,130,30,0)')
  gctx.fillStyle = gr
  gctx.fillRect(0, 0, 64, 64)
  const haloMat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(glowCanvas),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const bikeColors = [0x1c1e21, 0x7a1f24, 0x1e4a38, 0xd47d2a, 0x26416b, 0x4c2b48]
  const streetNames = ['REGULIERSGRACHT', 'KEIZERSGRACHT', 'HERENGRACHT', 'BROUWERSGRACHT']

  for (let i = 0; i < BRIDGES_PER_LOOP; i++) {
    const bz = -LOOP_LENGTH * 0.5 + i * BRIDGE_SPACING + BRIDGE_SPACING * 0.5
    bridgeZs.push(bz)

    const bridge = new THREE.Group()
    bridge.position.set(canalCenterX(bz), 0, bz)
    bridge.rotation.y = canalYawAt(bz)

    // Main brick masonry arch
    const masonry = new THREE.Mesh(bridgeGeo, brickMat)
    masonry.castShadow = true
    masonry.receiveShadow = true
    bridge.add(masonry)

    // Sandstone arch crown keystone — cleanly proud of brick face (zero Z-fighting!)
    const keystoneGeo = new THREE.BoxGeometry(0.42, 0.42, bridgeDepth + 0.22)
    const keystone = new THREE.Mesh(keystoneGeo, stoneMat)
    keystone.position.set(0, archHeight + 0.08, 0)
    bridge.add(keystone)

    // Proudly mounted Amsterdam enamel street nameplate on wrought-iron bracket facing approaching boats!
    const streetSign = createAmsterdamStreetSign(streetNames[i % streetNames.length])
    streetSign.position.set(-spanHalf + 0.85, QUAY_HEIGHT + 1.82, bridgeDepth * 0.5 + 0.42)
    bridge.add(streetSign)

    // Dark iron mounting post supporting the street nameplate cleanly
    const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.58, 8), railingMat)
    signPost.position.set(-spanHalf + 0.85, QUAY_HEIGHT + 1.48, bridgeDepth * 0.5 + 0.42)
    bridge.add(signPost)

    // Wrought-iron railings & parked detailed Dutch Omafiets bicycles
    const railSteps = 18
    for (const zSide of [-1, 1] as const) {
      const rz = zSide * (bridgeDepth * 0.5 - 0.14)
      const railPts: THREE.Vector3[] = []
      for (let s = 0; s <= railSteps; s++) {
        const t = s / railSteps
        const x = THREE.MathUtils.lerp(-spanHalf, spanHalf, t)
        const deckY =
          (1 - t) * (1 - t) * (QUAY_HEIGHT + 0.2) +
          2 * (1 - t) * t * (deckPeak + 1.45) +
          t * t * (QUAY_HEIGHT + 0.2)
        railPts.push(new THREE.Vector3(x, deckY + 0.96, rz))

        if (s % 2 === 0) {
          const post = new THREE.Mesh(postGeo, railingMat)
          post.position.set(x, deckY + 0.5, rz)
          bridge.add(post)
        }
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts)
      bridge.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 24, 0.042, 6, false), railingMat))

      const midPts = railPts.map((p) => new THREE.Vector3(p.x, p.y - 0.42, p.z))
      bridge.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midPts), 24, 0.022, 6, false),
          railingMat
        )
      )

      const bikesOnSide = 2 + Math.floor(rand() * 2)
      for (let b = 0; b < bikesOnSide; b++) {
        const bt = 0.22 + rand() * 0.56
        const bx = THREE.MathUtils.lerp(-spanHalf, spanHalf, bt)
        const y0 = QUAY_HEIGHT + 0.2
        const y1 = deckPeak + 1.45
        const by = (1 - bt) * (1 - bt) * y0 + 2 * (1 - bt) * bt * y1 + bt * bt * y0 + 0.065
        const bSlope = Math.atan2((1 - 2 * bt) * (y1 - y0), spanHalf)
        const bike = buildDutchBicycle(
          bikeColors[Math.floor(rand() * bikeColors.length)],
          railingMat,
          tireMat,
          rand() > 0.45
        )
        bike.position.set(bx, by, rz - zSide * 0.26)
        bike.rotation.y = (rand() - 0.5) * 0.16
        bike.rotation.z = bSlope
        bike.rotation.x = zSide * 0.1
        bridge.add(bike)
      }
    }

    // Cross-street cobbles positioned cleanly OUTSIDE the quay coping (zero Z-fighting flicker!)
    const sideRoadGeo = new THREE.BoxGeometry(14, 0.16, bridgeDepth + 2.2)
    for (const xSide of [-1, 1] as const) {
      const sideRoad = new THREE.Mesh(sideRoadGeo, roadMat)
      sideRoad.position.set(xSide * (spanHalf + 7.25), QUAY_HEIGHT - 0.08, 0)
      sideRoad.receiveShadow = true
      bridge.add(sideRoad)
    }

    // Refined Amsterdam arch Edison filament bulbs along a dark iron festoon cable
    const numBulbs = 13
    for (const zFace of [-1, 1] as const) {
      const fz = zFace * (bridgeDepth * 0.5 + 0.08)
      const archPts: THREE.Vector3[] = []
      for (let k = 0; k <= numBulbs; k++) {
        const theta = (k / numBulbs) * Math.PI
        archPts.push(
          new THREE.Vector3(
            Math.cos(theta) * (archHalf - 0.06),
            Math.sin(theta) * (archHeight - 0.05),
            fz
          )
        )
      }
      const cableCurve = new THREE.CatmullRomCurve3(archPts)
      bridge.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 28, 0.018, 6, false), railingMat))

      for (let k = 1; k < numBulbs; k++) {
        const p = archPts[k]
        const sock = new THREE.Mesh(socketGeo, railingMat)
        sock.position.set(p.x, p.y - 0.025, fz)
        bridge.add(sock)

        const bulb = new THREE.Mesh(bulbGeo, bulbMat)
        bulb.position.set(p.x, p.y - 0.095, fz)
        bridge.add(bulb)

        if (isNight) {
          const halo = new THREE.Sprite(haloMat)
          halo.position.set(p.x, p.y - 0.095, fz)
          halo.scale.set(0.58, 0.58, 1)
          bridge.add(halo)
        }
      }
    }

    // 4 Classical Brick & Sandstone Bridge Corner Piers (cleanly offset from masonry faces)
    for (const xSide of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.38, 0.68), brickMat)
        pier.position.set(xSide * (spanHalf - 0.16), QUAY_HEIGHT + 0.72, zSide * (bridgeDepth * 0.5 - 0.12))
        pier.castShadow = true
        bridge.add(pier)

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.8), stoneMat)
        cap.position.set(xSide * (spanHalf - 0.16), QUAY_HEIGHT + 1.48, zSide * (bridgeDepth * 0.5 - 0.12))
        bridge.add(cap)
      }
    }

    // Koningsdag Festive Orange & Dutch Bunting strung across the canal (Day mode)
    if (!isNight) {
      const buntingZOffsets = [-bridgeDepth * 0.5 - 3.2, bridgeDepth * 0.5 + 3.2]
      for (const bOff of buntingZOffsets) {
        const ropePts: THREE.Vector3[] = []
        const segs = 16
        for (let s = 0; s <= segs; s++) {
          const u = s / segs
          const x = THREE.MathUtils.lerp(-CANAL_HALF_WIDTH - 6.0, CANAL_HALF_WIDTH + 6.0, u)
          const sag = Math.sin(u * Math.PI) * 1.9
          ropePts.push(new THREE.Vector3(x, 7.6 - sag, bOff))
        }
        const curve = new THREE.CatmullRomCurve3(ropePts)
        bridge.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 5, false), railingMat))

        const flagCount = 22
        for (let f = 1; f < flagCount; f++) {
          const p = curve.getPoint(f / flagCount)
          const tri = new THREE.Mesh(flagTriGeo, buntingMats[f % buntingMats.length])
          tri.position.set(p.x, p.y - 0.22, p.z)
          tri.rotation.x = Math.PI
          tri.rotation.y = (rand() - 0.5) * 0.35
          tri.userData.phase = rand() * Math.PI * 2
          bridge.add(tri)
          buntingMeshes.push(tri)
        }
      }
    }

    group.add(bridge)
  }

  return { group, bridgeZs, buntingMeshes }
}

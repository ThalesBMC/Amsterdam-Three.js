import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import {
  CANAL_HALF_WIDTH,
  LOOP_LENGTH,
  QUAY_HEIGHT,
  canalCenterX,
  canalYawAt,
  mulberry32,
  wrapZ,
} from './constants'

export interface TrafficBoat {
  group: THREE.Group
  laneX: number
  speed: number // signed Z velocity
  phase: number
  z: number
}

interface CyclistParts {
  root: THREE.Group
  frontWheel: THREE.Group
  rearWheel: THREE.Group
  leftLeg: THREE.Group
  rightLeg: THREE.Group
  leftCalf: THREE.Group
  rightCalf: THREE.Group
  scarf: THREE.Mesh
  frameMat: THREE.MeshStandardMaterial
  coatMat: THREE.MeshStandardMaterial
  hairMat: THREE.MeshStandardMaterial
  scarfMat: THREE.MeshStandardMaterial
}

export interface BridgeCyclist {
  group: THREE.Group
  bridgeZ: number
  dir: number
  x: number
  speed: number
  lead: CyclistParts
  companion: CyclistParts
  hasCompanion: boolean
  companionBackOffset: number
  companionSideOffset: number
  pedalPhase: number
}

export interface CanalDuck {
  group: THREE.Group
  baseX: number
  z: number
  phase: number
  scatterVel: number
}

export interface LivingCanal {
  group: THREE.Group
  boats: TrafficBoat[]
  cyclists: BridgeCyclist[]
  ducks: CanalDuck[]
  particles: THREE.Points
  update: (dt: number, elapsed: number, playerZ: number, playerX: number) => boolean // returns true if a cyclist just passed overhead
  scatterDucks: (playerZ: number) => void
}

export function buildLivingCanal(
  textures: ProceduralTextures,
  isNight: boolean,
  bridgeZs: number[],
  seed = 9001
): LivingCanal {
  const rand = mulberry32(seed)
  const group = new THREE.Group()

  const woodMat = new THREE.MeshStandardMaterial({ map: textures.wood, roughness: 0.58 })
  const hullColors = [0x1c3547, 0x5c261f, 0x1e402f, 0xede6d8, 0x2c2838]
  const shirtColors = isNight
    ? [0x3b4d70, 0x6b4c3b, 0x3b5954, 0x7a5e34]
    : [0xff6b1a, 0xff8a2b, 0xf2f0eb, 0x264b8c, 0xff6b1a]

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.8 })
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe296,
    emissive: new THREE.Color(0xffb647),
    emissiveIntensity: isNight ? 2.6 : 0,
  })
  const balloonMat = new THREE.MeshStandardMaterial({ color: 0xff6a13, roughness: 0.35 })

  // 1. Passing classy Amsterdam wooden sloep cruisers (clean 1m+ clearance from houseboats & player center lane!)
  const boats: TrafficBoat[] = []
  const lanes = [-3.25, 3.25, -3.15, 3.3]
  const cushionMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xb59c7e : 0xf2e8d5,
    roughness: 0.85,
  })
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdfb256, roughness: 0.24, metalness: 0.9 })
  const teakMat = new THREE.MeshPhysicalMaterial({
    map: textures.teakDeck,
    roughness: 0.36,
    clearcoat: 0.65,
  })

  // Tapered sloep hull shape for traffic boats
  const tHullShape = new THREE.Shape()
  tHullShape.moveTo(0, 2.55)
  tHullShape.quadraticCurveTo(0.86, 1.3, 0.88, -0.35)
  tHullShape.quadraticCurveTo(0.84, -1.9, 0.6, -2.35)
  tHullShape.lineTo(-0.6, -2.35)
  tHullShape.quadraticCurveTo(-0.84, -1.9, -0.88, -0.35)
  tHullShape.quadraticCurveTo(-0.86, 1.3, 0, 2.55)
  const tHullGeo = new THREE.ExtrudeGeometry(tHullShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  tHullGeo.rotateX(Math.PI * 0.5)

  for (let i = 0; i < lanes.length; i++) {
    const b = new THREE.Group()
    const hullMat = new THREE.MeshPhysicalMaterial({
      color: hullColors[i % hullColors.length],
      roughness: 0.26,
      metalness: 0.14,
      clearcoat: 0.75,
    })

    const hull = new THREE.Mesh(tHullGeo, hullMat)
    hull.position.y = 0.48
    hull.castShadow = true
    b.add(hull)

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 3.6), teakMat)
    deck.position.set(0, 0.49, -0.15)
    b.add(deck)

    // Cozy cream leather bench seats + varnished helm console + spoked wheel matching player sloep!
    const seatA = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.52), cushionMat)
    seatA.position.set(0, 0.58, -1.35)
    b.add(seatA)
    const seatB = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.52), cushionMat)
    seatB.position.set(0, 0.58, 0.75)
    b.add(seatB)

    const tHelm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.26), woodMat)
    tHelm.position.set(0, 0.68, -0.55)
    b.add(tHelm)
    const tWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 18), woodMat)
    tWheel.position.set(0, 0.88, -0.72)
    tWheel.rotation.x = 0.32
    b.add(tWheel)

    // Curved braided hemp fender trim
    const tRope = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.045, 6, 22),
      new THREE.MeshStandardMaterial({ color: 0xbba47d, roughness: 0.95 })
    )
    tRope.rotation.x = Math.PI * 0.5
    tRope.scale.set(1.02, 2.75, 1)
    tRope.position.set(0, 0.42, 0.08)
    b.add(tRope)

    // Brass stern mast (clean bow without distracting point light)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.65, 6), brassMat)
    mast.position.set(0, 0.82, -2.1)
    b.add(mast)

    if (!isNight) {
      const pennant = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), balloonMat)
      pennant.position.set(0, 1.04, -2.28)
      pennant.rotation.y = Math.PI * 0.5
      b.add(pennant)
    }

    const dir = i % 2 === 0 ? 1 : -1
    b.rotation.y = dir === 1 ? 0 : Math.PI
    const startZ = -LOOP_LENGTH * 0.45 + i * 46
    b.position.set(lanes[i], 0.02, startZ)
    group.add(b)

    boats.push({
      group: b,
      laneX: lanes[i],
      speed: dir * (1.7 + rand() * 0.9),
      phase: rand() * Math.PI * 2,
      z: startZ,
    })
  }

  // 2. Anatomically proportioned Amsterdam Omafiets Cyclists with spinning spoked wheels,
  // coats, fluttering scarves, articulated arms, and animated pedaling legs!
  const cyclists: BridgeCyclist[] = []
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.9 })
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.2, metalness: 0.92 })
  const bikeFrameColors = [0x1c2228, 0x6b1d22, 0x1a4232, 0x243b5c, 0x9c6222, 0x3b2a47]
  const coatColors = isNight
    ? [0x263248, 0x4a3529, 0x243b36, 0x5c3e26, 0x4d232b, 0x2f3b4a, 0x524833]
    : [0xc46b29, 0x273c59, 0x3b5941, 0x8f2d28, 0xc79238, 0x4b3559, 0x2d5e63, 0xd45b24]
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x1f2530, roughness: 0.85 })
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.7 })
  const hairColors = [0x2b1e16, 0x5e4126, 0x8f6b3a, 0x1b1918, 0xa86438]
  const scarfColors = [0xd95826, 0xc79834, 0x8f2228, 0x2e597a, 0xe0d6c2, 0x2d6647]
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: new THREE.Color(0xff1e1e),
    emissiveIntensity: isNight ? 2.6 : 0.2,
  })

  const wheelGeo = new THREE.TorusGeometry(0.32, 0.028, 8, 22)
  const rimGeo = new THREE.TorusGeometry(0.295, 0.011, 6, 22)
  const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.58, 4)
  const fenderGeo = new THREE.TorusGeometry(0.35, 0.016, 6, 14, Math.PI * 0.95)
  const tubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6)

  const buildCyclistModel = (seedIdx: number): CyclistParts => {
    const root = new THREE.Group()
    const frameMat = new THREE.MeshStandardMaterial({
      color: bikeFrameColors[seedIdx % bikeFrameColors.length],
      roughness: 0.36,
      metalness: 0.62,
    })
    const coatMat = new THREE.MeshStandardMaterial({
      color: coatColors[seedIdx % coatColors.length],
      roughness: 0.82,
    })
    const hairMat = new THREE.MeshStandardMaterial({
      color: hairColors[seedIdx % hairColors.length],
      roughness: 0.78,
    })
    const scarfMat = new THREE.MeshStandardMaterial({
      color: scarfColors[seedIdx % scarfColors.length],
      roughness: 0.88,
      side: THREE.DoubleSide,
    })

    const makeWheel = (wx: number) => {
      const wg = new THREE.Group()
      wg.position.set(wx, 0.34, 0)
      wg.add(new THREE.Mesh(wheelGeo, tireMat))
      wg.add(new THREE.Mesh(rimGeo, chromeMat))
      for (let s = 0; s < 6; s++) {
        const sp = new THREE.Mesh(spokeGeo, chromeMat)
        sp.rotation.z = (s / 6) * Math.PI
        wg.add(sp)
      }
      root.add(wg)

      const fender = new THREE.Mesh(fenderGeo, frameMat)
      fender.position.set(wx, 0.34, 0)
      fender.rotation.z = 0.05
      root.add(fender)
      return wg
    }

    const rearWheel = makeWheel(-0.52)
    const frontWheel = makeWheel(0.52)

    const seatTube = new THREE.Mesh(tubeGeo, frameMat)
    seatTube.scale.set(1, 0.62, 1)
    seatTube.position.set(-0.18, 0.58, 0)
    seatTube.rotation.z = 0.22
    root.add(seatTube)

    const downTube = new THREE.Mesh(tubeGeo, frameMat)
    downTube.scale.set(1, 0.72, 1)
    downTube.position.set(0.11, 0.48, 0)
    downTube.rotation.z = -1.02
    root.add(downTube)

    const fork = new THREE.Mesh(tubeGeo, frameMat)
    fork.scale.set(1, 0.72, 1)
    fork.position.set(0.43, 0.64, 0)
    fork.rotation.z = 0.24
    root.add(fork)

    const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.05), frameMat)
    chainGuard.position.set(-0.31, 0.34, 0.04)
    root.add(chainGuard)

    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.16), frameMat)
    rack.position.set(-0.54, 0.71, 0)
    root.add(rack)

    const handlebar = new THREE.Mesh(tubeGeo, chromeMat)
    handlebar.scale.set(0.9, 0.48, 0.9)
    handlebar.position.set(0.32, 1.0, 0)
    handlebar.rotation.x = Math.PI * 0.5
    root.add(handlebar)

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.14), shoeMat)
    saddle.position.set(-0.24, 0.92, 0)
    root.add(saddle)

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), lanternMat)
    headlight.position.set(0.51, 0.85, 0)
    root.add(headlight)
    const taillight = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), tailLightMat)
    taillight.position.set(-0.74, 0.71, 0)
    root.add(taillight)

    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.12, 6, 10), trouserMat)
    hips.rotation.x = Math.PI * 0.5
    hips.position.set(-0.23, 0.98, 0)
    root.add(hips)

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 8, 12), coatMat)
    torso.scale.set(0.86, 1.0, 1.18)
    torso.position.set(-0.14, 1.27, 0)
    torso.rotation.z = -0.26
    torso.castShadow = true
    root.add(torso)

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.12, 8), skinMat)
    neck.position.set(-0.04, 1.54, 0)
    root.add(neck)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 12), skinMat)
    head.scale.set(1.02, 1.12, 0.94)
    head.position.set(-0.02, 1.66, 0)
    root.add(head)

    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat)
    hair.position.set(-0.04, 1.68, 0)
    hair.rotation.z = 0.25
    root.add(hair)

    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.12), scarfMat)
    scarf.position.set(-0.22, 1.5, 0.05)
    scarf.rotation.z = 0.18
    root.add(scarf)

    for (const s of [-1, 1] as const) {
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 6, 8), coatMat)
      upperArm.position.set(-0.02, 1.32, s * 0.18)
      upperArm.rotation.z = 0.58
      root.add(upperArm)

      const foreArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.24, 6, 8), coatMat)
      foreArm.position.set(0.18, 1.12, s * 0.21)
      foreArm.rotation.z = 0.92
      root.add(foreArm)

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), skinMat)
      hand.position.set(0.32, 1.0, s * 0.22)
      root.add(hand)
    }

    const makeLeg = (zOff: number) => {
      const hipPivot = new THREE.Group()
      hipPivot.position.set(-0.22, 0.96, zOff)
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.28, 6, 8), trouserMat)
      thigh.position.set(0, -0.17, 0)
      hipPivot.add(thigh)

      const kneePivot = new THREE.Group()
      kneePivot.position.set(0, -0.35, 0)
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 6, 8), trouserMat)
      calf.position.set(0, -0.16, 0)
      kneePivot.add(calf)

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.08), shoeMat)
      shoe.position.set(0.04, -0.33, 0)
      kneePivot.add(shoe)

      hipPivot.add(kneePivot)
      root.add(hipPivot)
      return { hipPivot, kneePivot }
    }

    const left = makeLeg(0.11)
    const right = makeLeg(-0.11)
    return {
      root,
      frontWheel,
      rearWheel,
      leftLeg: left.hipPivot,
      rightLeg: right.hipPivot,
      leftCalf: left.kneePivot,
      rightCalf: right.kneePivot,
      scarf,
      frameMat,
      coatMat,
      hairMat,
      scarfMat,
    }
  }

  const recolorCyclist = (p: CyclistParts) => {
    p.frameMat.color.setHex(bikeFrameColors[Math.floor(rand() * bikeFrameColors.length)])
    p.coatMat.color.setHex(coatColors[Math.floor(rand() * coatColors.length)])
    p.hairMat.color.setHex(hairColors[Math.floor(rand() * hairColors.length)])
    p.scarfMat.color.setHex(scarfColors[Math.floor(rand() * scarfColors.length)])
  }

  for (let i = 0; i < bridgeZs.length; i++) {
    const bz = bridgeZs[i]
    const cyc = new THREE.Group()
    cyc.position.set(canalCenterX(bz), 0, bz)
    cyc.rotation.y = canalYawAt(bz)

    const lead = buildCyclistModel(i)
    const companion = buildCyclistModel(i + 3)
    const hasCompanion = i % 2 === 1
    companion.root.visible = hasCompanion

    cyc.add(lead.root)
    cyc.add(companion.root)

    const dir = i % 2 === 0 ? 1 : -1
    const startX = (rand() - 0.5) * 18
    group.add(cyc)

    cyclists.push({
      group: cyc,
      bridgeZ: bz,
      dir,
      x: startX,
      speed: 3.1 + rand() * 1.4,
      lead,
      companion,
      hasCompanion,
      companionBackOffset: 1.75,
      companionSideOffset: 0.72,
      pedalPhase: rand() * Math.PI * 2,
    })
  }

  // 3. Anatomically sculpted Amsterdam Mallard Ducks (Wilde Eend) with plumage & water ripple rings!
  const ducks: CanalDuck[] = []

  // Procedural feathered mallard plumage texture for body/wings
  const dfc = document.createElement('canvas')
  dfc.width = dfc.height = 256
  const dfctx = dfc.getContext('2d')!
  const dgrad = dfctx.createLinearGradient(0, 0, 0, 256)
  dgrad.addColorStop(0, '#4f4338') // Warm chestnut-brown back
  dgrad.addColorStop(0.45, '#8c857b') // Soft grey-buff flanks
  dgrad.addColorStop(0.72, '#5c3122') // Rich chestnut breast
  dgrad.addColorStop(1, '#3b3530')
  dfctx.fillStyle = dgrad
  dfctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 420; i++) {
    dfctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,235,0.12)' : 'rgba(28,22,18,0.16)'
    dfctx.fillRect(rand() * 256, rand() * 256, 12 + rand() * 16, 2)
  }
  const duckFeatherTex = new THREE.CanvasTexture(dfc)
  duckFeatherTex.colorSpace = THREE.SRGBColorSpace

  const duckBodyMat = new THREE.MeshStandardMaterial({
    map: duckFeatherTex,
    roughness: 0.78,
    metalness: 0.04,
  })
  const duckChestMat = new THREE.MeshStandardMaterial({ color: 0x5c2c1e, roughness: 0.82 })
  const duckCollarMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.72 })
  const duckHeadMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f5438, // Iridescent Mallard drake emerald green!
    roughness: 0.24,
    metalness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  })
  const speculumMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b4796, // Iridescent royal-blue Mallard wing patch
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.7,
  })
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.42 })
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: 0x09090b, roughness: 0.05, clearcoat: 1.0 })
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x262428, roughness: 0.75 })
  const rippleMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0x6c8cc2 : 0xdce6e8,
    transparent: true,
    opacity: isNight ? 0.16 : 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  })

  // Sculpted LatheGeometry Mallard torso (tapered chest to upturned tail)
  const duckProfile = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(0.08, -0.28),
    new THREE.Vector2(0.17, -0.15),
    new THREE.Vector2(0.20, 0.0),
    new THREE.Vector2(0.18, 0.16),
    new THREE.Vector2(0.13, 0.28),
    new THREE.Vector2(0.05, 0.36),
    new THREE.Vector2(0.001, 0.38),
  ]
  const duckBodyGeo = new THREE.LatheGeometry(duckProfile, 16)
  duckBodyGeo.rotateX(Math.PI * 0.5)
  duckBodyGeo.scale(1.0, 0.78, 1.0)

  const wingGeo = new THREE.SphereGeometry(0.16, 12, 10)
  wingGeo.scale(0.32, 0.62, 1.48)

  const billGeo = new THREE.SphereGeometry(0.06, 10, 8)
  billGeo.scale(0.95, 0.42, 1.85)

  const rippleRingGeo = new THREE.RingGeometry(0.26, 0.38, 24)
  rippleRingGeo.rotateX(-Math.PI * 0.5)

  const femaleHeadMat = new THREE.MeshStandardMaterial({
    map: duckFeatherTex,
    color: 0x9c866d, // Soft mottled brown female Mallard hen!
    roughness: 0.78,
  })
  const femaleBeakMat = new THREE.MeshStandardMaterial({ color: 0xc97f32, roughness: 0.48 })

  // 22 sculpted Amsterdam Mallard ducks (drakes, hens & cozy pairs/families along the canal!)
  for (let i = 0; i < 22; i++) {
    const isFemale = i % 3 === 1
    const isDuckling = i % 5 === 4
    const d = new THREE.Group()

    const body = new THREE.Mesh(duckBodyGeo, duckBodyMat)
    body.position.set(0, 0.09, 0)
    body.castShadow = true
    d.add(body)

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), isFemale ? femaleHeadMat : duckChestMat)
    chest.scale.set(0.95, 0.85, 0.9)
    chest.position.set(0, 0.11, -0.18)
    d.add(chest)

    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(wingGeo, duckBodyMat)
      wing.position.set(s * 0.165, 0.13, 0.02)
      wing.rotation.set(0.08, s * 0.12, -s * 0.22)
      d.add(wing)

      const spec = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.055, 0.11), speculumMat)
      spec.position.set(s * 0.205, 0.13, 0.08)
      d.add(spec)
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.19, 8), tailMat)
    tail.position.set(0, 0.17, 0.32)
    tail.rotation.x = 0.95
    d.add(tail)

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.14, -0.22),
      new THREE.Vector3(0, 0.24, -0.26),
      new THREE.Vector3(0, 0.33, -0.23),
    ])
    const neckMat = isFemale ? femaleHeadMat : duckHeadMat
    const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 8, 0.062, 10, false), neckMat)
    d.add(neck)

    if (!isFemale) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.015, 6, 14), duckCollarMat)
      collar.rotation.x = Math.PI * 0.45
      collar.position.set(0, 0.22, -0.25)
      d.add(collar)
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), neckMat)
    head.scale.set(0.92, 0.92, 1.15)
    head.position.set(0, 0.36, -0.24)
    d.add(head)

    for (const s of [-1, 1] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat)
      eye.position.set(s * 0.072, 0.38, -0.28)
      d.add(eye)
    }

    const beak = new THREE.Mesh(billGeo, isFemale ? femaleBeakMat : beakMat)
    beak.position.set(0, 0.335, -0.37)
    beak.rotation.x = 0.08
    d.add(beak)

    const ring = new THREE.Mesh(rippleRingGeo, rippleMat)
    ring.position.y = 0.012
    d.add(ring)

    // Scale ducklings slightly smaller & cluster pairs naturally near the banks
    if (isDuckling) d.scale.setScalar(0.68)

    const side = i % 2 === 0 ? -1 : 1
    const bx = side * (CANAL_HALF_WIDTH - 1.9 - rand() * 2.2)
    const bz = -LOOP_LENGTH * 0.48 + (i / 22) * LOOP_LENGTH + (rand() - 0.5) * 4.5
    d.position.set(canalCenterX(bz) + bx, 0.01, bz)
    group.add(d)

    ducks.push({ group: d, baseX: bx, z: bz, phase: rand() * Math.PI * 2, scatterVel: 0 })
  }

  // 4. Atmospheric floating particles (Koningsdag golden petals/confetti vs Van Gogh starlight fireflies!)
  const pCount = isNight ? 240 : 180
  const pPos = new Float32Array(pCount * 3)
  const pPhases = new Float32Array(pCount)
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (rand() - 0.5) * 26
    pPos[i * 3 + 1] = 0.6 + rand() * 11
    pPos[i * 3 + 2] = (rand() - 0.5) * LOOP_LENGTH
    pPhases[i] = rand() * Math.PI * 2
  }
  const pGeo = new THREE.BufferGeometry()
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))

  // Soft radial-glow circular sprite texture so fireflies & petals look lush, not square
  const spCanvas = document.createElement('canvas')
  spCanvas.width = 32
  spCanvas.height = 32
  const spCtx = spCanvas.getContext('2d')!
  const grad = spCtx.createRadialGradient(16, 16, 1, 16, 16, 15)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.35, 'rgba(255,240,185,0.85)')
  grad.addColorStop(1, 'rgba(255,200,90,0)')
  spCtx.fillStyle = grad
  spCtx.fillRect(0, 0, 32, 32)
  const spTex = new THREE.CanvasTexture(spCanvas)

  const pMat = new THREE.PointsMaterial({
    color: isNight ? 0xffe27a : 0xffaa52,
    map: spTex,
    size: isNight ? 0.36 : 0.26,
    transparent: true,
    opacity: isNight ? 0.92 : 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const particles = new THREE.Points(pGeo, pMat)
  group.add(particles)

  const spanHalf = CANAL_HALF_WIDTH + 1.2
  const deckPeak = 4.65
  const deckY0 = QUAY_HEIGHT + 0.2
  const deckY1 = deckPeak + 1.45

  // Exact bridge deck surface height + tangent slope at any local X along the arch
  const sampleBridgeDeck = (lx: number): { y: number; slope: number } => {
    if (lx <= -spanHalf || lx >= spanHalf) {
      return { y: deckY0 + 0.06, slope: 0 }
    }
    const t = (lx + spanHalf) / (spanHalf * 2)
    const y = (1 - t) * (1 - t) * deckY0 + 2 * (1 - t) * t * deckY1 + t * t * deckY0
    const slope = Math.atan2((1 - 2 * t) * (deckY1 - deckY0), spanHalf)
    // +0.065 clears the 0.03 bridge bevel + tire bottom so wheels roll cleanly ON TOP of the deck
    return { y: y + 0.065, slope }
  }

  return {
    group,
    boats,
    cyclists,
    ducks,
    particles,
    scatterDucks(playerZ: number) {
      for (const d of ducks) {
        if (Math.abs(d.z - playerZ) < 22) {
          d.scatterVel = (d.baseX >= 0 ? 1 : -1) * 3.2
        }
      }
    },
    update(dt: number, elapsed: number, playerZ: number, _playerX: number): boolean {
      let bellTrigger = false

      // Update traffic boats following the graceful Amsterdam canal S-curve
      for (const b of boats) {
        b.z = wrapZ(b.z + b.speed * dt, playerZ)
        const cx = canalCenterX(b.z)
        const cyaw = canalYawAt(b.z)
        b.group.position.set(cx + b.laneX, 0.02 + Math.sin(elapsed * 2.1 + b.phase) * 0.035, b.z)
        b.group.rotation.y = cyaw + (b.speed >= 0 ? 0 : Math.PI)
        b.group.rotation.z = Math.sin(elapsed * 1.6 + b.phase) * 0.025
        b.group.rotation.x = Math.cos(elapsed * 1.9 + b.phase) * 0.014
      }

      // Update cyclists on curved bridges — each rider independently follows the exact bridge arch & slope!
      for (const c of cyclists) {
        const prevX = c.x
        c.x += c.dir * c.speed * dt
        if (c.x > spanHalf + 7 || c.x < -spanHalf - 7) {
          // Brand-new Amsterdam crossing: randomize direction, outfit/bike colors, speed & solo vs pair!
          c.dir = rand() > 0.5 ? 1 : -1
          c.x = c.dir === 1 ? -spanHalf - 6.5 : spanHalf + 6.5
          c.speed = 2.9 + rand() * 1.7
          c.hasCompanion = rand() < 0.48
          c.companion.root.visible = c.hasCompanion
          c.companionBackOffset = 1.45 + rand() * 0.75
          c.companionSideOffset = (rand() > 0.5 ? 1 : -1) * 0.68
          recolorCyclist(c.lead)
          recolorCyclist(c.companion)
        }

        if (Math.sign(prevX) !== Math.sign(c.x) && Math.abs(c.bridgeZ - playerZ) < 28) {
          bellTrigger = true
        }

        const localZ = c.dir === 1 ? 1.05 : -1.05
        const riderYaw = c.dir === 1 ? 0 : Math.PI

        const leadSample = sampleBridgeDeck(c.x)
        c.lead.root.position.set(c.x, leadSample.y, localZ)
        c.lead.root.rotation.y = riderYaw
        c.lead.root.rotation.z = c.dir === 1 ? leadSample.slope : -leadSample.slope

        if (c.hasCompanion) {
          const compX = c.x - c.dir * c.companionBackOffset
          const compSample = sampleBridgeDeck(compX)
          c.companion.root.position.set(compX, compSample.y, localZ + c.companionSideOffset)
          c.companion.root.rotation.y = riderYaw
          c.companion.root.rotation.z = c.dir === 1 ? compSample.slope : -compSample.slope
        }

        // Spin spoked wheels + smooth pedaling legs + fluttering wool scarf on lead & companion!
        const wheelSpin = (c.speed * dt) / 0.32
        c.pedalPhase += c.speed * dt * 1.9

        const animateRider = (p: CyclistParts, phaseOff: number) => {
          p.frontWheel.rotation.z -= wheelSpin
          p.rearWheel.rotation.z -= wheelSpin
          const lp = c.pedalPhase + phaseOff
          const rp = lp + Math.PI
          p.leftLeg.rotation.z = 0.42 + Math.sin(lp) * 0.46
          p.leftCalf.rotation.z = -0.58 - Math.cos(lp) * 0.42
          p.rightLeg.rotation.z = 0.42 + Math.sin(rp) * 0.46
          p.rightCalf.rotation.z = -0.58 - Math.cos(rp) * 0.42
          p.scarf.rotation.z = 0.16 + Math.sin(elapsed * 7.5 + c.bridgeZ * 0.1 + phaseOff) * 0.12
        }

        animateRider(c.lead, 0)
        if (c.hasCompanion) animateRider(c.companion, 1.35)
      }

      // Update ducks following the curved quay walls
      for (const d of ducks) {
        d.z = wrapZ(d.z - 0.35 * dt, playerZ)
        const cx = canalCenterX(d.z)
        d.scatterVel *= Math.exp(-dt * 2.4)
        const targetX = cx + d.baseX + Math.sin(elapsed * 0.7 + d.phase) * 0.5
        d.group.position.x += (targetX - d.group.position.x) * dt * 1.4 + d.scatterVel * dt
        d.group.position.x = THREE.MathUtils.clamp(
          d.group.position.x,
          cx - CANAL_HALF_WIDTH + 1.0,
          cx + CANAL_HALF_WIDTH - 1.0
        )
        d.group.position.z = d.z
        d.group.position.y = 0.02 + Math.sin(elapsed * 3.2 + d.phase) * 0.025
        d.group.rotation.y = Math.sin(elapsed * 0.7 + d.phase) * 0.3
      }

      // Update floating petals / Van Gogh fireflies
      const arr = pGeo.attributes.position.array as Float32Array
      for (let i = 0; i < pCount; i++) {
        const ph = pPhases[i]
        arr[i * 3] += Math.sin(elapsed * 0.8 + ph) * dt * (isNight ? 0.35 : 0.5)
        arr[i * 3 + 1] += (isNight ? Math.cos(elapsed * 1.1 + ph) * 0.25 : -0.35) * dt
        if (arr[i * 3 + 1] < 0.4) arr[i * 3 + 1] = 10.5
        if (arr[i * 3 + 1] > 11.5) arr[i * 3 + 1] = 0.9
        arr[i * 3 + 2] = wrapZ(arr[i * 3 + 2], playerZ)
      }
      pGeo.attributes.position.needsUpdate = true

      return bellTrigger
    },
  }
}

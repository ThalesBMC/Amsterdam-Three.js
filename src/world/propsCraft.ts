import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import { CANAL_HALF_WIDTH, LOOP_LENGTH, canalCenterX, mulberry32 } from './constants'

// Generates a smooth curved strip mesh following canalCenterX(z) along Z
export function createCurvedBoxStrip(
  offsetX: number,
  width: number,
  height: number,
  centerY: number,
  segments = 96,
  uRepeat = 1,
  vRepeat = 1
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, LOOP_LENGTH, 1, 1, segments)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    const cx = canalCenterX(z)
    pos.setX(i, pos.getX(i) + cx + offsetX)
    pos.setY(i, pos.getY(i) + centerY)
  }
  if (uRepeat !== 1 || vRepeat !== 1) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uRepeat, uv.getY(i) * vRepeat)
    }
  }
  geo.computeVertexNormals()
  return geo
}

// Authentic Amsterdam blue-and-white enamel street nameplate (straatnaambord)
export function createAmsterdamStreetSign(streetName: string): THREE.Group {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 148
  const ctx = c.getContext('2d')!

  // Classic Amsterdam enamel navy blue
  ctx.fillStyle = '#0e2954'
  ctx.fillRect(0, 0, 512, 148)

  // Crisp inner white enamel border
  ctx.strokeStyle = '#f2f0e8'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, 492, 128)

  // Subtle corner screw rivets
  ctx.fillStyle = '#9aa4b2'
  for (const [rx, ry] of [[24, 24], [488, 24], [24, 124], [488, 124]]) {
    ctx.beginPath()
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Street name typography
  ctx.fillStyle = '#ffffff'
  ctx.font = '600 44px "Inter", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(streetName, 256, 68)

  ctx.fillStyle = '#d4dceb'
  ctx.font = '500 18px "JetBrains Mono", monospace'
  ctx.fillText('CENTRUM · ×××', 256, 112)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  const group = new THREE.Group()
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.34, 0.03),
    [
      new THREE.MeshStandardMaterial({ color: 0x0e2954, roughness: 0.3, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x0e2954, roughness: 0.3, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x0e2954, roughness: 0.3, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x0e2954, roughness: 0.3, metalness: 0.4 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.25 }),
      new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.6 }),
    ]
  )
  group.add(plate)
  return group
}

// Ornate Amsterdam Kroonlantaarn Streetlamp (fluted base, scrolled bracket, 6-sided glass cage & spire)
export function createOrnateLamp(isNight: boolean): THREE.Group {
  const group = new THREE.Group()

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x14211b,
    roughness: 0.34,
    metalness: 0.84,
  })

  const glassMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xfff3c4 : 0xf4f0e6,
    emissive: isNight ? new THREE.Color(0xffc354) : new THREE.Color(0x000000),
    emissiveIntensity: isNight ? 4.2 : 0.0,
    roughness: 0.12,
    transparent: !isNight,
    opacity: isNight ? 1.0 : 0.78,
  })

  // Stepped cast-iron octagonal base
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.45, 8), ironMat)
  plinth.position.y = 0.225
  group.add(plinth)

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.32, 8), ironMat)
  collar.position.y = 0.61
  group.add(collar)

  // Tapered fluted shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.095, 3.35, 10), ironMat)
  shaft.position.y = 2.42
  shaft.castShadow = true
  group.add(shaft)

  // Decorative ladder rest cross-bar (authentic Dutch streetlamp detail!)
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), ironMat)
  crossbar.rotation.z = Math.PI * 0.5
  crossbar.position.y = 3.78
  group.add(crossbar)

  // Lantern base cup
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.07, 0.16, 6), ironMat)
  cup.position.y = 4.14
  group.add(cup)

  // Glowing 6-sided glass lantern housing
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.16, 0.5, 6), glassMat)
  glass.position.y = 4.46
  group.add(glass)

  if (isNight) {
    const gc = document.createElement('canvas')
    gc.width = gc.height = 64
    const gctx = gc.getContext('2d')!
    const g = gctx.createRadialGradient(32, 32, 2, 32, 32, 30)
    g.addColorStop(0, 'rgba(255,244,205,0.92)')
    g.addColorStop(0.35, 'rgba(255,180,72,0.45)')
    g.addColorStop(1, 'rgba(255,140,35,0)')
    gctx.fillStyle = g
    gctx.fillRect(0, 0, 64, 64)
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(gc),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    halo.position.y = 4.46
    halo.scale.set(2.35, 2.35, 1)
    group.add(halo)

    // Soft warm downward volumetric light cone pooling onto the wet cobblestone quay!
    const coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          float falloff = pow(vUv.y, 1.8) * smoothstep(0.0, 0.2, vUv.y);
          gl_FragColor = vec4(1.0, 0.78, 0.42, falloff * 0.12);
        }
      `,
    })
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.1, 16, 1, true), coneMat)
    cone.position.y = 2.35
    group.add(cone)
  }

  // 6 dark wrought-iron vertical cage ribs around the glass!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.52, 5), ironMat)
    rib.position.set(Math.cos(a) * 0.21, 4.46, Math.sin(a) * 0.21)
    group.add(rib)
  }

  // Crown hood & spire finial
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.28, 6), ironMat)
  hood.position.y = 4.84
  group.add(hood)

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.025, 0.22, 6), ironMat)
  finial.position.y = 5.06
  group.add(finial)

  return group
}

// Classic Amsterdam canal-side park bench (cast-iron scrolled legs + heritage-green timber slats)
export function createAmsterdamBench(): THREE.Group {
  const group = new THREE.Group()
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x161b19, roughness: 0.42, metalness: 0.78 })
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x1e3c2c, roughness: 0.68, metalness: 0.06 })

  // 4 timber seat slats + 3 backrest slats
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.035, 0.09), slatMat)
    slat.position.set(0, 0.44, -0.15 + i * 0.11)
    slat.castShadow = true
    group.add(slat)
  }
  for (let i = 0; i < 3; i++) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.09, 0.032), slatMat)
    back.position.set(0, 0.62 + i * 0.12, -0.22 - i * 0.025)
    back.rotation.x = -0.18
    back.castShadow = true
    group.add(back)
  }

  // Cast-iron legs & armrests
  for (const x of [-0.74, 0.74]) {
    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.05), ironMat)
    frontLeg.position.set(x, 0.22, 0.18)
    group.add(frontLeg)

    const backLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.05), ironMat)
    backLeg.position.set(x, 0.46, -0.22)
    group.add(backLeg)

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.46), ironMat)
    arm.position.set(x, 0.64, -0.02)
    group.add(arm)
  }

  return group
}

// Cozy Traditional Amsterdam Café Awning + Bistro Chalkboard Sign ("APPELTAART & KOFFIE")
export function createCafeTerrace(isNight: boolean, width: number, seed: number): THREE.Group {
  const rand = mulberry32(seed)
  const group = new THREE.Group()

  // Striped canvas awning texture
  const ac = document.createElement('canvas')
  ac.width = 256
  ac.height = 128
  const actx = ac.getContext('2d')!
  const stripeColor = rand() > 0.5 ? '#6e1d20' : '#1b3d2b'
  for (let i = 0; i < 8; i++) {
    actx.fillStyle = i % 2 === 0 ? stripeColor : '#efe6d5'
    actx.fillRect(i * 32, 0, 32, 128)
  }
  const awningTex = new THREE.CanvasTexture(ac)
  awningTex.colorSpace = THREE.SRGBColorSpace

  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.85, side: THREE.DoubleSide })
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8a84e, roughness: 0.28, metalness: 0.85 })
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.75 })

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.06, 1.45), awningMat)
  canopy.position.set(0, 3.1, 0.72)
  canopy.rotation.x = 0.28
  canopy.castShadow = true
  group.add(canopy)

  for (const s of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 6), brassMat)
    rod.position.set(s * width * 0.4, 2.75, 0.62)
    rod.rotation.x = -0.65
    group.add(rod)
  }

  // Bistro chalkboard menu sign on the stoop!
  const sc = document.createElement('canvas')
  sc.width = 256
  sc.height = 384
  const sctx = sc.getContext('2d')!
  sctx.fillStyle = '#1b1e20'
  sctx.fillRect(0, 0, 256, 384)
  sctx.strokeStyle = '#d4b483'
  sctx.lineWidth = 10
  sctx.strokeRect(8, 8, 240, 368)
  sctx.fillStyle = '#f5eedc'
  sctx.font = 'italic 30px Georgia, serif'
  sctx.textAlign = 'center'
  sctx.fillText('Café de Gracht', 128, 72)
  sctx.fillStyle = '#f2a84b'
  sctx.font = '600 22px Inter, sans-serif'
  sctx.fillText('APPELTAART', 128, 155)
  sctx.fillStyle = '#e5dfd0'
  sctx.font = '400 20px Inter, sans-serif'
  sctx.fillText('& VERSE KOFFIE', 128, 192)
  sctx.fillText('BIER VAN DE TAP', 128, 255)
  sctx.fillStyle = '#ff8833'
  sctx.fillText('WELKOM!', 128, 322)
  const boardTex = new THREE.CanvasTexture(sc)
  boardTex.colorSpace = THREE.SRGBColorSpace

  const aFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.88, 0.06),
    [
      woodMat, woodMat, woodMat, woodMat,
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 }),
      woodMat,
    ]
  )
  aFrame.position.set(width * 0.25, 0.44, 1.05)
  aFrame.rotation.y = -0.22
  aFrame.castShadow = true
  group.add(aFrame)

  // Warm café window glow bulb under the awning at night
  if (isNight) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: new THREE.Color(0xffaa38),
      emissiveIntensity: 3.0,
    })
    for (let k = -1; k <= 1; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), bulbMat)
      b.position.set(k * width * 0.24, 2.86, 1.15)
      group.add(b)
    }
  }

  return group
}

// Cached high-res photorealistic textures for Amsterdam Houseboats (Woonboten)
let houseboatAssets: {
  hullTex: THREE.CanvasTexture
  clapboardGreen: THREE.CanvasTexture
  clapboardCedar: THREE.CanvasTexture
  clapboardNormal: THREE.CanvasTexture
  plantSprayTex: THREE.CanvasTexture
} | null = null

function getHouseboatAssets() {
  if (houseboatAssets) return houseboatAssets
  const rand = mulberry32(6060)

  // 1. Weathered riveted marine steel barge hull texture with subtle waterline tide mark
  const hc = document.createElement('canvas')
  hc.width = hc.height = 512
  const hctx = hc.getContext('2d')!
  const hgrad = hctx.createLinearGradient(0, 0, 0, 512)
  hgrad.addColorStop(0, '#1c222a')
  hgrad.addColorStop(0.65, '#151a20')
  hgrad.addColorStop(0.84, '#242c28') // subtle canal waterline mineral/moss tide line
  hgrad.addColorStop(1, '#101514')
  hctx.fillStyle = hgrad
  hctx.fillRect(0, 0, 512, 512)
  // Horizontal plate weld seams & tiny rivets
  for (let y = 96; y < 512; y += 110) {
    hctx.fillStyle = 'rgba(0,0,0,0.45)'
    hctx.fillRect(0, y, 512, 3)
    hctx.fillStyle = 'rgba(255,255,255,0.08)'
    hctx.fillRect(0, y + 3, 512, 2)
    for (let x = 12; x < 512; x += 28) {
      hctx.fillStyle = 'rgba(255,255,255,0.12)'
      hctx.beginPath()
      hctx.arc(x, y - 6, 2.2, 0, Math.PI * 2)
      hctx.fill()
    }
  }
  // Subtle paint weathering streaks
  for (let i = 0; i < 60; i++) {
    hctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)'
    hctx.fillRect(rand() * 512, rand() * 512, 4 + rand() * 14, 40 + rand() * 90)
  }
  const hullTex = new THREE.CanvasTexture(hc)
  hullTex.colorSpace = THREE.SRGBColorSpace
  hullTex.wrapS = hullTex.wrapT = THREE.RepeatWrapping
  hullTex.repeat.set(3, 1)

  // 2. Horizontal Dutch overlapping wooden clapboard siding (heritage green & weathered cedar) + Normal map
  const makeClapboard = (baseHex: string) => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const ctx = c.getContext('2d')!
    const col = new THREE.Color(baseHex)
    const planks = 14
    const ph = 512 / planks
    for (let p = 0; p < planks; p++) {
      const y = p * ph
      const shade = 0.88 + rand() * 0.24
      const pc = col.clone().multiplyScalar(shade)
      const grad = ctx.createLinearGradient(0, y, 0, y + ph)
      grad.addColorStop(0, `#${pc.clone().multiplyScalar(1.12).getHexString()}`)
      grad.addColorStop(0.82, `#${pc.getHexString()}`)
      grad.addColorStop(1, `#${pc.clone().multiplyScalar(0.55).getHexString()}`)
      ctx.fillStyle = grad
      ctx.fillRect(0, y, 512, ph)
      // Wood grain streaks
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = 'rgba(0,0,0,0.06)'
        ctx.fillRect(0, y + rand() * (ph - 4), 512, 1.5)
      }
      // Crisp overlap drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)'
      ctx.fillRect(0, y + ph - 3, 512, 3)
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(3, 1)
    tex.anisotropy = 8
    return tex
  }

  // Normal map for horizontal clapboard plank bevels
  const nc = document.createElement('canvas')
  nc.width = nc.height = 256
  const nctx = nc.getContext('2d')!
  const planksN = 14
  const phN = 256 / planksN
  for (let p = 0; p < planksN; p++) {
    const y = p * phN
    nctx.fillStyle = 'rgb(128,142,252)'
    nctx.fillRect(0, y, 256, phN - 3)
    nctx.fillStyle = 'rgb(128,60,220)'
    nctx.fillRect(0, y + phN - 3, 256, 3)
  }
  const clapboardNormal = new THREE.CanvasTexture(nc)
  clapboardNormal.colorSpace = THREE.NoColorSpace
  clapboardNormal.wrapS = clapboardNormal.wrapT = THREE.RepeatWrapping
  clapboardNormal.repeat.set(3, 1)

  // 3. Alpha-tested botanical geranium & leafy herb plant spray (replaces low-poly dodecahedron bushes!)
  const pc = document.createElement('canvas')
  pc.width = pc.height = 256
  const pctx = pc.getContext('2d')!
  pctx.clearRect(0, 0, 256, 256)
  // Stems
  for (let s = 0; s < 16; s++) {
    const a = -0.85 + (s / 15) * 1.7
    pctx.strokeStyle = '#244722'
    pctx.lineWidth = 3
    pctx.beginPath()
    pctx.moveTo(128, 250)
    pctx.quadraticCurveTo(128 + Math.sin(a) * 45, 165, 128 + Math.sin(a) * 105, 45 + rand() * 80)
    pctx.stroke()
  }
  // Layered leafy foliage
  for (let l = 0; l < 64; l++) {
    const lx = 34 + rand() * 188
    const ly = 44 + rand() * 185
    const lr = 10 + rand() * 16
    const hue = 96 + (rand() - 0.5) * 26
    const lum = 22 + rand() * 22
    pctx.fillStyle = `hsl(${hue}, 44%, ${lum}%)`
    pctx.beginPath()
    pctx.ellipse(lx, ly, lr, lr * 0.65, rand() * Math.PI, 0, Math.PI * 2)
    pctx.fill()
  }
  // Bright Dutch red, coral & white geranium flower clusters!
  const bloomCols = ['#e6392b', '#ff6448', '#f7f3ea', '#e84362']
  for (let f = 0; f < 22; f++) {
    const fx = 46 + rand() * 164
    const fy = 36 + rand() * 125
    pctx.fillStyle = bloomCols[f % bloomCols.length]
    for (let pet = 0; pet < 5; pet++) {
      const pa = (pet / 5) * Math.PI * 2
      pctx.beginPath()
      pctx.arc(fx + Math.cos(pa) * 5, fy + Math.sin(pa) * 5, 4.5, 0, Math.PI * 2)
      pctx.fill()
    }
  }
  const plantSprayTex = new THREE.CanvasTexture(pc)
  plantSprayTex.colorSpace = THREE.SRGBColorSpace

  houseboatAssets = {
    hullTex,
    clapboardGreen: makeClapboard('#234234'),
    clapboardCedar: makeClapboard('#5e3b26'),
    clapboardNormal,
    plantSprayTex,
  }
  return houseboatAssets
}

// Museum-grade Authentic Amsterdam Houseboat (Woonboot) moored along the canal!
// Riveted steel barge hull, horizontal Dutch clapboard wood cabin with normal map,
// 6-pane lit windows with botanical geranium flower boxes, iron roof railing & warm roofline fairy lights!
export function createAmsterdamHouseboat(
  textures: ProceduralTextures,
  isNight: boolean,
  seed: number
): THREE.Group {
  const rand = mulberry32(seed)
  const group = new THREE.Group()
  const assets = getHouseboatAssets()

  const steelMat = new THREE.MeshPhysicalMaterial({
    map: assets.hullTex,
    roughness: 0.44,
    metalness: 0.48,
    clearcoat: 0.28,
  })
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.52 })
  const cabinMat = new THREE.MeshStandardMaterial({
    map: rand() > 0.5 ? assets.clapboardGreen : assets.clapboardCedar,
    normalMap: assets.clapboardNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
    color: isNight ? new THREE.Color(0x9ab0d4) : new THREE.Color(0xffffff),
  })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.45 })
  const deckMat = new THREE.MeshPhysicalMaterial({
    map: textures.teakDeck,
    roughness: 0.42,
    clearcoat: 0.45,
  })
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x181d20, roughness: 0.45, metalness: 0.78 })
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca94a, roughness: 0.25, metalness: 0.88 })
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.92 })

  const plantSprayMat = new THREE.MeshStandardMaterial({
    map: assets.plantSprayTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.78,
    color: isNight ? new THREE.Color(0x6e85a6) : new THREE.Color(0xffffff),
  })

  const winMat = isNight
    ? new THREE.MeshStandardMaterial({
        map: textures.windowNightVariants[Math.floor(rand() * textures.windowNightVariants.length)],
        emissiveMap: textures.windowNightVariants[0],
        emissive: new THREE.Color(0xffd080),
        emissiveIntensity: 1.95,
        roughness: 0.16,
      })
    : new THREE.MeshPhysicalMaterial({
        map: textures.windowDay,
        roughness: 0.08,
        clearcoat: 1.0,
      })

  const len = 10.6
  const wid = 2.5

  // Tapered Dutch steel barge hull (pointed curved bow & stern instead of a flat box!)
  const bargeShape = new THREE.Shape()
  bargeShape.moveTo(0, len * 0.5)
  bargeShape.quadraticCurveTo(wid * 0.52, len * 0.42, wid * 0.5, len * 0.25)
  bargeShape.lineTo(wid * 0.5, -len * 0.32)
  bargeShape.quadraticCurveTo(wid * 0.48, -len * 0.46, 0, -len * 0.5)
  bargeShape.quadraticCurveTo(-wid * 0.48, -len * 0.46, -wid * 0.5, -len * 0.32)
  bargeShape.lineTo(-wid * 0.5, len * 0.25)
  bargeShape.quadraticCurveTo(-wid * 0.52, len * 0.42, 0, len * 0.5)

  const hullGeo = new THREE.ExtrudeGeometry(bargeShape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  hullGeo.rotateX(Math.PI * 0.5)
  const hull = new THREE.Mesh(hullGeo, steelMat)
  hull.position.y = 0.68
  hull.castShadow = true
  hull.receiveShadow = true
  group.add(hull)

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.06, len * 0.62), stripeMat)
  stripe.position.set(0, 0.52, -0.15)
  group.add(stripe)

  // Hanging black rubber tire fenders along both sides of the barge hull
  const tireGeo = new THREE.TorusGeometry(0.18, 0.065, 8, 14)
  for (const s of [-1, 1] as const) {
    for (const tz of [-2.4, 0.0, 2.4]) {
      const tire = new THREE.Mesh(tireGeo, rubberMat)
      tire.rotation.y = Math.PI * 0.5
      tire.position.set(s * (wid * 0.5 + 0.06), 0.32, tz)
      group.add(tire)
    }
  }

  // Clapboard wooden cabin superstructure
  const cabLen = len - 2.6
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.26, 1.72, cabLen), cabinMat)
  cabin.position.set(0, 1.52, 0.05)
  cabin.castShadow = true
  cabin.receiveShadow = true
  group.add(cabin)

  // Crisp white corner pilasters on cabin
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.74, 0.1), trimMat)
      pilaster.position.set(sx * (wid * 0.5 - 0.14), 1.52, 0.05 + sz * (cabLen * 0.5 - 0.02))
      group.add(pilaster)
    }
  }

  // Overhanging roof terrace deck with crisp white fascia trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(wid + 0.06, 0.12, cabLen + 0.32), trimMat)
  roof.position.set(0, 2.42, 0.05)
  group.add(roof)

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.12, 0.04, cabLen + 0.14), deckMat)
  roofDeck.position.set(0, 2.49, 0.05)
  group.add(roofDeck)

  for (const s of [-1, 1] as const) {
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, cabLen, 6), ironMat)
    topRail.rotation.x = Math.PI * 0.5
    topRail.position.set(s * (wid * 0.5 - 0.08), 3.05, 0.05)
    group.add(topRail)
    for (let p = -3; p <= 3; p++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.58, 6), ironMat)
      post.position.set(s * (wid * 0.5 - 0.08), 2.76, 0.05 + p * (cabLen / 6.5))
      group.add(post)
    }
  }

  // Brass wood-stove chimney flue on roof
  const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.78, 10), ironMat)
  flue.position.set(0.42, 2.86, -2.2)
  group.add(flue)
  const flueCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 10), brassMat)
  flueCap.position.set(0.42, 3.3, -2.2)
  group.add(flueCap)

  // Terracotta planters with crossed botanical alpha-tested geranium plant cards (zero low-poly spheres!)
  const potMat = new THREE.MeshStandardMaterial({ color: 0xa64e2e, roughness: 0.84 })
  const plantCardGeo = new THREE.PlaneGeometry(0.64, 0.64)
  for (let p = -2; p <= 2; p++) {
    const px = p % 2 === 0 ? -0.68 : 0.68
    const pz = 0.05 + p * 1.45
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.28, 12), potMat)
    pot.position.set(px, 2.64, pz)
    group.add(pot)

    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(plantCardGeo, plantSprayMat)
      card.position.set(px, 3.04, pz)
      card.rotation.y = (k / 3) * Math.PI + p * 0.4
      group.add(card)
    }
  }

  // Side windows with crisp white frames, botanical geranium sill flower boxes & warm roofline fairy lights!
  const fbMat = new THREE.MeshStandardMaterial({ map: textures.wood, color: 0x4f301e, roughness: 0.88 })
  const sillPlantGeo = new THREE.PlaneGeometry(0.44, 0.34)
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: new THREE.Color(0xffc354),
    emissiveIntensity: 3.4,
  })
  const fairyGeo = new THREE.SphereGeometry(0.036, 6, 6)

  for (const s of [-1, 1] as const) {
    for (let w = -2; w <= 2; w++) {
      const wz = 0.05 + w * 1.48
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.98, 1.14), trimMat)
      frame.position.set(s * (wid * 0.5 - 0.12), 1.56, wz)
      group.add(frame)

      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.98), winMat)
      glass.position.set(s * (wid * 0.5 - 0.11), 1.56, wz)
      group.add(glass)

      // Botanical blooming geranium flower box under every other houseboat window
      if (w % 2 === 0) {
        const fb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.92), fbMat)
        fb.position.set(s * (wid * 0.5 - 0.01), 1.02, wz)
        group.add(fb)
        for (const dz of [-0.24, 0, 0.24]) {
          for (const rotY of [0, Math.PI * 0.5]) {
            const pcMesh = new THREE.Mesh(sillPlantGeo, plantSprayMat)
            pcMesh.position.set(s * (wid * 0.5), 1.24, wz + dz)
            pcMesh.rotation.y = rotY + dz
            group.add(pcMesh)
          }
        }
      }

      if (isNight) {
        const b = new THREE.Mesh(fairyGeo, bulbMat)
        b.position.set(s * (wid * 0.5 + 0.02), 2.34, wz)
        group.add(b)
      }
    }
  }

  const foreDeck = new THREE.Mesh(new THREE.BoxGeometry(wid - 0.35, 0.08, 1.3), deckMat)
  foreDeck.position.set(0, 0.72, -len * 0.5 + 1.0)
  group.add(foreDeck)

  void CANAL_HALF_WIDTH
  return group
}

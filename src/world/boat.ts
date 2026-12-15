import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'

export interface PlayerBoat {
  group: THREE.Group
  wheel: THREE.Group
  bowLight: THREE.PointLight | null
  bowFlag: THREE.Mesh | null
  animateFlag: (elapsed: number) => void
}

function createGlowSprite(colorHex: string, size = 0.65): THREE.Sprite {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30)
  g.addColorStop(0, 'rgba(255,250,225,0.95)')
  g.addColorStop(0.35, colorHex)
  g.addColorStop(1, 'rgba(255,180,60,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const sp = new THREE.Sprite(mat)
  sp.scale.set(size, size, 1)
  return sp
}

function createDutchPennantTexture(_isNight: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')!
  // Consistent Dutch Tricolor in BOTH Day and Night for 100% world continuity!
  ctx.fillStyle = '#ae1c28'
  ctx.fillRect(0, 0, 256, 42)
  ctx.fillStyle = '#f5f2ea'
  ctx.fillRect(0, 42, 256, 44)
  ctx.fillStyle = '#21468b'
  ctx.fillRect(0, 86, 256, 42)
  // Crisp fabric weave shading
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.04)'
    ctx.fillRect(x, 0, 2, 128)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// Builds a museum-grade classic Amsterdam varnished mahogany & teak electric sloep
export function createPlayerBoat(textures: ProceduralTextures, isNight: boolean): PlayerBoat {
  const group = new THREE.Group()

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x111e2b, // Deep glossy navy-black Dutch hull
    roughness: 0.18,
    metalness: 0.12,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
  })

  const mahoganyMat = new THREE.MeshPhysicalMaterial({
    map: textures.wood,
    color: 0x9e5832,
    roughness: 0.24,
    metalness: 0.06,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
  })

  const teakMat = new THREE.MeshPhysicalMaterial({
    map: textures.teakDeck,
    roughness: 0.36,
    metalness: 0.05,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  })

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b85c,
    roughness: 0.18,
    metalness: 0.94,
  })

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    roughness: 0.15,
    metalness: 0.96,
  })

  const cushionMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xa89278 : 0xf0e6d2,
    roughness: 0.78,
  })

  const cushionPipingMat = new THREE.MeshStandardMaterial({
    color: 0x1a2736,
    roughness: 0.65,
  })

  const orangePillowMat = new THREE.MeshStandardMaterial({
    color: 0xf26419,
    roughness: 0.78,
  })

  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xbba47d,
    roughness: 0.95,
  })

  // Sleek curved Dutch sloep hull profile
  const hullPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 2.85),
    new THREE.Vector2(0.55, 2.2),
    new THREE.Vector2(0.95, 1.3),
    new THREE.Vector2(1.08, 0.2),
    new THREE.Vector2(1.04, -1.2),
    new THREE.Vector2(0.84, -2.2),
    new THREE.Vector2(0.68, -2.55),
    new THREE.Vector2(-0.68, -2.55),
    new THREE.Vector2(-0.84, -2.2),
    new THREE.Vector2(-1.04, -1.2),
    new THREE.Vector2(-1.08, 0.2),
    new THREE.Vector2(-0.95, 1.3),
    new THREE.Vector2(-0.55, 2.2),
  ]

  const hullShape = new THREE.Shape()
  hullShape.moveTo(0, 2.85)
  hullShape.quadraticCurveTo(1.04, 1.5, 1.08, -0.3)
  hullShape.quadraticCurveTo(1.04, -2.0, 0.72, -2.52)
  hullShape.lineTo(-0.72, -2.52)
  hullShape.quadraticCurveTo(-1.04, -2.0, -1.08, -0.3)
  hullShape.quadraticCurveTo(-1.04, 1.5, 0, 2.85)

  const outerHullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  })
  outerHullGeo.rotateX(Math.PI * 0.5)
  outerHullGeo.rotateY(Math.PI)

  const hull = new THREE.Mesh(outerHullGeo, hullMat)
  hull.position.y = 0.54
  hull.castShadow = true
  hull.receiveShadow = true
  group.add(hull)

  // Curved thick braided Dutch hemp fender rope (kabelaring) wrapping 100% around the bow & sides!
  const fender3D = hullPts.map((p) => new THREE.Vector3(-p.x * 1.03, 0.48, -p.y * 1.02))
  const fenderCurve = new THREE.CatmullRomCurve3(fender3D, true)
  const fender = new THREE.Mesh(new THREE.TubeGeometry(fenderCurve, 64, 0.055, 8, true), ropeMat)
  group.add(fender)

  // Varnished mahogany curved gunwale cap-rail (potdeksel) wrapping around the rim
  const rail3D = hullPts.map((p) => new THREE.Vector3(-p.x * 0.96, 0.61, -p.y * 0.97))
  const railCurve = new THREE.CatmullRomCurve3(rail3D, true)
  const gunwale = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 64, 0.065, 8, true), mahoganyMat)
  gunwale.scale.set(1, 0.55, 1)
  group.add(gunwale)

  // Teak caulked floorboards inside cockpit
  const innerDeck = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 3.85), teakMat)
  innerDeck.position.set(0, 0.24, 0.2)
  innerDeck.receiveShadow = true
  group.add(innerDeck)

  // Pointed varnished mahogany foredeck (bow cap)
  const bowDeckShape = new THREE.Shape()
  bowDeckShape.moveTo(0, 2.82)
  bowDeckShape.quadraticCurveTo(0.84, 1.8, 0.94, 1.15)
  bowDeckShape.lineTo(-0.94, 1.15)
  bowDeckShape.quadraticCurveTo(-0.84, 1.8, 0, 2.82)
  const bowDeckGeo = new THREE.ExtrudeGeometry(bowDeckShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
  bowDeckGeo.rotateX(Math.PI * 0.5)
  bowDeckGeo.rotateY(Math.PI)
  const bowDeck = new THREE.Mesh(bowDeckGeo, teakMat)
  bowDeck.position.y = 0.62
  bowDeck.receiveShadow = true
  group.add(bowDeck)

  // Center mahogany king-plank inlay running down the bow deck
  const kingPlank = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.55), mahoganyMat)
  kingPlank.position.set(0, 0.635, -1.92)
  group.add(kingPlank)

  // Stainless steel bow mooring cleat
  const cleatBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.22), chromeMat)
  cleatBase.position.set(0, 0.65, -1.55)
  group.add(cleatBase)
  const cleatBar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), chromeMat)
  cleatBar.rotation.x = Math.PI * 0.5
  cleatBar.position.set(0, 0.685, -1.55)
  group.add(cleatBar)

  // Quilted leather side benches + navy piping trim
  for (const s of [-1, 1] as const) {
    const benchBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 2.3), mahoganyMat)
    benchBase.position.set(s * 0.64, 0.34, 0.2)
    group.add(benchBase)

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 2.28), cushionMat)
    cushion.position.set(s * 0.64, 0.51, 0.2)
    group.add(cushion)

    const piping = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 2.28), cushionPipingMat)
    piping.position.set(s * 0.42, 0.56, 0.2)
    group.add(piping)
  }

  // Front cushioned bow seat
  const frontBench = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.56), cushionMat)
  frontBench.position.set(0, 0.48, -0.95)
  group.add(frontBench)

  // Ultra-realistic Amsterdam Canal Picnic Props on the front bench!
  // 1. Woven Rattan Picnic Hamper with saddle-leather straps & brass buckles
  const wc = document.createElement('canvas')
  wc.width = wc.height = 256
  const wctx = wc.getContext('2d')!
  wctx.fillStyle = '#755028'
  wctx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const horiz = ((x / 16 + y / 16) % 2) === 0
      wctx.fillStyle = horiz ? '#b88b52' : '#9c703c'
      wctx.fillRect(x + 1, y + 1, 14, 14)
      wctx.fillStyle = 'rgba(255,240,210,0.16)'
      wctx.fillRect(x + 2, y + 2, horiz ? 12 : 4, horiz ? 4 : 12)
      wctx.fillStyle = 'rgba(35,18,6,0.28)'
      wctx.fillRect(x + 1, y + 13, 14, 2)
    }
  }
  const wickerTex = new THREE.CanvasTexture(wc)
  wickerTex.colorSpace = THREE.SRGBColorSpace
  wickerTex.wrapS = wickerTex.wrapT = THREE.RepeatWrapping
  wickerTex.repeat.set(2, 2)

  const wickerMat = new THREE.MeshStandardMaterial({ map: wickerTex, roughness: 0.88 })
  const leatherStrapMat = new THREE.MeshStandardMaterial({ color: 0x3f2010, roughness: 0.52 })

  const hamper = new THREE.Group()
  hamper.position.set(-0.44, 0.54, -0.92)
  hamper.rotation.y = 0.22

  const hamperBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.21, 0.28), wickerMat)
  hamperBody.position.y = 0.105
  hamperBody.castShadow = true
  hamper.add(hamperBody)

  const hamperLid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.3), wickerMat)
  hamperLid.position.y = 0.23
  hamper.add(hamperLid)

  // Twin saddle-leather straps + brass buckles
  for (const sx of [-0.12, 0.12]) {
    const strapTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.31), leatherStrapMat)
    strapTop.position.set(sx, 0.255, 0)
    hamper.add(strapTop)
    const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.014), leatherStrapMat)
    strapFront.position.set(sx, 0.17, 0.15)
    hamper.add(strapFront)
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.022), brassMat)
    buckle.position.set(sx, 0.14, 0.152)
    hamper.add(buckle)
  }
  group.add(hamper)

  // 2. Raised Varnished Mahogany Cockpit Table + Teak Serving Tray so full wine-glass bases & stems are clearly visible!
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.24, 10), chromeMat)
  tableLeg.position.set(0.38, 0.56, -0.91)
  group.add(tableLeg)

  const tray = new THREE.Group()
  tray.position.set(0.38, 0.68, -0.91)
  tray.rotation.y = -0.14

  const trayBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.022, 28), mahoganyMat)
  trayBase.castShadow = true
  tray.add(trayBase)
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.012, 8, 32), brassMat)
  trayRim.rotation.x = Math.PI * 0.5
  trayRim.position.y = 0.016
  tray.add(trayRim)

  // Photorealistic Dutch Gouda Cheese Wedge on an Oak Board (curved red-amber wax rind + creamy cheese interior!)
  const cheeseGroup = new THREE.Group()
  cheeseGroup.position.set(-0.08, 0.014, -0.05)
  cheeseGroup.rotation.y = 0.45

  const oakBoard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.012, 16),
    new THREE.MeshStandardMaterial({ map: textures.teakDeck, roughness: 0.65 })
  )
  cheeseGroup.add(oakBoard)

  // Wedge of aged Dutch Gouda (ExtrudeGeometry pie slice with creamy interior + amber wax outer rind)
  const wedgeShape = new THREE.Shape()
  wedgeShape.moveTo(0, 0)
  wedgeShape.lineTo(0.085, 0)
  wedgeShape.absarc(0, 0, 0.085, 0, Math.PI * 0.36, false)
  wedgeShape.closePath()
  const goudaInnerMat = new THREE.MeshStandardMaterial({ color: 0xf4cf68, roughness: 0.58 })
  const goudaRindMat = new THREE.MeshStandardMaterial({ color: 0xc97418, roughness: 0.35 })
  const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
    depth: 0.042,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  })
  wedgeGeo.rotateX(-Math.PI * 0.5)
  const gouda = new THREE.Mesh(wedgeGeo, [goudaInnerMat, goudaRindMat])
  gouda.position.set(-0.03, 0.008, 0.02)
  cheeseGroup.add(gouda)

  // Tiny chrome & wood Dutch cheese knife resting beside the Gouda
  const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.003, 0.016), chromeMat)
  knifeBlade.position.set(0.02, 0.01, -0.045)
  knifeBlade.rotation.y = -0.3
  cheeseGroup.add(knifeBlade)
  const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.045, 6), mahoganyMat)
  knifeHandle.rotation.z = Math.PI * 0.5
  knifeHandle.rotation.y = -0.3
  knifeHandle.position.set(-0.03, 0.012, -0.06)
  cheeseGroup.add(knifeHandle)
  tray.add(cheeseGroup)

  // Sculpted Bordeaux Wine Bottle (LatheGeometry with smooth curved shoulders!)
  const bottlePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.038, 0.0),
    new THREE.Vector2(0.039, 0.18),
    new THREE.Vector2(0.035, 0.21),
    new THREE.Vector2(0.016, 0.245),
    new THREE.Vector2(0.014, 0.305),
    new THREE.Vector2(0.017, 0.315),
    new THREE.Vector2(0.013, 0.32),
  ]
  const bottleMat = new THREE.MeshPhysicalMaterial({
    color: 0x102a16,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  })
  const wineBottle = new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 20), bottleMat)
  wineBottle.position.set(0.08, 0.012, -0.03)
  wineBottle.castShadow = true
  tray.add(wineBottle)

  // Crisp cream Dutch wine label & gold neck foil
  const lc = document.createElement('canvas')
  lc.width = 128
  lc.height = 128
  const lctx = lc.getContext('2d')!
  lctx.fillStyle = '#f3ebd8'
  lctx.fillRect(0, 0, 128, 128)
  lctx.strokeStyle = '#9c7840'
  lctx.lineWidth = 4
  lctx.strokeRect(8, 8, 112, 112)
  lctx.fillStyle = '#2d1c14'
  lctx.font = '600 18px Georgia, serif'
  lctx.textAlign = 'center'
  lctx.fillText('GRACHT', 64, 54)
  lctx.font = '400 13px Georgia, serif'
  lctx.fillText('AMSTERDAM', 64, 78)
  lctx.fillStyle = '#8b1e24'
  lctx.fillText('1665', 64, 100)
  const labelTex = new THREE.CanvasTexture(lc)
  labelTex.colorSpace = THREE.SRGBColorSpace
  const wineLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.095, 18, 1, true),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.72 })
  )
  wineLabel.position.set(0.08, 0.117, -0.03)
  tray.add(wineLabel)

  const foilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.055, 14), brassMat)
  foilCap.position.set(0.08, 0.297, -0.03)
  tray.add(foilCap)

  // Two delicate stemmed crystal wine glasses filled with ruby wine (bases 100% visible on raised tray!)
  const glassPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.034, 0.0),
    new THREE.Vector2(0.005, 0.009),
    new THREE.Vector2(0.004, 0.09),
    new THREE.Vector2(0.034, 0.118),
    new THREE.Vector2(0.038, 0.165),
    new THREE.Vector2(0.03, 0.195),
  ]
  const crystalGeo = new THREE.LatheGeometry(glassPts, 18)
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 0.06,
    transparent: true,
    opacity: 0.48,
    clearcoat: 1.0,
  })
  const wineLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x6b0d1b,
    roughness: 0.08,
    clearcoat: 0.9,
  })

  for (const [gx, gz] of [[0.01, 0.095], [-0.095, 0.075]]) {
    const wg = new THREE.Mesh(crystalGeo, crystalMat)
    wg.position.set(gx, 0.012, gz)
    tray.add(wg)
    const wine = new THREE.Mesh(new THREE.SphereGeometry(0.029, 10, 8), wineLiquidMat)
    wine.scale.set(1, 0.72, 1)
    wine.position.set(gx, 0.132, gz)
    tray.add(wine)
  }
  group.add(tray)

  // 3. Classic Delft Blue (Delfts Blauw) Ceramic Vase with fresh Amsterdam Tulips!
  const dc = document.createElement('canvas')
  dc.width = dc.height = 128
  const dctx = dc.getContext('2d')!
  dctx.fillStyle = '#f5f4f0'
  dctx.fillRect(0, 0, 128, 128)
  dctx.fillStyle = '#1b478c'
  dctx.fillRect(0, 10, 128, 8)
  dctx.fillRect(0, 108, 128, 8)
  for (let i = 0; i < 6; i++) {
    const x = 12 + i * 21
    dctx.beginPath()
    dctx.arc(x, 62, 7, 0, Math.PI * 2)
    dctx.fill()
    dctx.fillStyle = '#3c6cb5'
    dctx.fillRect(x - 2, 42, 4, 42)
    dctx.fillStyle = '#1b478c'
  }
  const delftTex = new THREE.CanvasTexture(dc)
  delftTex.colorSpace = THREE.SRGBColorSpace
  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.042, 0.0),
    new THREE.Vector2(0.068, 0.07),
    new THREE.Vector2(0.056, 0.14),
    new THREE.Vector2(0.032, 0.18),
    new THREE.Vector2(0.044, 0.21),
  ]
  const vase = new THREE.Mesh(
    new THREE.LatheGeometry(vasePts, 18),
    new THREE.MeshPhysicalMaterial({ map: delftTex, roughness: 0.16, clearcoat: 0.9 })
  )
  vase.position.set(-0.02, 0.54, -0.94)
  group.add(vase)

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2a5c28, roughness: 0.78 })
  const tulipCols = [0xe83b28, 0xffb71c, 0xff6e27, 0xe83b28, 0xf7e35b]
  for (let t = 0; t < tulipCols.length; t++) {
    const a = (t / tulipCols.length) * Math.PI * 2
    const tx = Math.cos(a) * 0.045
    const tz = Math.sin(a) * 0.045
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.14, 5), stemMat)
    stem.position.set(-0.02 + tx * 0.5, 0.77, -0.94 + tz * 0.5)
    stem.rotation.set(tz * 4, 0, -tx * 4)
    group.add(stem)

    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshStandardMaterial({ color: tulipCols[t], roughness: 0.55 })
    )
    bloom.scale.set(0.85, 1.35, 0.85)
    bloom.position.set(-0.02 + tx, 0.85, -0.94 + tz)
    group.add(bloom)
  }

  // Festive Koningsdag orange throw cushion (Day mode)
  if (!isNight) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.1), orangePillowMat)
    pillow.position.set(-0.62, 0.62, -0.25)
    pillow.rotation.set(-0.18, 0.75, 0)
    group.add(pillow)
  }

  // Detailed Helm Console (varnished mahogany pedestal + brass compass + throttle + spoked wheel!)
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.36), mahoganyMat)
  pedestal.position.set(0, 0.54, 0.92)
  pedestal.castShadow = true
  group.add(pedestal)

  // Brass binnacle compass dome on top of helm console
  const compassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.06, 12), brassMat)
  compassBase.position.set(0, 0.91, 0.88)
  group.add(compassBase)
  const compassGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, roughness: 0.05, transmission: 0.6, clearcoat: 1.0 })
  )
  compassGlass.position.set(0, 0.93, 0.88)
  group.add(compassGlass)

  // Chrome side throttle lever
  const throttleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.2, 6), chromeMat)
  throttleArm.position.set(0.28, 0.84, 0.92)
  throttleArm.rotation.x = -0.35
  group.add(throttleArm)
  const throttleKnob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), mahoganyMat)
  throttleKnob.position.set(0.28, 0.93, 0.86)
  group.add(throttleKnob)

  const wheel = new THREE.Group()
  wheel.position.set(0, 0.84, 1.14)
  wheel.rotation.x = -0.35

  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 10, 24), mahoganyMat)
  wheel.add(wheelRing)
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.065, 12), brassMat)
  wheelHub.rotation.x = Math.PI * 0.5
  wheel.add(wheelHub)
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.45, 6), brassMat)
    spoke.rotation.z = (i / 6) * Math.PI
    wheel.add(spoke)
  }
  group.add(wheel)

  // Antique Brass & Glass Marine Bow Lantern (replaces plain white sphere!)
  const lanternGroup = new THREE.Group()
  lanternGroup.position.set(0, 0.64, -2.14)

  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.082, 0.05, 8), brassMat)
  lBase.position.y = 0.025
  lanternGroup.add(lBase)

  const lGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.13, 12),
    new THREE.MeshStandardMaterial({
      color: isNight ? 0xffe8a6 : 0xeef2f5,
      emissive: isNight ? new THREE.Color(0xffb84d) : new THREE.Color(0x000000),
      emissiveIntensity: isNight ? 3.4 : 0.0,
      roughness: 0.12,
      transparent: !isNight,
      opacity: isNight ? 1.0 : 0.65,
    })
  )
  lGlass.position.y = 0.115
  lanternGroup.add(lGlass)

  // 4 thin brass cage struts around the lantern glass
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 5), brassMat)
    strut.position.set(Math.cos(a) * 0.058, 0.115, Math.sin(a) * 0.058)
    lanternGroup.add(strut)
  }

  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.065, 8), brassMat)
  lCap.position.y = 0.21
  lanternGroup.add(lCap)

  if (isNight) {
    const halo = createGlowSprite('rgba(255,195,85,0.65)', 0.55)
    halo.position.y = 0.12
    lanternGroup.add(halo)
  }
  group.add(lanternGroup)

  let bowLight: THREE.PointLight | null = null
  if (isNight) {
    bowLight = new THREE.PointLight(0xffb84d, 7.5, 11, 1.8)
    bowLight.position.set(0, 0.96, -2.14)
    group.add(bowLight)
  }

  // Polished Brass Bow Flagstaff + Animated Cloth Dutch/Amsterdam Flag!
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.58, 8), brassMat)
  pole.position.set(0, 0.88, -2.54)
  pole.rotation.x = -0.24
  group.add(pole)

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), brassMat)
  finial.position.set(0, 1.17, -2.61)
  group.add(finial)

  const flagGeo = new THREE.PlaneGeometry(0.36, 0.18, 10, 2)
  flagGeo.translate(0.18, 0, 0) // Pivot cleanly at flagpole edge!
  const flagTex = createDutchPennantTexture(isNight)
  const bowFlag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  )
  bowFlag.position.set(0, 1.05, -2.58)
  bowFlag.rotation.y = -Math.PI * 0.5
  group.add(bowFlag)

  // Smooth vertex-wave cloth animation for the bow flag
  const basePos = new Float32Array(flagGeo.attributes.position.array)
  const animateFlag = (elapsed: number) => {
    const pos = flagGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = basePos[i * 3]
      const y = basePos[i * 3 + 1]
      const factor = x / 0.36 // 0 at pole, 1 at trailing edge
      const wave = Math.sin(elapsed * 6.5 - x * 14.0) * 0.032 * factor
      pos.setXYZ(i, x, y, wave)
    }
    pos.needsUpdate = true
    flagGeo.computeVertexNormals()
  }

  return { group, wheel, bowLight, bowFlag, animateFlag }
}

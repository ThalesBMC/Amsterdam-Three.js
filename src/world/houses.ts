import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import {
  HOUSE_LINE_X,
  LOOP_LENGTH,
  QUAY_HEIGHT,
  canalCenterX,
  canalYawAt,
  mulberry32,
} from './constants'
import { createCafeTerrace } from './propsCraft'
import { buildFacadePBRAtlas, type FacadePBRAtlas } from './facadeMaps'

type GableType = 'stepped' | 'neck' | 'bell' | 'spout' | 'cornice'

export interface HousesBuild {
  group: THREE.Group
  dayOnly: THREE.Object3D[]
  nightOnly: THREE.Object3D[]
  animateFlags: (elapsed: number) => void
}

function createGableShape(type: GableType, w: number, h: number): THREE.Shape {
  const s = new THREE.Shape()
  const hw = w * 0.5
  s.moveTo(-hw, 0)

  if (type === 'stepped') {
    const steps = 4
    for (let i = 0; i < steps; i++) {
      const y1 = ((i + 1) / steps) * h
      const xL = -hw + (i / steps) * (hw * 0.78)
      const xNext = -hw + ((i + 1) / steps) * (hw * 0.78)
      s.lineTo(xL, y1)
      s.lineTo(xNext, y1)
      if (i === steps - 1) s.lineTo(-xNext, y1)
    }
    for (let i = steps - 1; i >= 0; i--) {
      const y0 = (i / steps) * h
      const xR = hw - (i / steps) * (hw * 0.78)
      const xPrev = hw - ((i + 1) / steps) * (hw * 0.78)
      s.lineTo(xPrev, y0)
      s.lineTo(xR, y0)
    }
    s.lineTo(hw, 0)
  } else if (type === 'neck') {
    const neckW = hw * 0.44
    s.lineTo(-hw, h * 0.22)
    s.quadraticCurveTo(-hw * 0.65, h * 0.25, -neckW, h * 0.52)
    s.lineTo(-neckW, h)
    s.quadraticCurveTo(0, h * 1.14, neckW, h)
    s.lineTo(neckW, h * 0.52)
    s.quadraticCurveTo(hw * 0.65, h * 0.25, hw, h * 0.22)
    s.lineTo(hw, 0)
  } else if (type === 'bell') {
    s.bezierCurveTo(-hw, h * 0.45, -hw * 0.45, h * 0.6, -hw * 0.35, h * 0.92)
    s.quadraticCurveTo(0, h * 1.12, hw * 0.35, h * 0.92)
    s.bezierCurveTo(hw * 0.45, h * 0.6, hw, h * 0.45, hw, 0)
  } else if (type === 'spout') {
    s.lineTo(-hw * 0.18, h)
    s.lineTo(hw * 0.18, h)
    s.lineTo(hw, 0)
  } else {
    s.lineTo(-hw, h * 0.32)
    s.lineTo(0, h * 0.58)
    s.lineTo(hw, h * 0.32)
    s.lineTo(hw, 0)
  }

  s.closePath()
  return s
}

function sliceTextureThird(tex: THREE.Texture, colIdx: number, srgb: boolean): THREE.Texture {
  const t = tex.clone()
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = THREE.ClampToEdgeWrapping
  t.wrapT = THREE.ClampToEdgeWrapping
  t.repeat.set(1 / 3, 1)
  t.offset.set(colIdx / 3, 0)
  t.anisotropy = 12
  t.needsUpdate = true
  return t
}

export function buildCanalHouses(
  textures: ProceduralTextures,
  facadeAtlases: THREE.Texture[],
  isNight: boolean,
  seed = 1665
): HousesBuild {
  const rand = mulberry32(seed)
  const group = new THREE.Group()
  const dayOnly: THREE.Object3D[] = []
  const nightOnly: THREE.Object3D[] = []

  // Extract pixel-exact photographic Normal, Roughness, and Night Emissive maps from BOTH facade photos!
  const pbrAtlases: FacadePBRAtlas[] = facadeAtlases.map((tex, idx) =>
    buildFacadePBRAtlas(tex, (idx % 2) as 0 | 1)
  )

  // Build 12 photorealistic facade materials (6 unique houses x 2 organic lit-window variants!)
  // ZERO floating glow planes -> 100% pixel-exact alignment on every single windowpane!
  const facadeMats: THREE.MeshStandardMaterial[] = []
  const facadeBrickIdx: number[] = []
  const matchingBrickMap = [1, 0, 2, 3, 4, 6] // matches each of the 6 photo houses to its brick side/gable!

  for (let a = 0; a < pbrAtlases.length; a++) {
    const atlas = pbrAtlases[a]
    for (let col = 0; col < 3; col++) {
      const colorSlice = sliceTextureThird(atlas.color, col, true)
      const normSlice = sliceTextureThird(atlas.normal, col, false)
      const roughSlice = sliceTextureThird(atlas.roughness, col, false)

      for (let v = 0; v < atlas.emissiveVariants.length; v++) {
        const emSlice = sliceTextureThird(atlas.emissiveVariants[v], col, true)
        facadeMats.push(
          new THREE.MeshStandardMaterial({
            map: colorSlice,
            normalMap: normSlice,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughnessMap: roughSlice,
            roughness: isNight ? 0.98 : 0.88,
            metalness: isNight ? 0.01 : 0.05,
            color: isNight ? new THREE.Color(0x7c92b8) : new THREE.Color(0xffffff),
            emissiveMap: isNight ? emSlice : null,
            emissive: isNight ? new THREE.Color(0xffd284) : new THREE.Color(0x000000),
            emissiveIntensity: isNight ? 1.78 : 0.0,
          })
        )
        facadeBrickIdx.push(matchingBrickMap[a * 3 + col])
      }
    }
  }

  // Matching side-wall & gable brick materials
  const brickMats = textures.brickVariants.map(
    (tex) =>
      new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: textures.brickNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: textures.brickRoughness,
        roughness: 0.9,
        metalness: 0.04,
      })
  )

  const creamTrimMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xd2c6b0 : 0xf4eee2,
    roughness: 0.48,
    metalness: 0.06,
  })

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xa99b84 : 0xd6c7b0,
    roughness: 0.78,
    metalness: 0.04,
  })

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x221f22,
    roughness: 0.86,
    metalness: 0.1,
  })

  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x16201c,
    roughness: 0.38,
    metalness: 0.78,
  })

  const chimneyPotMat = new THREE.MeshStandardMaterial({
    color: 0x8f4932,
    roughness: 0.85,
  })

  const atticGlowMat = new THREE.MeshStandardMaterial({
    map: textures.windowNightVariants[0],
    emissiveMap: textures.windowNightVariants[0],
    emissive: new THREE.Color(0xffca78),
    emissiveIntensity: 1.15,
    roughness: 0.2,
  })

  const orangeFlagMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, roughness: 0.75, side: THREE.DoubleSide })

  // Crisp Dutch Tricolor fabric texture for animated waving house flags
  const fc = document.createElement('canvas')
  fc.width = 256
  fc.height = 168
  const fctx = fc.getContext('2d')!
  fctx.fillStyle = '#ae1c28'
  fctx.fillRect(0, 0, 256, 56)
  fctx.fillStyle = '#f5f2ea'
  fctx.fillRect(0, 56, 256, 56)
  fctx.fillStyle = '#21468b'
  fctx.fillRect(0, 112, 256, 56)
  for (let x = 0; x < 256; x += 6) {
    fctx.fillStyle = 'rgba(0,0,0,0.04)'
    fctx.fillRect(x, 0, 2, 168)
  }
  const houseFlagTex = new THREE.CanvasTexture(fc)
  houseFlagTex.colorSpace = THREE.SRGBColorSpace
  houseFlagTex.anisotropy = 8
  const houseFlagMat = new THREE.MeshStandardMaterial({
    map: houseFlagTex,
    roughness: 0.74,
    side: THREE.DoubleSide,
  })

  // Shared subdivided flag cloth geometry pivoted at x=0 (attached flush to the flagpole!)
  const flagLen = 0.92
  const flagH = 0.62
  const flagClothGeo = new THREE.PlaneGeometry(flagLen, flagH, 10, 2)
  flagClothGeo.translate(flagLen * 0.5, -flagH * 0.5, 0)
  const flagBasePos = new Float32Array(flagClothGeo.attributes.position.array)
  const flagCloths: THREE.Mesh[] = []

  const gableTypes: GableType[] = ['stepped', 'neck', 'bell', 'spout', 'cornice']
  const boxGeo = new THREE.BoxGeometry(1, 1, 1)
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8)
  const planeGeo = new THREE.PlaneGeometry(1, 1)

  const bridgeZs = [-72, -24, 24, 72]
  const streetHalfGap = 5.45

  for (const side of [-1, 1] as const) {
    let zCursor = -LOOP_LENGTH * 0.5
    const zEnd = LOOP_LENGTH * 0.5
    let houseIdx = 0

    while (zCursor < zEnd - 3.8) {
      const houseW = 5.0 + rand() * 1.65
      const centerZ = zCursor + houseW * 0.5

      let blockedByStreet = false
      for (const bz of bridgeZs) {
        if (Math.abs(centerZ - bz) < streetHalfGap + houseW * 0.45) {
          blockedByStreet = true
          zCursor = bz + streetHalfGap
          break
        }
      }
      if (blockedByStreet) continue
      if (zCursor + houseW > zEnd + 0.5) break

      const bodyH = 11.4 + rand() * 2.9
      const depth = 9.2 + rand() * 2.4
      const gableH = 2.6 + rand() * 1.5
      const gableType = gableTypes[Math.floor(rand() * gableTypes.length)]
      const matIdx = Math.floor(rand() * facadeMats.length)
      const facadeMat = facadeMats[matIdx]
      const sideBrickMat = brickMats[facadeBrickIdx[matIdx]]

      const house = new THREE.Group()
      const cx = canalCenterX(centerZ)
      const cyaw = canalYawAt(centerZ)
      // Set back cleanly behind the cobblestone quay rim (+0.52m) so curbs NEVER clip into facades!
      const faceX = cx + side * (HOUSE_LINE_X + 0.52)
      house.position.set(faceX + side * (depth * 0.5), QUAY_HEIGHT + 0.03, centerZ)
      house.rotation.y = cyaw + (side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5)

      // Subtle authentic Amsterdam lean (gentle enough to never clip into quays or neighbors)
      house.rotation.z = (rand() - 0.5) * 0.018
      house.rotation.x = 0.005 + rand() * 0.008

      // Check if this house sits on a bridge corner (hoekpand) — if so, wrap the photoreal windowed
      // facade around its side walls too so you NEVER see a blank brick cutoff at any bridge!
      const isCornerHouse = bridgeZs.some((bz) => Math.abs(centerZ - bz) < streetHalfGap + houseW * 1.15)
      const sideFaceMat = isCornerHouse ? facadeMat : sideBrickMat
      const bodyMats = [sideFaceMat, sideFaceMat, roofMat, sideBrickMat, facadeMat, sideBrickMat]
      const body = new THREE.Mesh(boxGeo, bodyMats)
      body.scale.set(houseW + 0.04, bodyH, depth)
      body.position.set(0, bodyH * 0.5, 0)
      body.castShadow = true
      body.receiveShadow = true
      house.add(body)

      // Dark pitched roof behind the gable
      const roof = new THREE.Mesh(boxGeo, roofMat)
      roof.scale.set(houseW - 0.14, gableH * 0.85, depth * 0.82)
      roof.position.set(0, bodyH + gableH * 0.35, -depth * 0.07)
      house.add(roof)

      // Brick roof chimney stack with terracotta chimney pots (classic Amsterdam skyline silhouette!)
      if (rand() > 0.35) {
        const chim = new THREE.Mesh(boxGeo, sideBrickMat)
        chim.scale.set(0.72, 1.45, 0.72)
        chim.position.set((rand() > 0.5 ? 1 : -1) * (houseW * 0.28), bodyH + gableH * 0.85, -depth * 0.15)
        house.add(chim)
        for (const px of [-0.16, 0.16]) {
          const pot = new THREE.Mesh(cylGeo, chimneyPotMat)
          pot.scale.set(0.09, 0.36, 0.09)
          pot.position.set(chim.position.x + px, chim.position.y + 0.88, chim.position.z)
          house.add(pot)
        }
      }

      // Authentic 3D Dutch Gable crown
      const gableShape = createGableShape(gableType, houseW - 0.04, gableH)
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      })
      const gableMesh = new THREE.Mesh(gableGeo, sideBrickMat)
      gableMesh.position.set(0, bodyH - 0.02, depth * 0.5 - 0.44)
      gableMesh.castShadow = true
      gableMesh.receiveShadow = true
      house.add(gableMesh)

      // Compute exact actual gable height so hoisting beam & attic window NEVER float in empty sky!
      const actualPeakH = gableType === 'cornice' ? gableH * 0.52 : gableH

      // Carved 3D sandstone cornice projecting above the photoreal facade
      const cornice = new THREE.Mesh(boxGeo, sandstoneMat)
      cornice.scale.set(houseW + 0.14, 0.26, 0.46)
      cornice.position.set(0, bodyH + (gableType === 'cornice' ? gableH * 0.30 : 0.02), depth * 0.5 + 0.12)
      house.add(cornice)

      // Iconic Amsterdam hoisting beam & iron hook (Hijsbalk) anchored cleanly inside solid gable masonry!
      const beamY = bodyH + actualPeakH * (gableType === 'cornice' ? 0.62 : 0.72)
      const beam = new THREE.Mesh(boxGeo, creamTrimMat)
      beam.scale.set(0.15, 0.15, 1.15)
      beam.position.set(0, beamY, depth * 0.5 + 0.36)
      house.add(beam)

      const hook = new THREE.Mesh(cylGeo, darkIronMat)
      hook.scale.set(0.028, 0.32, 0.028)
      hook.position.set(0, beamY - 0.2, depth * 0.5 + 0.84)
      house.add(hook)

      // Attic window centered cleanly inside full-height gables (omitted on low cornice pediments)
      if (gableType !== 'cornice') {
        const atticFrame = new THREE.Mesh(boxGeo, creamTrimMat)
        atticFrame.scale.set(0.88, 1.08, 0.14)
        atticFrame.position.set(0, bodyH + gableH * 0.34, depth * 0.5 + 0.05)
        house.add(atticFrame)

        if (isNight && rand() > 0.45) {
          const atticGlow = new THREE.Mesh(planeGeo, atticGlowMat)
          atticGlow.scale.set(0.7, 0.9, 1)
          atticGlow.position.set(0, bodyH + gableH * 0.34, depth * 0.5 + 0.13)
          house.add(atticGlow)
        }
      }

      // Cozy Amsterdam Café striped awning & chalkboard menu on every 5th house
      if (houseIdx % 5 === 2) {
        const cafe = createCafeTerrace(isNight, houseW, 3000 + side * 99 + houseIdx * 13)
        cafe.position.set(0, 0, depth * 0.5)
        house.add(cafe)
      }

      // Realistic Dutch Tricolor flag mounted strictly on the solid brick pier (NEVER on window glass!)
      // with wrought-iron wall socket, outward 45° wooden pole, and gravity-draped flag cloth
      if (rand() < 0.36) {
        const flagGroup = new THREE.Group()
        const fy = 4.2 + Math.floor(rand() * 2) * 2.8
        const fx = (rand() > 0.5 ? 1 : -1) * (houseW * 0.44) // Solid brick pier at edge of house!
        flagGroup.position.set(fx, fy, depth * 0.5 + 0.02)

        // Wrought-iron wall bracket bolted flush to the brick pier
        const bracket = new THREE.Mesh(boxGeo, darkIronMat)
        bracket.scale.set(0.09, 0.22, 0.06)
        flagGroup.add(bracket)

        // Angled white wooden flagpole extending outward (+Z) and upward (+Y) at ~50°
        // Inside polePivot: local +Y runs along the pole; local +Z hangs DOWN & OUTWARD below the pole (exact Dutch flag geometry!)
        const poleLen = 1.85
        const polePivot = new THREE.Group()
        polePivot.rotation.x = Math.PI * 0.28

        const pole = new THREE.Mesh(cylGeo, creamTrimMat)
        pole.scale.set(0.024, poleLen, 0.024)
        pole.position.set(0, poleLen * 0.5, 0)
        polePivot.add(pole)

        // Classic Dutch orange finial knob at the outer tip of the flagpole
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), orangeFlagMat)
        finial.position.set(0, poleLen + 0.02, 0)
        polePivot.add(finial)

        // Waving Dutch Tricolor cloth tied along the upper half of the pole (Red near finial, White mid, Blue lower)
        // draping cleanly DOWN & OUTWARD (+Z in polePivot space) — 1:1 with real Dutch house flags!
        const flagCloth = new THREE.Mesh(flagClothGeo, houseFlagMat)
        flagCloth.position.set(0, poleLen - 0.04, 0.02)
        flagCloth.rotation.y = -Math.PI * 0.5 // local +X of cloth extends along polePivot's +Z (down & outward!)
        flagCloth.userData.phase = rand() * Math.PI * 2
        polePivot.add(flagCloth)
        flagCloths.push(flagCloth)

        flagGroup.add(polePivot)
        house.add(flagGroup)
        dayOnly.push(flagGroup)
      }

      group.add(house)
      zCursor += houseW
      houseIdx++
    }
  }

  // Build receding Cross-Street Amsterdam Canal Houses along every bridge's side streets!
  // Eliminates any "game-like empty cutoff" when looking left or right across the bridges!
  for (const bz of bridgeZs) {
    const cx = canalCenterX(bz)
    const cyaw = canalYawAt(bz)
    for (const xSide of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        for (let k = 0; k < 2; k++) {
          const cw = 6.2
          const ch = 12.2 + (k % 2) * 1.4
          const cd = 7.4
          const matIdx = (Math.abs(bz) + k * 3 + (xSide > 0 ? 1 : 0) + (zSide > 0 ? 2 : 0)) % facadeMats.length
          const fMat = facadeMats[matIdx]
          const sMat = brickMats[facadeBrickIdx[matIdx]]

          const crossHouse = new THREE.Group()
          const distOut = HOUSE_LINE_X + 9.2 + k * (cw + 0.1)
          const localZ = zSide * (streetHalfGap + cd * 0.5 + 0.2)
          crossHouse.position.set(
            cx + xSide * distOut * Math.cos(cyaw) + localZ * Math.sin(cyaw),
            QUAY_HEIGHT + 0.02,
            bz - xSide * distOut * Math.sin(cyaw) + localZ * Math.cos(cyaw)
          )
          // Face the cross-street (toward bz)
          crossHouse.rotation.y = cyaw + (zSide === 1 ? Math.PI : 0)

          const cBody = new THREE.Mesh(boxGeo, [sMat, sMat, roofMat, sMat, fMat, fMat])
          cBody.scale.set(cw, ch, cd)
          cBody.position.y = ch * 0.5
          crossHouse.add(cBody)

          const cCornice = new THREE.Mesh(boxGeo, sandstoneMat)
          cCornice.scale.set(cw + 0.14, 0.26, cd + 0.2)
          cCornice.position.y = ch + 0.12
          crossHouse.add(cCornice)

          group.add(crossHouse)
        }
      }

      // Close the far end of each bridge cross-street with a cozy Amsterdam alleyway (steegje)
      // backdrop building + low brick & sandstone parapet wall (muretinha) — zero empty void!
      const endDist = HOUSE_LINE_X + 21.8
      const alleyGroup = new THREE.Group()
      alleyGroup.position.set(
        cx + xSide * endDist * Math.cos(cyaw),
        QUAY_HEIGHT + 0.02,
        bz - xSide * endDist * Math.sin(cyaw)
      )
      alleyGroup.rotation.y = cyaw + (xSide === 1 ? -Math.PI * 0.5 : Math.PI * 0.5)

      // Low brick & sandstone parapet wall (muretinha) framing the alley end
      const mureta = new THREE.Mesh(boxGeo, brickMats[0])
      mureta.scale.set(streetHalfGap * 2.1, 1.35, 0.55)
      mureta.position.set(0, 0.675, 2.6)
      alleyGroup.add(mureta)

      const muretaCap = new THREE.Mesh(boxGeo, sandstoneMat)
      muretaCap.scale.set(streetHalfGap * 2.15, 0.14, 0.68)
      muretaCap.position.set(0, 1.4, 2.6)
      alleyGroup.add(muretaCap)

      // Narrow charming Amsterdam backdrop house closing the steegje vista cleanly
      const endMatIdx = (Math.abs(bz) + (xSide > 0 ? 5 : 2)) % facadeMats.length
      const endHouse = new THREE.Mesh(boxGeo, [
        brickMats[facadeBrickIdx[endMatIdx]],
        brickMats[facadeBrickIdx[endMatIdx]],
        roofMat,
        brickMats[facadeBrickIdx[endMatIdx]],
        facadeMats[endMatIdx],
        facadeMats[endMatIdx],
      ])
      endHouse.scale.set(streetHalfGap * 2.3, 12.6, 5.2)
      endHouse.position.set(0, 6.3, -0.4)
      alleyGroup.add(endHouse)

      const endCornice = new THREE.Mesh(boxGeo, sandstoneMat)
      endCornice.scale.set(streetHalfGap * 2.35, 0.28, 5.4)
      endCornice.position.set(0, 12.7, -0.4)
      alleyGroup.add(endCornice)

      group.add(alleyGroup)
    }
  }

  const animateFlags = (elapsed: number) => {
    const pos = flagClothGeo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = flagBasePos[i * 3]
      const y = flagBasePos[i * 3 + 1]
      const factor = x / flagLen
      const wave =
        Math.sin(elapsed * 5.4 - x * 8.2) * 0.075 * factor +
        Math.cos(elapsed * 3.1 - y * 4.5) * 0.02 * factor
      pos.setXYZ(i, x, y, wave)
    }
    pos.needsUpdate = true
    flagClothGeo.computeVertexNormals()

    // Subtle per-flag breeze yaw flutter
    for (let i = 0; i < flagCloths.length; i++) {
      const m = flagCloths[i]
      m.rotation.y = -Math.PI * 0.5 + Math.sin(elapsed * 2.2 + (m.userData.phase as number)) * 0.14
    }
  }

  return { group, dayOnly, nightOnly, animateFlags }
}

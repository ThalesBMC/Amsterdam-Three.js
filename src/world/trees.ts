import * as THREE from 'three'
import { mulberry32 } from './constants'

// Botanical Amsterdam Elm Trees (Iepen) inspired by tokyo-platform's wildTrees.ts:
// Procedural fissured bark, branching multi-rank trunks & limbs, and high-res
// alpha-tested botanical leaf sprays with twigs, petioles, and serrated leaves.

export interface ElmTreeMaterials {
  bark: THREE.MeshStandardMaterial
  foliage: THREE.MeshStandardMaterial
}

function createBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  const rand = mulberry32(4432)

  ctx.fillStyle = '#4c4034'
  ctx.fillRect(0, 0, 512, 512)

  // Elongated vertical bark fissures (periodic so seams never show)
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512
    const shift = rand() * Math.PI * 2
    const w = 1.5 + 16 * Math.pow(rand(), 3)
    const len = 18 + rand() * 140
    const y = rand() * 512
    const tone = rand() < 0.5 ? '#241d15' : '#857762'
    ctx.globalAlpha = 0.16 + rand() * 0.36
    for (let j = 0; j < len; j += 2) {
      const yy = (y + j) % 512
      const xx = x + Math.sin((yy * Math.PI * 2) / 128 + shift) * 3.5 + 6 * Math.sin((yy * Math.PI * 2) / 512)
      const r = w * Math.sin((j * Math.PI) / len) * 0.5 + rand() * 1.6
      ctx.fillStyle = tone
      ctx.fillRect(xx - r, yy, 2 * r, 3)
    }
  }
  // Subtle Amsterdam canal-side moss/lichen flecks
  for (let i = 0; i < 360; i++) {
    const x = rand() * 512
    const y = rand() * 512
    ctx.globalAlpha = 0.08 + rand() * 0.25
    ctx.fillStyle = rand() < 0.65 ? '#5e6b43' : '#959978'
    ctx.fillRect(x, y, 2 + rand() * 5, 2 + rand() * 4)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

function createLeafSprayTexture(isNight: boolean): THREE.CanvasTexture {
  const size = 512
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const rand = mulberry32(isNight ? 9921 : 5517)

  ctx.clearRect(0, 0, size, size)

  const baseHue = isNight ? 168 : 96 // Deep moonlit blue-green at night, lush Dutch elm green by day

  function drawLeaf(x: number, y: number, angle: number, h: number) {
    const w = h * (0.28 + rand() * 0.16)
    const lum = isNight ? 14 + rand() * 14 : 24 + rand() * 20 + 6 * (1 - y / size)
    const sat = isNight ? 24 + rand() * 16 : 36 + rand() * 22
    const hue = baseHue + (rand() - 0.5) * 18

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)

    // Petiole stem
    ctx.strokeStyle = isNight ? '#1e2824' : '#4a4320'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -h * 0.18)
    ctx.stroke()
    ctx.translate(0, -h * 0.16)

    // Two-tone leaf blade (sunlit vs shaded half)
    for (const side of [-1, 1]) {
      ctx.fillStyle = `hsl(${hue + side * 4}, ${sat}%, ${lum + side * 4}%)`
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(side * w * 0.9, -h * 0.22, side * w, -h * 0.65, 0, -h)
      ctx.closePath()
      ctx.fill()
    }

    // Fine central vein
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${lum + 10}%, 0.45)`
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -h * 0.85)
    ctx.stroke()

    ctx.restore()
  }

  function drawTwig(x: number, y: number, angle: number, length: number, depth: number) {
    const dx = Math.sin(angle) * length
    const dy = -Math.cos(angle) * length
    const bend = (rand() - 0.5) * 0.22

    ctx.strokeStyle = isNight ? '#212622' : '#4a3a24'
    ctx.lineWidth = 1.2 + depth * 1.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + dx * 0.5 + bend * dy, y + dy * 0.5 - bend * dx, x + dx, y + dy)
    ctx.stroke()

    if (depth === 0) {
      const count = 8
      for (let i = 0; i < count; i++) {
        const t = 0.12 + (i / count) * 0.84
        const lx = x + dx * t + bend * dy * 2 * t * (1 - t)
        const ly = y + dy * t - bend * dx * 2 * t * (1 - t)
        const side = i % 2 === 0 ? 1 : -1
        drawLeaf(lx, ly, angle + side * (0.45 + rand() * 0.65), 26 + rand() * 20)
      }
      drawLeaf(x + dx, y + dy, angle + (rand() - 0.5) * 0.3, 30 + rand() * 14)
    } else {
      const subs = 3
      for (let i = 0; i < subs; i++) {
        const t = 0.32 + (i / (subs - 1)) * 0.62
        const nx = x + dx * t
        const ny = y + dy * t
        const side = i % 2 === 0 ? -1 : 1
        drawTwig(nx, ny, angle + side * (0.38 + rand() * 0.32), length * (0.62 + rand() * 0.16), depth - 1)
      }
      drawTwig(x + dx, y + dy, angle + (rand() - 0.5) * 0.28, length * 0.68, depth - 1)
    }
  }

  // Paint rich overlapping botanical spray fanning out from bottom-center
  drawTwig(size * 0.5, size * 0.96, 0, size * 0.36, 2)
  drawTwig(size * 0.48, size * 0.86, -0.52, size * 0.30, 1)
  drawTwig(size * 0.52, size * 0.86, 0.52, size * 0.30, 1)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function createElmTreeMaterials(isNight: boolean): ElmTreeMaterials {
  const barkTex = createBarkTexture()
  const leafTex = createLeafSprayTexture(isNight)

  const bark = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.92,
    metalness: 0.02,
  })

  const foliage = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
  })

  return { bark, foliage }
}

// Builds a single multi-branching Amsterdam Elm Tree with crossed botanical leaf cards
export function buildElmTree(
  mats: ElmTreeMaterials,
  leanDir: number,
  seed: number
): { tree: THREE.Group; canopy: THREE.Group } {
  const rand = mulberry32(seed)
  const tree = new THREE.Group()
  const canopy = new THREE.Group()

  // Main trunk curving gently toward the canal
  const trunkH = 3.7 + rand() * 0.7
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanDir * 0.15, trunkH * 0.5, (rand() - 0.5) * 0.15),
    new THREE.Vector3(leanDir * 0.38, trunkH, (rand() - 0.5) * 0.25),
  ])
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.21, 7, false)
  // Taper trunk top-to-bottom
  const pos = trunkGeo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    const t = THREE.MathUtils.clamp(y / trunkH, 0, 1)
    const scale = 1.25 - t * 0.52
    const cx = trunkCurve.getPoint(t).x
    const cz = trunkCurve.getPoint(t).z
    pos.setX(i, cx + (pos.getX(i) - cx) * scale)
    pos.setZ(i, cz + (pos.getZ(i) - cz) * scale)
  }
  trunkGeo.computeVertexNormals()

  const trunk = new THREE.Mesh(trunkGeo, mats.bark)
  trunk.castShadow = true
  trunk.receiveShadow = true
  tree.add(trunk)

  // Shared curved leaf-spray card geometry (slightly cupped like real foliage)
  const sprayGeo = new THREE.PlaneGeometry(2.3, 2.3, 2, 2)
  const sp = sprayGeo.attributes.position
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const y = sp.getY(i)
    sp.setZ(i, -(x * x + y * y) * 0.14)
  }
  sprayGeo.translate(0, 0.95, 0)
  sprayGeo.computeVertexNormals()

  // 5 primary limbs radiating from crown
  const crownBase = trunkCurve.getPoint(1)
  canopy.position.copy(crownBase)

  const limbCount = 5
  for (let i = 0; i < limbCount; i++) {
    const angle = (i / limbCount) * Math.PI * 2 + rand() * 0.45
    const spread = 1.45 + rand() * 1.15
    const lift = 1.65 + rand() * 1.35
    const tip = new THREE.Vector3(
      Math.cos(angle) * spread + leanDir * 0.25,
      lift,
      Math.sin(angle) * spread
    )
    const mid = tip.clone().multiplyScalar(0.5)
    mid.y += 0.35

    const limbCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.15, 0), mid, tip])
    const limbMesh = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 5, 0.085, 5, false), mats.bark)
    limbMesh.castShadow = true
    canopy.add(limbMesh)

    // Crossed botanical leaf spray cards around each limb tip + mid-branch
    for (const anchor of [mid.clone().lerp(tip, 0.55), tip]) {
      for (let k = 0; k < 3; k++) {
        const card = new THREE.Mesh(sprayGeo, mats.foliage)
        const s = 0.85 + rand() * 0.55
        card.scale.set(s, s, s)
        card.position.copy(anchor)
        card.position.x += (rand() - 0.5) * 0.45
        card.position.y += (rand() - 0.5) * 0.35
        card.position.z += (rand() - 0.5) * 0.45
        card.rotation.set(
          (rand() - 0.5) * 0.75,
          (k / 3) * Math.PI + rand() * 0.5,
          (rand() - 0.5) * 0.65
        )
        card.castShadow = true
        canopy.add(card)
      }
    }
  }

  // Top crown cap sprays
  for (let k = 0; k < 4; k++) {
    const card = new THREE.Mesh(sprayGeo, mats.foliage)
    const s = 1.05 + rand() * 0.4
    card.scale.set(s, s, s)
    card.position.set((rand() - 0.5) * 0.8, 1.8 + rand() * 0.7, (rand() - 0.5) * 0.8)
    card.rotation.set((rand() - 0.5) * 0.5, (k / 4) * Math.PI + rand() * 0.4, (rand() - 0.5) * 0.4)
    canopy.add(card)
  }

  tree.add(canopy)
  return { tree, canopy }
}

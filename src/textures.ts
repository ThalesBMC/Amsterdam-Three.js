import * as THREE from 'three'
import { mulberry32 } from './world/constants'

export interface ProceduralTextures {
  brickVariants: THREE.CanvasTexture[]
  brickNormal: THREE.CanvasTexture
  brickRoughness: THREE.CanvasTexture
  cobble: THREE.CanvasTexture
  cobbleNormal: THREE.CanvasTexture
  cobbleRoughness: THREE.CanvasTexture
  wood: THREE.CanvasTexture
  teakDeck: THREE.CanvasTexture
  quayBrick: THREE.CanvasTexture
  windowDay: THREE.CanvasTexture
  windowNightVariants: THREE.CanvasTexture[]
  erosionNoise: THREE.DataTexture
  waterNormal: THREE.CanvasTexture
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function configureTex(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  tex.anisotropy = 12
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

// Converts a grayscale height canvas into a crisp tangent-space Normal Map
function heightCanvasToNormal(heightCanvas: HTMLCanvasElement, strength = 2.4): THREE.CanvasTexture {
  const w = heightCanvas.width
  const h = heightCanvas.height
  const hctx = heightCanvas.getContext('2d')!
  const src = hctx.getImageData(0, 0, w, h).data

  const [out, octx] = makeCanvas(w, h)
  const dst = octx.createImageData(w, h)
  const d = dst.data

  const sample = (x: number, y: number) => {
    const xx = ((x % w) + w) % w
    const yy = ((y % h) + h) % h
    return src[(yy * w + xx) * 4] / 255
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength
      const nz = 1.0
      const invLen = 1.0 / Math.hypot(dx, dy, nz)
      const idx = (y * w + x) * 4
      d[idx] = Math.floor((-dx * invLen * 0.5 + 0.5) * 255)
      d[idx + 1] = Math.floor((-dy * invLen * 0.5 + 0.5) * 255)
      d[idx + 2] = Math.floor((nz * invLen * 0.5 + 0.5) * 255)
      d[idx + 3] = 255
    }
  }
  octx.putImageData(dst, 0, 0)
  return configureTex(new THREE.CanvasTexture(out), 1, 1, false)
}

function makeDutchBrick(baseHex: string, mortarHex: string, seed: number): THREE.CanvasTexture {
  const size = 1024
  const [c, ctx] = makeCanvas(size, size)
  const rand = mulberry32(seed)
  ctx.fillStyle = mortarHex
  ctx.fillRect(0, 0, size, size)

  const base = new THREE.Color(baseHex)
  const rows = 36
  const cols = 12
  const rowH = size / rows
  const colW = size / cols

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5)
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset
      const y = r * rowH
      const shade = 0.78 + rand() * 0.38
      const warm = (rand() - 0.5) * 0.08
      const colC = base.clone()
      colC.r = THREE.MathUtils.clamp(colC.r * shade + warm, 0, 1)
      colC.g = THREE.MathUtils.clamp(colC.g * shade + warm * 0.5, 0, 1)
      colC.b = THREE.MathUtils.clamp(colC.b * shade - warm * 0.3, 0, 1)

      ctx.fillStyle = `#${colC.getHexString()}`
      ctx.fillRect(x + 2.5, y + 2.5, colW - 5, rowH - 4.5)

      // Micro-grain & kiln variation inside each brick
      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,240,220,0.06)' : 'rgba(15,10,8,0.1)'
        ctx.fillRect(x + 3 + rand() * (colW - 10), y + 3 + rand() * (rowH - 8), 6 + rand() * 14, 3 + rand() * 4)
      }

      // Subtle mortar shadow along bottom & sunlit bevel on top
      ctx.fillStyle = 'rgba(255,244,230,0.07)'
      ctx.fillRect(x + 2.5, y + 2.5, colW - 5, 2)
      ctx.fillStyle = 'rgba(10,8,6,0.18)'
      ctx.fillRect(x + 2.5, y + rowH - 4, colW - 5, 2)
    }
  }

  // Authentic Dutch canal weathering: rain streaks & subtle dampness at base
  for (let i = 0; i < 32; i++) {
    const gx = rand() * size
    const grad = ctx.createLinearGradient(gx, 0, gx, size)
    grad.addColorStop(0, 'rgba(18,14,12,0.14)')
    grad.addColorStop(0.45, 'rgba(18,14,12,0.0)')
    grad.addColorStop(1, 'rgba(14,16,12,0.18)')
    ctx.fillStyle = grad
    ctx.fillRect(gx, 0, 14 + rand() * 42, size)
  }

  return configureTex(new THREE.CanvasTexture(c), 1.5, 1.5, true)
}

function makeBrickNormalAndRoughness(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512
  const [hCan, hctx] = makeCanvas(size, size)
  const [rCan, rctx] = makeCanvas(size, size)
  hctx.fillStyle = '#262626'
  hctx.fillRect(0, 0, size, size)
  rctx.fillStyle = '#efefef' // Rough mortar
  rctx.fillRect(0, 0, size, size)

  const rows = 36
  const cols = 12
  const rowH = size / rows
  const colW = size / cols
  const rand = mulberry32(901)

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5)
    for (let col = -1; col <= cols; col++) {
      const hv = Math.floor(170 + rand() * 75)
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`
      hctx.fillRect(col * colW + offset + 1.5, r * rowH + 1.5, colW - 3, rowH - 2.5)

      const rv = Math.floor(185 + rand() * 45)
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`
      rctx.fillRect(col * colW + offset + 1.5, r * rowH + 1.5, colW - 3, rowH - 2.5)
    }
  }
  const normal = heightCanvasToNormal(hCan, 2.8)
  normal.repeat.set(1.5, 1.5)
  const rough = configureTex(new THREE.CanvasTexture(rCan), 1.5, 1.5, false)
  return [normal, rough]
}

function makeCobble(): [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512
  const [c, ctx] = makeCanvas(size, size)
  const [hCan, hctx] = makeCanvas(size, size)
  const [rCan, rctx] = makeCanvas(size, size)
  const rand = mulberry32(4242)

  ctx.fillStyle = '#25211f'
  ctx.fillRect(0, 0, size, size)
  hctx.fillStyle = '#202020'
  hctx.fillRect(0, 0, size, size)
  rctx.fillStyle = '#dcdcdc'
  rctx.fillRect(0, 0, size, size)

  const rows = 20
  const cols = 20
  const rw = size / cols
  const rh = size / rows

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5)
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + off
      const y = r * rh
      const warm = rand() > 0.42
      const l = 62 + Math.floor(rand() * 42)
      const cr = warm ? l + 20 : l + 5
      const cg = warm ? l + 6 : l + 4
      const cb = warm ? l - 4 : l + 9
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`
      ctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3)

      const hv = 165 + Math.floor(rand() * 75)
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`
      hctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3)

      // Subtle damp sheen variation on Dutch canal cobbles!
      const damp = rand() > 0.65 ? 95 : 175
      const rv = damp + Math.floor(rand() * 45)
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`
      rctx.fillRect(x + 1.5, y + 1.5, rw - 3, rh - 3)
    }
  }

  const diff = configureTex(new THREE.CanvasTexture(c), 2.5, 22, true)
  const norm = heightCanvasToNormal(hCan, 2.5)
  norm.repeat.set(2.5, 22)
  const rough = configureTex(new THREE.CanvasTexture(rCan), 2.5, 22, false)
  return [diff, norm, rough]
}

function makeWood(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512)
  const rand = mulberry32(7711)
  ctx.fillStyle = '#4e2a14'
  ctx.fillRect(0, 0, 512, 512)

  const planks = 10
  const pw = 512 / planks
  for (let p = 0; p < planks; p++) {
    const shade = 0.82 + rand() * 0.34
    const r = Math.floor(118 * shade)
    const g = Math.floor(62 * shade)
    const b = Math.floor(28 * shade)
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(p * pw + 1.5, 0, pw - 3, 512)

    for (let i = 0; i < 34; i++) {
      const gx = p * pw + 2 + rand() * (pw - 4)
      ctx.fillStyle = `rgba(28,12,4,${0.08 + rand() * 0.16})`
      ctx.fillRect(gx, 0, 1 + rand() * 1.5, 512)
    }
  }
  return configureTex(new THREE.CanvasTexture(c), 1, 1, true)
}

function makeTeakDeck(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512)
  const rand = mulberry32(8192)
  // Dark marine Sikaflex caulking lines between golden teak planks!
  ctx.fillStyle = '#181412'
  ctx.fillRect(0, 0, 512, 512)

  const planks = 14
  const pw = 512 / planks
  for (let p = 0; p < planks; p++) {
    const shade = 0.88 + rand() * 0.24
    ctx.fillStyle = `rgb(${Math.floor(168 * shade)},${Math.floor(112 * shade)},${Math.floor(58 * shade)})`
    ctx.fillRect(p * pw + 2.5, 0, pw - 5, 512)

    for (let i = 0; i < 20; i++) {
      const gx = p * pw + 3 + rand() * (pw - 6)
      ctx.fillStyle = `rgba(60,32,12,${0.08 + rand() * 0.12})`
      ctx.fillRect(gx, 0, 1, 512)
    }
  }
  return configureTex(new THREE.CanvasTexture(c), 1, 2, true)
}

function makeQuayBrick(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512)
  const rand = mulberry32(31337)
  ctx.fillStyle = '#2d2622'
  ctx.fillRect(0, 0, 512, 512)
  const rows = 24
  const cols = 12
  const rh = 512 / rows
  const cw = 512 / cols
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5)
    for (let col = -1; col <= cols; col++) {
      const t = r / rows
      // Realistic waterline algae & dampness near bottom
      const damp = t > 0.58 ? (t - 0.58) * 1.9 : 0
      const br = Math.floor((112 + rand() * 34) * (1 - damp * 0.62))
      const bg = Math.floor((58 + rand() * 18) * (1 - damp * 0.22) + damp * 26)
      const bb = Math.floor((45 + rand() * 14) * (1 - damp * 0.52))
      ctx.fillStyle = `rgb(${br},${bg},${bb})`
      ctx.fillRect(col * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3)
    }
  }
  return configureTex(new THREE.CanvasTexture(c), 24, 1, true)
}

// Photorealistic Dutch window interior texture (Day: deep glass + sheer curtains + muntin shadows)
function makeWindowDayTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384)
  const grad = ctx.createLinearGradient(0, 0, 0, 384)
  grad.addColorStop(0, '#1c2a3a')
  grad.addColorStop(0.55, '#131d28')
  grad.addColorStop(1, '#0b1016')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 384)

  // Soft white linen curtains draped on left & right inside the glass
  const cGradL = ctx.createLinearGradient(0, 0, 95, 0)
  cGradL.addColorStop(0, 'rgba(235,228,215,0.42)')
  cGradL.addColorStop(0.65, 'rgba(220,212,200,0.18)')
  cGradL.addColorStop(1, 'rgba(220,212,200,0)')
  ctx.fillStyle = cGradL
  ctx.fillRect(0, 0, 95, 384)

  const cGradR = ctx.createLinearGradient(256, 0, 161, 0)
  cGradR.addColorStop(0, 'rgba(235,228,215,0.42)')
  cGradR.addColorStop(0.65, 'rgba(220,212,200,0.18)')
  cGradR.addColorStop(1, 'rgba(220,212,200,0)')
  ctx.fillStyle = cGradR
  ctx.fillRect(161, 0, 95, 384)

  // Subtle sky reflection diagonal sheen
  const sheen = ctx.createLinearGradient(0, 0, 256, 260)
  sheen.addColorStop(0, 'rgba(255,210,165,0.22)')
  sheen.addColorStop(0.45, 'rgba(195,215,240,0.08)')
  sheen.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 256, 384)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Photorealistic warm Dutch interior room texture for Night (curtains, chandelier glow, silhouettes + crisp 6-pane mullions!)
function makeWindowNightVariant(seed: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384)
  const rand = mulberry32(seed)

  // Varied warm Kelvin tones (2200K candlelit amber, 2700K cozy tungsten, 3100K soft cream)
  const palettes = [
    ['#ffe6a8', '#c87729', '#3d1c0c'],
    ['#ffda8e', '#b56623', '#30170c'],
    ['#fff0c9', '#ba8241', '#382214'],
    ['#ffd07a', '#9c4e1b', '#261109'],
  ]
  const pal = palettes[Math.floor(rand() * palettes.length)]
  const bg = ctx.createRadialGradient(128, 128 + rand() * 44, 14, 128, 195, 225)
  bg.addColorStop(0, pal[0])
  bg.addColorStop(0.52, pal[1])
  bg.addColorStop(1, pal[2])
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 256, 384)

  // Glowing hanging pendant lamp silhouette
  ctx.strokeStyle = 'rgba(32,16,8,0.75)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(128, 0)
  ctx.lineTo(128, 96)
  ctx.stroke()

  const lampGlow = ctx.createRadialGradient(128, 108, 3, 128, 108, 44)
  lampGlow.addColorStop(0, 'rgba(255,253,235,0.98)')
  lampGlow.addColorStop(0.4, 'rgba(255,214,125,0.68)')
  lampGlow.addColorStop(1, 'rgba(255,165,55,0)')
  ctx.fillStyle = lampGlow
  ctx.fillRect(64, 44, 128, 128)

  // Subtle room furniture / potted plant / painting silhouettes
  ctx.fillStyle = 'rgba(36,18,10,0.58)'
  ctx.fillRect(24, 292, 208, 92)
  ctx.strokeStyle = 'rgba(58,30,14,0.5)'
  ctx.lineWidth = 5
  ctx.strokeRect(76, 168, 104, 78)

  // Draped side curtains casting realistic soft shadows
  ctx.fillStyle = 'rgba(38,20,12,0.62)'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(62, 0)
  ctx.quadraticCurveTo(38, 190, 54, 384)
  ctx.lineTo(0, 384)
  ctx.closePath()
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(256, 0)
  ctx.lineTo(194, 0)
  ctx.quadraticCurveTo(218, 190, 202, 384)
  ctx.lineTo(256, 384)
  ctx.closePath()
  ctx.fill()

  // Crisp 6-pane dark wooden Dutch sash window mullions & outer frame silhouette!
  // Eliminates the "flat glowing orange rectangle" look and gives real architectural glass depth
  ctx.fillStyle = '#181412'
  // Outer recessed frame border
  ctx.fillRect(0, 0, 256, 14)
  ctx.fillRect(0, 370, 256, 14)
  ctx.fillRect(0, 0, 14, 384)
  ctx.fillRect(242, 0, 14, 384)
  // Center vertical mullion
  ctx.fillRect(123, 0, 10, 384)
  // Horizontal sash bars (classic Dutch 3-tier pane division)
  ctx.fillRect(0, 124, 256, 12)
  ctx.fillRect(0, 252, 256, 8)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeErosionNoise(size = 256): THREE.DataTexture {
  const rand = mulberry32(8888)
  const grid = (res: number) => {
    const arr = new Float32Array(res * res)
    for (let i = 0; i < arr.length; i++) arr[i] = rand()
    return arr
  }
  const sample = (g: Float32Array, res: number, u: number, v: number) => {
    const x = ((u * res) % res + res) % res
    const y = ((v * res) % res + res) % res
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const x1 = (x0 + 1) % res
    const y1 = (y0 + 1) % res
    const fx = x - x0
    const fy = y - y0
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = g[y0 * res + x0]
    const b = g[y0 * res + x1]
    const c = g[y1 * res + x0]
    const d = g[y1 * res + x1]
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy
  }
  const g1 = grid(8)
  const g2 = grid(16)
  const g3 = grid(32)
  const g4 = grid(64)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const n1 = sample(g1, 8, u, v) * 0.5 + sample(g2, 16, u, v) * 0.28 + sample(g3, 32, u, v) * 0.14 + sample(g4, 64, u, v) * 0.08
      const n2 = sample(g2, 16, u + 0.37, v + 0.19) * 0.55 + sample(g3, 32, u, v) * 0.3 + sample(g4, 64, u, v) * 0.15
      const idx = (y * size + x) * 4
      data[idx] = Math.floor(THREE.MathUtils.clamp(n1, 0, 1) * 255)
      data[idx + 1] = Math.floor(THREE.MathUtils.clamp(n2, 0, 1) * 255)
      data[idx + 2] = Math.floor(THREE.MathUtils.clamp((n1 + n2) * 0.5, 0, 1) * 255)
      data[idx + 3] = 255
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

function makeWaterNormal(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256)
  const img = ctx.createImageData(256, 256)
  const d = img.data
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2
      const v = (y / 256) * Math.PI * 2
      const dx =
        Math.cos(u * 2 + v) * 0.35 +
        Math.cos(u * 5 - v * 3) * 0.22 +
        Math.cos(u * 9 + v * 7) * 0.11
      const dy =
        Math.sin(v * 3 - u) * 0.35 +
        Math.sin(v * 6 + u * 4) * 0.22 +
        Math.sin(v * 11 - u * 5) * 0.11
      const idx = (y * 256 + x) * 4
      d[idx] = Math.floor(THREE.MathUtils.clamp(dx * 0.5 + 0.5, 0, 1) * 255)
      d[idx + 1] = Math.floor(THREE.MathUtils.clamp(dy * 0.5 + 0.5, 0, 1) * 255)
      d[idx + 2] = 242
      d[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return configureTex(new THREE.CanvasTexture(c), 1, 1, false)
}

export function createProceduralTextures(): ProceduralTextures {
  const palette: [string, string][] = [
    ['#6c2c23', '#b8a28b'], // Classic Dutch oxblood brick
    ['#272a2e', '#76716a'], // Amsterdam charcoal-black brick
    ['#8a472e', '#c6b197'], // Warm terracotta brick
    ['#36483a', '#a39c8c'], // Heritage canal green brick
    ['#52352f', '#a4917e'], // Deep plum-brown brick
    ['#9f734b', '#d1bfa8'], // Sandstone ochre facade
    ['#7a3729', '#bfa991'], // Burnt vermilion brick
    ['#30353f', '#84827f'], // Slate charcoal brick
  ]

  const brickVariants = palette.map(([hex, mortar], idx) => makeDutchBrick(hex, mortar, 100 + idx * 37))
  const [brickNormal, brickRoughness] = makeBrickNormalAndRoughness()
  const [cobble, cobbleNormal, cobbleRoughness] = makeCobble()
  const wood = makeWood()
  const teakDeck = makeTeakDeck()
  const quayBrick = makeQuayBrick()
  const windowDay = makeWindowDayTexture()
  const windowNightVariants = [101, 202, 303, 404].map((s) => makeWindowNightVariant(s))
  const erosionNoise = makeErosionNoise(256)
  const waterNormal = makeWaterNormal()

  return {
    brickVariants,
    brickNormal,
    brickRoughness,
    cobble,
    cobbleNormal,
    cobbleRoughness,
    wood,
    teakDeck,
    quayBrick,
    windowDay,
    windowNightVariants,
    erosionNoise,
    waterNormal,
  }
}

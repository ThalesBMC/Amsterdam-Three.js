import * as THREE from 'three'
import { mulberry32 } from './constants'

export interface FacadePBRAtlas {
  color: THREE.Texture
  normal: THREE.CanvasTexture
  roughness: THREE.CanvasTexture
  emissiveVariants: THREE.CanvasTexture[]
}

// Exact normalized [x0, y0, x1, y1] window glass boxes (top-left origin, 0..1)
// measured directly from facades_1.jpg and facades_2.jpg so night light NEVER bleeds onto brick!
type Box = [number, number, number, number]

const FACADES_1_WINDOWS: Box[] = [
  // Left house (charcoal black brick, 3 columns x 5 rows)
  [0.025, 0.005, 0.098, 0.082], [0.132, 0.005, 0.198, 0.098], [0.232, 0.005, 0.302, 0.082],
  [0.025, 0.160, 0.098, 0.262], [0.132, 0.160, 0.198, 0.274], [0.232, 0.160, 0.302, 0.262],
  [0.025, 0.330, 0.098, 0.470], [0.132, 0.330, 0.198, 0.470], [0.232, 0.330, 0.302, 0.470],
  [0.025, 0.540, 0.098, 0.684], [0.132, 0.540, 0.198, 0.684], [0.232, 0.540, 0.302, 0.684],
  [0.025, 0.760, 0.098, 0.916], [0.132, 0.760, 0.198, 0.916], [0.234, 0.760, 0.300, 0.816], // fanlight above green door

  // Center house (oxblood brick with red/white shutters, 2 columns x 4 rows)
  [0.378, 0.134, 0.468, 0.260], [0.530, 0.134, 0.618, 0.260],
  [0.378, 0.328, 0.468, 0.468], [0.530, 0.328, 0.618, 0.468],
  [0.378, 0.528, 0.468, 0.662], [0.530, 0.528, 0.618, 0.662],
  [0.378, 0.742, 0.468, 0.874], [0.550, 0.742, 0.616, 0.790], // fanlight above brown door

  // Right house (terracotta brick with wrought-iron anchors, 2 columns x 4 rows)
  [0.700, 0.110, 0.806, 0.222], [0.858, 0.110, 0.966, 0.222],
  [0.700, 0.288, 0.806, 0.436], [0.858, 0.288, 0.966, 0.436],
  [0.700, 0.504, 0.806, 0.654], [0.858, 0.504, 0.966, 0.654],
  [0.710, 0.740, 0.782, 0.790], [0.858, 0.736, 0.966, 0.896],
]

const FACADES_2_WINDOWS: Box[] = [
  // Left house (forest green + warm wooden CAFE ground floor)
  [0.068, 0.062, 0.165, 0.188], [0.200, 0.062, 0.298, 0.188],
  [0.068, 0.228, 0.165, 0.398], [0.200, 0.228, 0.298, 0.398],
  [0.068, 0.456, 0.165, 0.632], [0.200, 0.456, 0.298, 0.632],
  [0.006, 0.704, 0.175, 0.885], [0.210, 0.706, 0.298, 0.778], // warm CAFE windows!

  // Center house (plum-brown brick with carved sandstone lintels)
  [0.458, 0.038, 0.538, 0.114],
  [0.372, 0.194, 0.474, 0.372], [0.520, 0.194, 0.624, 0.372],
  [0.372, 0.448, 0.474, 0.632], [0.520, 0.448, 0.624, 0.632],
  [0.376, 0.714, 0.472, 0.778], [0.520, 0.714, 0.624, 0.908],

  // Right house (red-orange brick with dark green shutters & geraniums)
  [0.805, 0.040, 0.864, 0.138],
  [0.715, 0.218, 0.806, 0.340], [0.860, 0.218, 0.952, 0.340],
  [0.715, 0.434, 0.806, 0.608], [0.860, 0.434, 0.952, 0.608],
  [0.715, 0.706, 0.806, 0.876], [0.860, 0.706, 0.952, 0.876],
]

export function buildFacadePBRAtlas(
  colorTex: THREE.Texture,
  atlasIndex: 0 | 1
): FacadePBRAtlas {
  const img = colorTex.image as HTMLImageElement | HTMLCanvasElement
  const w = 512
  const h = 512

  const srcCan = document.createElement('canvas')
  srcCan.width = w
  srcCan.height = h
  const sctx = srcCan.getContext('2d')!
  sctx.drawImage(img, 0, 0, w, h)
  const src = sctx.getImageData(0, 0, w, h).data

  const boxes = atlasIndex === 0 ? FACADES_1_WINDOWS : FACADES_2_WINDOWS

  // 1. Photographic Normal Map (Sobel luminance gradient) & Roughness Map (glossy glass, matte brick)
  const normCan = document.createElement('canvas')
  normCan.width = w
  normCan.height = h
  const nctx = normCan.getContext('2d')!
  const nImg = nctx.createImageData(w, h)
  const nd = nImg.data

  const roughCan = document.createElement('canvas')
  roughCan.width = w
  roughCan.height = h
  const rctx = roughCan.getContext('2d')!
  const rImg = rctx.createImageData(w, h)
  const rd = rImg.data

  const luma = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    luma[i] = (src[i * 4] * 0.299 + src[i * 4 + 1] * 0.587 + src[i * 4 + 2] * 0.114) / 255
  }

  // Precompute window-interior glass mask (1.0 = glass/curtain pixel, 0.0 = brick/mullion/flower)
  const glassMask = new Float32Array(w * h)
  const boxId = new Int16Array(w * h).fill(-1)

  for (let bIdx = 0; bIdx < boxes.length; bIdx++) {
    const [bx0, by0, bx1, by1] = boxes[bIdx]
    const x0 = Math.max(0, Math.floor(bx0 * w))
    const y0 = Math.max(0, Math.floor(by0 * h))
    const x1 = Math.min(w - 1, Math.ceil(bx1 * w))
    const y1 = Math.min(h - 1, Math.ceil(by1 * h))

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * w + x
        const r = src[idx * 4] / 255
        const g = src[idx * 4 + 1] / 255
        const b = src[idx * 4 + 2] / 255
        const maxC = Math.max(r, g, b)
        const minC = Math.min(r, g, b)
        const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0
        const l = luma[idx]

        // Exclude bright cream/white wooden window frames & muntin bars (high luma, warm cream)
        const isCreamFrame = l > 0.72 && r > b + 0.03
        // Exclude red/green flower boxes & colorful geraniums at window sills
        const isFlower = sat > 0.34 && (r > g + 0.12 || g > r + 0.08)

        if (!isCreamFrame && !isFlower) {
          // Softly feather near outer box edges by 2px so frames stay razor crisp
          const edge = Math.min(x - x0, x1 - x, y - y0, y1 - y)
          const edgeFade = Math.min(1, edge / 2.5)
          // Curtains (light grey-white) glow softly translucent; dark glass glows warmest!
          const glassWeight = l < 0.45 ? 1.0 : 0.72
          glassMask[idx] = edgeFade * glassWeight
          boxId[idx] = bIdx
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x
      const xm = Math.max(0, x - 1)
      const xp = Math.min(w - 1, x + 1)
      const ym = Math.max(0, y - 1)
      const yp = Math.min(h - 1, y + 1)

      const dx = (luma[y * w + xp] - luma[y * w + xm]) * 2.2
      const dy = (luma[yp * w + x] - luma[ym * w + x]) * 2.2
      const inv = 1 / Math.hypot(dx, dy, 1)
      const o = idx * 4
      nd[o] = Math.floor((-dx * inv * 0.5 + 0.5) * 255)
      nd[o + 1] = Math.floor((-dy * inv * 0.5 + 0.5) * 255)
      nd[o + 2] = Math.floor((inv * 0.5 + 0.5) * 255)
      nd[o + 3] = 255

      // Keep bricks & unlit dark windows matte (prevents harsh white sky glare on unlit night windows!)
      // Only subtle specular variation on mortar/frames
      const rv = glassMask[idx] > 0.2 ? 235 : Math.floor(205 + (1 - luma[idx]) * 40)
      rd[o] = rd[o + 1] = rd[o + 2] = rv
      rd[o + 3] = 255
    }
  }
  nctx.putImageData(nImg, 0, 0)
  rctx.putImageData(rImg, 0, 0)

  const normal = new THREE.CanvasTexture(normCan)
  normal.colorSpace = THREE.NoColorSpace
  normal.anisotropy = 8

  const roughness = new THREE.CanvasTexture(roughCan)
  roughness.colorSpace = THREE.NoColorSpace
  roughness.anisotropy = 8

  // 2. Generate 2 pixel-exact Night Emissive Map variants (organic lit/unlit rooms, warm Kelvin variety!)
  const emissiveVariants: THREE.CanvasTexture[] = []
  const kelvinPalette: [number, number, number][] = [
    [255, 204, 112], // 2400K warm candlelit amber
    [255, 184, 88],  // 2200K rich golden tungsten
    [255, 224, 156], // 2900K cozy living room cream
    [248, 168, 76],  // 2100K warm Dutch café glow
  ]

  for (let v = 0; v < 2; v++) {
    const rand = mulberry32(4100 + atlasIndex * 317 + v * 97)
    const boxLit = boxes.map((_, bIdx) => {
      // Keep the CAFE ground floor always warmly lit!
      if (atlasIndex === 1 && (bIdx === 6 || bIdx === 7)) return 1.0
      return rand() < 0.66 ? 0.65 + rand() * 0.35 : 0.0
    })
    const boxColor = boxes.map(() => kelvinPalette[Math.floor(rand() * kelvinPalette.length)])

    const emCan = document.createElement('canvas')
    emCan.width = w
    emCan.height = h
    const ectx = emCan.getContext('2d')!
    const eImg = ectx.createImageData(w, h)
    const ed = eImg.data

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x
        const m = glassMask[idx]
        const bIdx = boxId[idx]
        const o = idx * 4
        if (m > 0.01 && bIdx >= 0 && boxLit[bIdx] > 0) {
          const [bx0, by0, bx1, by1] = boxes[bIdx]
          // Soft interior lamp radial warmth inside each window!
          const uLocal = (x / w - bx0) / Math.max(0.001, bx1 - bx0)
          const vLocal = (y / h - by0) / Math.max(0.001, by1 - by0)
          const distCenter = Math.hypot((uLocal - 0.5) * 1.4, (vLocal - 0.38) * 1.2)
          const interiorGrad = Math.max(0.38, 1.12 - distCenter * 0.72)

          const [cr, cg, cb] = boxColor[bIdx]
          const strength = m * boxLit[bIdx] * interiorGrad
          ed[o] = Math.min(255, Math.floor(cr * strength))
          ed[o + 1] = Math.min(255, Math.floor(cg * strength))
          ed[o + 2] = Math.min(255, Math.floor(cb * strength))
          ed[o + 3] = 255
        } else {
          ed[o] = ed[o + 1] = ed[o + 2] = 0
          ed[o + 3] = 255
        }
      }
    }
    ectx.putImageData(eImg, 0, 0)
    const emTex = new THREE.CanvasTexture(emCan)
    emTex.colorSpace = THREE.SRGBColorSpace
    emTex.generateMipmaps = true
    emTex.minFilter = THREE.LinearMipmapLinearFilter
    emTex.magFilter = THREE.LinearFilter
    emTex.anisotropy = 8
    emissiveVariants.push(emTex)
  }

  return { color: colorTex, normal, roughness, emissiveVariants }
}

export const CANAL_HALF_WIDTH = 7.8
export const QUAY_WIDTH = 6.4
export const HOUSE_LINE_X = CANAL_HALF_WIDTH + QUAY_WIDTH // 14.2m
export const QUAY_HEIGHT = 1.25
export const WATER_LEVEL = 0.0

// Seamless repeating canal stretch: 4 bridges spaced 48m apart = 192m loop
export const BRIDGE_SPACING = 48
export const BRIDGES_PER_LOOP = 4
export const LOOP_LENGTH = BRIDGE_SPACING * BRIDGES_PER_LOOP // 192m

// Graceful periodic Amsterdam canal S-curve (Herengracht / Keizersgracht bend!)
// Periodic over LOOP_LENGTH so infinite wrapping stays 100% seamless!
export const CANAL_CURVE_AMP = 5.4
export const CANAL_CURVE_FREQ = (Math.PI * 2) / LOOP_LENGTH

export function canalCenterX(z: number): number {
  return Math.sin(z * CANAL_CURVE_FREQ) * CANAL_CURVE_AMP
}

export function canalSlopeDXDZ(z: number): number {
  return Math.cos(z * CANAL_CURVE_FREQ) * CANAL_CURVE_AMP * CANAL_CURVE_FREQ
}

// Angle (radians) of the canal tangent along -Z
export function canalYawAt(z: number): number {
  return Math.atan(canalSlopeDXDZ(z))
}

// Deterministic PRNG (Mulberry32) so both Day and Night worlds match 100% identically
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function wrapZ(z: number, centerZ: number, period = LOOP_LENGTH): number {
  let dz = z - centerZ
  const half = period * 0.5
  while (dz > half) dz -= period
  while (dz < -half) dz += period
  return centerZ + dz
}

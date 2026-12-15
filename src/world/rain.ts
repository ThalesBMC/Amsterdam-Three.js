import * as THREE from 'three'
import { mulberry32 } from './constants'

export interface RainSystem {
  mesh: THREE.LineSegments
  material: THREE.LineBasicMaterial
  update: (dt: number, boatX: number, boatZ: number, intensity: number) => void
}

// Lightweight, crisp 3D falling rain streaks around the boat (zero texture bloat, 60fps!)
export function createRainSystem(isNight: boolean, count = 1300): RainSystem {
  const rand = mulberry32(isNight ? 7071 : 7070)
  const positions = new Float32Array(count * 6) // 2 vertices per streak
  const speeds = new Float32Array(count)
  const offsets = new Float32Array(count * 3)

  const spreadX = 34
  const spreadZ = 56
  const height = 22

  for (let i = 0; i < count; i++) {
    offsets[i * 3] = (rand() - 0.5) * spreadX
    offsets[i * 3 + 1] = rand() * height
    offsets[i * 3 + 2] = (rand() - 0.5) * spreadZ
    speeds[i] = 16 + rand() * 8
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  const material = new THREE.LineBasicMaterial({
    color: isNight ? 0x9ec4ff : 0xffe4c2,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const mesh = new THREE.LineSegments(geo, material)
  mesh.frustumCulled = false
  mesh.visible = false

  return {
    mesh,
    material,
    update(dt: number, boatX: number, boatZ: number, intensity: number) {
      if (intensity <= 0.005) {
        mesh.visible = false
        return
      }
      mesh.visible = true
      material.opacity = intensity * (isNight ? 0.34 : 0.28)

      const pos = geo.attributes.position.array as Float32Array
      const windX = 1.4 // gentle diagonal Amsterdam breeze
      const streakLen = 0.68

      for (let i = 0; i < count; i++) {
        let oy = offsets[i * 3 + 1] - speeds[i] * dt
        if (oy < 0) oy += height
        offsets[i * 3 + 1] = oy

        const x = boatX + offsets[i * 3]
        const z = boatZ - 14 + offsets[i * 3 + 2]
        const idx = i * 6
        pos[idx] = x
        pos[idx + 1] = oy
        pos[idx + 2] = z
        pos[idx + 3] = x + windX * 0.06
        pos[idx + 4] = oy + streakLen
        pos[idx + 5] = z + 0.04
      }
      geo.attributes.position.needsUpdate = true
    },
  }
}

// Diagonal Volumetric Golden Hour Sun Shafts (God Rays) slanting across the canal between houses!
export function createGoldenGodRays(): THREE.Group {
  const group = new THREE.Group()

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uRain: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRain;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        // Soft vertical & horizontal beam falloff (zero hard edges!)
        float horiz = sin(vUv.x * 3.14159265);
        horiz = pow(horiz, 2.2);
        float vert = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        // Subtle animated dust shimmer inside the sunbeam
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 12.0 + vUv.y * 6.0 - uTime * 0.55);
        // Fade gently when it rains
        float alpha = horiz * vert * shimmer * 0.095 * (1.0 - uRain * 0.72);
        vec3 col = mix(vec3(1.0, 0.78, 0.44), vec3(1.0, 0.92, 0.72), vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })

  const planeGeo = new THREE.PlaneGeometry(11, 24)
  const zSlots = [-84, -42, -10, 32, 68]
  for (let i = 0; i < zSlots.length; i++) {
    const beam = new THREE.Mesh(planeGeo, mat)
    beam.position.set((i % 2 === 0 ? -3.5 : 2.5), 9.5, zSlots[i])
    beam.rotation.set(0.18, 0.32, -0.46) // Slanting warm low afternoon sun angle!
    beam.userData.isGodRay = true
    group.add(beam)
  }

  group.userData.godRayMat = mat
  return group
}

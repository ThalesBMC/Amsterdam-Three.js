import * as THREE from 'three'
import type { ProceduralTextures } from '../textures'
import { LOOP_LENGTH } from './constants'
import { buildCanalHouses } from './houses'
import { buildCanalBridges } from './bridges'
import { buildStreetProps } from './streetProps'
import { createPlayerBoat, type PlayerBoat } from './boat'
import { buildLivingCanal, type LivingCanal } from './life'
import { createHDRGoldenSky, createVanGoghPanoramaSky } from '../shaders/skyShader'
import { createCanalWater, type CanalWater } from '../shaders/waterShader'
import { createGoldenGodRays, createRainSystem, type RainSystem } from './rain'

export interface AmsterdamWorld {
  scene: THREE.Scene
  sky: THREE.Mesh
  water: CanalWater
  playerBoat: PlayerBoat
  living: LivingCanal
  rain: RainSystem
  godRayMat: THREE.ShaderMaterial | null
  chunks: THREE.Group[]
  buntingMeshes: THREE.Mesh[]
  animateHouseFlags: (elapsed: number) => void
  treeCanopies: THREE.Object3D[]
  mooredBoats: THREE.Group[]
  sunLight: THREE.DirectionalLight
  isNight: boolean
}

export function buildAmsterdamWorld(
  textures: ProceduralTextures,
  facadeAtlases: THREE.Texture[],
  skyTexture: THREE.Texture,
  envMap: THREE.Texture,
  reflectionTex: THREE.Texture,
  isNight: boolean
): AmsterdamWorld {
  const scene = new THREE.Scene()

  // Physically-based IBL environment reflections from our 4K HDRI / Van Gogh sky!
  scene.environment = envMap
  scene.environmentIntensity = isNight ? 0.65 : 0.95

  // Atmospheric distance fog tuned to blend seamlessly with the real sky horizon
  scene.fog = new THREE.FogExp2(isNight ? 0x070e22 : 0xdca075, isNight ? 0.0072 : 0.0056)

  // 4K Sky Dome
  const sky = isNight
    ? createVanGoghPanoramaSky(skyTexture)
    : createHDRGoldenSky(skyTexture)
  scene.add(sky)

  // Lighting tuned to complement real PMREM IBL
  const hemi = isNight
    ? new THREE.HemisphereLight(0x3a64b8, 0x1a1510, 0.55)
    : new THREE.HemisphereLight(0xffe2be, 0x3b423a, 0.55)
  scene.add(hemi)

  const sunLight = new THREE.DirectionalLight(
    isNight ? 0x8bb0ff : 0xffb15c,
    isNight ? 0.95 : 2.65
  )
  sunLight.position.set(-28, isNight ? 36 : 22, -68)
  sunLight.castShadow = !isNight
  if (!isNight) {
    sunLight.shadow.mapSize.set(2048, 2048)
    sunLight.shadow.camera.near = 5
    sunLight.shadow.camera.far = 160
    const d = 52
    sunLight.shadow.camera.left = -d
    sunLight.shadow.camera.right = d
    sunLight.shadow.camera.top = d
    sunLight.shadow.camera.bottom = -d
    sunLight.shadow.bias = -0.0005
    sunLight.shadow.normalBias = 0.02
  }
  scene.add(sunLight)

  if (isNight) {
    const warmFill = new THREE.DirectionalLight(0xffa83e, 0.58)
    warmFill.position.set(18, 12, 24)
    scene.add(warmFill)
  }

  const baseChunk = new THREE.Group()
  const houses = buildCanalHouses(textures, facadeAtlases, isNight, 1665)
  const bridges = buildCanalBridges(textures, isNight, 777)
  const props = buildStreetProps(textures, isNight, 2026)

  baseChunk.add(houses.group)
  baseChunk.add(bridges.group)
  baseChunk.add(props.group)

  const chunkA = baseChunk
  const chunkB = baseChunk.clone()
  chunkB.position.z = -LOOP_LENGTH
  const chunkC = baseChunk.clone()
  chunkC.position.z = LOOP_LENGTH

  scene.add(chunkA, chunkB, chunkC)

  const water = createCanalWater(reflectionTex, textures.waterNormal, isNight)
  scene.add(water.mesh)

  const playerBoat = createPlayerBoat(textures, isNight)
  scene.add(playerBoat.group)

  const living = buildLivingCanal(textures, isNight, bridges.bridgeZs, 9001)
  scene.add(living.group)

  // Interactive 3D falling rain streaks
  const rain = createRainSystem(isNight)
  scene.add(rain.mesh)

  // Volumetric Golden Hour diagonal sun shafts (Day world!)
  let godRayMat: THREE.ShaderMaterial | null = null
  if (!isNight) {
    const rays = createGoldenGodRays()
    godRayMat = rays.userData.godRayMat as THREE.ShaderMaterial
    scene.add(rays)
  }

  return {
    scene,
    sky,
    water,
    playerBoat,
    living,
    rain,
    godRayMat,
    chunks: [chunkA, chunkB, chunkC],
    buntingMeshes: bridges.buntingMeshes,
    animateHouseFlags: houses.animateFlags,
    treeCanopies: props.treeCanopies,
    mooredBoats: props.mooredBoats,
    sunLight,
    isNight,
  }
}

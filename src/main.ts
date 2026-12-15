import * as THREE from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { createProceduralTextures } from './textures'
import { buildAmsterdamWorld, type AmsterdamWorld } from './world/buildWorld'
import { createTimeFrontPost } from './shaders/timeFrontShader'
import { CANAL_HALF_WIDTH, LOOP_LENGTH, canalCenterX, canalYawAt } from './world/constants'
import { GrachtAudio } from './audio'
import { GrachtUI } from './ui'

type CameraMode = 0 | 1 | 2 // 0 = Bow First-Person, 1 = Helm View, 2 = Scenic Stern
const CAMERA_LABELS = ['Bow', 'Helm', 'Scenic']

const params = new URLSearchParams(location.search)
const startInNight = params.get('world') === 'vangogh' || params.get('night') === '1'
const autoBoard = params.get('auto') === '1' || params.get('record') === '1' || params.get('step') === '1'
const recordMode = params.get('record') === '1'
const stepMode = params.get('step') === '1'
const showPerf = params.get('perf') === '1'

async function boot() {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.localClippingEnabled = true
  renderer.toneMapping = THREE.NoToneMapping // Handled in TimeFrontPost ACES shader

  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 360)
  const mirrorCamera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.15, 360)
  const waterClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.02)

  // Offscreen HDR HalfFloat targets for Dual-World Time-Front & Planar Reflections
  const rtOpts: THREE.RenderTargetOptions = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
  }
  const dayRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
  const nightRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
  const dayReflRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
  const nightReflRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)

  const audio = new GrachtAudio()

  let targetNight = startInNight ? 1 : 0
  let worldProgress = startInNight ? 1 : 0
  let targetRain = 0
  let rainProgress = 0
  let autopilot = true
  let cinematicTour = true // Effortless Cinema First! Yields cleanly on any desktop drag or WASD
  let tourClock = 0
  let cameraMode: CameraMode = 0
  let usePlanar = true
  let boarded = false
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820

  let boatX = 0
  let boatZ = 0
  let boatYaw = 0
  let boatSpeed = 2.65
  let steerAngle = 0

  let lookYaw = 0
  let lookPitch = 0.04
  let targetLookYaw = 0
  let targetLookPitch = 0.04
  let isDragging = false
  let lastPointerX = 0
  let lastPointerY = 0

  const keys = new Set<string>()

  const ui = new GrachtUI(
    {
      onBoard: () => {
        boarded = true
        audio.start()
        ui.syncWorld(targetNight === 1)
      },
      onToggleWorld: () => {
        if (!isTouchDevice) {
          cinematicTour = false
          ui.syncTour(false)
        }
        toggleWorld()
      },
      onToggleRain: () => toggleRain(),
      onToggleTour: () => toggleTour(),
      onToggleCamera: () => {
        cinematicTour = false
        ui.syncTour(false)
        cycleCamera()
      },
      onToggleAudio: () => toggleAudio(),
      onHorn: () => triggerHorn(),
    },
    showPerf
  )

  const yieldFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

  ui.setProgress(12, 'Loading 4K HDR Golden Hour & Van Gogh skies…')
  await yieldFrame()

  const rgbeLoader = new RGBELoader()
  const texLoader = new THREE.TextureLoader()

  const [dayHDR, vanGoghTex, facade1, facade2] = await Promise.all([
    rgbeLoader.loadAsync('./skies/golden_hour.hdr'),
    texLoader.loadAsync('./skies/vangogh_starry.png'),
    texLoader.loadAsync('./textures/facades_1.jpg'),
    texLoader.loadAsync('./textures/facades_2.jpg'),
  ])
  dayHDR.mapping = THREE.EquirectangularReflectionMapping
  vanGoghTex.mapping = THREE.EquirectangularReflectionMapping
  vanGoghTex.colorSpace = THREE.SRGBColorSpace
  vanGoghTex.anisotropy = 12
  const facadeAtlases = [facade1, facade2]

  ui.setProgress(30, 'Filtering HDR environment IBL probes…')
  await yieldFrame()

  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const dayEnv = pmrem.fromEquirectangular(dayHDR).texture
  const nightEnv = pmrem.fromEquirectangular(vanGoghTex).texture
  pmrem.dispose()

  ui.setProgress(48, 'Synthesizing Dutch brick, cobble & interior maps…')
  await yieldFrame()
  const textures = createProceduralTextures()

  ui.setProgress(68, 'Building Reguliersgracht · Koningsdag…')
  await yieldFrame()
  const dayWorld = buildAmsterdamWorld(textures, facadeAtlases, dayHDR, dayEnv, dayReflRT.texture, false)

  ui.setProgress(86, 'Building De Sterrennacht · Van Gogh…')
  await yieldFrame()
  const nightWorld = buildAmsterdamWorld(textures, facadeAtlases, vanGoghTex, nightEnv, nightReflRT.texture, true)

  ui.setProgress(95, 'Pre-compiling both worlds & shaders…')
  await yieldFrame()
  const post = createTimeFrontPost(dayRT.texture, nightRT.texture, textures.erosionNoise)

  // Pre-compile BOTH Day & Night GPU shaders during loading screen (like tokyo-platform's film.prepare!)
  // Eliminates first-time stutter when pressing 'T' to switch worlds!
  renderer.compile(dayWorld.scene, camera)
  renderer.compile(nightWorld.scene, camera)
  renderer.compile(post.scene, post.camera)

  function resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio, 2)
    const pw = Math.max(1, Math.floor(w * dpr))
    const ph = Math.max(1, Math.floor(h * dpr))

    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    mirrorCamera.aspect = w / h
    mirrorCamera.updateProjectionMatrix()

    dayRT.setSize(pw, ph)
    nightRT.setSize(pw, ph)
    // High-res planar reflection (75% native res) for razor-sharp canal reflections
    const rw = Math.max(1, Math.floor(pw * 0.75))
    const rh = Math.max(1, Math.floor(ph * 0.75))
    dayReflRT.setSize(rw, rh)
    nightReflRT.setSize(rw, rh)

    dayWorld.water.material.uniforms.uResolution.value.set(pw, ph)
    nightWorld.water.material.uniforms.uResolution.value.set(pw, ph)
    post.material.uniforms.uResolution.value.set(pw, ph)
  }

  resize()
  window.addEventListener('resize', resize)

  function toggleWorld() {
    targetNight = targetNight === 0 ? 1 : 0
    ui.syncWorld(targetNight === 1)
    audio.playWorldShift(targetNight === 1)
  }

  function toggleRain() {
    targetRain = targetRain === 0 ? 1 : 0
    ui.syncRain(targetRain === 1)
  }

  function toggleTour() {
    cinematicTour = !cinematicTour
    if (cinematicTour) {
      autopilot = true
      tourClock = 0
    }
    ui.syncTour(cinematicTour)
  }

  function togglePilot() {
    autopilot = !autopilot
    if (!autopilot) {
      cinematicTour = false
      ui.syncTour(false)
    }
  }

  function cycleCamera() {
    cameraMode = ((cameraMode + 1) % 3) as CameraMode
    ui.syncCamera(CAMERA_LABELS[cameraMode])
    targetLookYaw = 0
    targetLookPitch = cameraMode === 2 ? -0.06 : 0.04
  }

  function setReflection(planar: boolean) {
    usePlanar = planar
    dayWorld.water.material.uniforms.uUsePlanar.value = planar ? 1.0 : 0.0
    nightWorld.water.material.uniforms.uUsePlanar.value = planar ? 1.0 : 0.0
  }

  function toggleAudio() {
    audio.start()
    const nextMute = !audio.isMuted()
    audio.setMuted(nextMute)
    ui.syncAudio(nextMute)
  }

  function triggerHorn() {
    audio.start()
    audio.playHorn(true, true)
    dayWorld.living.scatterDucks(boatZ)
    nightWorld.living.scatterDucks(boatZ)
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code
    const key = e.key.toLowerCase()
    if (code === 'KeyT' || key === 't') {
      cinematicTour = false
      ui.syncTour(false)
      toggleWorld()
      return
    }
    if (code === 'KeyR' || key === 'r') {
      toggleRain()
      return
    }
    if (code === 'KeyG' || key === 'g') {
      toggleTour()
      return
    }
    if (code === 'KeyP' || key === 'p') {
      togglePilot()
      return
    }
    if (code === 'KeyC' || key === 'c') {
      cinematicTour = false
      ui.syncTour(false)
      cycleCamera()
      return
    }
    if (code === 'KeyF' || key === 'f') {
      setReflection(!usePlanar)
      return
    }
    if (code === 'KeyM' || key === 'm') {
      toggleAudio()
      return
    }
    if (code === 'KeyH' || key === 'h') {
      ui.toggleHelp()
      return
    }
    if (code === 'Space') {
      e.preventDefault()
      triggerHorn()
      return
    }

    if (
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
        code
      )
    ) {
      if (autopilot && boarded) {
        autopilot = false
        cinematicTour = false
        ui.syncTour(false)
      }
      keys.add(code)
    }
  })

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code)
  })

  canvas.addEventListener('pointerdown', (e) => {
    if (isTouchDevice) return // Mobile stays in effortless Cinematic Auto-Tour!
    isDragging = true
    if (cinematicTour) {
      cinematicTour = false
      ui.syncTour(false)
    }
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  })

  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging) return
    const dx = e.clientX - lastPointerX
    const dy = e.clientY - lastPointerY
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    targetLookYaw = THREE.MathUtils.clamp(targetLookYaw - dx * 0.0042, -Math.PI * 0.88, Math.PI * 0.88)
    targetLookPitch = THREE.MathUtils.clamp(targetLookPitch - dy * 0.0032, -0.35, 0.72)
  })

  const endDrag = () => {
    isDragging = false
  }
  canvas.addEventListener('pointerup', endDrag)
  canvas.addEventListener('pointercancel', endDrag)

  canvas.addEventListener('dblclick', () => {
    targetLookYaw = 0
    targetLookPitch = 0.04
  })

  ui.syncWorld(targetNight === 1)
  ui.syncRain(false)
  ui.syncTour(cinematicTour)
  ui.syncCamera(CAMERA_LABELS[cameraMode])
  ui.setProgress(100, 'Amsterdam · Ready')
  ui.setReady()

  if (autoBoard) {
    boarded = true
    ui.dismissVeilImmediately()
  }

  // Choreographed 24s LinkedIn Showcase Recorder (?record=1) — captures 60fps WebGL + synced Web Audio!
  if (recordMode) {
    document.body.classList.remove('help') // Pure Cinema Mode (clean UI-free video!)
    cinematicTour = false
    autopilot = true
    audio.start()

    const canvasStream = canvas.captureStream(60)
    const audioStream = audio.getAudioStream()
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : []),
    ])

    const preferredMimes = [
      'video/webm;codecs=h264,opus',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]
    const mimeType = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) ?? 'video/webm'
    const recorder = new MediaRecorder(combined, {
      mimeType,
      videoBitsPerSecond: 10_000_000,
      audioBitsPerSecond: 192_000,
    })
    const chunks: Blob[] = []
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data)
    }
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType })
      const reader = new FileReader()
      reader.onloadend = () => {
        ;(window as unknown as { __RECORDING_DATA_URL?: string }).__RECORDING_DATA_URL =
          reader.result as string
      }
      reader.readAsDataURL(blob)
    }

    // Start recording after 0.6s warmup so first frame is 100% crisp
    window.setTimeout(() => {
      recorder.start(250)
      // 4.0s: Friendly boat horn -> ducks scatter with quack-quack-quack & distant boat replies!
      window.setTimeout(() => triggerHorn(), 4000)
      // 6.5s: THE MONEY SHOT — Oil-paint wave sweeps into Van Gogh's Starry Night!
      window.setTimeout(() => toggleWorld(), 6500)
      // 12.0s: Switch to Helm View (shows teak foredeck, Delft Blue tulips, Gouda cheese & crystal wine glasses!)
      window.setTimeout(() => {
        cameraMode = 1
        targetLookYaw = 0
        targetLookPitch = -0.02
      }, 12000)
      // 16.5s: Gentle Amsterdam Rain fades in for the finale!
      window.setTimeout(() => toggleRain(), 16500)
      // 24.0s: Finish recording cleanly!
      window.setTimeout(() => recorder.stop(), 24000)
    }, 600)
  }

  const camTarget = new THREE.Vector3()
  const mirrorTarget = new THREE.Vector3()

  function renderWorld(
    world: AmsterdamWorld,
    mainRT: THREE.WebGLRenderTarget,
    reflRT: THREE.WebGLRenderTarget,
    elapsed: number,
    updateReflection = true
  ) {
    world.sky.position.set(boatX, 0, boatZ)
    world.water.mesh.position.z = boatZ
    world.water.material.uniforms.uTime.value = elapsed
    world.water.material.uniforms.uBoatPos.value.set(boatX, 0, boatZ)
    world.water.material.uniforms.uBoatSpeed.value = boatSpeed
    world.water.material.uniforms.uRain.value = rainProgress
    ;(world.sky.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsed
    if (world.godRayMat) {
      world.godRayMat.uniforms.uTime.value = elapsed
      world.godRayMat.uniforms.uRain.value = rainProgress
    }

    if (!world.isNight) {
      world.sunLight.position.set(boatX - 28, 22, boatZ - 68)
      world.sunLight.target.position.set(boatX, 0, boatZ - 18)
      world.sunLight.target.updateMatrixWorld()
    }

    if (usePlanar && updateReflection) {
      world.water.mesh.visible = false
      mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z)
      mirrorTarget.set(camTarget.x, -camTarget.y, camTarget.z)
      mirrorCamera.up.set(0, 1, 0)
      mirrorCamera.lookAt(mirrorTarget)
      mirrorCamera.updateMatrixWorld()

      renderer.clippingPlanes = [waterClipPlane]
      renderer.setRenderTarget(reflRT)
      renderer.clear()
      renderer.render(world.scene, mirrorCamera)
      renderer.clippingPlanes = []
      world.water.mesh.visible = true
    }

    renderer.setRenderTarget(mainRT)
    renderer.clear()
    renderer.render(world.scene, camera)
  }

  function syncBoatAndProps(world: AmsterdamWorld, elapsed: number, roll: number, pitch: number) {
    const b = world.playerBoat
    b.group.position.set(boatX, 0.02 + Math.sin(elapsed * 2.2) * 0.03, boatZ)
    b.group.rotation.set(pitch, boatYaw, roll)
    b.wheel.rotation.z = -steerAngle * 3.8
    b.animateFlag(elapsed)
    world.animateHouseFlags(elapsed)

    for (let i = 0; i < world.buntingMeshes.length; i++) {
      const m = world.buntingMeshes[i]
      m.rotation.z = Math.sin(elapsed * 3.2 + (m.userData.phase as number)) * 0.14
    }
    for (let i = 0; i < world.treeCanopies.length; i++) {
      const c = world.treeCanopies[i]
      c.rotation.z = Math.sin(elapsed * 1.1 + (c.userData.phase as number)) * 0.025
    }
    for (let i = 0; i < world.mooredBoats.length; i++) {
      const mb = world.mooredBoats[i]
      mb.position.y = 0.04 + Math.sin(elapsed * 1.9 + (mb.userData.phase as number)) * 0.025
      mb.rotation.z = Math.sin(elapsed * 1.5 + (mb.userData.phase as number)) * 0.02
    }
  }

  let prevTime = performance.now()
  let elapsed = 0
  let frameIndex = 0
  let fpsAccum = 0
  let fpsFrames = 0
  let currentFps = 60

  // Warm up BOTH render targets once before showing the first frame so 'T' has ZERO first-frame hitch!
  renderWorld(dayWorld, dayRT, dayReflRT, 0, true)
  renderWorld(nightWorld, nightRT, nightReflRT, 0, true)

  function stepSimulation(dt: number) {
    elapsed += dt
    frameIndex++

    // Deterministic showcase choreography for ?step=1 offline 1080p 60fps capture
    if (stepMode) {
      if (elapsed >= 6.2 && elapsed - dt < 6.2 && targetNight === 0) toggleWorld()
      if (elapsed >= 12.0 && elapsed - dt < 12.0) {
        cameraMode = 1
        ui.syncCamera(CAMERA_LABELS[cameraMode])
        targetLookYaw = 0
        targetLookPitch = -0.02
      }
      if (elapsed >= 16.5 && elapsed - dt < 16.5 && targetRain === 0) toggleRain()
    }

    const diff = targetNight - worldProgress
    if (Math.abs(diff) > 0.0005) {
      const speed = 0.48
      worldProgress += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed)
    } else {
      worldProgress = targetNight
    }

    // Smooth Amsterdam rain fade-in / fade-out
    const rDiff = targetRain - rainProgress
    if (Math.abs(rDiff) > 0.001) {
      rainProgress += Math.sign(rDiff) * Math.min(Math.abs(rDiff), dt * 0.75)
    } else {
      rainProgress = targetRain
    }

    // Smooth steadicam gaze during ?record=1 or ?step=1 LinkedIn showcase
    if ((recordMode || stepMode) && boarded) {
      targetLookYaw = Math.sin(elapsed * 0.25) * 0.16
      targetLookPitch = cameraMode === 1 ? -0.02 + Math.sin(elapsed * 0.2) * 0.03 : 0.05 + Math.sin(elapsed * 0.18) * 0.04
    }

    // Effortless Cinematic Auto-Tour: gentle steadicam gaze + automatic world showcase every 16s!
    if (cinematicTour && boarded && !stepMode) {
      tourClock += dt
      targetLookYaw = Math.sin(tourClock * 0.24) * 0.22
      targetLookPitch = 0.05 + Math.sin(tourClock * 0.19) * 0.06
      if (tourClock > 10 && Math.floor((tourClock - 10) / 18) !== Math.floor((tourClock - dt - 10) / 18)) {
        toggleWorld()
      }
      const desiredCam: CameraMode = Math.floor(tourClock / 14) % 2 === 0 ? 0 : 1
      if (desiredCam !== cameraMode) {
        cameraMode = desiredCam
        ui.syncCamera(CAMERA_LABELS[cameraMode])
      }
    }

    const centerX = canalCenterX(boatZ)
    const curveYaw = canalYawAt(boatZ)

    if (autopilot) {
      const desiredSpeed = 2.85
      boatSpeed += (desiredSpeed - boatSpeed) * dt * 2.0
      const desiredX = centerX + Math.sin(elapsed * 0.16) * 0.55
      const steerTarget = THREE.MathUtils.clamp((desiredX - boatX) * 0.28, -0.32, 0.32)
      steerAngle += (steerTarget - steerAngle) * dt * 2.5
      const desiredYaw = curveYaw - steerAngle * 0.65
      boatYaw += (desiredYaw - boatYaw) * dt * 2.6
    } else {
      const throttle =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
      const turn =
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) -
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0)

      const targetSpeed = throttle !== 0 ? (throttle > 0 ? 5.2 : -2.0) : 1.4
      boatSpeed += (targetSpeed - boatSpeed) * dt * 2.2
      steerAngle += (turn * 0.45 - steerAngle) * dt * 5.0
      boatYaw = THREE.MathUtils.clamp(boatYaw + steerAngle * dt * 1.15, curveYaw - 0.65, curveYaw + 0.65)
      if (turn === 0) boatYaw += (curveYaw - boatYaw) * dt * 0.9
    }

    boatX -= Math.sin(boatYaw) * boatSpeed * dt
    boatZ -= Math.cos(boatYaw) * boatSpeed * dt

    const nextCenterX = canalCenterX(boatZ)
    const maxOffset = CANAL_HALF_WIDTH - 3.65
    if (boatX > nextCenterX + maxOffset) {
      boatX = nextCenterX + maxOffset
      boatYaw = Math.max(curveYaw, boatYaw)
    } else if (boatX < nextCenterX - maxOffset) {
      boatX = nextCenterX - maxOffset
      boatYaw = Math.min(curveYaw, boatYaw)
    }

    if (boatZ < -LOOP_LENGTH * 0.5) {
      boatZ += LOOP_LENGTH
    } else if (boatZ > LOOP_LENGTH * 0.5) {
      boatZ -= LOOP_LENGTH
    }

    const roll = Math.sin(elapsed * 1.7) * 0.018 - steerAngle * 0.07
    const pitch = Math.cos(elapsed * 2.1) * 0.012 + boatSpeed * 0.004

    const bellDay = dayWorld.living.update(dt, elapsed, boatZ, boatX)
    nightWorld.living.update(dt, elapsed, boatZ, boatX)
    if (bellDay && !stepMode) audio.playBikeBell()

    syncBoatAndProps(dayWorld, elapsed, roll, pitch)
    syncBoatAndProps(nightWorld, elapsed, roll, pitch)
    dayWorld.rain.update(dt, boatX, boatZ, rainProgress)
    nightWorld.rain.update(dt, boatX, boatZ, rainProgress)

    lookYaw += (targetLookYaw - lookYaw) * Math.min(1, dt * 8)
    lookPitch += (targetLookPitch - lookPitch) * Math.min(1, dt * 8)

    const localCamOffset =
      cameraMode === 0
        ? new THREE.Vector3(0, 1.48, -0.35)
        : cameraMode === 1
          ? new THREE.Vector3(0, 1.68, 1.55)
          : new THREE.Vector3(0, 2.75, 4.6)

    localCamOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), boatYaw)
    camera.position.set(
      boatX + localCamOffset.x,
      localCamOffset.y + Math.sin(elapsed * 2.2) * 0.025,
      boatZ + localCamOffset.z
    )

    const totalYaw = boatYaw + lookYaw
    const lookDist = 18
    camTarget.set(
      camera.position.x - Math.sin(totalYaw) * Math.cos(lookPitch) * lookDist,
      camera.position.y + Math.sin(lookPitch) * lookDist,
      camera.position.z - Math.cos(totalYaw) * Math.cos(lookPitch) * lookDist
    )
    camera.lookAt(camTarget)
    camera.updateMatrixWorld()

    // During the 2s oil-paint transition, alternate planar reflection updates between Day & Night
    // to keep silky 60fps with zero visual difference!
    const isTransitioning = worldProgress > 0.001 && worldProgress < 0.999
    if (worldProgress < 0.999) {
      renderWorld(dayWorld, dayRT, dayReflRT, elapsed, !isTransitioning || frameIndex % 2 === 0)
    }
    if (worldProgress > 0.001) {
      renderWorld(nightWorld, nightRT, nightReflRT, elapsed, !isTransitioning || frameIndex % 2 === 1)
    }

    post.material.uniforms.uProgress.value = worldProgress
    post.material.uniforms.uTime.value = elapsed
    renderer.setRenderTarget(null)
    renderer.render(post.scene, post.camera)

    if (!stepMode) {
      audio.update(dt, worldProgress, rainProgress)
    }
  }

  if (stepMode) {
    // Keep the live dark-frosted website HUD visible so viewers immediately see it's a REAL interactive site, not AI video!
    document.body.classList.add('help')
    cinematicTour = false
    autopilot = true
    ;(window as unknown as { __STEP_FRAME?: (dt: number) => void; __READY?: boolean }).__STEP_FRAME =
      (dt: number) => stepSimulation(dt)
    ;(window as unknown as { __READY?: boolean }).__READY = true
    stepSimulation(1 / 60)
    return
  }

  function frame(now: number) {
    requestAnimationFrame(frame)
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) * 0.001))
    prevTime = now
    stepSimulation(dt)

    fpsAccum += dt
    fpsFrames++
    if (fpsAccum >= 0.4) {
      currentFps = fpsFrames / fpsAccum
      fpsAccum = 0
      fpsFrames = 0
      ui.updatePerf(currentFps, renderer.info.render.calls, renderer.info.render.triangles)
    }
  }

  requestAnimationFrame(frame)
}

boot().catch((err) => {
  console.error('GRACHT boot error:', err)
})

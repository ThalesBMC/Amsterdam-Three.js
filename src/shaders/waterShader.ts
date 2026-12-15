import * as THREE from 'three'
import { CANAL_HALF_WIDTH, LOOP_LENGTH } from '../world/constants'

export interface CanalWater {
  mesh: THREE.Mesh
  material: THREE.ShaderMaterial
}

export function createCanalWater(
  reflectionTexture: THREE.Texture,
  normalTexture: THREE.Texture,
  isNight: boolean
): CanalWater {
  // Wide enough to cover the full curved Amsterdam canal S-bend cleanly under the quays
  const geo = new THREE.PlaneGeometry(CANAL_HALF_WIDTH * 2 + 18, LOOP_LENGTH * 3, 28, 96)
  geo.rotateX(-Math.PI * 0.5)

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReflectionMap: { value: reflectionTexture },
      uNormalMap: { value: normalTexture },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uBoatPos: { value: new THREE.Vector3(0, 0, 0) },
      uBoatSpeed: { value: 2.5 },
      uUsePlanar: { value: 1.0 },
      uIsNight: { value: isNight ? 1.0 : 0.0 },
      uRain: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(-0.28, 0.24, -0.92).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Gentle canal swell
        worldPos.y += sin(worldPos.z * 0.35 + uTime * 1.4) * 0.015
                    + cos(worldPos.x * 0.55 - uTime * 1.1) * 0.012;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uReflectionMap;
      uniform sampler2D uNormalMap;
      uniform vec2 uResolution;
      uniform vec3 uBoatPos;
      uniform float uBoatSpeed;
      uniform float uUsePlanar;
      uniform float uIsNight;
      uniform float uRain;
      uniform vec3 uSunDir;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Procedural expanding concentric raindrop rings on the canal surface!
      vec2 rainRipples(vec2 p, float t) {
        vec2 total = vec2(0.0);
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 0.65 : 1.15;
          vec2 uv = p * scale;
          vec2 id = floor(uv);
          vec2 f = fract(uv) - 0.5;
          float rnd = hash21(id + float(layer) * 31.7);
          float age = fract(t * (0.72 + rnd * 0.45) + rnd);
          vec2 center = (vec2(hash21(id + 7.1), hash21(id + 19.3)) - 0.5) * 0.6;
          vec2 d = f - center;
          float r = length(d);
          float ring = sin((r - age * 0.48) * 36.0) * exp(-abs(r - age * 0.48) * 14.0) * (1.0 - age);
          total += normalize(d + 0.0001) * ring;
        }
        return total;
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 V = normalize(viewVec);

        // Multi-scale animated water ripples
        vec2 uv1 = vWorldPos.xz * 0.09 + vec2(uTime * 0.025, uTime * 0.042);
        vec2 uv2 = vWorldPos.xz * 0.19 - vec2(uTime * 0.032, -uTime * 0.028);
        vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
        vec2 ripple = (n1.xy * 0.6 + n2.xy * 0.4);

        // Expanding concentric Amsterdam raindrop ripples when Rain (R) is active!
        if (uRain > 0.01) {
          vec2 rainR = rainRipples(vWorldPos.xz, uTime);
          ripple += rainR * 0.42 * uRain;
        }

        // Dynamic V-shaped Kelvin wake trailing behind the player's sloep!
        vec2 rel = vWorldPos.xz - uBoatPos.xz;
        float behind = rel.y; // boat moves toward -Z, so +Z is behind boat
        float wake = 0.0;
        if (behind > 0.4 && behind < 22.0) {
          float spread = 0.55 + behind * 0.24;
          float edgeDist = abs(abs(rel.x) - spread);
          float crest = exp(-edgeDist * 2.6) * exp(-behind * 0.11);
          wake = sin(behind * 3.8 - uTime * 6.5) * crest * clamp(abs(uBoatSpeed) * 0.32, 0.15, 1.0);
          ripple.x += wake * 0.9 * sign(rel.x);
          ripple.y += wake * 0.6;
        }

        vec3 N = normalize(vec3(ripple.x * 0.14, 1.0, ripple.y * 0.14));

        // Screen-space UV for planar reflection (mirrored horizontally matches mirror camera)
        vec2 screenUV = gl_FragCoord.xy / uResolution;
        float distFade = clamp(1.0 - dist / 140.0, 0.2, 1.0);
        vec2 distort = ripple * (uIsNight > 0.5 ? vec2(0.018, 0.034) : vec2(0.014, 0.020)) * distFade;
        vec2 reflUV = clamp(vec2(screenUV.x, 1.0 - screenUV.y) + distort, 0.002, 0.998);

        vec3 planarCol = texture2D(uReflectionMap, reflUV).rgb;

        // Fast fallback reflection (for F-key comparison toggle)
        vec3 fallbackCol = uIsNight > 0.5
          ? mix(vec3(0.04, 0.08, 0.22), vec3(0.65, 0.48, 0.18), pow(max(0.0, ripple.y + 0.5), 3.0) * 0.35)
          : mix(vec3(0.35, 0.48, 0.56), vec3(0.95, 0.65, 0.35), pow(max(0.0, 1.0 - V.y), 2.5));

        vec3 reflCol = mix(fallbackCol, planarCol, uUsePlanar);

        // Starry Night Over the Rhone effect: stretch warm golden reflections into impasto ribbons!
        if (uIsNight > 0.5) {
          float lum = dot(reflCol, vec3(0.299, 0.587, 0.114));
          float goldBand = smoothstep(0.32, 0.85, lum);
          float brush = 0.72 + 0.28 * sin(vWorldPos.z * 4.5 + ripple.x * 8.0 - uTime * 1.8);
          reflCol = mix(reflCol, reflCol * vec3(1.18, 1.06, 0.82) * brush, goldBand * 0.65);
        }

        // Authentic Amsterdam canal water base color (deep green-teal by day, Prussian indigo by night)
        vec3 waterBase = uIsNight > 0.5
          ? vec3(0.018, 0.042, 0.105)
          : vec3(0.045, 0.125, 0.115);

        // Fresnel reflection curve
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        fresnel = mix(0.26, 0.92, fresnel);

        vec3 col = mix(waterBase, reflCol, fresnel);

        // Specular sun/moon glints across canal ripples
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), uIsNight > 0.5 ? 90.0 : 120.0);
        vec3 specCol = uIsNight > 0.5 ? vec3(1.0, 0.86, 0.44) * 1.4 : vec3(1.0, 0.78, 0.42) * 1.65;
        col += specCol * spec;

        // Subtle wake foam highlight
        col += vec3(0.85, 0.90, 0.92) * max(wake, 0.0) * (uIsNight > 0.5 ? 0.14 : 0.25);

        // Distance atmospheric fog blend matching the active world
        float fogFactor = 1.0 - exp(-pow(dist * (uIsNight > 0.5 ? 0.0095 : 0.0082), 2.0));
        vec3 fogCol = uIsNight > 0.5 ? vec3(0.04, 0.07, 0.17) : vec3(0.88, 0.62, 0.44);
        col = mix(col, fogCol, clamp(fogFactor, 0.0, 0.88));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, material)
  mesh.position.y = 0
  mesh.renderOrder = 2
  return { mesh, material }
}

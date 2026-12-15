import * as THREE from 'three'

export interface TimeFrontPost {
  scene: THREE.Scene
  camera: THREE.OrthographicCamera
  material: THREE.ShaderMaterial
}

// Inspired directly by norio/tokyo-platform's createTimeFrontTSL:
// Sweeps a luminous golden oil-paint wave from the sky/horizon down to the boat,
// morphing Koningsdag Golden Hour into Van Gogh's Starry Night!
export function createTimeFrontPost(
  dayTexture: THREE.Texture,
  nightTexture: THREE.Texture,
  erosionNoise: THREE.Texture
): TimeFrontPost {
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uDayMap: { value: dayTexture },
      uNightMap: { value: nightTexture },
      uNoiseMap: { value: erosionNoise },
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uNoiseMap;
      uniform float uProgress;
      uniform float uTime;
      uniform vec2 uResolution;

      varying vec2 vUv;

      // Subtle ACES filmic tone mapping
      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      // Multi-tap optical cinema bloom for bright sun glints, warm windows, streetlamps & Van Gogh stars
      vec3 sampleOpticalBloom(sampler2D tex, vec2 uv, float radius, float threshold) {
        vec2 px = radius / uResolution;
        vec3 acc = vec3(0.0);
        acc += max(texture2D(tex, uv + vec2( px.x,  0.0)).rgb - threshold, 0.0);
        acc += max(texture2D(tex, uv + vec2(-px.x,  0.0)).rgb - threshold, 0.0);
        acc += max(texture2D(tex, uv + vec2( 0.0,  px.y)).rgb - threshold, 0.0);
        acc += max(texture2D(tex, uv + vec2( 0.0, -px.y)).rgb - threshold, 0.0);
        acc += max(texture2D(tex, uv + vec2( px.x * 1.6,  px.y * 1.6)).rgb - threshold, 0.0) * 0.7;
        acc += max(texture2D(tex, uv + vec2(-px.x * 1.6,  px.y * 1.6)).rgb - threshold, 0.0) * 0.7;
        acc += max(texture2D(tex, uv + vec2( px.x * 1.6, -px.y * 1.6)).rgb - threshold, 0.0) * 0.7;
        acc += max(texture2D(tex, uv + vec2(-px.x * 1.6, -px.y * 1.6)).rgb - threshold, 0.0) * 0.7;
        return acc / 6.8;
      }

      // Soft painterly brushstroke smoothing + warm optical bloom for Van Gogh Night mode
      vec3 samplePainterly(sampler2D tex, vec2 uv) {
        vec2 px = 1.25 / uResolution;
        vec3 c0 = texture2D(tex, uv).rgb;
        vec3 c1 = texture2D(tex, uv + vec2(px.x, px.y * 0.5)).rgb;
        vec3 c2 = texture2D(tex, uv - vec2(px.x, px.y * 0.5)).rgb;
        vec3 c3 = texture2D(tex, uv + vec2(-px.x * 0.6, px.y)).rgb;
        vec3 c4 = texture2D(tex, uv + vec2(px.x * 0.6, -px.y)).rgb;

        vec3 avg = (c0 * 2.6 + c1 + c2 + c3 + c4) / 6.6;
        vec3 col = mix(c0, avg, 0.28);
        // Tighter, smooth optical bloom (eliminates temporal white shimmer on distant windows!)
        vec3 bloom = sampleOpticalBloom(tex, uv, 3.6, 0.78);
        col += bloom * vec3(1.06, 0.85, 0.48) * 0.42;
        return col;
      }

      void main() {
        vec2 st = vUv;
        float p = clamp(uProgress, 0.0, 1.0);

        vec3 col;

        if (p <= 0.001) {
          col = texture2D(uDayMap, st).rgb;
          col += sampleOpticalBloom(uDayMap, st, 5.5, 0.92) * vec3(1.0, 0.82, 0.58) * 0.28;
        } else if (p >= 0.999) {
          col = samplePainterly(uNightMap, st);
        } else {
          // Tokyo-Platform inspired sweeping oil-paint time front!
          // Starts at the sky & horizon center and washes down across the canal & boat
          vec2 q = st - 0.5;
          vec2 aspectU = q * vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
          float radial = length(aspectU * vec2(0.75, 1.0));
          float verticalSweep = 1.0 - st.y; // top (sky) transforms first!

          float n1 = texture2D(uNoiseMap, st * 1.4 + vec2(uTime * 0.03, -uTime * 0.02)).r;
          float n2 = texture2D(uNoiseMap, st * 3.8 - vec2(uTime * 0.05, uTime * 0.04)).g;

          float travel = mix(-0.28, 1.32, p);
          float front = verticalSweep * 0.58 + radial * 0.24 + (n1 - 0.5) * 0.26 + (n2 - 0.5) * 0.11;
          float x = travel - front;

          float mask = smoothstep(-0.14, 0.14, x);
          float glow = exp(-abs(x) * 14.0);
          float rim = exp(-abs(x) * 52.0);

          // Swirling oil-paint refraction along the wave edge
          vec2 shift = (vec2(0.5) - st) * (glow * 0.036 + rim * 0.016) * (0.7 + n1);
          vec3 dayC = texture2D(uDayMap, clamp(st + shift, 0.001, 0.999)).rgb;
          vec3 nightC = samplePainterly(uNightMap, clamp(st - shift, 0.001, 0.999));

          col = mix(dayC, nightC, mask);

          // Chromatic gold/cobalt split & glowing Van Gogh impasto rim!
          col.r = mix(col.r, dayC.r, glow * 0.35 * (1.0 - mask));
          col.b = mix(col.b, nightC.b, glow * 0.35 * mask);
          col += vec3(1.0, 0.74, 0.28) * (glow * 0.44 + rim * 0.62) * (0.3 + n2 * 0.75);
        }

        // Subtle warm cinema vignette
        vec2 vig = (st - 0.5) * 1.35;
        float v = 1.0 - dot(vig, vig) * 0.22;
        col *= clamp(v, 0.72, 1.0);

        // Filmic ACES tone mapping + subtle film grain
        col = acesFilm(col * 1.06);
        col = pow(col, vec3(1.0 / 2.2));

        float grain = (fract(sin(dot(gl_FragCoord.xy + uTime * 17.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
        col = clamp(col + grain, 0.0, 1.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  scene.add(quad)

  return { scene, camera, material }
}

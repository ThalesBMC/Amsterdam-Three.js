import * as THREE from 'three'

// Photorealistic 4K HDRI Golden Hour Sky Dome (samples CC0 Poly Haven HDR panorama)
export function createHDRGoldenSky(hdrTexture: THREE.Texture): THREE.Mesh {
  const geo = new THREE.SphereGeometry(260, 64, 40)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSkyMap: { value: hdrTexture },
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.26, 0.19, -0.94).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSkyMap;
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      const float PI = 3.14159265359;

      void main() {
        vec3 dir = normalize(vDir);
        float lon = atan(dir.x, -dir.z) + 0.65;
        float lat = asin(clamp(dir.y, -1.0, 1.0));
        vec2 uv = vec2(fract(lon / (2.0 * PI) + 0.5), lat / PI + 0.5);

        // Expose linear HDR sky cleanly (inspired by tokyo-platform/src/illumination.ts!)
        // Prevents blown-out white sky and reveals rich Dutch cerulean zenith + golden sunset clouds
        vec3 hdr = max(texture2D(uSkyMap, uv).rgb, vec3(0.0));
        vec3 exposedHdr = hdr * 0.24;

        vec3 zenith = vec3(0.14, 0.34, 0.72);
        vec3 horizon = mix(vec3(0.92, 0.48, 0.22), vec3(0.26, 0.49, 0.82), smoothstep(0.02, 0.48, dir.y));
        vec3 high = mix(zenith, exposedHdr * vec3(0.85, 0.92, 1.15), 0.68);
        vec3 col = mix(horizon, high, smoothstep(0.16, 0.56, dir.y));

        // Crisp HDR cloud highlights modulated cleanly without blowing out
        float cloudLuma = dot(exposedHdr, vec3(0.3, 0.59, 0.11));
        col = mix(col, exposedHdr * vec3(1.15, 0.92, 0.72), smoothstep(0.22, 0.95, cloudLuma) * 0.48);

        // Warm Dutch Golden Hour sun disk & tight atmospheric halo
        vec3 sDir = normalize(uSunDir);
        float d = distance(dir, sDir);
        float sunGlow = 0.032 / (d * d + 0.016);
        float sunDisk = (1.0 - smoothstep(0.012, 0.020, d)) * 4.5;
        col += vec3(1.0, 0.52, 0.14) * sunGlow * 0.65;
        col += vec3(1.0, 0.92, 0.74) * sunDisk;

        // Soft below-horizon reflection ground bounce
        if (dir.y < 0.0) {
          col = mix(vec3(0.75, 0.44, 0.25), vec3(0.18, 0.14, 0.12), clamp(-dir.y * 3.5, 0.0, 1.0));
        }

        gl_FragColor = vec4(min(col, vec3(6.0)), 1.0);
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

// Living Museum-Grade 4K Van Gogh "Starry Night" Equirectangular Sky Dome
// Samples the real oil-impasto painting with subtle hypnotic nocturnal wind drift & starlight twinkle
export function createVanGoghPanoramaSky(paintingTexture: THREE.Texture): THREE.Mesh {
  const geo = new THREE.SphereGeometry(260, 64, 40)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSkyMap: { value: paintingTexture },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSkyMap;
      uniform float uTime;
      varying vec3 vDir;

      const float PI = 3.14159265359;

      void main() {
        vec3 dir = normalize(vDir);
        float lon = atan(dir.x, -dir.z);
        float lat = asin(clamp(dir.y, -1.0, 1.0));

        // Smooth 360-degree periodic warp (lon + 0.34*sin(lon)):
        // - Frames the entire Starry Night swirl, stars & crescent moon right in front (lon = 0)
        // - Matches EXACTLY at lon = +PI and lon = -PI -> ZERO vertical seam anywhere in 360°!
        float warpedLon = lon + 0.34 * sin(lon);
        float forwardU = 0.5 + warpedLon / PI;
        float rawU = 1.0 - abs(fract(forwardU * 0.5) * 2.0 - 1.0);
        // Smooth vertical mapping (never clamps to edge -> zero vertical streaking at top of viewport!)
        float rawV = (dir.y - 0.04) * 1.72 + 0.04;
        float v = 1.0 - abs(fract(max(rawV, 0.005) * 0.5) * 2.0 - 1.0);

        // Gentle calm oil-paint breeze sway
        vec2 sway = vec2(
          sin(v * 8.0 + uTime * 0.18) * 0.0014,
          cos(rawU * 10.0 - uTime * 0.14) * 0.0011
        ) * smoothstep(0.04, 0.35, dir.y);

        vec3 horizCol = texture2D(uSkyMap, clamp(vec2(rawU + sway.x, v + sway.y), 0.005, 0.995)).rgb;

        // Smooth planar zenith cap projection kicks in early (0.46..0.72) so looking up is 100% seamless brushstrokes!
        vec2 zenithUV = clamp(vec2(dir.x, -dir.z) * 0.44 + vec2(0.5, 0.55) + sway * 0.6, 0.02, 0.98);
        vec3 zenithCol = texture2D(uSkyMap, zenithUV).rgb;
        float zenithBlend = smoothstep(0.46, 0.72, dir.y);
        vec3 col = mix(horizCol, zenithCol, zenithBlend);

        // Very slow, calm breathing glow on Van Gogh's brightest yellow stars (no rapid flickering!)
        float starMask = smoothstep(0.58, 0.90, col.r * 0.65 + col.g * 0.35);
        float twinkle = 1.0 + 0.04 * sin(uTime * 0.45 + rawU * 12.0 + v * 9.0);
        col *= mix(1.02, 1.24 * twinkle, starMask);

        // Deep indigo blend below horizon for clean canal reflections
        if (dir.y < 0.0) {
          col = mix(col * 0.75, vec3(0.02, 0.04, 0.12), clamp(-dir.y * 3.5, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

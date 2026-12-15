# GRACHT — Amsterdam Between Worlds

An interactive, procedural Three.js web experience set along Amsterdam's historic **Reguliersgracht & Brouwersgracht** canals. Glide aboard a classic varnished mahogany *sloep* during a Golden Hour **Koningsdag** evening — then press **`T`** to sweep an oil-paint wave across the canal and step directly into **Vincent van Gogh's *Starry Night***.

Inspired by the procedural craftsmanship and dual-world transition of [`norio/tokyo-platform`](https://github.com/norio/tokyo-platform).

**[Live Demo →](https://thalesbmc.github.io/Amsterdam-Three.js/)**

---

## Highlights

- **Dual-World Oil-Paint Transition (`T`):** Renders two full parallel worlds (Koningsdag Golden Hour & Van Gogh's *De Sterrennacht*) into HDR offscreen targets and blends them with a custom GLSL time-front shader wave, chromatic edge refraction, and optical cinema bloom.
- **Real-Time Planar Canal Reflections (`F`):** Mirrored camera pass across the canal waterline with multi-layered animated ripples, Kelvin boat wake, Fresnel blending, and a toggleable `Planar | Fast` switch.
- **100% Procedural 3D Geometry (Zero `.glb`/`.gltf`):**
  - Gracefully curving infinite Amsterdam canal loop (`Reguliersgracht`, `Keizersgracht`, `Herengracht`, `Brouwersgracht`) with corner buildings (*hoekpanden*) and cross-streets.
  - Pixel-exact `emissiveMap`, `normalMap`, and `roughnessMap` extracted dynamically at runtime from orthographic Amsterdam canal-house facade elevations.
  - Multi-branching botanical Amsterdam elm trees (*iepen*) with fissured bark and alpha-tested leaf sprays.
  - Varnished mahogany *sloep* with braided hemp *kabelaring* fender, antique brass lantern, waving Dutch flag, woven picnic hamper, sculpted Bordeaux wine bottle, crystal wine glasses, Gouda cheese board, and Delft Blue tulip vase.
  - Living canal traffic: tapered-hull Dutch houseboats (*woonboten*) with clapboard siding and geranium flower boxes, passing wooden cruisers, 22 sculpted Mallard ducks, and dynamically randomized pedaling cyclists crossing the brick bridges.
- **100% Synthesized Web Audio (`M`):** Procedural canal water lapping, bicycle bells, friendly brass boat horn (`Space`), world-shift chime, and nocturnal impressionist chords.

---

## Controls

| Input | Action |
| --- | --- |
| **Drag** | Look around 360° (double-click to recenter) |
| **`T`** | Transform between **Koningsdag (18:45)** and **Van Gogh Night (23:30)** |
| **`W` `A` `S` `D` / Arrows** | Take manual helm control |
| **`P`** | Toggle Autopilot / Manual Helm |
| **`C`** | Cycle camera views (`Bow` → `Helm` → `Scenic`) |
| **`Space`** | Blow brass boat horn (scatters nearby ducks) |
| **`F`** | Toggle water reflection mode (`Planar` / `Fast`) |
| **`M`** | Mute / unmute procedural audio |
| **`H`** | Hide / show HUD (Cinema Mode) |

Append `?perf=1` to the URL for a live FPS & draw-call overlay.

---

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Credits & License

- Built with **Three.js**, **TypeScript**, **Vite**, and custom **GLSL** shaders.
- Golden Hour HDRI sky: CC0 Poly Haven (`qwantani_sunrise_puresky.hdr`).
- Architecture & dual-world transition inspired by [`norio/tokyo-platform`](https://github.com/norio/tokyo-platform) (MIT).

# Zarch (1989) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2 / ARM3, RISC OS 2.00 / 3.11)  
**Publisher / Developer:** Superior Software / David Braben (1989); *MakeZarch V1.01* by Richard K. Lloyd; *NewWorld* by Rob Davison  
**Engine Archetype:** Category A — 3D Heightfield & Flat-Shaded Polygon Flight Lander  
**Native Video Mode:** RISC OS Mode 13 (320×256, 8 bpp, 256-colour VIDC Tint-Ramp Palette)  
**Native Audio:** RISC OS Sound Channels (`WAVE`, `STRING`, `PERC` modules + 8-bit log PCM thrust/explosion/cannon)  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*Zarch* (later ported to the Amiga/Atari ST as *Virus*) is the landmark 1989 3D technical showcase for the Acorn Archimedes, written by David Braben. Piloting a sleek, three-legged **Lander** over an undulating, wrap-around **256×256** 3D landscape, the player must intercept waves of alien **Seeders**, **Mutants**, **Bombers**, and **Trackers** before they infect the green countryside into barren crimson wasteland—while managing limited fuel and landing gently on the **grey launch pad** to refuel.

Recreating *Zarch* in high resolution (`1080p`/`4K`) and high-definition audio (`48 kHz`) requires preserving its exact mathematical, visual, and control identity:
1. **True Mode 13 256-Colour Lighting & Checkerboard Heightfield:** *Zarch* achieves depth perception without textures by alternating light/dark checkerboard facets shaded by surface slope/altitude, paired with **ground contact shadows** beneath every flying object, tree, and particle.
2. **Polar Mouse-Tilt Thrust Physics:** Unlike arcade shooters with separate forward/up thrusters, *Zarch*'s Lander pitches and rolls via **relative mouse movement** (or keyboard yaw/pitch), and **Main Thrust** pushes along the ship's tilted normal vector—requiring constant counter-balancing against gravity.
3. **`NewWorld` Terrain Presets & `MakeZarch V1.01` Integration:** Incorporating all 8 detokenised `NewWorld` landscape presets (`Normal`, `Very Hilly`, `Medium Hilly`, `Slightly Hilly`, `Alt 1`, `Alt 2`, `Flat Land`, `Sea`), the authentic `HighScores` table (`200` B), and the three verified cheat pokes (`&B050`, `&A1D4`, `&DE70`).

---

## 2. Binary Architecture, BASIC V Tools & Memory Map

### 2.1 File Manifest (`!Zarch`)

| File | Size (B) | Format | Role |
| :--- | ---: | :--- | :--- |
| `!Boot` | 56 | Obey | Registers `!Sprites` and `Zarch$Dir` |
| `!Run` | 145 | Obey | Sets `WimpSlot -min 192K -max 192K` and runs `!RunImage` |
| `!RunImage` | 99,736 | ARMv2 Absolute (`&8000`) | Desktop-integrated *Zarch* engine (`97,792` B + `MakeZarch` patch) |
| `!Sprites` | 1,132 | `&FF9` Sprite Area | 2 desktop icon sprites |
| `MakeZarch` | 29,415 | Tokenised BBC BASIC V (`&FFB`) | *Desktop Zarch Creator V1.01* (R. K. Lloyd, Aug 1989) |
| `NewWorld` | 2,657 | Tokenised BBC BASIC V (`&FFB`) | 8-preset landscape generator patching `!RunImage` octaves |
| `HighScores` | 200 | Raw Binary (`10 × 20 B`) | `uint32 score` + `16-byte ASCII name` |
| `HS` | 200 | Raw Binary | Backup high-score table |

### 2.2 `MakeZarch V1.01` & `NewWorld` Extracted Constants

Detokenising `MakeZarch` (629 lines) and `NewWorld` (112 lines) with `Archimedes_Asset_Toolkit.py` yields exact memory addresses and terrain equations:
- **Screen Mode:** `MOV R0, #13` (Mode 13: `320×256`, 8 bpp, 256 colours, 80 KB/bank).
- **Verified Cheat Poke Addresses (`MakeZarch` lines 4930–4960):**
  - `&B050`: **Infinite Lives**
  - `&A1D4`: **Infinite Missiles** (Note: `V1.00` had `&A1D4` and `&DE70` swapped; `V1.01` corrected them)
  - `&DE70`: **Infinite Smart Bombs**
- **Verified `NewWorld` Landscape Presets (`PROCpoke` 8-byte terrain octaves):**
  1. **Normal Zarch:** Standard balanced hills and valleys (`scale=1.0, sea=0.0, freq=1.0`).
  2. **Very Hilly Zarch:** `(&00,&03,&C0,&E0,&52,&06,&60,&E2)` — extreme vertical relief (`scale=2.2`).
  3. **Medium Hilly Zarch:** `(&00,&02,&C0,&E0,&52,&06,&60,&E2)` (`scale=1.5`).
  4. **Slightly Hilly Zarch:** `(&00,&01,&C0,&E0,&52,&06,&60,&E2)` (`scale=0.85`).
  5. **Alternative Landscape 1:** `(&00,&01,&C0,&E0,&05,&06,&60,&E2)` — archipelago ridges (`freq=1.45, sea=0.35`).
  6. **Alternative Landscape 2:** `(&00,&01,&C0,&E1,&07,&06,&60,&E2)` — rolling broad plateaus (`freq=0.75`).
  7. **Flat Land Zarch:** `(&00,&00,&E0,&E0,&02,&07,&60,&E1)` — near-flat speedway (`scale=0.12`).
  8. **Sea Zarch:** `(&00,&00,&C0,&E1,&FF,&06,&60,&E2)` — vast ocean with scattered islands (`sea=0.55`).
- **Authentic `HighScores` Table:**
  `37898 DAVID`, `36072 David Bilsby`, `35941 David Rules`, `30000 --Acceptable`, `29819 David`, `21508 DAVID`, `20000 --Mediocre`, `18239 David B`, `17459 david`, `14674 DAVID`.

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 Mode 13 256-Colour VIDC Tint-Ramp Palette

*Zarch* uses the hardware **Mode 13** `256`-colour palette (`%BGgRbrTt`), where the lower 4 bits select one of 16 base registers and the upper 4 bits override `B3, G3, G2, R3`:
- **Sky & Horizon:** Deep midnight-navy `#000018` transitioning to `#000833` and `#001122` at the horizon (zero fog clutter so distant alien craft pop against the dark sky).
- **Terrain Checkerboard:** Healthy grass uses alternating emerald/olive quads (`rgb(30, g, 40)` and `rgb(42, g-22, 30)` where `g` scales with altitude `h`). Infected tiles shift to **toxic crimson/magenta** (`#bb1122` / `#880033`), and water tiles (`h <= 0`) use shimmering cobalt/cerulean (`#0044aa` / `#0055cc`).
- **Launch Pad (`124..132, 124..132`):** Flat, elevated **metallic grey checkerboard** (`#9999aa` / `#bbbbcc`) with corner beacon lights (`#ffff55` / `#22c55e`) so the player can spot the refuel pad from high altitude.

### 3.2 3D Meshes, Trees, Particles & Ground Contact Shadows

To recreate *Zarch* in 4K (via WebGL/Three.js or high-res Canvas 2D polygon rasterizer) with authentic visual crispness:
1. **Player Lander:**
   - **Geometry:** Sleek, faceted triangular-pyramid / delta-wedge hull in brushed titanium grey (`#94a3b8` / `#cbd5e1`) with a bright electric-cyan cockpit canopy (`#38bdf8`), three splayed landing struts, and a rear thruster bell.
   - **Thruster & Exhaust Particles:** Pressing Thrust (`Right Mouse` / `Up` / `Shift`) emits a flickering `#facc15` -> `#f97316` flame cone plus **3D glowing exhaust sparks** that fall with gravity and bounce off terrain, casting dark `rgba(0,0,0,0.45)` ground shadows directly beneath them.
   - **Terrain Scorching:** Exhaust plumes and explosions leave temporary or persistent dark scorch marks on grass tiles.
2. **3D Trees & Shrubs:**
   - **Geometry:** Faceted `#00aa33` / `#22cc44` cone/pyramid canopies atop slender `#553311` trunks. When struck by stray cannon fire or explosions, trees burst into flying green/amber polygon splinters!
3. **Alien Enemy Craft:**
   - **Seeder (`#ef4444` Crimson):** Fast, low-flying diamond/tetrahedron craft that drops glowing **infection spores** onto green tiles, turning them red.
   - **Mutant / Bomber (`#f59e0b` Amber):** Larger, armored multi-faceted wedge that weaves and drops homing mines.
   - **Tracker / Drone (`#c026d3` Magenta):** High-speed interceptor that pursues the player's Lander directly.
   - **Ground Shadows:** Every single enemy and bullet renders a flat dark shadow polygon projected onto `altAt(x, y)` directly underneath it—essential for judging 3D depth!
4. **Axis-Aligned Painter's Algorithm (Bug Prevention):**
   - Never sample terrain grid cells using rotated `Math.round(sin * d + cos * s)` coordinates (which causes severe gaps and shimmering when yawing). Always iterate `wx, wy` in an **axis-aligned window** `[px - VIEW_R .. px + VIEW_R]`, sorted by Euclidean squared distance `dx*dx + dy*dy` descending (back-to-front), with smooth `pitch` projection (`ry = (wz - p.z) * cosP - rz * sinP`).

### 3.3 HUD & Scanner Radar

- **Top-Left / Top-Right:** Crisp `SCORE`, `WAVE`, `LIVES`, `MISSILES`, and `SMARTS` counters.
- **Top-Right Scanner Radar (`36×36` native -> `144×144` at 4K):** Dark translucent navy box (`rgba(15,23,42,0.75)`) framed in `#38bdf8` cyan, showing the player's white blip at centre, the grey launch pad, and colour-coded blips for all active enemies across the toroidal `256×256` world.
- **Bottom-Left Fuel Bar:** Horizontal bar (`#22c55e` green above 25%, pulsing `#ef4444` red below 25%) that replenishes rapidly while resting on the Launch Pad.

---

## 4. High-Definition Audio Reproduction Guide

`NewWorld` lines 420–450 explicitly reference the Archimedes RISC OS sound modules **`WAVE`**, **`STRING`**, and **`PERC`** alongside *Zarch*'s direct VIDC sound cues:
1. **Main Thruster Roar:** Continuous, velocity-reactive **pink/white noise** passed through a resonant low-pass filter (`220 Hz` idle -> `950 Hz` full thrust) layered with a subtle `58 Hz` sub-bass rumble.
2. **Pulse Cannon (`Space` / `Left Mouse`):** Punchy `60 ms` descending square-wave chirp (`620 Hz -> 180 Hz`) with a crisp `1.8 kHz` attack transient.
3. **Homing Missile Launch (`M`):** Rising `180 ms` whoosh (band-passed noise sweep `400 Hz -> 2,400 Hz`) + high-pitched lock-on beep (`1,320 Hz`).
4. **Smart Bomb (`B`):** Massive `450 ms` sub-bass drop (`180 Hz -> 32 Hz`) paired with a wide-stereo crackle burst and `45 ms` haptic vibration.
5. **Terrain / Tree / Enemy Explosion:** `220 ms` gated noise burst (`240 Hz -> 50 Hz` pitch-drop body) panned by screen X.
6. **Refuel Chime:** Gentle ascending harmonic arpeggio (`C5–E5–G5–C6`) pulsing smoothly while docked on the grey pad.

---

## 5. Gameplay Mechanics, Controls & Controls Mapping

- **Toroidal World:** All `x, y` coordinates wrap seamlessly modulo `256` (`(x + 256) % 256`).
- **Landing & Refuelling:** Touching down at `altAt(x, y)` with `|vz| < 0.2` on the grey Launch Pad (`tType === 2`) safely parks the Lander and refills fuel; hitting any other tile or landing too hard triggers a crash.
- **Controls (Archimedes Mouse + Keyboard -> Modern):**
  - **Steer (Yaw & Pitch):** Mouse movement (`requestPointerLock` + click-drag fallback) or `ArrowLeft/Right` (`A/D`) for yaw, `W/S` for pitch.
  - **Main Thrust:** `Right Mouse` / `ArrowUp` / `ShiftLeft`.
  - **Hover / Brake:** `H` (vertical lift) / `ArrowDown` (airbrake).
  - **Weapons:** `Space` / `Left Mouse` (Cannon), `M` (Missile), `B` (Smart Bomb).

---

## 6. Reference 3D Projection & Heightfield Generator

```javascript
// Axis-aligned Zarch camera projection with pitch & toroidal wrap
function projectPoint(wx, wy, wz, p, cosY, sinY, cosP, sinP) {
  let dx = wx - p.x, dy = wy - p.y;
  if (dx > 128) dx -= 256; else if (dx < -128) dx += 256;
  if (dy > 128) dy -= 256; else if (dy < -128) dy += 256;
  const rx = dx * cosY - dy * sinY;
  const rz0 = dx * sinY + dy * cosY;
  const ry0 = wz - p.z;
  const rz = rz0 * cosP - ry0 * sinP;
  if (rz < 0.8) return null;
  const ry = rz0 * sinP + ry0 * cosP;
  return { sx: 160 + (rx / rz) * 210, sy: 108 - (ry / rz) * 210, z: rz };
}
```


---

## 7. High-Resolution (1080p / 4K) Visual & Audio Remastering Pipeline

To recreate this Acorn Archimedes title at modern 1080p / 4K resolution and 48 kHz stereo audio without losing the crisp, unmistakable character of the 1988–1992 RISC OS original, follow this concrete production pipeline:

### 7.1 Integer & Vector Upscaling Rules for 4bpp/8bpp Art
1. **Preserve Native Aspect & Pixel Ratios:**
   - For **Mode 9 (`320×256`)** and **Mode 13 (`320×256`)**, pixels are approximately `1:1` square on a `4:3` PAL CRT. At 4K (`3840×2160`), integer-scale `8×` (`2560×2048` letterboxed/pillarboxed) or use a crisp `4:3` viewport (`2880×2160`) with `image-rendering: pixelated` for pixel-exact mode, or `8×` hand-painted / vector-traced HD sprites.
   - For **Mode 12 (`640×256`)**, pixels are `2:1` tall rectangular. Always double vertical scale (`scaleY = 2 * scaleX`) when authoring HD replacements so circular objects, arches, and character heads remain proportional.
2. **Silhouette-First HD Redrawing:**
   - Extract each native frame at `1×` with its exact `(ox, oy)` anchor point and bounding box.
   - Trace the outer silhouette at `8×` resolution (`1px` native = `8px` HD) using a `2px`–`3px` dark ink contour (`#000000` or deepest ramp shadow) so sprites never blur into complex backgrounds.
   - Map each of the 16/256 native palette indices to a **material PBR/cel-shading ramp** (matte cloth, brushed gunmetal, specular glass canopy, emissive plasma, weathered sandstone) rather than smooth airbrushing. Stepped 3-band or 4-band cel shading preserves retro readability.
3. **Sub-Pixel Camera & 50 Hz Simulation Decoupling:**
   - Keep all physics, collision, gravity, timers, and AI state machines locked to a **deterministic 50 Hz (`20 ms`) fixed-timestep accumulator** (`PAL_STEP_MS = 20`).
   - Store `prevX, prevY` and `currX, currY` per entity and interpolate at `alpha = accumulator / 20` during `requestAnimationFrame` so 120 Hz / 144 Hz / 240 Hz displays look silky-smooth while retaining frame-exact 50 Hz Archimedes gameplay parity.

### 7.2 48 kHz High-Definition Audio Mastering Rules
1. **Sinc Interpolation & De-Aliasing:**
   - Original VIDC DMA channels output 8-bit logarithmic PCM at `10,416 Hz`–`20,833 Hz`, producing audible Nyquist aliasing above `10 kHz`.
   - When recreating tracks in a modern DAW or Web Audio `AudioWorklet`, decode the 8-bit Acorn log samples using the exact `((2M + 33) << C) - 33` curve, upsample via **4-point Catmull-Rom / windowed sinc interpolation** to `48,000 Hz`, and apply a gentle `11 kHz` `12 dB/oct` low-pass filter to remove digital grit while keeping snare transients snappy.
2. **Stereo Soundstage (`Sound_Stereo`):**
   - Map the 4 Archimedes channels from hard-mono/hard-LR (`-127..+127`) to a balanced modern stereo image: Lead & Bass centred/slightly offset (`±0.15`), Harmony/Arps & Percussion spread (`±0.45`), and SFX panned dynamically by entity screen X (`pan = clamp((x / 160) - 1, -0.8, 0.8)`).
3. **Dynamics & Rate Limiting:**
   - Route all music and SFX buses through a soft-knee `DynamicsCompressorNode` (`threshold: -14 dB`, `ratio: 4:1`, `attack: 3 ms`, `release: 120 ms`) and enforce per-cue millisecond rate-limiting (`55–120 ms`) on rapid-fire cannons and multi-kill explosions so Web Audio never clips.

### 7.3 Neo-Arcade Browser Shell Invariants (Volume 6 Standard)
- Single self-contained `<html lang="en-GB">` file with zero external asset dependencies and strict `'use strict';` IIFE encapsulation (`0` leaked globals on `window`).
- `100dvh`, `viewport-fit=cover`, `overscroll-behavior: none`, `ResizeObserver` + `visualViewport` + `orientationchange` (`120 ms`) resize hooks, and `dpr <= 2.0`.
- Non-blocking 4-overlay contract (`#start-overlay`, `#pause-overlay`, `#victory-overlay`, `#legend-overlay`) where `.overlay.hidden` sets `display: none !important; pointer-events: none !important;`.
- Unified `Input` snapshot with `canvas.focus()` on start, `e.preventDefault()` on `Arrow`/`Space`, `window.blur` input reset, `pointerId`-tracked multi-touch controls, and dirty-checked DOM HUD updates.

---

## 8. Parity Verification, Edge-Case Checklist & Replay Determinism

1. **50 Hz Traversal & Physics Parity:** Measure edge-to-edge player traversal, jump apex height, terminal fall velocity, and projectile speed against the original Archimedes binary running at 50 Hz PAL (`20 ms/tick`).
2. **Zero-Allocation Hot Loop & Heap Stability:** Pre-allocate all entity pools (bullets, enemies, explosions, particles, floating popups) at startup using fixed-length `TypedArray`s or monomorphic object pools.
3. **Deterministic PRNG & Replay Verification:** Replace `Math.random()` inside simulation logic with a seeded 32-bit PRNG (`mulberry32` or the original ARM LFSR/LCG) and verify identical final `score`, `lives`, and entity positions across runs.
4. **Desktop & Tablet Multi-Touch Safety:** Verify `canvas.focus()` immediately follows overlay dismissal, `pointerId`-isolated touch pods, `window.blur` input clearing, and `localStorage` high-score persistence.


---

## 9. Complete 3D Entity Geometry, Landscape Mathematics & AI (`Zarch`)

### 9.1 Exact 3D Heightfield & Landscape Presets (`NewWorld`)
In the original *Zarch* (`!RunImage`), the `256×256` toroidal world heightfield is generated by summing multi-octave trigonometric/pseudo-random harmonics patched by `NewWorld`'s 8 `PROCpoke` presets:
- **Height Equation:**  
  `h(x, y) = (sin(x * f) * 1.1 + cos(y * f) * 1.1 + sin(2*x*f + y*f) * 0.55 + cos(x*f - 2*y*f) * 0.45) * scale - sea`
- **Tile Classification (`tType`):**
  - `h <= 0`: **Water (`tType = 1`)** — Clamped to `h = 0`, rendered in alternating `#0044aa` / `#0055cc` checkerboard quads.
  - `(124 <= x <= 132) && (124 <= y <= 132)`: **Launch Pad (`tType = 2`)** — Flattened to `max(0.4, h)`, rendered in metallic `#9999aa` / `#bbbbcc` checkerboard with glowing perimeter beacons.
  - `((x * 73 + y * 137) & 31) == 0`: **Tree Tile (`tType = 3`)** — Spawns a 3D faceted pine/conifer (`#553311` trunk + `#00aa33` cone canopy) that sways subtly or shatters into splinters when hit.
  - **Infected Tile (`tType = 4`):** When a **Seeder** drops a spore onto healthy green grass, the tile's palette shifts from `#1e8028` emerald to `#bb1122` / `#880033` crimson wasteland; if infection spreads across the map, Mutant spawns accelerate.

### 9.2 High-Resolution 3D Mesh & Particle Specifications
1. **Player Lander (4K Mesh Spec):**
   - **Central Hull:** Low-poly 4-sided faceted delta wedge (`12` triangles) in brushed titanium (`#94a3b8` lit face, `#64748b` side bevel, `#334155` underside) with a tinted `#38bdf8` glass cockpit canopy.
   - **Landing Gear:** Three splayed metallic struts ending in circular footpads (`1.5 px` stroke) that compress slightly upon Launch Pad touchdown.
   - **Exhaust & Smoke Trail:** Every tick under thrust emits 2–3 glowing `#facc15` -> `#f97316` -> `#94a3b8` exhaust particles with downward velocity, bouncing once on terrain and casting `rgba(0,0,0,0.45)` ground shadows.
2. **Enemy Craft Archetypes & AI:**
   - **Seeder (`#ef4444`):** Cruises at `z = alt + 3..5`, weaving toward uninfected green tiles and releasing crimson infection spores every `90` ticks.
   - **Bomber (`#f59e0b`):** Heavy twin-wing craft at `z = alt + 6..8` that drops high-arcing plasma bombs toward the Lander's predicted position.
   - **Tracker (`#c026d3`):** Fast magenta interceptor that locks onto `(p.x, p.y, p.z)` and pursues aggressively, forcing high-G evasive climbs.
3. **Homing Missiles (`M`) & Smart Bombs (`B`):**
   - **Missiles:** Target the nearest active enemy using toroidal shortest-delta steering, trailing a bright `#ffffff` / `#38bdf8` smoke ribbon.
   - **Smart Bomb:** Triggers a `200 ms` radial white-cyan screen flash, destroys all visible/in-range alien craft (`+150` pts each), and shakes the camera for `12` ticks (`240 ms`).

### 9.3 Flight Physics & Camera Feel (`50 Hz` PAL Constants)
- **Thrust Vectoring:** `vx += sin(yaw) * sin(pitch) * 0.015`, `vy += cos(yaw) * sin(pitch) * 0.015`, `vz += cos(pitch) * 0.018`.
- **Gravity & Atmospheric Drag:** `vz -= 0.011` per tick; `vx *= 0.985`, `vy *= 0.985`, `vz *= 0.985`.
- **Fuel Economy:** Thrust consumes `0.04` fuel/tick (`100` max); resting on the Launch Pad (`|vz| < 0.2`) replenishes `+0.8` fuel/tick.
- **4K Camera Polish:** Keep `VIEW_R >= 16` (or `24` at 4K WebGL) with smooth horizon blending so distant hills rise organically out of `#000833` dusk haze without pop-in.


---

## 10. Detailed 4K Visuals, Particle Physics, Audio & HUD (`Zarch`)

### 10.1 High-Resolution 3D Rendering & Lighting Details
When rebuilding *Zarch* for 1080p/4K displays (via Three.js WebGL or a fast software polygon rasterizer), preserve the iconic stark contrast of David Braben's Mode 13 aesthetic:
1. **Flat-Shaded Faceted Terrain:**
   - Do **not** apply blurry bilinear ground textures. Each `1×1` terrain quad should remain crisp and flat-shaded, using the checkerboard parity `(ix + iy) & 1` and surface normal dot-product against a fixed directional sun vector `L = normalize(0.6, 0.8, 0.4)` to modulate brightness across the Mode 13 green (`#1e8028`), sea (`#0044aa`), launch pad (`#9999aa`), and infected crimson (`#bb1122`) ramps.
   - Render the **water plane** (`h <= 0`) with subtle animated specular glints (`#38bdf8` / `#ffffff` 1–2 px highlights) on wave crests.
2. **3D Particle Systems (Zero-Allocation Pool):**
   - **Thruster Sparks:** Emit `2–3` bright yellow/orange particles per thrust frame with velocity opposite the Lander's nose vector, gravity `-0.011/tick`, and terrain bounce (`vz = -vz * 0.45`).
   - **Infection Spores:** Crimson glowing orbs dropped by Seeders that leave a pulsing red ring upon touching grass tiles.
   - **Tree & Enemy Shatter:** When a tree or alien craft explodes, spawn `12–18` spinning 3D triangular splinters in the object's palette colours (`#00aa33`/`#553311` for trees, `#ef4444`/`#facc15` for enemies) casting ground contact shadows until they hit `altAt(x, y)`.

### 10.2 `WAVE`, `STRING`, `PERC` & 48 kHz Sound Design
- **Thruster & Engine:** Continuous pink-noise jet modulated by thrust state (`-26 dB` idle hover -> `-8 dB` full climb) with a `58 Hz` resonant sub-harmonic.
- **Cannon & Missiles:** Rate-limited (`55 ms`) `620 Hz -> 180 Hz` square-wave pulse cannon; missile launch adds a `180 ms` rising band-pass whoosh (`400 Hz -> 2.4 kHz`) and `1,320 Hz` target-lock chirp.
- **Radar & Low-Fuel Warning:** Subtle `880 Hz` 2-pip sonar beep (`40 ms` every `1.5 s`) when fuel drops below `25%`, alerting the player to return to the grey Launch Pad (`124..132, 124..132`).

### 10.3 Complete `NewWorld` & `MakeZarch V1.01` Integration Checklist
- Embed all `10` authentic `HighScores` entries (`37898 DAVID` down to `14674 DAVID`) and persist new player scores in `localStorage` (disabled when `MakeZarch` cheats `&B050`, `&A1D4`, or `&DE70` are active, matching V1.01's `cheated` flag at line `5170`).
- Support all 8 `NewWorld` terrain presets from the Start overlay and mirror cheat/audio toggles cleanly into the Pause overlay.


---

## 11. Complete 50 Hz Flight Loop, Colour Ramps & Audio Cue Matrix (`Zarch`)

### 11.1 Complete 50 Hz PAL Lander Physics & Collision Blueprint
```javascript
// Exact Zarch 50 Hz PAL Lander update step
function stepLander50Hz(State, keys, mouseButtons, mouseDx, mouseDy, altAt, tType, playSynth) {
  const p = State.player;
  p.yaw += mouseDx * 0.006;
  p.pitch = Math.max(-0.5, Math.min(0.8, p.pitch - mouseDy * 0.004));
  if (keys.has('ArrowLeft') || keys.has('KeyA')) p.yaw -= 0.05;
  if (keys.has('ArrowRight') || keys.has('KeyD')) p.yaw += 0.05;
  if (keys.has('KeyW')) p.pitch = Math.min(0.8, p.pitch + 0.03);
  if (keys.has('KeyS')) p.pitch = Math.max(-0.5, p.pitch - 0.03);

  const thrust = keys.has('ArrowUp') || keys.has('ShiftLeft') || (mouseButtons & 2);
  if (thrust && State.fuel > 0) {
    p.vx += Math.sin(p.yaw) * Math.sin(p.pitch) * 0.015;
    p.vy += Math.cos(p.yaw) * Math.sin(p.pitch) * 0.015;
    p.vz += Math.cos(p.pitch) * 0.018;
    State.fuel = Math.max(0, State.fuel - 0.04);
  } else if (keys.has('KeyH')) {
    p.vz += 0.012;
  }
  if (keys.has('ArrowDown')) { p.vx *= 0.94; p.vy *= 0.94; } // Airbrake
  p.vz -= 0.011; // Gravity
  p.vx *= 0.985; p.vy *= 0.985; p.vz *= 0.985;
  p.x = (p.x + p.vx + 256) % 256;
  p.y = (p.y + p.vy + 256) % 256;
  p.z += p.vz;

  const ground = altAt(p.x, p.y);
  if (p.z <= ground + 0.35) {
    const ix = Math.floor(p.x) & 255, iy = Math.floor(p.y) & 255;
    if (tType[iy * 256 + ix] === 2 && Math.abs(p.vz) < 0.2) {
      p.z = ground + 0.35; p.vz = 0; p.vx *= 0.8; p.vy *= 0.8;
      State.fuel = Math.min(100, State.fuel + 0.8);
    } else {
      playSynth(160, 40, 0.25, true);
      // Trigger crash / life decrement
    }
  }
}
```

### 11.2 Mode 13 4K Material & Lighting Table
| Surface / Entity | Native Mode 13 Colours | 4K Material & Shading Rule |
| :--- | :--- | :--- |
| **Sky & Horizon** | `#000018` -> `#000833` -> `#001122` | Crisp vertical gradient; zero stars/nebula clutter |
| **Healthy Grass** | `rgb(30, g, 40)` / `rgb(42, g-22, 30)` | Flat-shaded checkerboard facets modulated by slope normal |
| **Infected Land** | `#bb1122` / `#880033` | High-contrast crimson checkerboard with subtle pulsing spore glow |
| **Ocean / Lake** | `#0044aa` / `#0055cc` | Flat-shaded cobalt quads + `1–2 px` animated `#38bdf8` wave glints |
| **Launch Pad** | `#9999aa` / `#bbbbcc` | Metallic grey `9×9` tile grid with `#ffff55` corner landing beacons |
| **3D Trees** | `#553311` trunk, `#00aa33` canopy | Faceted 4-sided pyramid canopy + dark ground shadow |
| **Player Lander** | `#94a3b8` hull, `#38bdf8` canopy | Brushed titanium specular facets + `#facc15`/`#f97316` thruster cone |
| **Alien Craft** | `#ef4444` / `#f59e0b` / `#c026d3` | Sharp diamond/wedge silhouettes + mandatory ground contact shadow |

### 11.3 Audio Cue & `WAVE`/`STRING`/`PERC` Synthesis Summary
| Cue | Trigger | Acoustic Synthesis Specification (`48 kHz`) |
| :--- | :--- | :--- |
| **Thruster Jet** | Holding `Up` / `Shift` / `RMB` | Pink noise through `220–950 Hz` resonant LPF + `58 Hz` sub-bass |
| **Pulse Cannon** | `Space` / `LMB` (`55 ms` gate) | `620 Hz -> 180 Hz` exponential square chirp (`60 ms`) |
| **Homing Missile** | `KeyM` | `180 ms` `400 Hz -> 2.4 kHz` band-pass noise whoosh + `1,320 Hz` beep |
| **Smart Bomb** | `KeyB` | `450 ms` `180 Hz -> 32 Hz` sub-drop + wide-stereo white-noise burst |
| **Crash / Kill** | Impact / Enemy hit | `220 ms` `240 Hz -> 50 Hz` body + filtered noise crackle |
| **Refuel** | Parked on Launch Pad | Soft ascending `C5-E5-G5-C6` sine/triangle arpeggio |


---

## 12. Wave Progression, Pointer-Lock Ergonomics & Attract Mode ()

### 12.1 Wave Escalation & Infection Threat
- **Wave 1 ( Enemies):** 2 Seeders + 2 Bombers; teaches landing on the grey Launch Pad () and managing fuel.
- **Wave 2–4 ( Enemies):** Introduces fast magenta **Trackers** that actively chase the Lander while Seeders convert green countryside into crimson infected terrain.
- **Wave 5+ ( Enemies):** Dense multi-type swarms; clearing all active craft advances the wave ( wave bonus) and spawns a fresh squadron around the player's toroidal sector.

### 12.2 Mouse Pointer Lock & Drag Fallback
- Clicking the canvas during  requests  for authentic 1989 Archimedes relative-mouse tilt ( delta , ).
- If Pointer Lock is blocked by an embedded iframe or mobile browser, automatically fall back to **pointer-drag steering** ( +  deltas) and on-screen touch pods (, , , ).


---

## 12. Wave Progression, Pointer-Lock Ergonomics & Attract Mode (`Zarch`)

### 12.1 Wave Escalation & Infection Threat
- **Wave 1 (`4–6` Enemies):** 2 Seeders + 2 Bombers; teaches landing on the grey Launch Pad (`124..132, 124..132`) and managing fuel.
- **Wave 2–4 (`8–14` Enemies):** Introduces fast magenta **Trackers** that actively chase the Lander while Seeders convert green countryside into crimson infected terrain.
- **Wave 5+ (`16–18` Enemies):** Dense multi-type swarms; clearing all active craft advances the wave (`+1,000` wave bonus) and spawns a fresh squadron around the player's toroidal sector.

### 12.2 Mouse Pointer Lock & Drag Fallback
- Clicking the canvas during `PLAYING` requests `canvas.requestPointerLock()` for authentic 1989 Archimedes relative-mouse tilt (`OS_Mouse` delta `e.movementX`, `e.movementY`).
- If Pointer Lock is blocked by an embedded iframe or mobile browser, automatically fall back to **pointer-drag steering** (`pointerdown` + `pointermove` deltas) and on-screen touch pods (`YAW L/R`, `THRUST`, `FIRE`, `BOMB`).

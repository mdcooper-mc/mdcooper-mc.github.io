# Zarch (1989) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Superior Software / David Braben (Desktop Integration by Richard K. Lloyd)  
**Engine Archetype:** A — 3D Heightfield & Faceted Polygon Flight Shooter (`320 × 256` Mode 13, 256 colours)  
**Target Standard:** 1:1 50 Hz PAL Simulation Parity + 4K High-Contrast Metallic 3D WebGL Remaster (`en-GB`, Neo-Arcade Shell)

## 1. Acorn Archimedes Hardware & Modernisation Baseline

### 1.1 ARMv2 / RISC OS Execution Model
All six titles target the **Acorn Archimedes** (ARM2 / ARM3 26-bit RISC CPU, 8–25 MHz) running **RISC OS 2.00 / 3.11**:
- **Load Address & Pipeline:** Absolute (`&FF8`) executables load at **`&00008000`** (`32,768`). Reading `R15` (PC) yields **`current_addr + 8`** due to the 3-stage Fetch-Decode-Execute pipeline.
- **26-Bit `R15` (PC + PSR):** Bits `[31:28]` hold `N, Z, C, V`; `[27:26]` hold `I, F` interrupt masks; `[25:2]` hold the 24-bit word-aligned PC; `[1:0]` hold CPU mode (`00` User, `11` SVC).
- **SWI Masking:** Always mask 24-bit SWI numbers with `&1FFFF` to strip the `X`-bit (`&20000`). Key OS calls: `OS_WriteC (&00)`, `OS_Byte (&06)` (`19` = 50 Hz VSync, `112/113` = bank swap, `121/129` = key scan), `OS_Word (&07)` (`12` = palette, `21` = mouse bounds), `OS_File (&08)`, `OS_Mouse (&1C)`, `OS_ReadVduVariables (&31)`, `Sound_Configure (&40140)`, `Sound_Control (&40142)`.
- **50 Hz PAL Fixed-Timestep Engine:** Original logic runs locked to **50 Hz (`PAL_STEP_MS = 20`)**. Modern ports MUST run simulation inside a deterministic `20 ms` accumulator with `lerp(prev, curr, alpha)` render interpolation for 60 / 120 / 144 Hz displays, seeded 32-bit `mulberry32` PRNG, and zero-allocation pre-allocated object pools.

### 1.2 VIDC1 Display Modes & Colour Decoding
- **12-Bit VIDC Palette (`0x0BGR`):** 4 bits per channel (`0..15`). Convert to 8-bit sRGB via nibble replication: `c8 = (c4 << 4) | c4 = c4 * 17`.
- **Mode 9 (`320 × 256`, 16 colours, 4 bpp):** `160` bytes/scanline, `40,960` bytes/bank. Little-endian nibble order: **low nibble (`byte & 0x0F`) = left pixel**, **high nibble (`byte >> 4`) = right pixel**.
- **Mode 12 (`640 × 256`, 16 colours, 4 bpp):** `320` bytes/scanline, `81,920` bytes/bank. **2:1 tall rectangular pixels** — render on a `640×256` internal canvas scaled to `4:3` CSS aspect ratio so circles stay circular.
- **Mode 13 (`320 × 256`, 256 colours, 8 bpp):** `320` bytes/scanline, `81,920` bytes/bank. Bits `[3:0]` select physical VIDC register `0..15`; bits `[7:4]` (`B3, G3, G2, R3`) override the upper channel bits:
  - `r4 = (baseR & 0x07) | ((px & 0x10) >> 1)`
  - `g4 = (baseG & 0x03) | ((px & 0x60) >> 3)`
  - `b4 = (baseB & 0x07) | ((px & 0x80) >> 4)`
- **RISC OS Sprite Area (`&FF9`) Binary Format:** File omits the 4-byte `area_size` word. Header (12 B): `num_sprites`, `first_off` (subtract `4`), `free_off`. Per-sprite 44-byte control block: `next_off`, `name[12]`, `width_words_m1` (`stride = (w_m1 + 1) * 4`), `height_m1`, `first_bit`, `last_bit`, `img_off`, `mask_off` (`== img_off` if unmasked), `mode`. Width in pixels: `((w_m1 * 32) + last_bit + 1 - first_bit) / bpp`.

### 1.3 Acorn 8-Bit Logarithmic PCM & 48 kHz Studio Mastering
- **Bit Layout:** Bit `0` = Sign `S` (`1` = negative); Bits `[4:1]` = 4-bit Mantissa `M` (`0..15`); Bits `[7:5]` = 3-bit Chord `C` (`0..7`).
- **Exact Linear Amplitude (`[-4063, +4063]`):** `A = (-1)^S * (((2 * M + 33) << C) - 33)`.
- **Modern 48 kHz Web Audio Pipeline:** Unlock `AudioContext` on capture-phase `pointerdown`/`touchstart`/`keydown` with a synchronous **1-sample silent buffer kick**; route all stems through a `DynamicsCompressorNode` (`threshold: -14 dB`, `ratio: 3.5:1`); enforce per-cue rate-limiting (`canPlay(key, ms)`); apply `StereoPannerNode` positional panning; provide independent **`MUSIC: ON/OFF`** and **`SFX: ON/OFF`** toggles.


---

## 2. Exact Binary Layout, `MakeZarch V1.01` & `NewWorld` Architecture

### 2.1 Reconstructed File Tree (`!Zarch/`, 8 Files, 0 Errors)
- **`!Run` (`145` B) & `!Boot` (`56` B)**: Allocates `WimpSlot -min 192K -max 192K`, loads `!Sprites` (`1,132` B, `&FF9`), and launches `!RunImage` (`99,736` B).
- **`MakeZarch` (`29,415` B, `&FFB` -> `629` detokenised BASIC V lines)**: Richard K. Lloyd's V1.01 (Aug 1989) desktop wrapper & trainer containing exact ARM2 memory patch addresses:
  - **`&B050`**: Infinite Lives (`NOP` decrement).
  - **`&A1D4`**: Infinite Missiles (fixed from V1.00 swap).
  - **`&DE70`**: Infinite Smart Bombs.
  - Mode 13 WIMP save/restore (`SWI "XWimp_SetMode"`) and `*RMREINIT WAVE.` / `STRING.` / `PERC.` sound module setup.
- **`NewWorld` (`2,657` B, `&FFB` -> `112` detokenised BASIC V lines)**: Rob Davison's terrain generator patching `8` bytes at `&8000`-relative offsets to select **9 landscapes**:
  1. `Normal Zarch` (default)
  2. `Very Hilly Zarch`: `PROCpoke(&00,&03,&C0,&E0,&52,&06,&60,&E2)`
  3. `Medium Hilly Zarch`: `PROCpoke(&00,&02,&C0,&E0,&52,&06,&60,&E2)`
  4. `Slightly Hilly Zarch`: `PROCpoke(&00,&01,&C0,&E0,&52,&06,&60,&E2)`
  5. `Alternative Landscape 1`: `PROCpoke(&00,&01,&C0,&E0,&05,&06,&60,&E2)`
  6. `Alternative Landscape 2`: `PROCpoke(&00,&01,&C0,&E1,&07,&06,&60,&E2)`
  7. `Flat Land Zarch`: `PROCpoke(&00,&00,&E0,&E0,&02,&07,&60,&E1)`
  8. `Sea Zarch`: `PROCpoke(&00,&00,&C0,&E1,&FF,&06,&60,&E2)`
  9. `Choose Your Own Zarch` (custom user pokes).
- **`HighScores` (`200` B)**: `10 × 20`-byte records (`uint32 score` + `16`-byte ASCII name), led by `37,898 DAVID`, `36,072 David Bilsby`, `35,941 David Rules`, down to `14,674 DAVID`.

---

## 3. Ultra-Fine-Detail 3D Geometry, Mode 13 Palette & Sprite Regeneration

### 3.1 Exact Mode 13 Tint-Ramp Palette (`DEFAULT_MODE13_VIDC16`)
Zarch uses Mode 13's `256`-colour hardware tint-ramp (`0x000, 0x111, 0x222, 0x333, 0x004, 0x115, 0x226, 0x337, 0x400, 0x511, 0x622, 0x733, 0x404, 0x515, 0x626, 0x737`), producing rich emerald-green terrain checkerboards, deep cobalt oceans (`#0044aa` / `#0055cc`), metallic grey launchpads (`#9999aa` / `#bbbbcc`), crimson/gold enemy craft, and multi-stage particle trails.

### 3.2 Exact 3D Lander, Enemy & Tree Topology (Zero Flat Placeholders)
- **Player Lander (`6`-vertex faceted delta hull):**
  - Nose vertex `(0, 0, +1.4)`, Left Wing `(-1.1, -0.25, -0.8)`, Right Wing `(+1.1, -0.25, -0.8)`, Top Spine `(0, +0.45, -0.3)`, Bottom Keel `(0, -0.35, -0.5)`, Engine Bell `(0, -0.1, -0.9)`.
  - **Canopy:** Translucent cyan cockpit wedge (`#38bdf8` -> `#bae6fd` specular).
  - **Thruster Exhaust:** Dynamic 12-particle orange/yellow/white plume (`#facc15` -> `#f97316` -> `#64748b`) + scorch-mark decals projected onto the terrain directly beneath the bell.
- **Enemy Craft Archetypes (Distinct Silhouettes + Ground Shadows):**
  - **Seeders / Bombers (`kind=0`, Crimson `#ef4444`):** Octahedral diamond hull that drops **Virus Spores** onto healthy green terrain tiles, turning them infected magenta/brown until cleared!
  - **Fighters / Interceptors (`kind=1`, Solar Amber `#f59e0b`):** Swept-wing delta darts that bank into tight pursuit turns and fire plasma bolts.
  - **Mutants / Drones (`kind=2`, Magenta `#c026d3`):** Spinning twin-ring saucers that erratic-weave near the surface.
- **3D Terrain Trees & Launchpad (`256 × 256` Toroidal Heightfield):**
  - **Launchpad (`x, y in 124..132`):** Elevated flat concrete/titanium octo-pad with pulsing perimeter beacon lights (`#38bdf8` / `#22c55e`) for gentle landing refuel (`|vz| < 0.2`).
  - **Trees (`tType == 3`):** Faceted brown trunk + emerald pyramidal canopy that **catches fire and chars black** if hit by thruster exhaust or stray plasma!

### 3.3 High-Resolution (4K) Metallic 3D & WebGL Regeneration Rules
1. **Three.js / WebGL 4K Terrain Engine:** Upgrade the painter's-sorted grid into a smooth `BufferGeometry` vertex-coloured heightfield with directional sunlight (`-45°`), **environment-mapped reflective water** (`#0284c7` with animated wave normals) on sea tiles, soft volumetric horizon fog (`#020617`), and persistent **scorch & virus-infection decals**.
2. **High-Contrast Metallic Hulls & Shadows:** Render the Lander and all enemy craft as reflective brushed-titanium meshes with real-time **projected ground contact shadows** (crucial for judging altitude when landing on the pad!) and additive bloom on plasma tracers and smart-bomb shockwaves.

---

## 4. Audio, Music & 48 kHz Studio Mastering

- **Original RISC OS Sound Modules (`WAVE`, `STRING`, `PERC`):** *NewWorld* explicitly resets `WAVE`, `STRING`, and `PERC` to drive Zarch's iconic synthesized thruster roar, laser crack, and explosion rumble.
- **Modern 48 kHz Studio Synthesis:**
  - **Dynamic Thruster Engine:** Dual detuned sawtooth oscillators (`55 Hz` & `55.4 Hz`) + band-passed pink noise (`380 Hz`, `Q=1.4`) whose cutoff and gain scale smoothly with live thrust input.
  - **Cannon & Homing Missile:** Punchy `620 Hz -> 160 Hz` pitch-drop laser (`canPlay('shot', 55)`) and rising missile whoosh (`240 Hz -> 980 Hz`).
  - **Smart Bomb (`B`):** Sub-bass impact (`110 Hz -> 24 Hz`, `400 ms`) + stereo-wide filtered white-noise shockwave.
  - **Atmospheric Synth Score:** Ambient sci-fi arpeggio (`118 BPM`) routed through `-14 dB` compressor with independent `MUSIC` / `SFX` toggles.

---

## 5. Modernisation Blueprint: Weapons, Upgrades, Buddies & Gameplay

### 5.1 Upgradable Weapons Arsenal (8 Distinct Lander Systems, `Lv.1–Lv.5`)
1. **Rapid Pulse Cannon (Default):** Fires velocity-inherited plasma bolts (`Lv.3` = triple spread, `Lv.5` = high-velocity hyper-bolts).
2. **Homing Seeker Missiles (`M`):** Fires `1–6` lock-on missiles with curved smoke ribbons.
3. **Terrain-Piercing Railgun:** Instant cyan beam that vaporises lined-up Seeders and purifies infected ground tiles along its path.
4. **Arc-Tesla Turret:** Auto-arcs lightning from the Lander's nose to nearby airborne Mutants and Spores.
5. **High-Arc Napalm Mortar:** Lobs gravity-affected plasma shells onto ground nests and infected terrain clusters.
6. **Orbital Smart-Nova (`B`):** Expanding `360°` golden shockwave sphere that cleanses virus tiles and destroys all enemies in range.
7. **Cryo-Stasis Pulse:** Freezes fast Fighters mid-air for `4 s` for easy precision shots.
8. **Singularity Beacon:** Drops a hovering gravity well that pulls Mutants and Spores into a single point before detonating.

### 5.2 Power-Ups, Support Buddies & Big-Hand Dual-Stick Flight
- **8 Power-Ups:** `Fuel Cell (+50%)`, `Missile Pod (+3)`, `Smart Bomb (+1)`, `Weapon Lv.+1`, `Phase Boost` (short invulnerable air-dash), `Aegis Shield`, `Virus Cleanser`, `Turbo Hover`.
- **3 Active Support Buddies:**
  1. **Wingman Escort Lander:** AI-piloted cyan/gold mini-lander flying in formation (`+3.5` units off your wing) and firing synchronised cannon bursts.
  2. **Tethered Defense Orb:** Orbiting `360°` plasma turret protecting the Lander while landing to refuel.
  3. **Surface Purifier Drone:** Low-altitude skimmer that patrols the heightfield and automatically cleanses infected virus tiles.
- **Big-Hand Dual-Stick Flight:** Left thumbstick = **Yaw + Pitch** (or Mouse Pointer-Lock / Drag fallback); Right thumbstick = **Thrust + Aim Fire**; dedicated **`HOVER`**, **`MISSILE`**, and **`SMART BOMB`** buttons spaced `36 px` above.

## 6. Neo-Arcade Modernisation Shell, Controls & Verification

### 6.1 Anti-Black-Screen Browser Shell & 4-Overlay Contract
- **Viewport:** `<html lang="en-GB">`, `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />`, `height: 100dvh`, `overscroll-behavior: none`, `touch-action: none`.
- **Responsive Resize:** `ResizeObserver` on `#stage` + `window.visualViewport` resize + `orientationchange` (`120 ms` timeout), capping `dpr = Math.min(window.devicePixelRatio || 1, 2.0)`.
- **4-Overlay Contract:** `#start-overlay` (translucent over **live animated Attract mode**), `#pause-overlay`, `#victory-overlay`, `#legend-overlay`. Hidden overlays MUST use `.overlay.hidden { display: none !important; pointer-events: none !important; }`. Scrollable modals use `touch-action: pan-y`.
- **Zero Focus Traps:** Immediately call `document.activeElement.blur()` and `canvas.focus()` (`tabIndex = 0`) whenever starting or resuming play so `Space` and `Arrow` keys never re-trigger HUD buttons.

### 6.2 Big-Hand Shared-Tablet & Desktop Ergonomics
- **Dual-Stick Separation:** Separate **Movement/Steering** (left thumbstick) from **Aiming/Firing** (right thumbstick), with secondary action buttons (`Smart Bomb`, `Dash/Phase`, `Map`, `Swap`) placed **34 px+ above** the sticks so large thumbs never collide.
- **1–4P Tabletop Orientation & Colour Identity:**
  - **P1:** Electric Cyan (`#00f0ff`) — Bottom-Left upright.
  - **P2:** Hot Rose (`#ff2e93`) — Top-Right (180° rotated in face-to-face mode, or Bottom-Right in shared-bottom co-op with **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle).
  - **P3:** Acid Lime (`#39ff14`) — Top-Left (180° rotated).
  - **P4:** Solar Amber (`#ffb800`) — Bottom-Right upright.
- **180° Stick Inversion:** Top-edge rotated thumbsticks MUST invert input vectors (`vx = isRotated180 ? -dx : dx`, `vy = isRotated180 ? -dy : dy`) so knobs track fingers 1:1.
- **Pointer & Blur Safety:** Track every touch strictly by `PointerEvent.pointerId` (`setPointerCapture`), reset all held keys and sticks on `window.blur` and `visibilitychange`, and support plug-and-play **Gamepad API** dual-stick polling.

### 6.3 Parity & Performance Verification Checklist
1. **50 Hz Timing Parity:** Screen traversal, jump apex, and fall velocity match original ARM2/VIDC timings within `±1` frame (`20 ms`).
2. **Zero Global Leaks & Zero-Allocation Hot Loop:** `Object.keys(window)` delta is `0`; entity/particle/projectile pools are pre-allocated at boot; DOM HUD writes are dirty-checked.
3. **Audio & Haptics:** Native `audioCtx.sampleRate || 48000` buffers, rate-limited SFX, decoupled music tempo, and guarded `navigator.vibrate()`.

---

## 12. Reference 4K HD Canvas & 48 kHz Web Audio Implementation Patterns

### 12.1 Zero-Allocation 50 Hz Fixed-Timestep + 120 Hz Interpolation Loop
```javascript
const PAL_STEP_MS = 20; // Exact 50 Hz PAL VSync
let lastTime = performance.now(), accumulator = 0;

function mainLoop(now) {
  requestAnimationFrame(mainLoop);
  const delta = Math.min(now - lastTime, 100);
  lastTime = now;
  accumulator += delta;
  try {
    while (accumulator >= PAL_STEP_MS) {
      snapshotPrevPositions(); // Store prevX, prevY, prevAngle
      update50Hz();            // Deterministic 50 Hz physics & AI
      accumulator -= PAL_STEP_MS;
    }
    const alpha = accumulator / PAL_STEP_MS;
    renderHD(alpha);           // Interpolate entities at 60/120/144 Hz
  } catch (err) {
    console.error('[Neo-Arcade Loop Error]', err);
  }
}
```

### 12.2 Bulletproof 48 kHz Web Audio Unlock & Mastering Bus
```javascript
let audioCtx = null, masterComp = null, musicGain = null, sfxGain = null;
let musicEnabled = true, sfxEnabled = true;
const cueTimes = new Map();

function initStudioAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterComp = audioCtx.createDynamicsCompressor();
    masterComp.threshold.value = -14;
    masterComp.knee.value = 6;
    masterComp.ratio.value = 3.5;
    masterComp.attack.value = 0.004;
    masterComp.release.value = 0.16;
    masterComp.connect(audioCtx.destination);

    musicGain = audioCtx.createGain();
    musicGain.gain.value = musicEnabled ? 0.42 : 0;
    musicGain.connect(masterComp);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = sfxEnabled ? 0.65 : 0;
    sfxGain.connect(masterComp);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  // Synchronous 1-sample silent buffer kick for Safari/iPadOS
  const kick = audioCtx.createBuffer(1, 1, audioCtx.sampleRate || 48000);
  const src = audioCtx.createBufferSource();
  src.buffer = kick;
  src.connect(audioCtx.destination);
  src.start(0);
}
window.addEventListener('pointerdown', initStudioAudio, { capture: true, once: true });
window.addEventListener('keydown', initStudioAudio, { capture: true, once: true });

function canPlay(key, minMs) {
  const now = performance.now();
  if (now - (cueTimes.get(key) || 0) < minMs) return false;
  cueTimes.set(key, now);
  return true;
}
```

### 12.3 4× High-Resolution Offscreen Sprite Baker & Hit-Flash Generator
```javascript
function bakeHDSprite(rawImg, sx, sy, sw, sh, scale = 4, rimHex = '#00f0ff') {
  const w = sw * scale, h = sh * scale;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(rawImg, sx, sy, sw, sh, 0, 0, w, h);

  // Subtle top-left specular rim highlight
  g.globalCompositeOperation = 'source-atop';
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, rimHex + '33');
  grad.addColorStop(0.45, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';

  // Pure-white hit-flash silhouette for impact frames
  const flash = document.createElement('canvas');
  flash.width = w; flash.height = h;
  const fg = flash.getContext('2d');
  fg.drawImage(c, 0, 0);
  fg.globalCompositeOperation = 'source-in';
  fg.fillStyle = '#ffffff';
  fg.fillRect(0, 0, w, h);
  return { hd: c, flash };
}
```

---

## 13. Exact Polar Flight Equations & 4K Three.js WebGL Architecture

### 13.1 Authentic 50 Hz Lander Polar Physics
- **Orientation (`yaw`, `pitch`):** Mouse `movementX`/`movementY` (or Left Thumbstick `dx, dy`) tilts the Lander's thrust vector. Zero-pitch points straight up (`cos(pitch) = 1.0`, hover); tilting forward (`pitch > 0`) converts vertical lift into horizontal acceleration:
  - `ax = sin(yaw) * sin(pitch) * THRUST`
  - `ay = cos(yaw) * sin(pitch) * THRUST`
  - `az = cos(pitch) * THRUST - GRAVITY` (`GRAVITY = 0.011` per `20 ms` tick)
- **Atmospheric Drag:** Multiply `(vx, vy, vz)` by `0.985` each 50 Hz tick so the craft glides smoothly with natural momentum.
- **Toroidal Wrapping:** Wrap `(x, y)` modulo `256` seamlessly (`(x + 256) % 256`), computing shortest-path delta `dx = ((wx - p.x + 384) % 256) - 128` for rendering and radar.

### 13.2 Three.js 4K WebGL Scene Graph & Virus Spread Simulation
- **Dynamic Vertex-Coloured Heightfield:** `64 × 64` local sliding mesh centred on `(p.x, p.y)` with per-vertex height `altAt(wx, wy)` and normal shading. Healthy tiles pulse emerald (`#22c55e`); **Seeder-infected tiles** shift to toxic magenta-purple (`#a855f7`) and emit rising spore particles until cleansed by cannon fire or `Orbital Smart-Nova`.
- **Contact Shadow & Alt-Gauge:** Cast a crisp dark-elliptical shadow directly onto `altAt(p.x, p.y)` below the Lander, paired with a vertical altitude bar and `FUEL` gauge so precision landings on the `124..132` pad are intuitive on both desktop and tablet.
- **2P Shared-Tablet Dogfight / Co-op:** Optional split-screen or shared-camera arena (`P1 Cyan` vs `P2 Rose`) with `2P STICKS: WIDE / EXTRA WIDE` spacing and AI Wingman support.

---

## 14. Complete 3D Vertex/Face Tables, Mode 13 Shader & `Lv.1–Lv.5` Progression

### 14.1 Exact 3D Faceted Mesh Definitions (Lander & Enemy Archetypes)
When building the 4K Three.js WebGL scene (`lang="en-GB"`), construct each craft from crisp flat-shaded triangles with metallic `MeshStandardMaterial` (`metalness: 0.65, roughness: 0.28`) and cast ground shadows:

| Entity | Vertex Count | Face / Geometry Structure | Colours & Emissive Accents |
| :--- | :---: | :--- | :--- |
| **Player Lander** | `8` verts | Swept delta hull + raised cyan canopy + rear engine bell | Brushed Titanium (`#94a3b8`), Cyan Canopy (`#00f0ff`), Gold Thruster (`#facc15`) |
| **Seeder (`kind=0`)** | `6` verts | Octahedral diamond (`±0.7, ±0.5, ±0.7`) | Crimson (`#ef4444`) with pulsing magenta spore-bay (`#c026d3`) |
| **Fighter (`kind=1`)** | `7` verts | Twin-swept delta dart with forward twin-cannons | Solar Amber (`#f59e0b`) + glowing white-hot nose emitter |
| **Mutant (`kind=2`)** | `12` verts | Twin counter-rotating toroidal rings around core | Electric Violet (`#c026d3`) + `#38bdf8` plasma ring |
| **Launchpad** | `16` verts | Elevated octagonal titanium pad (`124..132`) | Concrete Grey (`#94a3b8`) + 4 pulsing Emerald beacons (`#22c55e`) |
| **3D Tree** | `7` verts | Rectangular brown trunk + 4-face emerald pyramid | Bark (`#78350f`), Foliage (`#16a34a`), Scorched Char (`#1e293b`) |

### 14.2 Mode 13 Terrain Biome & Virus Infection Shader Rules
- **Healthy Terrain:** Checkerboard emerald/olive greens modulated by elevation (`g = clamp(75 + h * 48, 40, 240)`).
- **Sea Tiles (`h <= 0`):** Reflective deep cobalt (`#0044aa` / `#0055cc`) with animated sine-wave specular glints and splash particle rings when cannon shots or low thrusters skim the water!
- **Infected Virus Tiles:** Seeders drop glowing spores that turn terrain cells toxic purple-magenta (`#9333ea` / `#c026d3`). Infected tiles spread to adjacent cells every `8 s` unless purified by player plasma or `Orbital Smart-Nova`. If `> 60%` of the sector is infected, Mutant waves spawn twice as fast!

### 14.3 `Lv.1–Lv.5` Lander Weapon Scaling & 48 kHz Audio Polish
- **Pulse Cannon (`Lv.1–Lv.5`):** Scales from `1` central bolt (`50 Hz` every `5` ticks) to `3` spread bolts (`Lv.3`) and `5` rapid hyper-bolts (`Lv.5`) with additive cyan/yellow tracer ribbons.
- **Homing Missiles (`M`, `Lv.1–Lv.5`):** Locks onto up to `1–5` nearest airborne enemies simultaneously (`1.2 s` turn-rate tracking) with billowing smoke trails.
- **48 kHz Thruster & Wind Ambience:** Layer a continuous velocity-mapped stereo wind filter (`200 Hz -> 1.6 kHz`) over the dual-sawtooth thruster roar, plus a crisp harmonic chime when touching down gently (`|vz| < 0.2`) on the Launchpad to refuel.

---

## 15. Complete Power-Up Ecosystem, Secondary Modifiers & Telemetry HUD

### 15.1 Secondary Weapon Modifiers (Stackable Across All Weapons)
In addition to `Lv.1–Lv.5` primary weapon upgrades, every title supports **5 stackable secondary modifiers** that alter projectile physics and visual trails:
1. **Cluster Split (`CLUSTER`):** Detonates primary shots into `3–5` secondary micro-munitions on impact.
2. **Drill-Pierce (`PIERCE`):** Allows projectiles to punch cleanly through `2–4` enemies or soft obstacles before expiring.
3. **Singularity Vortex (`VORTEX`):** Creates a brief `0.8 s` miniature gravity well at impact that pulls nearby pickups and light enemies inward.
4. **Micro-Swarm (`SWARM`):** Spawns `2` miniature autonomous homing darts alongside every 4th primary shot.
5. **Salvo Overdrive (`SALVO`):** Adds `+1` parallel projectile stream and `-18%` cooldown for `12 s` (or permanently when stacked in Deluxe mode).

### 15.2 Persistent Offscreen Decal & Particle Architecture (60/120 FPS Safe)
To keep 4K visuals sleek and fluid without garbage-collection hitches:
- **Pre-Allocated Particle SoA (`512` slots):** Store `x, y, z, vx, vy, vz, life, maxLife, size, colourIdx, kind` in flat `Float32Array` / `Uint8Array` buffers—zero `{}` object allocations inside `update50Hz()` or `renderHD()`.
- **Persistent Terrain Decal Canvas:** Maintain a dedicated offscreen layer stamped with blast craters (`rgba(15, 23, 42, 0.55)` with bevelled `#475569` rim), tyre/tread tracks, scorch marks, and fallen debris, fading gradually or resetting cleanly per stage.
- **Dirty-Checked HUD & Damage Callouts:** Cache `lastScore`, `lastLives`, `lastAmmo`, and `lastWeapon` strings in JS; mutate DOM elements only on change. Render floating damage/score numbers (`+100`, `CRIT!`, `RICOCHET`) from a `24`-slot pre-allocated canvas text pool.

### 15.3 Sleek 4K Post-Processing & Optional CRT Scanline Pass
- **Bloom & Rim Glow:** Draw energy bolts, thrusters, explosions, and shield domes onto an additive (`globalCompositeOperation = 'lighter'`) pass for crisp, high-contrast neon glow against dark/natural biomes.
- **Toggleable Retro CRT Overlay:** Provide a clean `CRT: OFF / ON` toggle in both Start and Pause menus that overlays subtle `2 px` horizontal scanlines (`rgba(0,0,0,0.18)`) and gentle vignette framing without blurring text.

---

## 16. Zarch Wave Escalation, Scoring & 48 kHz Thruster Audio Code

### 16.1 Authentic Wave Progression & Virus Ecology
- **Wave 1–2 (Scout & Seeder):** `4–6` Seeders (`kind=0`) and `2` Fighters (`kind=1`). Seeders descend to `alt + 1.5` and release Virus Spores that infect `3×3` terrain patches.
- **Wave 3–5 (Mutant Swarm):** Destroying trees or letting infection exceed `35%` spawns agile Mutants (`kind=2`) that weave toward the Lander's altitude.
- **Boss Waves (Every 4th Wave):** *Mothership Carrier* (`hp = 25`, 4 orbiting shield nodes) hovers at `z = 12`, deploying Fighter escorts until its core is shattered by `Homing Missiles` or `Railgun` shots.
- **Scoring & Refuel Loop:** `Seeder` = `150` pts, `Fighter` = `250` pts, `Mutant` = `350` pts, `Virus Tile Cleansed` = `25` pts, `Wave Clear Bonus` = `1,000 × wave`. Landing on the `124..132` pad with `|vz| < 0.2` restores `FUEL` (`+0.8/tick`) and repairs `1` shield segment!

### 16.2 Procedural 48 kHz Lander Thruster & Laser Synthesis
```javascript
let thrustNode = null, thrustGain = null, thrustFilter = null;
function updateZarchThruster(active, speedRatio) {
  if (!audioCtx || !sfxEnabled) return;
  if (!thrustNode) {
    thrustNode = audioCtx.createOscillator();
    thrustNode.type = 'sawtooth';
    thrustNode.frequency.value = 56;
    thrustFilter = audioCtx.createBiquadFilter();
    thrustFilter.type = 'lowpass';
    thrustFilter.frequency.value = 260;
    thrustGain = audioCtx.createGain();
    thrustGain.gain.value = 0;
    thrustNode.connect(thrustFilter);
    thrustFilter.connect(thrustGain);
    thrustGain.connect(sfxGain);
    thrustNode.start();
  }
  const t = audioCtx.currentTime;
  thrustGain.gain.setTargetAtTime(active ? 0.16 : 0.01, t, 0.03);
  thrustFilter.frequency.setTargetAtTime(active ? 720 + speedRatio * 480 : 220, t, 0.04);
}
```

---

## 17. Dynamic Weather, Chaos Frenzy Events & 4K Radar HUD Details

- **Dynamic Weather & Atmospheric Modes:** Include a selectable biome/weather toggle in both Start and Pause menus (`CLEAR DAY`, `TWILIGHT FOG`, `METEOR STORM`, `NIGHT RECON`). In `NIGHT RECON`, the Lander projects a crisp forward volumetric spotlight cone across the dark 3D heightfield while Seeder spores and Launchpad beacons glow brightly with additive bloom.
- **Periodic Chaos / Frenzy Events:** Every `90 s` or upon purifying a `5×5` virus cluster, trigger a **10-Second Solar Overdrive** where `FUEL` stops draining, cannon fire upgrades to `Salvo +2`, and golden bonus Meteors streak across the sky (`+500` pts each if intercepted).
- **4K Radar & Telemetry Strip:** Render the top-right circular/square scanner (`36×36` logical -> `144×144` px at `4×`) with rotating phosphor sweep, colour-coded blips (`#ef4444` Seeders, `#f59e0b` Fighters, `#c026d3` Mutants, `#22c55e` Launchpad), plus a subtle off-screen edge compass arrow pointing back toward the `(128, 128)` Launchpad whenever `FUEL < 25%`.
- **Shared-Tablet 2P Co-op / Dogfight:** P1 (Cyan `#00f0ff`, Bottom-Left) and P2 (Rose `#ff2e93`, Bottom-Right) use `2P STICKS: WIDE / EXTRA WIDE` spacing, with an AI Wingman toggle for solo flights.

---

## 18. 4K Visual Polish, Telemetry & End-to-End Parity Verification

- **4K Camera & Horizon Framing:** Maintain smooth pitch-compensated horizon projection (`sy = 108 - (ry / rz) * 210` scaled cleanly to `4K`), ensuring the 3D Lander hull, cyan canopy, and ground contact shadow remain sharp and legible at every altitude from `z = 0.35` to `z = 18`.
- **High-Score Persistence (`localStorage` + `HighScores` Seed):** Pre-populate the leaderboard with the authentic 10-entry `HighScores` file (`37,898 DAVID` down to `14,674 DAVID`) and persist new runs cleanly unless `MakeZarch` cheats (`&B050`, `&A1D4`, `&DE70`) are active—matching Richard K. Lloyd V1.01 rules!
- **Pre-Launch Audit:** Confirm `0` leaked globals on `window`, `lang="en-GB"`, `100dvh` responsive resize, active pointer-lock + mouse-drag + dual-stick touch parity, `48 kHz` silent-kick audio unlock, and `±1` frame `50 Hz` physics fidelity. In addition, verify that all 8 `NewWorld` terrain presets (`Normal`, `Very Hilly`, `Medium Hilly`, `Slightly Hilly`, `Alt 1`, `Alt 2`, `Flat`, `Sea`) generate distinct heightfields, that `Orbital Smart-Nova` (`B`) clears active virus spores cleanly, and that all 3 Support Buddies (`Wingman Escort Lander`, `Tethered Defense Orb`, `Surface Purifier Drone`) operate smoothly at `120 Hz` interpolation without allocating temporary objects.

- **Toroidal Minimap & Edge Beacons:** In `LUDICROUS` and `OMEGA` arena scales, render subtle edge-compass chevrons around the Lander reticle pointing toward the nearest remaining Seeder or Mutant, plus a pulsing green pad beacon whenever `FUEL` drops below `25%` so players never lose spatial orientation during high-speed banking dives.

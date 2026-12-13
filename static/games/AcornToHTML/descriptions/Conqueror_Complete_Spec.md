# Conqueror (1990) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Superior Software (Jonathan Griffiths & David Braben)  
**Engine Archetype:** A — 3D Heightfield & Tactical Tank Simulator (`320 × 256` Mode 13, 256 colours)  
**Target Standard:** 1:1 50 Hz PAL Simulation Parity + 4K Three.js WebGL Tactical Remaster (`en-GB`, Neo-Arcade Shell)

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

## 2. Exact Binary Layout & `ConqProgs/Conqueror` Architecture

### 2.1 Reconstructed File Tree (`Conqueror/`, 2 Files, 0 Errors)
- **`!conqueror` (`35` B)**: Obey launch script (`Run <Obey$Dir>.ConqProgs.Conqueror`).
- **`ConqProgs/Conqueror` (`327,680` B, `&FF8` @ `&00008000`)**: Uncompressed ARM2 executable (`AL-ratio = 0.46`) containing:
  - **`0x00bb8..0x011b8`**: **12-Tank Binary Database** (`128`-byte `0x80` stride per tank record).
  - **`0x092ac..0x09350`**: Sound effect routines & pointers (`ShotSound`, `ExplSound`, `TrackSound`).
  - **`0x14950+`**: Embedded **RISC OS Sprite Area (`&FF9`)** containing 10 Mode 13 (`8 bpp`) HUD/icon sprites (`conqueror`, `scanner`, `shells`, `minefield`, `sparelives`, `german`, `allied`, `russian`, `soundoff`, `soundon`).

### 2.2 Complete 12-Tank Binary Roster (`0x00bb8`, Stride `0x80`)
Every tank record stores a 15-byte ASCII name, `cost`, `front/side/rear` armour thickness (mm), `penetration` (mm), `ammo` capacity, `road` speed, and `cross-country (xc)` speed:

| ID | Tank Name | Faction | Cost | Armour (F / S / R) | Pen (mm) | Ammo | Road | XC |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `0` | **Panzer III** | German (`0`) | `1,130` | `55 / 30 / 40` | `59` | `92` | `40` | `25` |
| `1` | **Panther** | German (`0`) | `4,836` | `120 / 57 / 46` | `124` | `81` | `46` | `25` |
| `2` | **Tiger I** | German (`0`) | `3,960` | `110 / 80 / 80` | `110` | `92` | `38` | `20` |
| `3` | **King Tiger** | German (`0`) | `9,373` | `200 / 90 / 90` | `185` | `72` | `35` | `20` |
| `4` | **Chaffee** | Allied (`1`) | `1,493` | `40 / 20 / 19` | `70` | `48` | `56` | `40` |
| `5` | **M36 90mmGMC** | Allied (`1`) | `3,744` | `60 / 22 / 20` | `135` | `47` | `48` | `29` |
| `6` | **Sherman Firefly** | Allied (`1`) | `3,408` | `93 / 38 / 38` | `121` | `77` | `40` | `25` |
| `7` | **Pershing** | Allied (`1`) | `4,896` | `120 / 76 / 51` | `135` | `70` | `32` | `20` |
| `8` | **T34/76** | Russian (`2`) | `3,373` | `73 / 60 / 40` | `69` | `100` | `55` | `38` |
| `9` | **KV-1S** | Russian (`2`) | `2,842` | `86 / 60 / 40` | `69` | `114` | `45` | `30` |
| `10` | **KV-85** | Russian (`2`) | `3,427` | `86 / 60 / 40` | `96` | `80` | `40` | `26` |
| `11` | **JS II** | Russian (`2`) | `7,269` | `186 / 95 / 60` | `145` | `28` | `37` | `20` |

---

## 3. Ultra-Fine-Detail Sprite, Mesh & Terrain Regeneration

### 3.1 Embedded Mode 13 (`8 bpp`) HUD Sprite Area (`0x14950+`)
All 10 sprites decode with the Mode 13 tint-ramp palette (`DEFAULT_MODE13_VIDC16`, `0x00` = transparent):

| Index | Sprite Name | Dimensions | Stride | Role in Cockpit & Strategic Map |
| :---: | :--- | :---: | :---: | :--- |
| `0` | `conqueror` | `119 × 16` | `120 B` | Metallic bevelled **CONQUEROR** dashboard logo |
| `1` | `scanner` | `40 × 40` | `40 B` | Circular green-bezel radar housing (bottom-right) |
| `2` | `shells` | `16 × 16` | `16 B` | Brass artillery shell stack icon (ammo counter) |
| `3` | `minefield` | `16 × 16` | `16 B` | Red/yellow hazard minefield marker for `M` map |
| `4` | `sparelives` | `19 × 16` | `20 B` | Mini reserve tank icon (remaining platoon lives) |
| `5` | `german` | `16 × 16` | `16 B` | Iron Cross / Wehrmacht tactical map unit icon |
| `6` | `allied` | `16 × 16` | `16 B` | White/Olive Allied Star tactical map unit icon |
| `7` | `russian` | `16 × 16` | `16 B` | Crimson Red Star Soviet tactical map unit icon |
| `8` | `soundoff` | `16 × 16` | `16 B` | Muted speaker badge |
| `9` | `soundon` | `16 × 16` | `16 B` | Active speaker badge |

### 3.2 High-Resolution (4K) Three.js WebGL & HUD Regeneration Rules
1. **Multi-Part 3D Tank Meshes:** Never use flat rectangles! Build each of the 12 tanks from distinct 3D sub-meshes:
   - **Track Assemblies (Left/Right):** Bevelled dark-gunmetal treads (`#1e293b`) with animated tread-scroll UV offset and persistent **tread-track decals** stamped onto the terrain.
   - **Sloped Hull:** Distinct silhouette per tank (`Tiger I` boxy vertical plate vs. `Panther`/`T34/76` sloped glacis vs. `M36` open-top turret) with directional sunlight shading (`-45°`) and cast ground shadows.
   - **Rotating Turret & Recoiling Barrel:** Independent `turret` yaw (`Q`/`E` or Right Stick) and `elev` gun pitch (`R`/`F`), with `-0.35` unit barrel kickback and bright muzzle-flash point light on firing.
2. **4K Terrain, Roads & Strategic Map (`M`):** Sculpt a smooth vertex-coloured `BufferGeometry` heightfield with winding gravel roads (`road` speed bonus), destructible stone farmhouses, 3D pine/oak clusters, and a **320×44 bottom cockpit dashboard** displaying the `4×` upscaled `conqueror`, `scanner`, `shells`, `sparelives`, and faction icons without overlapping the viewport.

---

## 4. Audio, Music & 48 kHz Studio Mastering

- **Original Digitised PCM (`ShotSound`, `ExplSound`, `TrackSound`):** 8-bit Acorn logarithmic PCM samples at `~15,625–20,833 Hz` for cannon blast, shell impact explosion, and diesel caterpillar clatter.
- **Modern 48 kHz Studio Mastering:**
  - **Main Gun (`ShotSound`):** Layer the original cannon punch with a `140 Hz -> 38 Hz` sub-bass thump (`180 ms`), metallic breech-ring clang (`1.4 kHz` bandpass), and tail echo (`240 ms`).
  - **Armour Ricochet vs. Penetration:** If shell penetration `< target armour`, trigger a sharp high-pitched metallic ricochet whistle (`2.8 kHz -> 900 Hz`, `190 ms`)! On penetration, fire the full `ExplSound` + `45 ms` hit-stop + `navigator.vibrate(40)`.
  - **Engine & Tread Loop (`TrackSound`):** Pitch-shift diesel rumble smoothly with `Math.abs(p.speed)` (`0.8×` idle to `1.45×` full road speed).

---

## 5. Modernisation Blueprint: Weapons, Upgrades, Buddies & Gameplay

### 5.1 Upgradable Tank Munitions & Support Systems (8 Distinct Weapons, `Lv.1–Lv.5`)
1. **APFSDS Armour-Piercing Shell (Default):** High-velocity ballistic arc (`Lv.3` = `+30%` pen, `Lv.5` = depleted-uranium tracer).
2. **HE High-Explosive Mortar:** High-arc over-hill shell (`R`/`F` elevation) with wide blast crater & splash damage.
3. **Coaxial Twin-Autocannon:** Rapid-fire anti-infantry / anti-light-scout (`Chaffee`) stream.
4. **Rail-Sabot Hyper-Shot:** Flat-trajectory supersonic cyan slug that pierces through two tanks in a column.
5. **ATGM Wire-Guided Missile:** Steerable rocket tracked by your right thumbstick/turret aim!
6. **Artillery Carpet-Barrage (`M` Map Target):** Call a 5-shell off-map howitzer strike onto any grid coordinate.
7. **Smoke & Chaff Screen:** Deploys a dense volumetric smoke cloud that breaks enemy AI line-of-sight.
8. **EMP / Tactical Bunker-Buster:** Disables enemy turrets for `5 s` and detonates nearby `minefield` clusters.

### 5.2 Power-Ups, Support Buddies & Big-Hand Dual-Stick Controls
- **8 Battlefield Crates:** `Ammo Resupply (+20)`, `Field Repair (+40 Armour)`, `Turbo Diesel`, `Gun Stabiliser`, `Cluster Sabot`, `Titan Reactive Armour`, `Recon Uplink`, `Mine Sweeper`.
- **3 Active Support Buddies:**
  1. **AI Wingman Tank (Platoon Mate):** Autonomous friendly tank matching your faction (`german`/`allied`/`russian`) that flanks targets and can be ordered to **Follow** or **Hold Ridge** on the `M` map.
  2. **Spotter Recon Drone:** High-altitude quad-rotor circling above your tank, extending `scanner` radar range by `2×` and painting hidden hull-down enemies.
  3. **Supply Half-Track:** Follows behind the front line, periodically dropping `shells` and `Field Repair` crates.
- **Big-Hand Dual-Stick Tank Controls:** Left stick = **Hull Drive + Steer**; Right stick = **Turret Rotate + Gun Elevation**; **`FIRE`**, **`MAP (M)`**, and **`BARRAGE`** buttons placed `36 px` above.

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

## 13. Ballistics, Armour Penetration & 4K Three.js Tank Architecture

### 13.1 Authentic Armour Penetration & Ricochet Formula
Every shell impact checks the struck face (`front`, `side`, or `rear` based on `dot(shellDir, targetForward)`):
- **Effective Armour:** `effArmour = faceArmour / Math.max(0.35, Math.cos(impactAngle))`.
- **Penetration Roll:** Compare shell's `pen` (e.g., `King Tiger` `185 mm`, `Firefly` `121 mm`, `Panzer III` `59 mm`) against `effArmour`.
  - If `pen >= effArmour`: **Full Penetration!** Deal damage, spawn internal fire/smoke particles, trigger `45 ms` hit-stop + `ExplSound`, and stamp a charred wreck crater.
  - If `pen < effArmour`: **Ricochet!** Deflect shell upward with sparks and play the high-pitched ricochet whistle.

### 13.2 4K Three.js WebGL Cockpit & Strategic Map (`M`)
- **Dedicated `320 × 44` Bottom Cockpit Strip:** Displays the `4×` upscaled `conqueror` (`119×16`) badge, `shells` (`16×16`) + numeric ammo, active faction emblem (`german`/`allied`/`russian`), `sparelives` (`19×16`), and the live `40×40` `scanner` radar—kept **completely clear** of the top HUD bar.
- **Strategic Map (`M`):** Full-screen tactical overlay showing gravel roads, `minefield` (`16×16`) hazard zones, friendly/enemy unit icons, and tap-to-order **AI Wingman** waypoints or **Artillery Carpet-Barrage** coordinates.
- **1P–2P Tank Skirmish:** Supports `P1` (Cyan `#00f0ff`, Bottom-Left dual sticks) vs/with `P2` (Rose `#ff2e93`, Bottom-Right dual sticks) with `WIDE / EXTRA WIDE` stick spacing.

---

## 14. Pixel-Accurate Cockpit Sprite Anatomy & 4K Tank Design Rules

### 14.1 Exact Mode 13 Cockpit Sprite Breakdown (`0x14950+`)
- **`conqueror` (`119 × 16`):** Metallic silver-grey bevelled serif lettering (`CONQUEROR`) with dark drop shadow; upscale `3×` (`357 × 48`) with crisp nearest-neighbour or subtle brushed-steel gradient.
- **`scanner` (`40 × 40`):** Dark-olive circular CRT radar dish with bright emerald concentric range rings (`r = 8, 16`) and sweeping phosphor line (`angle = (tick * 0.06) % (2π)`). Plot friendly tanks in `#00f0ff` (Cyan), enemies in `#ef4444` (Crimson), and `minefield` zones in `#facc15` (Amber).
- **`shells` (`16 × 16`):** Three upright brass artillery rounds (`#facc15` / `#ca8a04`) with steel noses (`#cbd5e1`).
- **`german` / `allied` / `russian` (`16 × 16`):** Crisp `16×16` military insignia badges rendered on both the bottom cockpit strip and the `M` Strategic Map.
- **`sparelives` (`19 × 16`):** Side-profile miniature green tank silhouette.

### 14.2 3D Tank Mesh Differentiation Across All 12 Vehicles
Never render the 12 tanks with identical boxes—scale hull length, turret size, and barrel length from the authentic binary stats (`0x00bb8`):
- **Light Recon (`Chaffee`):** Compact narrow hull, fast turret traverse, `48` shells, high `56` road speed.
- **Medium Workhorses (`Panzer III`, `T34/76`, `Sherman Firefly`):** Sloped glacis (`T34/76`), long high-velocity 17-pounder barrel (`Firefly`, `121 mm` pen), balanced speed.
- **Tank Destroyer (`M36 90mmGMC`):** Open-top faceted turret with high `135 mm` gun penetration and light `60 mm` front armour.
- **Heavy Breakthrough (`Tiger I`, `Panther`, `Pershing`, `KV-1S`, `KV-85`):** Wide tracks, thick mantlet, heavy recoil kickback.
- **Super-Heavy Titans (`King Tiger` `200 mm`, `JS II` `186 mm`):** Massive long-barrelled turrets, slow `35–37` road speed, devastating `145–185 mm` shells, and deep bass cannon thunder.

### 14.3 48 kHz Audio Synthesis & Strategic Map Co-op
- **Dynamic Engine & Turret Sound:** Modulate `TrackSound` pitch and low-pass cutoff by tank weight (`King Tiger` = deep `48 Hz` diesel throb; `Chaffee` = lighter `85 Hz` rev) and add a subtle hydraulic servo whir (`260 Hz` triangle) while rotating the turret (`Q`/`E`).
- **2P Shared-Tablet Co-op:** P1 (Cyan `#00f0ff`, Bottom-Left) and P2 (Rose `#ff2e93`, Bottom-Right) can either play **Co-op Platoon** against AI tank battalions or **Head-to-Head Tank Duel** across the rolling 3D heightfield, with **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle.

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

## 16. Conqueror Campaign Structure, AI Tank Tactics & 48 kHz Audio Code

### 16.1 Enemy AI Tank Behaviours & Battalion Tactics
- **Hull-Down Ambushers (`Panther`, `Firefly`, `KV-85`):** Seek ridge crests where `altAt(x, z)` is locally maximal, exposing only their rotating turret while keeping hull armour concealed behind terrain.
- **Flanking Light Scouts (`Chaffee`, `T34/76`):** Use gravel roads (`road` speed `55–56`) to circle around the player's weaker `side` or `rear` armour (`30–40 mm` on `Panzer III`).
- **Artillery & Minefield Denial:** Enemy batteries mark `minefield` (`16×16`) grids on the `M` Strategic Map; driving onto a mine deals heavy tread damage unless cleared with `EMP / Bunker-Buster` or `Mine Sweeper`.

### 16.2 Procedural 48 kHz Cannon, Ricochet & Diesel Engine Synthesis
```javascript
function playConquerorSfx(kind, pan = 0) {
  if (!sfxEnabled || !audioCtx || !canPlay(kind, 90)) return;
  const now = audioCtx.currentTime;
  const panner = audioCtx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(sfxGain);

  if (kind === 'ricochet') {
    const o = audioCtx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(2800, now);
    o.frequency.exponentialRampToValueAtTime(780, now + 0.18);
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    o.connect(g); g.connect(panner); o.start(now); o.stop(now + 0.19);
  } else if (kind === 'cannon') {
    const o = audioCtx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(145, now);
    o.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g); g.connect(panner); o.start(now); o.stop(now + 0.2);
  }
}
```

---

## 17. Dynamic Weather, Chaos Events & 4K Shell-Tracer Telemetry

- **Dynamic Battlefield Weather & Lighting:** Support `CLEAR`, `RAIN` (angled rain streaks + muddier `xc` traction), `BLIZZARD` (drifting snow + frosted white terrain highlights), and `NIGHT ASSAULT` (tank headlight cones + bright tracer illumination).
- **Periodic Chaos / Frenzy Events:** When a player destroys 3 enemy tanks within `25 s`, trigger **Air-Support Frenzy** (`10 s`): an allied reconnaissance plane drops `Field Repair` and `Ammo` crates along the road while `APFSDS` shells gain `+25%` muzzle velocity and golden tracer trails.
- **4K Ballistic Shell & Impact Visuals:** Render every fired shell as a sleek glowing brass/white-hot dart with a `10`-point fading smoke-and-ember ribbon trail. On ground impact, spawn a vertical dirt-plume fountain (`14` particles) and stamp a permanent scorch crater onto the terrain decal layer; on tank penetration, emit rising black diesel smoke and flickering orange hull flames.
- **Shared-Tablet 2P Co-op / Skirmish:** P1 (Cyan `#00f0ff`, Bottom-Left) and P2 (Rose `#ff2e93`, Bottom-Right) operate independent dual-stick tank controls (`Hull` + `Turret/Fire`) with `2P STICKS: WIDE / EXTRA WIDE` spacing and AI Platoon Wingmen.

---

## 18. 4K Visual Polish, Telemetry & End-to-End Parity Verification

- **4K Cockpit & Battlefield Readability:** Keep the `320×44` bottom instrument dashboard (`conqueror`, `scanner`, `shells`, faction badge, `sparelives`, `soundon`/`soundoff`) crisp at `4×` scaling with zero overlap against the top `HUD` strip (`SCORE`, `TANK`, `SHELLS`, `MUSIC`, `SFX`, `PAUSE`, `CONTROLS`).
- **Ballistic & Armour Parity:** Verify all 12 tank records (`Panzer III` through `JS II`) match `0x00bb8` (`cost`, `front/side/rear` armour, `pen`, `ammo`, `road`, `xc`), with distinct 3D hull/turret proportions, recoil kickback, and ricochet vs. penetration feedback.
- **Pre-Launch Audit:** Confirm `0` leaked globals on `window`, `lang="en-GB"`, `100dvh` responsive resize, `WIDE / EXTRA WIDE` 2P stick spacing, `48 kHz` audio unlock, and `50 Hz` deterministic simulation. Verify that the `M` Strategic Map toggles cleanly, `Artillery Carpet-Barrage` strikes target grid coordinates accurately, and all 3 Support Buddies (`AI Wingman Tank`, `Spotter Recon Drone`, `Supply Half-Track`) coordinate with the player without blocking narrow road corridors.

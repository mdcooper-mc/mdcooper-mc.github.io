# Lemmings (1991) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Psygnosis / DMA Design / Krisalis Software (Acorn Archimedes Conversion)  
**Engine Archetype:** E — Pixel-Mask Simulation & Real-Time Lemming Puzzle (`640 × 256` Mode 12, 16 colours, `2:1` tall pixels -> `4:3` CRT)  
**Target Standard:** 1:1 50 Hz PAL Simulation Parity + 4K Sleek HD Remaster (`en-GB`, Neo-Arcade Shell)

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

## 2. Exact Binary Layout & `!Lemmings/` Architecture

### 2.1 Reconstructed File Tree (`!Lemmings/`, 61 Files, 0 Errors)
- **`!Run` / `!RunCold`**: Loads `MemMod` (`TequeMemory 1.00`) and `musmod2` (`MusicModule2 1.02`, `&41C40`), sets `WimpSlot -min 664K -max 664K`, runs `LemBoot` (`4,492` B uncompressed ARM2 loader), and cleans up via `LRestMouse` & `ToDesk`.
- **`Lemmings/LemProg` (`68,772` B)** & **`LemGrafP` (`7,804` B)**: Crunched main simulation engine and core lemming sprite bank.
- **`Lemmings/LemGrafix/` (15 files)**:
  - **Terrain Tilesets:** `ArcGrn1P` (`13,092` B), `ArcGrn2P` (`14,664` B), `ArcGrn3P` (`10,448` B), `ArcGrn4P` (`10,448` B), `ArcGrn5P` (`12,480` B) — 5 classic biomes (Dirt, Fire/Hell, Marble/Pillar, Crystal, Brick).
  - **Object & Trap Banks:** `ArcObj1P–5P` (`9,056`–`13,428` B) — animated entrance trapdoors, exits, torches, water, crushers, and shredders.
  - **HUD Panel:** `Arcpan1p` (`1,532` B) — bottom skill toolbar (`640 × 40` Mode 12).
  - **Special Crossover Levels:** `SPECIAL0` (`30,052` B), `SPECIAL1` (`18,980` B), `SPECIAL2` (`22,988` B), `SPECIAL3` (`34,696` B) — custom full-bitmap stages (Shadow of the Beast, Menace, Awesome, etc.).
- **`Lemmings/LemLevels/` (`28` files)**: `LEVEL000`–`LEVEL024`, `LEVELDAT` (`4,756` B), `MUSINFO` (`258` B), `LEMMUS0` (`152,808` B), `LEMMUS1` (`75,950` B), plus `OddTable` (`4,480` B) and `SampdatP` (`58,072` B).

---

## 3. Ultra-Fine-Detail Sprite, Pixel-Mask & Biome Regeneration

### 3.1 Mode 12 (`640 × 256`, 4 bpp) Aspect Ratio & Palette Rules
- **2:1 Pixel Aspect:** Render the simulation onto a `640 × 256` logical canvas (or `1600 × 256` scrolling level world) and display with CSS `aspect-ratio: 4 / 3; image-rendering: pixelated;` so circular explosions and lemming heads are never squashed vertically.
- **`LemBoot` Palettes (`0x8c40` & `0x8cd8`):**
  - **Krisalis / Psygnosis Intro (`0x8c40`):** `['#000000', '#00aa00', '#00cc88', '#aa6600', '#888844', '#66ee00', '#ee4400', '#eeaa00', '#008800', '#004466', '#eecc00', '#eeee00', '#0022aa', '#008800', '#0000cc', '#0044ee']`.
  - **In-Game Lemming Core Palette:** Index `0` = Black/Void (`#000000`), Green hair (`#00cc22`), Blue tunic (`#2244dd`), Skin (`#eeaa88`), Brick/Steel/Dirt terrain (`#aa6633`, `#888899`, `#dd4422`).

### 3.2 Exact Lemming (`8 × 10` Logical) Anatomy & 8-Skill State Machine
Every lemming has an exact `8 × 10` Mode 12 hitbox (`y` = feet pixel) and **pixel-mask collision** against a `Uint8Array` terrain buffer (`0 = Air`, `1 = Destructible Terrain`, `2 = Indestructible Steel`):
- **Walker (`8` frames):** Alternating blue-tunic stride + bouncing green hair tuft (`3` px tall). Steps up slopes `<= 6 px`; turns `180°` at walls `>= 7 px`.
- **Faller & Floater (`4` + `6` frames):** Falls `3 px/tick`. **Lethal fall distance = `63 px`** unless assigned **Floater** (opens `10×10` striped umbrella, slowing descent to `1 px/tick`).
- **Climber (`8` frames):** Scales vertical walls pixel-by-pixel; falls if hitting an overhang.
- **Bomber (`5`-second countdown):** Displays floating `5..1` digits above head, shakes, then carves an **elliptical `16 × 22` crater** (destroying `type=1` terrain, sparing `type=2` steel).
- **Blocker (`16` frames):** Stands with outstretched arms, reversing any Walker touching `[x-4..x+4]`.
- **Builder (`16` frames):** Places `12` diagonal bricks (`6 × 1` px each, stepping `+2 px` X, `-1 px` Y per brick), chiming on the final 3 bricks.
- **Basher (`32` frames):** Digs horizontally forward `1 px` per swing, stopping if hitting Steel (`type=2`) or air.
- **Miner (`24` frames):** Digs diagonally down at `2:1` slope (`+2 px` X, `+1 px` Y).
- **Digger (`16` frames):** Drills straight down (`+1 px` Y per stroke), carving a `9 px` wide vertical shaft.

### 3.3 High-Resolution (4K) Sprite & Destructible Terrain Regeneration
1. **4K Expressive Lemmings (`32 × 40` px at `4×`):** Keep each lemming's iconic **emerald-green hair + cobalt tunic** silhouette crisp at `4×` resolution with smooth shading, tiny swinging pickaxes (`Miner`), glowing welding torches (`Basher`), striped silk umbrellas (`Floater`), and panicked arm-flailing on falls `> 50 px`.
2. **Layered 2.5D Destructible Biomes (`ArcGrn1P–5P`):** Pre-bake `4×` offscreen terrain canvases with bevelled grass tops, subterranean roots/stones, riveted steel plates (`type=2` with metallic specular bolts), and animated torch/water shaders—updating both the visual canvas and the `1:1` collision mask simultaneously when digging or bombing.

---

## 4. Audio, Music & 48 kHz Studio Mastering

### 4.1 Original `LEMMUS0`, `LEMMUS1` & `SampdatP` Specification
- **`LEMMUS0` (`152,808` B, `"lemms"`):** 4-channel `M.K.` ProTracker module (`77` song orders, `64` patterns) using `14` named `ST-01:` instruments: `sy77softsax.ss`, `vibe2`, `sy77icepian.ss`, `stork`, `sy77-synbas2.ss`, `tsnare2`, `tshaker`, `tsnare1`, `tftrumpet.ss`, `kicknoise1`, `mixsynth3`, `dogbark1`, `flute`, `starbrassmajor`.
- **`LEMMUS1` (`75,950` B, `"extras"`):** `25` song orders (`13` instruments: `b2bal2`, `hihat5`, `snare`, `b1min`, `b1maj`, `b1bass`, `b1pan`, `b2bal`, `kickhouse1`, `basscool`, `ag1`, `git3`, `hihatop2`).
- **`SampdatP` (`58,072` B):** Digitised Acorn 8-bit log PCM speech & SFX (`"Let's go!"`, `"Oh no!"`, `"Yippee!"`, pop, splat, builder clink, trapdoor).

### 4.2 Modern 48 kHz Studio Remaster
Decode `LEMMUS0`/`LEMMUS1` at **48,000 Hz** with smooth interpolation and `-14 dB` master compression; decouple music tempo from the **Fast-Forward (`2×`/`4×`)** button! Synthesise crisp 48 kHz foley backups for `"Let's go!"` chime, pickaxe clinks, builder brick taps, and `canPlay('dig', 65)` dirt-crumble bursts.

---

## 5. Modernisation Blueprint: Tools, Upgrades, Support Buddies & Tablet UX

While preserving **Classic 8-Skill Mode** for purists, add an optional **Neo-Arcade Deluxe Mode** with **8 Upgradable Lemming Tools/Weapons (`Lv.1–Lv.5`)**, **8 Power-Ups**, and **3 Support Buddies**:

### 5.1 Upgradable Engineering Tools & Hazard Clearers (`Lv.1–Lv.5`)
1. **Turbo Basher Drill:** Faster horizontal tunnelling (`Lv.3` = steel-piercing diamond bit!).
2. **Laser-Bridge Builder:** Projects solid glowing cyan hard-light bridges across wide gaps.
3. **Grapple-Hook Climber:** Fires a zip-line across ceilings (`Lv.3` lets other Walkers cross it!).
4. **Cluster Bomber:** Detonates without sacrificing the lemming in Deluxe Mode (`Lv.3` = directional shaped charge).
5. **Cryo-Freezer:** Freezes water/lava pools into walkable ice slabs.
6. **Repulsor Fan:** Places an upward air-vent lifting lemmings safely up vertical shafts.
7. **Portal Gate Pair:** Links two terrain spots with instant cyan/amber teleportation.
8. **Nuke-All / Recall Pulse:** Classic `Nuke` countdown or safe emergency `Recall` to the trapdoor.

### 5.2 Power-Ups, Support Buddies & Tablet Ergonomics
- **8 Power-Ups:** `All-Floater`, `Speed-Boots`, `Steel-Breaker`, `Infinite Builders`, `Time-Freeze (+60 s)`, `Magnetic Exit`, `Titan Lemming` (stomps traps), `Double-Save Score`.
- **3 Support Buddies:**
  1. **Hovering Foreman Drone:** Player-steered or AI cursor drone that **shines a spotlight** and builds emergency safety pads under falling lemmings!
  2. **Clockwork Sapper Bot:** Walks ahead of the pack, disarming bear traps and crushers.
  3. **Medic Fairy Orb:** Catches up to `3` fatal falls and gently floats them to safety.
- **Tablet-First Direct Tap & Pan:** Tap/drag directly on the playfield to assign skills with a magnified **loupe reticle** above your finger, pinch/drag camera pan, bottom skill bar (`36–56 px` targets), and **1P–2P Co-op Race** (P1 Cyan vs P2 Rose tribes).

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

## 13. Complete `LEVEL000`–`LEVEL024` & `LEMMUS0`/`LEMMUS1` Audio Reference

### 13.1 `LEMMUS0` (`"lemms"`, 14 Instruments) & `LEMMUS1` (`"extras"`, 13 Instruments)
- **`LEMMUS0` (`77` orders, `64` patterns):** `sy77softsax.ss` (`11,672 B`), `vibe2` (`3,488 B`), `sy77icepian.ss` (`17,914 B`), `stork` (`8,046 B`), `sy77-synbas2.ss` (`10,946 B`), `tsnare2` (`5,734 B`), `tshaker` (`1,506 B`), `tsnare1` (`5,402 B`), `tftrumpet.ss` (`4,080 B`), `kicknoise1` (`4,946 B`), `mixsynth3` (`1,440 B`), `dogbark1` (`2,548 B`), `flute` (`2,578 B`), `starbrassmajor` (`5,888 B`).
- **`LEMMUS1` (`25` orders, `16` patterns):** `b2bal2` (`5,858 B`), `hihat5` (`1,190 B`), `snare` (`3,686 B`), `b1min` (`3,882 B`), `b1maj` (`3,620 B`), `b1bass` (`3,664 B`), `b1pan` (`4,532 B`), `b2bal` (`3,294 B`), `kickhouse1` (`1,700 B`), `basscool` (`7,474 B`), `ag1` (`846 B`), `git3` (`12,826 B`), `hihatop2` (`5,910 B`).

### 13.2 Classic 4-Tier Difficulty Progression (`LEVEL000`–`LEVEL024` + `SPECIAL0–3`)
- **Fun / Tutorial Stages:** Generous `20` of every skill, low fall heights, teaching Diggers, Bashers, Builders, and Blockers.
- **Tricky & Taxing Stages:** Introduce Steel plates (`type=2` indestructible), one-way directional arrows, tight `100%` save quotas, and `SPECIAL0–3` crossover stages.
- **Mayhem Stages:** Minimal skill counts, split-tribe dual trapdoors, rapid release-rate (`99`) management, and multi-hazard gauntlets.
- **4K Destructible Mask Engine:** Maintain a `1600 × 256` `Uint8Array` collision mask alongside a `6400 × 1024` (`4×`) HD offscreen canvas; whenever a Basher/Miner/Digger/Bomber carves pixels, clear both the mask byte and `4×4` HD pixels with soft dirt-edge bevels and falling debris particles.

---

## 14. Exact `8×10` Lemming Sprite Anatomy, `ArcGrn1P–5P` Biomes & 4K Paint Rules

### 14.1 `8 × 10` Mode 12 Lemming Pixel Anatomy (Walker Frame 0, Right-Facing)
Each classic Lemming is drawn on an `8 × 10` Mode 12 grid (scaled `2:1` vertically to `4:3` CRT, and `4×` to `32 × 40` px in 4K HD). Colours: `G` = Emerald Hair (`#00cc22`), `S` = Skin (`#eeaa88`), `B` = Cobalt Tunic (`#2244dd`), `F` = Boot (`#aa6633`), `.` = Transparent:
```text
0: ..GGGG..
1: .GGGGGG.
2: ..SSSS..
3: ..SSSS..
4: ..BBBB..
5: .BBBBBB.
6: .BBBBBB.
7: ..BBBB..
8: ..F..F..
9: .FF..FF.
```

### 14.2 All 5 `ArcGrn1P–5P` & `SPECIAL0–3` Biome Regeneration Rules
1. **`ArcGrn1P` (Dirt / Grasslands):** Rich `#854d0e` earth strata with `#22c55e` lush overhanging grass tufts, embedded pebbles, and `#64748b` riveted steel blocks.
2. **`ArcGrn2P` (Fire / Hell):** Charred `#450a0a` obsidian rock, glowing `#f97316` / `#ef4444` lava pools with rising ember particles, and brass demon-head traps.
3. **`ArcGrn3P` (Marble / Pillar):** Fluted `#e2e8f0` / `#94a3b8` Greek columns, turquoise mosaic tiles (`#06b6d4`), and crushing stone piston traps.
4. **`ArcGrn4P` (Crystal):** Translucent `#38bdf8` / `#a855f7` faceted crystal shards with internal specular refraction.
5. **`ArcGrn5P` (Brick / Industrial):** Weathered `#b91c1c` masonry bricks, steel girders, and spinning circular buzzsaw traps.
6. **`SPECIAL0–3` (DMA Crossover Stages):** Full-bitmap art stages (*Shadow of the Beast*, *Menace*, *Awesome*, *Covox*) preserved with `4×` crisp edge smoothing and glowing neon highlights.

### 14.3 48 kHz Audio, Haptics & Tablet Precision Controls
- **Loupe Magnification Reticle:** When touching and dragging on a tablet to assign a skill (`Basher`, `Builder`, `Blocker`, etc.), render a `2.5×` circular **magnifying glass reticle** `48 px` above your fingertip showing the exact lemming highlighted in cyan/rose (`P1`/`P2`) so fat fingers never mis-click in a crowd!
- **48 kHz Foley & Speech:** Decode `SampdatP` Acorn log PCM cues (`"Let's go!"`, `"Oh no!"`, `"Yippee!"`) at `48,000 Hz` with crisp EQ presence (`+3 dB` at `3.2 kHz`), and pair `Bomber` detonations with `navigator.vibrate(30)` and radial dirt-particle showers.
- **Fast-Forward Decoupling:** Toggling `2×` or `4×` simulation speed accelerates the 50 Hz Lemming accumulator (`2` or `4` ticks per `20 ms`) while keeping `LEMMUS0`/`LEMMUS1` music tempo rock-steady at `1.0×`!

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

## 16. Lemmings Pixel-Mask Collision & 48 kHz Foley Reference

### 16.1 Exact Pixel-Mask Terrain & Skill Integration Loop
```javascript
// 1600 x 256 Mode 12 collision mask: 0 = Air, 1 = Destructible, 2 = Steel
function stepLemming50Hz(lem, mask, width) {
  if (lem.state === 'WALK') {
    const nx = lem.x + lem.dir;
    // Check step-up up to 6 px
    let climbed = false;
    for (let dy = 0; dy <= 6; dy++) {
      if (mask[(lem.y - dy) * width + nx] === 0) {
        lem.x = nx; lem.y -= dy; climbed = true; break;
      }
    }
    if (!climbed) {
      if (lem.isClimber) lem.state = 'CLIMB';
      else lem.dir = -lem.dir;
    }
    // Check floor below feet
    if (mask[(lem.y + 1) * width + lem.x] === 0) {
      lem.state = 'FALL'; lem.fallDist = 0;
    }
  } else if (lem.state === 'FALL') {
    const fallSpeed = lem.isFloater ? 1 : 3;
    for (let i = 0; i < fallSpeed; i++) {
      if (mask[(lem.y + 1) * width + lem.x] !== 0) {
        if (!lem.isFloater && lem.fallDist >= 63) lem.state = 'SPLAT';
        else lem.state = 'WALK';
        break;
      }
      lem.y++; lem.fallDist++;
    }
  }
}
```

### 16.2 Procedural 48 kHz Lemming Foley & Builder Chime
```javascript
function playLemmingCue(kind) {
  if (!sfxEnabled || !audioCtx || !canPlay(kind, 55)) return;
  const now = audioCtx.currentTime;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  if (kind === 'builder_warn') {
    o.type = 'triangle'; o.frequency.setValueAtTime(988, now); // B5 brick-warning ping
    g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  } else if (kind === 'yippee') {
    o.type = 'sine'; o.frequency.setValueAtTime(523, now);
    o.frequency.exponentialRampToValueAtTime(1046, now + 0.14);
    g.gain.setValueAtTime(0.2, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  } else {
    o.type = 'square'; o.frequency.setValueAtTime(320, now);
    o.frequency.exponentialRampToValueAtTime(95, now + 0.11);
    g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  }
  o.connect(g); g.connect(sfxGain); o.start(now); o.stop(now + 0.17);
}
```

---

## 17. `OddTable`, `MUSINFO`, Chaos Events & 2P Tribe-Race Co-op

- **`OddTable` (`4,480` B) & `MUSINFO` (`258` B) Integration:** `MUSINFO` maps each level index (`0..24`) to its track inside `LEMMUS0`/`LEMMUS1` (`0..16` order offsets), ensuring every stage plays its authentic Acorn Archimedes tune. `OddTable` stores lookup tables for pixel-mask terrain carving and skill assignment priorities.
- **Periodic Chaos / Frenzy Events (Deluxe Mode):** Every `60 s` in Deluxe Mode, trigger a **10-Second Golden Rush** where a Golden Lemming spawns from the trapdoor (`+5` save value if escorted to the exit) and all active `Builders` and `Bashers` work at `1.5×` speed with sparkling cyan/gold tool trails.
- **4K Particle & Exit Portal Polish:** Surround the Exit monument with pulsing emerald/gold rune particles, emit celebratory `"Yippee!"` confetti bursts as each lemming enters, and render `Bomber` detonations with a crisp radial shockwave ring + `40` flying biome-coloured dirt pixels (`type=1` debris).
- **2P Shared-Tablet Tribe Race / Co-op:** P1 (Cyan `#00f0ff` tunics) and P2 (Rose `#ff2e93` tunics) spawn from dual trapdoors on the same `1600×256` stage—cooperating to build shared bridges or racing to guide the most lemmings into their team exit using the `2.5×` fingertip loupe reticle!

---

## 18. 4K Visual Polish, Telemetry & End-to-End Parity Verification

- **4K Pixel-Mask & Aspect-Ratio Parity:** Lock the internal simulation to `640×256` (`1600×256` world) scaled to `4:3` CSS aspect ratio (`2:1` vertical pixel stretch) so lemmings, umbrellas, builders, and bomber craters match the original Archimedes proportions while rendering with crisp `4×` bevelled textures.
- **Lethal Fall & Steel Invariants:** Verify `63 px` lethal fall height (`Floater` survives any height), `12`-brick `Builder` bridges (`+2 px` X, `-1 px` Y), `type=2` Steel indestructibility against `Bashers`/`Miners`/`Diggers`/`Bombers`, and `100%` fast-forward music tempo decoupling.
- **Pre-Launch Audit:** Confirm `0` leaked globals on `window`, `lang="en-GB"`, `100dvh` responsive resize, `2.5×` tablet loupe reticle accuracy, `48 kHz` audio unlock, and `50 Hz` deterministic simulation. Verify that `LEMMUS0`/`LEMMUS1` instrument tables and `SampdatP` cues play cleanly across all `LEVEL000`–`LEVEL024` and `SPECIAL0–3` stages, and that all 3 Support Buddies (`Foreman Drone`, `Clockwork Sapper`, `Medic Fairy Orb`) function in Deluxe Mode.

- **Co-op & Accessibility Polish:** Provide a high-contrast colourblind-safe badge mode for `P1` Cyan vs. `P2` Rose tribes, instant `Restart Stage` shortcut (`R`), one-tap `Release Rate ±` hold-to-repeat buttons (`36–56 px` touch targets), and automatic state-save checkpoints at the start of every difficulty tier.
- **Audio & Haptic Polish:** Route `SampdatP` speech samples (`Let us go`, `Oh no`, `Yippee`) and `LEMMUS0`/`LEMMUS1` through the `-14 dB` compressor with independent `MUSIC` and `SFX` toggles.

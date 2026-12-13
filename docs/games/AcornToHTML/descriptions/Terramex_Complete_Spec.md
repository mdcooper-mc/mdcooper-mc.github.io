# Terramex (1988) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Grand Slam Entertainments (Acorn Archimedes Conversion)  
**Engine Archetype:** D — 2D Flip-Screen Exploration & Puzzle-Adventure (`320 × 256` Mode 9, 16-colour palettes)  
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

## 2. Exact Binary Layout & `TERRACODE` Architecture

### 2.1 Reconstructed File Tree (`!Terramex/`, 8 Files, 0 Errors)
- **`!Run`**: Obey script executing `Dir <Obey$Dir>` and `Run TerraCode`.
- **`!Sprites` (`1,132` B, `&FF9`)**: Standard RISC OS Sprite Area with 2 desktop icons.
- **`TERRACODE` (`400,912` B, `&FF8` @ `&00008000`)**: Uncompressed ARM2 executable (`AL-ratio = 0.72`) containing:
  - `0x00000..0x17FFF`: Core 50 Hz game engine, VDU 19 palette setter (`0x007bc..0x00824`), keyboard scanner (`OS_Byte 121` at `0x0670c`), `OS_Word 12/21` setup, and room/puzzle state machine.
  - `0x18000..0x1FFFF`: Room connectivity & tile placement tables (`16`-bit BE/LE descriptors).
  - `0x20000..0x3FFFF`: Embedded `16 × 16` Mode 9 environment tile blocks (`128` bytes per tile at 4 bpp).
  - `0x40000..0x5BFFF`: Room object, hazard, and NPC animation strip data.
- **`EXP1RSC`–`EXP5RSC` (`32,768` B each, 5 files)**: Raw Mode 9 (`4 bpp`) explorer sprite banks—each storing **64 sequential `32 × 32` pixel frames** (`512` bytes per frame, `16` bytes per scanline, `0` = transparent).

### 2.2 Authentic Strings & Game Constants in `TERRACODE`
- **`0x00e57`**: `"TERRAMEX"` | **`0x00e8b`**: `"Eyestrain"` (Professor Eyestrain) | **`0x00c79`**: `"Cheat mode on!"`
- **Countdown Timer:** 28 days (`40,320` minutes) until asteroid impact; `F3` toggles Fast speed, `F4` restores Normal speed, `Esc` pauses.
- **5 Playable Explorers (`EXP1RSC–EXP5RSC`):** Distinct selectable adventurers (e.g., *Explorer 1* Khaki/Tan pith-helmeted leader, *Explorer 2–5* specialists) accompanied by a **Bearer NPC** who carries secondary inventory items (`S` to swap held items).

---

## 3. Ultra-Fine-Detail Sprite, Tile & Screen Regeneration

### 3.1 Exact `TERRACODE` `VDU 19` 16-Colour Mode 9 Palette (`0x007f4..0x00824`)
Extracted directly from the `VDU 19, reg, 16, R, G, B` loop at `0x007bc`:

| Index | RGB Bytes | 24-Bit Hex | Role in Sprites & Desert World |
| :---: | :---: | :---: | :--- |
| `0` | `(0, 0, 0)` | `#000000` | Transparent sprite background |
| `1` | `(32, 192, 64)` | `#20c040` | Bright cactus & oasis foliage green |
| `2` | `(0, 128, 0)` | `#008000` | Deep scrubland & jungle green |
| `3` | `(224, 224, 0)` | `#e0e000` | Solar yellow / gold accents & beacons |
| `4` | `(160, 160, 0)` | `#a0a000` | Olive khaki / muted brass |
| `5` | `(96, 96, 192)` | `#6060c0` | Mid-sky periwinkle blue |
| `6` | `(0, 0, 192)` | `#0000c0` | Deep upper sky cobalt blue |
| `7` | `(224, 128, 128)` | `#e08080` | Warm sunlit skin highlight |
| `8` | `(224, 96, 96)` | `#e06060` | Skin midtone / terracotta shadow |
| `9` | `(224, 128, 0)` | `#e08000` | Sand-tan / explorer tunic highlight |
| `10` | `(160, 96, 0)` | `#a06000` | Khaki coat midtone / sandstone |
| `11` | `(128, 64, 0)` | `#804000` | Dark leather boots / mesa brown |
| `12` | `(0, 0, 0)` | `#000000` | Crisp `1 px` black sprite ink outline |
| `13` | `(128, 128, 128)` | `#808080` | Stone grey / equipment metal |
| `14` | `(96, 224, 224)` | `#60e0e0` | Horizon cyan sky |
| `15` | `(224, 224, 224)` | `#e0e0e0` | Pith helmet & cloud white |

### 3.2 Exact `EXP1RSC` Frame 0 (`32 × 32`, 4 bpp) Pixel Grid
Each `EXP*RSC` file is `64` sequential `32 × 32` frames (`offset = frame * 512`). **Frames `0..3` naturally face LEFT** (`flipX = true` when walking right!). `f`/`d` = pith helmet, `7`/`8` = face, `9`/`a`/`b` = khaki tunic & boots, `c` = black outline:
```text
 0: ...............cccc.............
 1: ............cccbbabc............
 2: ...........cb9ab999ac...........
 3: ..........c4abb49999ac..........
 4: .........cff44999999aac.........
 5: .......ccffffff999999ac.........
 6: .....cc4aafffffff9999aac........
 7: ....c44449aa99fffff99aac........
 8: .....ccc9999999aafffdaac........
 9: ........cbb999999aaffddc........
10: .......c88ccbb99999aaddc........
11: .......c778ba8bbb9999aaac.......
12: ......c77888777bbccc99aaac......
13: .......cbbb88777bbbccccaaac.....
14: ........cbbb877888bbbc.ccc......
15: ........c77b77787b449c..........
16: .........c87788bb449aac.........
17: ..........cbbbb4499aa9c.........
18: .........c44b44999aa999c........
19: .........c99b4999aaa9999c.......
20: .......ccbb9bb9aaabaa9999c......
21: .....cc99abbaaaa999bbba99c......
22: ....cb9b9aa9a9a9b99ba9999c......
23: ...c77b9baa9a99999ba9b99c.......
24: ...c777baabc9a999bb999bc........
25: ....cccccccc9a99b77bb9bc........
26: ...........c9b9b7777bbac........
27: ........c..cbbbb777bbbc.........
28: .......cbccbabcccbbabcc.........
29: .......cbacbbcc..ccbbc..........
30: .......cbbbbbc...cabc...........
31: ........ccccc...cabc............
```

### 3.3 Complete 64-Frame Explorer Strip Layout (`EXP1RSC–EXP5RSC`)
- **`0..3`**: 4-frame Ground Walk cycle (facing LEFT).
- **`4`**: Standing Idle (front-3/4 pose).
- **`5..7`**: Item Pickup / Kneeling / Inspecting ground clues.
- **`8..11`**: Climbing ropes, ladders, and cliff faces.
- **`12..15`**: Swimming / Wading through oasis & river hazards.
- **`16..19`**: Operating levers, switches, and Bearer item-swap gesture.
- **`20..23`**: **VAC (Vertical Air Cushion) Hover & Jump** poses (`21` = mid-air VAC flight).
- **`24..31`**: Hurt / Knockback / Falling / Parachute descent.
- **`32..63`**: Special puzzle & biome interactions (Snow, Minecart, Boat, Campfire, Professor salute).

### 3.4 High-Resolution (4K) Sprite & World Regeneration Rules
1. **Anatomical 4K Explorer Repaint (`128 × 128` px at `4×`):** Keep the iconic `32×32` pith-helmet silhouette (`c` dark ink contour) while rendering brushed canvas helmet texture, expressive eyes, leather satchel straps, billowing khaki safari jacket, and distinct **visible held tools** (VAC pack with glowing cyan thruster vents, Dynamite stick, Rope coil, Formula Note).
2. **Textured `16×16` -> `64×64` Environment Tiles (`0x20000`):** Upgrade `TERRACODE`'s raw Mode 9 tiles into layered 2.5D sandstone flagstones, bevelled temple blocks, animated shimmering oasis water, swaying palm fronds, and glowing golden Power Nodes (`VAC` lift pads).
3. **Atmospheric 3-Band Sky & Lighting:** Smooth the 3-band Mode 9 sky (`#0000c0` -> `#6060c0` -> `#60e0e0`) into a rich desert twilight/daylight gradient with drifting dust motes, heat shimmer, and dynamic torch/campfire blooms in subterranean rooms.

---

## 4. Audio, Music & 48 kHz Studio Mastering

### 4.1 Original Sound Architecture & Modern 48 kHz Remaster
- **Original Audio:** Uses Archimedes `Sound_Control` (`&40142`) channel synthesis for footsteps, VAC thruster hum, item swaps, and asteroid warning chimes.
- **Modern 48 kHz Desert Adventure Soundtrack:** Synthesise an atmospheric, looping Web Audio **exploratory synth-marimba & warm analog pad score** (`104 BPM`, minor pentatonic with Middle-Eastern/Latin percussion ticks) routed through a `-14 dB` master compressor with independent `MUSIC` and `SFX` toggles.
- **48 kHz Foley Cookbook:**
  - **VAC Thruster Hover:** Band-passed pink noise (`420 Hz`, `Q=1.8`) modulated by a `14 Hz` rotor LFO while ascending over Power Nodes.
  - **Sand Footsteps:** Short `18 ms` filtered noise bursts (`1.1 kHz` -> `600 Hz`) triggered on walk frames `1` and `3`.
  - **Item Swap (`S`):** Crisp leather-satchel rustle + bright harmonic chime (`580 Hz -> 820 Hz`).
  - **Impact Countdown Alarm:** Subtle low-pulse radar ping when `< 3` days remain.

---

## 5. Modernisation Blueprint: Weapons, Gadgets, Buddies & Gameplay

Since *Terramex* is a puzzle-adventure where explorers face wildlife, traps, and rival agents while racing to rescue Professor Eyestrain, expand the toolkit with **8 Upgradable Explorer Gadgets/Weapons (`Lv.1–Lv.5`)**, **8 Power-Ups**, and **3 Support Buddies**:

### 5.1 Upgradable Explorer Weapons & Gadgets (8 Distinct Types)
1. **VAC Pulse-Blaster (Default):** Fires compressed air-rings that stun wildlife (`scorpions`, `bats`) and push movable puzzle crates (`Lv.3` = triple shock-ring).
2. **Boomerang Machete:** Wall-bouncing arc projectile that slices vines and returns to the explorer (`Lv.5` = dual flaming blades).
3. **Seismic Dynamite Charge:** High-arc over-obstacle explosive that cracks fragile sandstone walls to reveal secret rooms.
4. **Solar Mirror Beam:** Piercing cyan-gold ray that reflects off rotatable temple mirrors to trigger distant crystal switches.
5. **Tesla Whip:** Short-range chain-lightning arc that energises dead Power Nodes anywhere on screen!
6. **Cryo-Flask:** Freezes lava/water hazards into walkable ice bridges for `6–12 s`.
7. **Grapple-Line Launcher:** Fires a taut rope across chasms or up to high ledges.
8. **Meteor-Ward Nova (Smart):** Temporarily shields the party and clears all active room hazards.

### 5.2 Power-Ups & Support Buddies
- **8 Power-Up Pickups:** `VAC Overcharge` (unlimited hover for `15 s`), `Chrono-Hourglass` (`+24h` asteroid timer), `Boots of Hermes` (permanent `+25%` stride), `Golden Compass` (edge arrow pointing toward Professor Eyestrain), `Aegis Sun-Hat`, `Cluster Satchel`, `Titan Strength` (push heavy monoliths), `Rainbow Aura`.
- **3 Active Support Buddies:**
  1. **Faithful Bearer NPC (`EXP2–5`):** Autonomous AI pack-mule who follows the player, holds 3 extra puzzle items (`S` to cycle/swap), and stands on **co-op pressure plates** on command!
  2. **Clockwork Scarab Drone:** Roaming mechanical beetle that scouts ahead, disarms spike traps, and collects distant coins/clues.
  3. **Hovering Lantern Orb:** Tethered solar drone providing a wide warm light radius in dark caverns and firing defensive stun sparks.
- **Bosses & Big-Hand Tablet Controls:** Guardian encounters (e.g., *Temple Sphinx Automaton*, *Volcanic Sandworm*) every 5 sectors; bottom-left movement stick + bottom-right aim/gadget stick + `JUMP` / `SWAP` buttons spaced `36 px` above.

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

## 13. Extended Room Graph, Puzzle Interactions & 4K Biome Details

### 13.1 Flip-Screen Room Connectivity & Interactive Layers
- **Room Grid (`320 × 200` playfield + `56 px` status bar):** Crossing `x < 8` or `x > 312` flips cleanly to the West/East room; vertical shafts (`rope`/`cliff`/`VAC`) transition North/South.
- **5 Interactive Puzzle Layers:**
  1. **Bearer Item-Swap (`S`):** Explorer carries 1 active tool (`VAC`, `Dynamite`, `Rope`, `Cryo-Flask`, `Mirror`); Bearer carries 3 reserve items.
  2. **Power Nodes:** Standing over glowing yellow/cyan floor pads enables **VAC vertical flight** (`ArrowUp`/`P`) to reach upper ledges and secret temples.
  3. **Co-op Pressure Plates:** Heavy stone switches require either Explorer + Bearer standing together, or Explorer + placed **Clockwork Scarab** buddy.
  4. **Mirror Light Beams:** Rotate `45°` temple mirrors (`Space` / tap) to bounce solar beams into crystal locks.
  5. **Destructible Sandstone:** Crack weak walls (`0x18000` flag) with `Seismic Dynamite` to uncover shortcuts and `Chrono-Hourglass` (`+24h`) bonuses.

### 13.2 Multi-Biome 4K Visual Treatments
- **Desert Mesa (Start):** Warm `#e08000` sandstone strata, `#20c040` saguaro cacti, heat-haze shimmer, and drifting sand particles.
- **Subterranean Caverns:** Deep `#0000c0` slate walls, flickering `#e0e000` torchlight pools, and hanging stalactites.
- **Arctic Glacier:** Crisp `#60e0e0` ice shelves, falling snow particles, and reflective ice-bridge shaders.
- **Professor Eyestrain's Camp:** Canvas expedition tent (`#804000` / `#e0e0e0`), radio antenna beacon, and animated celebration finale.

---

## 14. Exact `TERRACODE` `16×16` Tile Decoder & 4K Explorer Sheet (`EXP1RSC–EXP5RSC`) Anatomy

### 14.1 `TERRACODE` Raw Mode 9 `16×16` Tile & `EXP*RSC` Sprite Decoder
Every `16×16` tile in `TERRACODE` (`0x20000..0x3FFFF`) occupies `128` bytes (`16` rows × `8` bytes/row, 2 pixels per byte, low nibble = left pixel, high nibble = right pixel) using the exact `VDU 19` 16-colour palette (`0x007f4..0x00824`). Each `EXP1RSC`–`EXP5RSC` (`32,768` B) stores `64` sequential `32×32` frames (`512` bytes/frame):

```javascript
// Decode a single 32x32 frame from EXP1RSC..EXP5RSC using TERRACODE's VDU 19 palette
function decodeTerramexFrame(rawBytes, frameIdx, palRGBA) {
  const out = new Uint32Array(32 * 32);
  const base = frameIdx * 512;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const b = rawBytes[base + y * 16 + (x >> 1)];
      const nib = (x & 1) ? (b >> 4) : (b & 0x0F);
      out[y * 32 + x] = nib === 0 ? 0x00000000 : palRGBA[nib];
    }
  }
  return out;
}
```

### 14.2 Visual Anatomy of All 5 Explorers (`EXP1RSC`–`EXP5RSC`) for 4K Repaint
- **`EXP1RSC` (Lead Explorer — Khaki Safari & White Pith Helmet):** Bright `#e0e0e0` pith helmet with `#808080` chin-strap, `#e08080` warm face, `#e08000` / `#a06000` khaki field coat, `#804000` leather boots, and `c` (`#000000`) crisp `1 px` ink contour.
- **`EXP2RSC` (Mountaineer & Rope Specialist):** Cobalt-accented climbing harness (`#0000c0` / `#6060c0`), spiked crampon boots, and coiled rope pack across the shoulder.
- **`EXP3RSC` (Demolitions & Excavation Expert):** Amber-goggled helmet (`#e0e000`), reinforced leather apron, and glowing dynamite bandolier.
- **`EXP4RSC` (Cryo & Oasis Diver):** Cyan-tinted visor (`#60e0e0`), waterproofed olive poncho (`#008000` / `#20c040`), and dual breather tanks.
- **`EXP5RSC` (Professor Eyestrain & Relic Scholar):** White-haired lab coat (`#e0e0e0` / `#808080`), brass spectacles (`#e0e000`), and glowing Formula Note scroll.

### 14.3 Weapon `Lv.1–Lv.5` Progression & Boss Encounters
| Weapon / Gadget | Lv.1 Base | Lv.3 Mid-Tier | Lv.5 Master Tier |
| :--- | :--- | :--- | :--- |
| **VAC Pulse-Blaster** | Single air ring | Triple fan shock-rings | Supersonic piercing vortex |
| **Boomerang Machete** | 1 returning blade | Faster arc + vine-cut | Dual flaming blades |
| **Seismic Dynamite** | Single lobbed stick | Wide `48 px` blast | Cluster 3-stick shatter |
| **Solar Mirror Beam** | Narrow ray | Reflects off 3 mirrors | Wide prismatic laser |
| **Tesla Whip** | Short melee arc | Chains to 3 targets | Powers dead nodes remotely |
| **Cryo-Flask** | Freezes 1 hazard tile | `6 s` ice bridge | `12 s` wide frost wave |

**Multi-Phase Bosses:**
1. *Temple Sphinx Automaton:* Fires sweeping solar beams; requires bouncing a `Solar Mirror Beam` onto its forehead gem or lobbing `Seismic Dynamite` when its mouth opens.
2. *Volcanic Sandworm:* Bursts from desert dunes in 6 articulated segments; freeze its tail with `Cryo-Flask` to expose its glowing core.
3. *Rogue Asteroid Drone:* Guards Professor Eyestrain's camp with rotating shields and meteor-shower frenzy phases.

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

## 16. Terramex Room Hazard, Enemy AI & 48 kHz Audio Synthesis Reference

### 16.1 Wildlife, Trap & Rival Agent State Machines
- **Desert Scorpions & Jungle Spiders:** Patrol room floors between wall bounds (`vx = ±1.2 px/tick`), lunging forward when the Explorer enters `64 px` range; stunned for `4.0 s` by `VAC Pulse-Blaster` or sliced by `Boomerang Machete`.
- **Cave Bats & Oasis Piranhas:** Sine-wave aerial/aquatic patrols (`y = baseY + Math.sin(tick * 0.08) * 14`); illuminated in dark caverns by the **Hovering Lantern Orb** buddy.
- **Quicksand & Lava Pits:** Sink the Explorer slowly (`+0.35 px/tick` downward) unless jumping (`Space`), hovering with `VAC` over a Power Node, or freezing the surface with `Cryo-Flask`.
- **Falling Boulders & Rolling Stones:** Triggered by tripwires (`0x18000` room flags); crackable mid-air with `Seismic Dynamite` or dodged via `Phase Boost` dash.

### 16.2 Procedural 48 kHz Desert Synth & Foley Generator
```javascript
function playTerramexFoley(kind) {
  if (!sfxEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;
  if (kind === 'vac' && canPlay('vac', 90)) {
    const len = Math.floor((audioCtx.sampleRate || 48000) * 0.12);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate || 48000);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = audioCtx.createBufferSource(); s.buffer = buf;
    const f = audioCtx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.8;
    const g = audioCtx.createGain(); g.gain.value = 0.22;
    s.connect(f); f.connect(g); g.connect(sfxGain); s.start(now);
  } else if (kind === 'swap' && canPlay('swap', 80)) {
    const o = audioCtx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(580, now);
    o.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    const g = audioCtx.createGain(); g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(g); g.connect(sfxGain); o.start(now); o.stop(now + 0.1);
  }
}
```

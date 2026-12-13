# TwinWorld (1991) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Ubi Soft / Cygnus Software (Acorn Archimedes / RISC OS Port)  
**Engine Archetype:** C — Dual-World 2D Tile-Based Action Platformer (`320 × 200` split-screen Mode 13 / 16-colour paletted banks)  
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

## 2. Exact Binary Layout, Compression & Memory Architecture

### 2.1 Reconstructed File Tree (`!TwinWorld/`, 106 Files, 0 Errors)
- **`!Run` / `!Boot`**: Obey scripts configuring `WimpSlot`, loading `!Sprites` (`&FF9`), and launching `!RunImage` (`&FF8`, `109,544` bytes loaded at `&00008000`).
- **`Screens/`**: `TitlePage`, `Amulet`, `Dead`, `End`, `Panel` (compressed `25,664`-byte and `6,464`-byte Mode 13/16-colour screen dumps).
- **`Sets/`**: `SetA` through `SetI` (9 world tilesets, `30,784` bytes each unpacked: `64` B VIDC palette + `30,720` B tile pixel data).
- **`Sprites/`**: `YoungMan`, `OldMan`, `Monsters`, `CharSet`, `End`, `Panel` (all BPE-compressed sprite banks).
- **`Maps/` & `Levels/`**: `TMapA–W` (Top World maps, `15,360` B unpacked; omitted on bonus levels `E, J, O, T`), `BMapA–W` (Bottom World maps, `15,360` B), `LevelA–W` (level headers, spawn coords, enemy/portal tables).
- **`Tunes/` & `Effects`**: `Tune0–Tune6` (custom 4-channel tracked modules) and `Effects` (7 raw 8-bit Acorn log PCM SFX).

### 2.2 Recursive 256-Entry Byte-Pair Encoding (BPE) Decompressor (`&09380`)
Every `Screens/`, `Sets/`, `Sprites/`, and `Maps/` asset begins with a 1-byte header flag (`0x00` = uncompressed, `0x02` = BPE-compressed). The BPE stream stores a 256-entry pair table:
1. Maintain `left[0..255] = [0..255]` and `right[0..255] = [0..255]`.
2. Read `count = byte`. If `count > 127`, skip `count - 127` literal entries (where `left[c] == c`). Otherwise read `count + 1` pairs: `l = nextByte()`; if `l != c`, `r = nextByte()`, `left[c] = l`, `right[c] = r`.
3. Read 16-bit little-endian `blockLen` and expand tokens using an explicit stack: push token `b`; while stack non-empty, pop `x`; if `left[x] == x` emit `x`, else push `right[x]` then `left[x]`.

---

## 3. Ultra-Fine-Detail Sprite, Tile & Screen Regeneration

### 3.1 Exact 16-Colour Palettes (`SetA–SetI` & `Screens/`)
Each `Sets/SetX` begins with **64 bytes** (`16 × 32-bit` VIDC words). The bottom HUD (`Screens/Panel` + `Sprites/Panel`) uses `!RunImage` `&08630..&08670`, while playfield sprites (`YoungMan`, `OldMan`, `Monsters`, `CharSet`) dynamically adopt the active world's `SetA–SetI` palette on world switch (`W` or falling through).

| Index | `SetA` (Top) | `SetB` (Bottom) | `SetF` (Ice/Cavern) | `Panel` (`&08630`) | `TitlePage` |
| :---: | :---: | :---: | :---: | :---: | :---: |
| `0` | `#000000` (Transp) | `#000000` | `#000000` | `#000000` | `#000000` |
| `1` | `#ee7733` (Orange) | `#ee8822` | `#888866` | `#330000` | `#000066` |
| `2` | `#994411` (Rust) | `#aa4400` | `#446666` | `#eeccaa` | `#008800` |
| `3` | `#553311` (Brown) | `#664400` | `#444444` | `#cc9988` | `#00aa88` |
| `4` | `#004400` (Dk Grn) | `#004400` | `#004422` | `#886655` | `#880000` |
| `5` | `#008822` (Mid Grn) | `#226600` | `#226622` | `#ffeedd` | `#666644` |
| `6` | `#00cc22` (Bt Grn) | `#888800` | `#668800` | `#ff4400` | `#994400` |
| `7` | `#aa6600` (Ochre) | `#aa6600` | `#666600` | `#0066dd` | `#55bb66` |
| `8` | `#886622` (Tan) | `#664400` | `#224444` | `#774400` | `#005500` |
| `9` | `#664422` (Bark) | `#886600` | `#001133` | `#bb6600` | `#0033aa` |
| `10` | `#aa8822` (Sand) | `#442200` | `#222222` | `#ff9900` | `#00cc00` |
| `11` | `#442222` (Umber) | `#222200` | `#000022` | `#bb0000` | `#00eeff` |
| `12` | `#880000` (Crimson) | `#aa8822` | `#668888` | `#006600` | `#ff0000` |
| `13` | `#cceecc` (Mint) | `#cceeee` | `#cceeaa` | `#000099` | `#aaaa77` |
| `14` | `#ffcc00` (Gold) | `#eecc00` | `#88aa88` | `#88ff44` | `#ffff00` |
| `15` | `#ee0000` (Red) | `#cc0000` | `#882200` | `#ff8888` | `#ffffee` |

### 3.2 Tile Atlas (`Sets/SetA–SetI`) & 3-Layer Map Structure
- **Tile Dimensions:** Each `Set` contains **`384` tiles** of **`16 × 10` pixels** (`80` bytes/tile at 4 bpp, packed `24 × 16` in a `384 × 160` sheet). Tile `0` is empty/transparent.
- **Map Buffer (`15,360` bytes):** `160` columns × `16` rows (`2,560 × 160` px) × `3` layers stored **column-major**:
  `offset = layer * 0x1400 + (col * 16 + row) * 2` (`b0` = flags + bit 8 of tile ID, `b1` = low 8 bits of tile ID; `tid = ((b0 & 1) << 8) | b1`).
- **3-Layer Collision Rules (`&0C8C4`, `&0D95C`):**
  - **Layer 0 (`front`):** `0x80` = One-way floor solid (catches feet when `vy >= 0`, **passable from below** when jumping up); `0x40` = Door/Portal; `0x20` = Climbable ladder/vine; `0x10` = Pickup (`0x17B` Key, `0x17C` Amulet, `0x17D–0x17F` Bubble Potions).
  - **Layer 1 (`mid`):** `0x80` = Solid horizontal wall; `0x40` = Hazard; `0x20` = Secondary pickup.
  - **Layer 2 (`back`):** `0x80` = Solid wall; `0x10` = Solid ceiling (stops upward jump `vy < 0`); `0x40` = Locked door flag (requires 1 key, clears 3×3 door tiles on unlock).

### 3.3 `Sprites/YoungMan` & `Sprites/OldMan` — Exact Frame Map & Pixel Grid
Both character sheets contain **68 frames** (`YoungMan` idle/run `23×29`, `OldMan` `23×32` / `28×32`). **Verified pixel-by-pixel orientation:**
- **`0..11`**: Walk / Idle **facing RIGHT** (`12`-frame stride cycle; `0` = standing idle).
- **`12..23`**: Walk / Idle **facing LEFT** (`12`-frame stride cycle; `12` = standing idle).
- **`24..26`**: Jump **facing RIGHT** (`24` = launch/apex).
- **`27..29`**: Jump **facing LEFT** (`27` = launch/apex).
- **`30..31`**: Climb ladder/vine (`2`-frame alternating arms/legs).
- **`32..34`**: Fire bubble **facing RIGHT** (`32` = standing fire, `33` = crouch fire).
- **`35..39`**: Fire bubble **facing LEFT** (`35` = standing fire, `37` = crouch fire).
- **`59`**: Crouch **facing RIGHT** (`25×25`). **`60`**: Crouch **facing LEFT** (`27×21`).

**Exact `YoungMan[0]` (`23 × 29` px, Facing RIGHT) Pixel Grid** (`0`=`#553311` hair/boots, `1`=`#aa6600` hair highlight, `2`=`#ee7733` skin/face, `3`=`#994411` shade, `4`=`#008822` tunic, `5`=`#00cc22` tunic highlight, `6`=`#004400` tunic outline/belt, `.`=transparent):
```text
 0: .............000000.00.
 1: ...........000000000000
 2: ..........0000000011.00
 3: ..........00000111223..
 4: .........011111222332..
 5: .........000303223442..
 6: .........00323023546233
 7: .........00222222366323
 8: .........0000222222323.
 9: .........000322233323..
10: ..........00322330223..
11: ..........0003222200...
12: ...........000322323...
13: ............0002220....
14: ..............66666....
15: .............6646446...
16: .............64446446..
17: ............666466646..
18: ............6466644446.
19: ............6466364246.
20: ............6443322226.
21: .............000332236.
22: .............64444000..
23: .............6664666...
24: ............6633666.0..
25: .............32..33000.
26: .............330000000.
27: ............030000000..
28: ............000000.....
```

### 3.4 `Sprites/Monsters` (306 Frames) & `Sprites/Panel` (36 Frames)
- **Monsters Sheet (`752 × 860`):** `1..28` = Ground patrol walkers (`26×30`); `29..46` = Flying bats/drakes (`27×14`); `47..149` = Heavy crawlers & bosses (`28×18`+); `230..232` = Green bouncing bubble (`9×9`); `233..235` = Blue bouncing bubble (`9×9`); `236..238` = Red gravity bubble (`9×9`); `256..259` = Merchant Genie (`28×31`); `295..304` = Score popup digits `0–9` (`4×6`).
- **Status Panel (`Screens/Panel` `320×40` at `y=160` + `Sprites/Panel`):**
  - **Score (`6` digits):** `Panel[0..9]` (`12×9`) at `x = [32, 44, 56, 68, 80, 92]`, `y = 172`.
  - **3 Item Boxes:** `Panel[35]` (`10×13` empty slot) or `Panel[18..21]` (`10×10` Key/Scroll/Gem) at `x = [119, 130, 141]`, `y = 180`, with `Panel[24]` (`2×1` quantity pips) at `y = 178`.
  - **Sacred Amulet:** `Panel[22]` (lit) / `Panel[23]` (dim, `7×7`) at `(160, 175)`.
  - **Bubble Selector & Count:** Stars `Panel[29..31]` (dim) / `Panel[32..34]` (active, `9×9`) at `x = [173, 184, 195]`, `y = 167`; 2-digit count at `x = 176, 188`, `y = 182`.
  - **Clock & Lives Bar:** `Panel[10..17]` (`7×7`) at `(229, 171)`; `10` pips (`2×3`) at `x = 288`, `y = 192 - i` (`Panel[26]` brown lower 7, `Panel[27]` cyan upper 3, `Panel[28]` empty).

### 3.5 High-Resolution (4K) Sprite & Environment Regeneration Rules
To remaster TwinWorld into **smooth, sleek 4K HD** (`3840×2160` / `3×–4×` sprite baking):
1. **Anatomical HD Repainting:** Trace `YoungMan[0..67]` and `OldMan[0..67]` silhouettes onto offscreen `92×116` (`4×`) canvases with smooth Bézier cloth folds on the emerald tunic (`#00cc22` -> `#34d399` rim light), soft subsurface skin shading (`#ee7733` -> `#fed7aa`), flowing animated hair strands, and crisp `1.5 px` dark-emerald ink outlines (`#022c22`) plus a dedicated **white hit-flash silhouette**.
2. **Bevelled 2.5D Tilesets:** Upgrade each `16×10` tile in `SetA–SetI` to `64×40` (`4×`) with bevelled stone edges, moss overhangs, subtle normal-lit depth cracks, and animated water/lava shaders on hazard tiles (`0x40`).
3. **Dual-World Atmosphere:** Render **Top World (`TMap`)** with crisp daylight parallax clouds, sunbeams, and drifting pollen; render **Bottom World (`BMap`)** with volumetric cavern mist, glowing bioluminescent crystals, and dynamic torchlight radial blooms around Ulopa and energy bubbles.

---

## 4. Audio, Music & 48 kHz Studio Mastering

### 4.1 Original `Tune0–Tune6` & `Effects` Specification
- **Tracker Header (`Tunes/Tune0..6`):** `15` instrument records at `0x000..0x12B` (`20` bytes each: `off, len, vol, lstart, llen`), `order_cnt` at `0x12C`, `orders[]` at **`0x130`**, `64`-row × `4`-channel pattern data at `0x1B0`. One-shot instruments have `llen == 1`.
- **Pitch & Timing:** `Sound_Configure` at **20,833 Hz** (`48 µs` sample period), `6` VSync ticks per row at 50 Hz. Exact 38-entry 16.16 phase-increment table at `&097A0` (`[1]=0x2847` to `[37]=0x1423F`).
- **SFX (`Effects`):** 7 Acorn 8-bit log PCM cues (Fire, Jump/Enemy Pop, Pickup/World Switch, Hurt, Empty/Locked) with VIDC byte volume attenuation (`SUBS R0, R0, R6`) before logarithmic expansion.

### 4.2 Modern 48 kHz Studio Audio Remastering
- **Playback Engine:** Render `Tune0–Tune6` at **48,000 Hz** using cubic/Hermite sample interpolation and a gentle `12 kHz` low-pass shelf to eliminate aliasing, layered with a subtle stereo **warm analog chorus** and **convolution hall reverb** (`18%` wet) for the Bottom World.
- **Dynamic World Crossfade:** Switching Top ↔ Bottom World smoothly sweeps a resonant low-pass filter (`18 kHz` -> `1.4 kHz` -> `18 kHz` over `180 ms`) paired with a stereo phase-shift chime.
- **Tactile Foley & Haptics:** Layer bubble pops with pitched sine-chirps + crisp air bursts (`canPlay('pop', 45)`), stereo-pan enemy hits by screen X (`pan = (sx - 160) / 160`), and trigger `navigator.vibrate(25)` on damage or door unlocks.

---

## 5. Modernisation Blueprint: Weapons, Upgrades, Buddies & Gameplay

### 5.1 Upgradable Weapons Arsenal (8 Distinct Bubble & Arcane Weapons)
Keep the classic Red/Green/Blue bubbles (`Z` to cycle) and expand them into **8 distinct, levellable (`Lv.1–Lv.5`) weapons** plus **4 hull/tunic evolution tiers (MK-I to MK-IV)**:
1. **Crimson Flare Bubble (Default):** Arcing gravity orb; `Lv.3` splits into 3 ember droplets on impact; `Lv.5` leaves burning napalm pools.
2. **Emerald Ricochet Orb:** Wall-bouncing energy sphere (`BMap`/`TMap` bank-shots); `Lv.3` gains homing bounce assist; `Lv.5` pierces up to 3 enemies.
3. **Cobalt Frost-Bolt:** High-velocity horizontal laser-bubble; `Lv.3` freezes enemies into pushable ice blocks for `3.0 s`.
4. **Voltaic Chain-Arc:** Fires a crackling Tesla tether that arcs between up to `2–6` nearby monsters.
5. **Twin-World Phase Lance:** Pierces **both** Top and Bottom worlds simultaneously, hitting enemies on the parallel plane!
6. **Seismic Mortar Flask:** High-arc over-obstacle lobbed potion that detonates on impact with radial shockwave + shrapnel.
7. **Vortex Singularity Orb:** Pulls nearby monsters and pickups into a swirling gravity well before imploding.
8. **Solar Nova (Smart/Charge):** Screen-clearing golden shockwave triggered by holding Fire or pressing `B`.

### 5.2 Power-Ups, Modifiers & Support Buddies
- **9 Power-Up Pickups:** `Salvo +1`, `Drill-Pierce`, `Cluster Split`, `Phase Dash` (invulnerable horizontal burst), `Aegis Over-Armour`, `Titan Growth` (giant stomp mode), `Rainbow Invincibility` (`8 s`), `Merchant Discount`, `Twin-World Magnet`.
- **3 Active Support Buddies:**
  1. **Orbiting Familiar Wisp:** Tethered glowing orb that orbits Ulopa and fires miniature `360°` bolts at the nearest monster.
  2. **Clockwork Pip-Seeker:** Autonomous mini-golem that trots along platforms, collects distant keys/gems/potions, and harries ground patrols.
  3. **Merchant Genie Escort (`M`):** Summonable hovering turret ally (`20 s` duration) that hovers behind Ulopa's shoulder and lays down rapid cover fire.
- **Bosses & Interactive Puzzles:** Multi-phase World Guardians every 4 levels (e.g., *Armoured Wyrm* with destructible segments, *Twin-Plane Lich* requiring `W` world-swaps to expose its core), co-op/latch pressure plates opening shortcut gates, and rotatable mirror beams.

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

## 7. Complete 23-Level Progression & Biome Matrix (`LevelA`–`LevelW`)

Each level file (`Levels/LevelA`–`LevelW`) encodes the Top World (`TMap`) and Bottom World (`BMap`) tileset indices, background music track (`Tune0–6`), countdown timer, player spawn `(sx, sy)`, portal teleport table, and enemy spawn records `[world, x, y, baseSpr, pts]`. Bonus stages (`E`, `J`, `O`, `T`) omit `TMap` and play exclusively in `BMap`.

| Level | Top Set | Bottom Set | Tune | Portal / Biome Theme | Key Hazard & Puzzle Focus |
| :---: | :---: | :---: | :---: | :--- | :--- |
| **A** | `SetA` | `SetB` | `Tune1` | Forest Canopy / Earth Cavern | Tutorial keys, 1-way platforms, basic patrols |
| **B** | `SetA` | `SetC` | `Tune2` | Woodland / Stone Crypt | Vertical vine climbs & locked gate shortcuts |
| **C** | `SetC` | `SetD` | `Tune3` | Ancient Ruins / Deep Vault | Flying drake waves & hazard pits |
| **D** | `SetD` | `SetE` | `Tune4` | Amber Temple / Catacombs | Multi-door key routing & merchant restocks |
| **E** | *(none)* | `SetF` | `Tune5` | **Bonus Stage I (Ice Cavern)** | Pure `BMap` gem rush & timed bubble targets |
| **F–I** | `SetE–G` | `SetF–H` | `Tune1–4` | Crystal / Lava / Ruin Biomes | Cross-world portal chaining & armoured crawlers |
| **J** | *(none)* | `SetI` | `Tune6` | **Bonus Stage II (Obsidian)** | High-speed platforming & secret potion caches |
| **K–N** | `SetA–G` | `SetB–I` | `Tune2–5` | Twin-Plane Citadel | Heavy multi-hit guardians (`hp = 5`) & spike corridors |
| **O** | *(none)* | `SetF` | `Tune5` | **Bonus Stage III (Frost)** | Slippery ice ledges & vertical bubble-bounce shafts |
| **P–S** | `SetC–H` | `SetD–I` | `Tune1–4` | Shadow Keep / Magma Core | Synchronised dual-world switches & tight timers |
| **T** | *(none)* | `SetI` | `Tune6` | **Bonus Stage IV (Gauntlet)** | Rapid enemy spawners & triple-gem chains |
| **U–W** | `SetG–I` | `SetH–I` | `Tune3–6` | **Final Sanctum & Boss** | Sacred Amulet finale (`Screens/End` + `Sprites/End`) |

---

## 8. Detailed 4K Sprite Regeneration Cookbook (`YoungMan`, `OldMan` & `Monsters`)

When regenerating sprites at **4K (`3840 × 2160` target canvas, `4×` native `92 × 116` px offscreen sprite baking)**, preserve exact original hitboxes (`22 × 28` px logical player box) while painting smooth anti-aliased multi-layer vector/pixel-hybrid art:

### 8.1 Player Character (`YoungMan` & `OldMan`) 5-Pass HD Render Pipeline
1. **Pass 1 — Silhouette & Ink Contour:** Scale the `23×29` (or `23×32` `OldMan`) mask `4×` using Lanczos/Catmull-Rom edge smoothing, then stroke a crisp `1.5 px` dark-umbrian (`#1a0f0a` in Top World, `#021810` in Bottom World) contour so Ulopa pops against busy `SetA–I` tile backgrounds.
2. **Pass 2 — Tunic & Cloak Shading:** Fill the emerald tunic (`YoungMan` indices `4, 5, 6`) or sage/crimson robes (`OldMan`) with a directional top-left key-light gradient (`#34d399` -> `#059669` -> `#064e3b`), adding subtle cloth crease lines along the waist belt and shoulder seams.
3. **Pass 3 — Facial Anatomy & Hair Dynamics:** Render warm subsurface skin tones (`#fed7aa` highlight -> `#ea580c` cheek shadow), expressive 2-pixel bright eyes (`#ffffff` + `#0f172a` iris) that track facing direction, and dynamic 2-frame trailing hair tips (`YoungMan`) or flowing beard (`OldMan`) offset by `vy * 0.15`.
4. **Pass 4 — Rim Lighting & World Tint:** Apply a `1.5 px` additive cyan/gold rim highlight on the leading edge (`#38bdf8` in `SetF` ice, `#fbbf24` in `SetA` forest) and bake a separate **pure-white `#ffffff` hit-flash frame** for `invuln` and boss impact feedback.
5. **Pass 5 — Ground Contact Shadow:** Draw a soft elliptical shadow (`rgba(0,0,0,0.42)`) at `(p.x + 11, p.y)` that shrinks smoothly as Ulopa's height above the nearest `Layer 0` floor increases.

### 8.2 `Monsters` (306 Frames) & Projectile HD Regeneration
- **Ground Patrols (`1..28`):** Paint segmented chitinous armour plates, glowing crimson/amber eyes, and animated 4-frame leg strides with `1 px` specular rim highlights.
- **Aerial Drakes & Bats (`29..46`):** Add translucent wing membranes with subsurface vein glow and trailing motion-blur wingtip arcs.
- **Energy Bubbles (`230..238`):** Replace flat `9×9` circles with refractive glass spheres: radial inner glow (`#ef4444` Red, `#22c55e` Green, `#38bdf8` Blue), specular crescent highlight at `(-2, -2)`, and additive trailing spark particles.
- **Merchant Genie (`256..259`):** Surround the `28×31` floating genie with swirling golden dust motes, translucent purple/gold smoke tail, and a soft radial lantern bloom.

### 8.3 `YoungMan[12]` (`23 × 29`, Facing LEFT) & `OldMan[0]` (`23 × 32`) Verification
In `YoungMan[12]` (`0x00..0x0B` = Right, `0x0C..0x17` = Left), the face (`2`), hair (`0, 1`), and tunic (`4, 5, 6`) mirror horizontally so the nose, eyes, and leading foot point toward `-X`. Never apply `ctx.scale(-1, 1)` to `12..23` or `27..29` (which already face left), or Ulopa will walk backwards! Similarly, `OldMan[0..11]` face right and `OldMan[12..23]` face left; `59` crouches right and `60` crouches left.

---

## 9. 48 kHz Studio Audio Synthesis & Stem Mastering Recipes

To achieve smooth, sleek, studio-grade audio alongside the original `Tune0–6` tracker playback:
1. **Tracker Mastering Chain:** Decode `Tune0–6` at **48,000 Hz** using 4-point Hermite interpolation on the `&097A0` pitch table. Route through a 3-band EQ (`+2.5 dB` low-shelf at `90 Hz`, `-1.5 dB` mud cut at `320 Hz`, `+1.8 dB` air shelf at `9.5 kHz`) into a stereo `DynamicsCompressorNode` (`threshold: -14 dB`, `knee: 6 dB`, `ratio: 3.5:1`, `attack: 0.004 s`, `release: 0.16 s`).
2. **Modern Foley Recipes (Zero External Files):**
   - **Bubble Fire:** Sine sweep `680 Hz -> 240 Hz` over `75 ms` + band-passed white noise (`2.4 kHz`, `Q=3.0`, `35 ms`) for crisp air-pop transient (`canPlay('fire', 45)`).
   - **Bubble Bounce:** Resonant triangle ping `420 Hz -> 560 Hz` (`30 ms`) with velocity-scaled gain.
   - **Key / Gem Pickup:** Dual-oscillator arpeggio (`C6 -> E6 -> G6`, `45 ms` steps, triangle + sine shimmer) routed through a `140 ms` stereo delay tap.
   - **Door Unlock:** Low mechanical thud (`110 Hz -> 45 Hz`, `90 ms`) + bright metallic latch click (`3.2 kHz` high-pass noise, `25 ms`).
   - **World Shift (`W`):** Stereo bi-quad filter sweep (`16 kHz -> 900 Hz -> 16 kHz` over `220 ms`) paired with a harmonic fifth chord shimmer.

---

## 10. Chaos Events, Puzzles & Shared-Tablet 2P Co-op Design

- **2P Shared-Screen Co-op (`P1 Cyan` + `P2 Rose`):** Both players share the active world (with a tether compass arrow pointing to the partner if off-screen, or a quick-warp `W` sync button). Co-op pressure plates require either both players or one player + a placed **Clockwork Pip-Seeker** buddy so solo play remains 100% completable.
- **Periodic Chaos / Frenzy Events:** Every `90 s` or on collecting a Golden Idol, trigger a **10-Second Twin-Plane Surge** where `SetA–I` gems rain from the sky and all bubble weapons temporarily upgrade by `+1` tier with Rainbow invincibility aura.
- **Interactive Screen Effects:** Mud/slime hazards splat translucent grime onto the edge of the viewport that players can either wait `3 s` to fade or **rub-to-wipe** cleanly off the tablet glass!
- **Arena Scale & Camera Rules:** Support `CLASSIC (160×16)` and `EXPANDED (256×20)` dungeon presets with smooth `lerp` camera tracking, generous `64 px` edge lookahead in the player's facing direction, and dynamic zoom-out in 2P co-op so both players stay framed cleanly inside the `320×160` playfield above the `40 px` HUD panel.

---

## 11. Exact `Monsters`, `CharSet` & `End` Sprite Index Reference

| Sheet | Dimensions | Count | Key Indices & Pixel Dimensions |
| :--- | :---: | :---: | :--- |
| `YoungMan` | `448 × 225` | `68` | `0..11` Right (`23×29`), `12..23` Left (`23×29`), `24..26` Jump R (`26×28`), `27..29` Jump L (`24×28`), `30..31` Climb (`23×30`), `32..34` Fire R (`24×29`), `35..39` Fire L (`24×28`), `59` Crouch R (`25×25`), `60` Crouch L (`27×21`) |
| `OldMan` | `464 × 225` | `68` | Same state mapping as `YoungMan`, `23×32` / `28×32` robed wizard frames |
| `Monsters` | `752 × 860` | `306` | `1..28` Ground walkers (`26×30`), `29..46` Flyers (`27×14`), `47..149` Crawlers/Bosses (`28×18`), `230..232` Green bubble (`9×9`), `233..235` Blue bubble (`9×9`), `236..238` Red bubble (`9×9`), `256..259` Merchant (`28×31`), `295..304` Score digits `0–9` (`4×6`) |
| `CharSet` | `640 × 81` | `45` | `0..9` Digits `'0'..'9'` (`10×15`–`12×15`), `10..35` Letters `'A'..'Z'` (`8×15`–`12×15`), `13 px` advance |
| `End` | `708 × 75` | `2` | `0` (`59×59`), `1` (`59×75`) Finale emblem (`Screens/End` palette) |
| `Panel` | `192 × 39` | `36` | `0..9` HUD digits (`12×9`), `10..17` Clock (`7×7`), `18..21` Items (`10×10`), `22..23` Amulet (`7×7`), `24..25` Qty pips (`2×1`), `26..28` Life pips (`2×3`), `29..34` Bubble stars (`9×9`), `35` Empty slot (`10×13`) |

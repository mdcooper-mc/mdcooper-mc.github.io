# SWIV (1992) — Ultra-Dense Recreation & 4K Modernisation Specification

**Publisher / Developer:** Krisalis Software / The Sales Curve (Nigel Little, Andrew Barnabas)  
**Engine Archetype:** B — 2D Vertically Scrolling Shoot-'Em-Up (`320 × 256` Mode 9, 16-colour paletted sprites & tiles)  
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

## 2. Exact Binary Layout, Backwards LZ77 & Memory Architecture

### 2.1 Reconstructed File Tree (`!Swiv/`, 50 Files, 0 Errors)
- **`!Run`**: Loads `MemMod` (`TequeMemory 1.00`), `MUSMOD2` (`MusicModule2 1.02`, SWI `&41C40`), allocates `WimpSlot 464K`, loads `LOADER` at `&70000`, and executes `Go 70000`.
- **`LOADER` (`1,976` B @ `&70000`)**: Contains the backwards LZ77 bitstream decompressor at **`&7061C`**, which unpacks `paccode` (`42,344` -> `113,396` B) to `&08000` and jumps to `B &08000`.
- **`paccode` (`113,396` B @ `&08000`)**: Main game engine (`file_offset = addr - 0x8000`). Contains strings (`0x1310c` credits, `0x13404` attract text), `MUSHROOM` cheat table (`0x11d01..0x11f6f`), and Mode 9 VIDC palettes.
- **`pactune` (`135,166` B unpacked)** & **`pacfx` (`105,256` B unpacked)**: 4-channel ProTracker `M.K.` soundtrack (`"swiv-title"`) and sound effects bank.
- **`FILES1/` (27 files)** & **`FILES2/` (10 files)**: All crunched with the identical `LOADER` backwards LZ77 format (`csum == 0x00000000`):
  - **Screens (`40,960` B Mode 9):** `FILES2/cover`, `FILES2/faces`, `FILES2/keyboard`.
  - **Sprite & Tile Banks:** `jeepheli` (`44` sprites), `bullet` (`57`), `homing` (`16`), `expl1` (`14`), `expl2` (`7`), `medtank` (`20`), `rotobase` (`13`), `bird` (`4`), `goose` (`21`), `foddera` (`7`), `flame` (`15`), `mine` (`13`), `camogun` (`4`), `control` (`5`), `plop` (`3`), `pyramid` (`9`), `train` (`3`), `usand` (`10`), `uhouses` (`16`), `uwall` (`6`), `udeadtre` (`4`), `uditch` (`2`), `ugrid` (`31`), `urailway` (`6`), `urunway` (`7`), `ustop` (`4`), `mill` (`1`), `popup` (`9`), `proxmine` (`16`), `token` (`6`), `truck` (`4`), `yellow` (`5`).

### 2.2 Exact `LOADER` Backwards LZ77 Algorithm (`&7061C`)
1. Read from end of compressed buffer backwards: `out_end`, `csum`, initial 32-bit `w` (`csum ^= w`).
2. `next_word()` reads 4 bytes backwards, XORs into `csum`, and sets bit 31 (`w |= 0x80000000`) as a sentinel. `next_bit()` shifts `w` right by 1; if `w == 0`, calls `next_word()` and shifts bit 0.
3. Decompress backwards from `pos = out_end` down to `0`:
   - Flag `0` + `0`: literal run of `get_bits(2) + 1` bytes (`8`-bit each).
   - Flag `0` + `1`: 2-byte match at `get_bits(8)` offset.
   - Flag `1` + `b = get_bits(1)`: if `b < 2`, copy `b + 3` bytes at `get_bits(8 + b)` offset; if `b == 2`, copy `get_bits(7) + 1` bytes at `get_bits(11)` offset; if `b == 3`, literal run of `get_bits(7) + 9` bytes.

---

## 3. Ultra-Fine-Detail Sprite, Tile & Screen Regeneration

### 3.1 Exact Mode 9 Palettes (`paccode`, `file_offset = addr - 0x8000`)
- **`cover` / `faces` / `keyboard` (`0x13dbc`, `0x0BGR`):**
  `['#000000', '#221155', '#222222', '#444444', '#555555', '#333333', '#222222', '#111111', '#eeeeee', '#dddddd', '#cccccc', '#bbbbbb', '#aaaaaa', '#223344', '#113333', '#ffffff']`
- **In-Game Desert Biome (`0x13d7c`, `0x0RGB`):**
  `['#000000', '#ddcc77', '#ccaa33', '#aa8833', '#997722', '#775522', '#664411', '#443311', '#ccccee', '#eeeeff', '#bb9933', '#000000', '#000000', '#000000', '#000000', '#000000']`
- **In-Game Town / Industrial Biome (`0x13d9c`, `0x0RGB`):**
  `['#000000', '#553333', '#666666', '#888888', '#999999', '#777777', '#555555', '#333333', '#444422', '#554433', '#445533', '#555533', '#555544', '#998866', '#777755', '#cccccc']`
- **Player & Enemy Sprites (`0x13de8`, `0x0RGB`):**
  `['#000000', '#886666', '#aa8888', '#ccaaaa', '#000000', '#ccaa00', '#eecc00', '#eeee00', '#000000', '#44aa44', '#66cc66', '#88ee88', '#eeccaa', '#ccaa88', '#aa8866', '#ffffff']`

### 3.2 Sprite Bank Binary Header & Valid Frame Ranges
Every `FILES1/` and `FILES2/` sprite bank begins with `uint32 count`, followed by `count` records of:
`uint32 payload_size`, `8-byte header [w, h, ox, oy, transp_idx, b5, b6, b7]`, and `((w + 1) // 2) * h` bytes of 4 bpp Mode 9 pixels (draw at `(x - ox, y - oy)`).

**Critical Frame Validation (Avoids Alignment Slivers):**
- **`jeepheli` (`44` frames):**
  - **P1 Helicopter:** `0` = level (`17×32`, `ox=8, oy=12`); `5` = bank left (`23×36`); `6` = bank right (`24×35`). **Rotor overlay:** alternate strictly between **`7`** (`32×24`) and **`9`** (`32×24`) — **never** use `8` or `10` (`2×7` / `2×4` alignment slivers).
  - **P2 Jeep:** `22` = upright (`32×32`, `ox=17, oy=17`); `21` = turn left (`27×23`); `23` = turn right (`23×27`).
- **`medtank` (`20` frames):** Draw hull **`0`** (`32×25`) + rotating turret **`6..19`** (`31×17` to `32×17`) — skip slivers `1, 4`.
- **`rotobase` (`13` frames):** `4..12` (`32×32` rotating turret base).
- **`bird` (`4` frames):** `0..3` (`25×31` to `31×31` wing-flap cycle).
- **`goose` (`21` frames):** `6..11` (`32×32` to `14×32` bomber flight).
- **`expl1` (`14` frames):** Valid blast frames **`[2, 3, 4, 5, 8, 9, 10, 12]`** (`16×16` -> `32×39`; skip slivers `1, 11, 13`).
- **`usand` (`10` frames):** `0` = `32×32` seamless desert sand tile (`ox=16, oy=16`).

### 3.3 `jeepheli[0]` (`17 × 32`, Helicopter Hull) Pixel Grid
(`transp=14`, `#886666`=`1`, `#aa8888`=`2`, `#ccaaaa`=`3`, `#ccaa00`=`5`, `#eecc00`=`6`, `#eeee00`=`7`, `#44aa44`=`9`, `#66cc66`=`a`, `#88ee88`=`b`, `#ffffff`=`f`):
```text
 0: ......11111......
 2: ..2..1111111..2..
 4: ..2.111111111.2..
 6: ..1111111111111..
 8: 2.1111111111111.2
10: 2.1111111111111.2
12: 11111111111111111
14: 11111111111111111
16: ..111.11111.111..
18: ..1...11111...1..
20: ..1...11111...1..
22: ..1....111....1..
24: .......111.......
26: .......111.......
28: ......11111......
30: ....1111111......
```

### 3.4 High-Resolution (4K) Sprite & Biome Regeneration Rules
1. **Sleek Metallic Aircraft & Armour (`3×–4×`):** Remaster the P1 Helicopter (`#00f0ff` Electric Cyan canopy & rotor tips) and P2 Jeep (`#ff2e93` Hot Rose roll-cage & twin-barrelled turret) with brushed titanium bevels, semi-transparent motion-blurred rotor discs (`60%` radial alpha), dynamic ground contact shadows offset `(+18, +22)` for air units, and glowing exhaust thrusters.
2. **Textured 5-Biome Parallax Terrain:** Upgrade `usand`, `uwall`, `uhouses`, `udeadtre`, `urailway`, `urunway`, and `ugrid` into layered 4K scrolling stages (Desert -> Grasslands -> River/Coast -> Arctic Ice -> Sci-Fi Fortress) with persistent scorch decals, blast craters, and animated water reflections.

---

## 4. Audio, Music & 48 kHz Studio Mastering

### 4.1 Original `pactune` (`M.K.`) & `pacfx` Specification
- **`pactune` (`135,166` B):** Standard 4-channel Amiga/Archimedes ProTracker `M.K.` module titled **`"swiv-title"`** by **Andrew Barnabas** (`alias nightshade/xtc`), featuring 31 sample slots, 4-byte pattern notes `(sample_hi|period, sample_lo|effect, param)`, and `Sound_Stereo` channel panning (`-127` / `+127`).
- **`pacfx` (`105,256` B):** Acorn 8-bit logarithmic PCM bank for vulcan cannon, laser, missile launch, token pickup, and layered explosions.

### 4.2 Modern 48 kHz Studio Audio Remastering
- **Orchestral Synthwave Remaster:** Render `swiv-title` at **48,000 Hz** with stereo-widened lead synths, punchy sidechained sub-bass, and crisp gated snare transients; decouple music tempo from pause/slow-mo.
- **Combat Foley & Rate-Limiting:** Gate rapid vulcan fire (`canPlay('shot', 55)`), chain explosions (`canPlay('expl', 75)`), and token chimes (`canPlay('token', 60)`). Pan shots and blasts by horizontal screen position (`StereoPannerNode`) and trigger `navigator.vibrate(35)` on hull impacts.

---

## 5. Modernisation Blueprint: Weapons, Upgrades, Buddies & Gameplay

### 5.1 Upgradable Weapons Arsenal (8 Distinct Weapon Systems, `Lv.1–Lv.5`)
1. **Vulcan Twin-Cannon (Default):** High-ROF kinetic rounds; `Lv.3` fans 5-way spread; `Lv.5` adds armour-piercing tracer rounds.
2. **Plasma Rail-Laser:** Instant across-screen piercing cyan beam that slices through lined-up convoys.
3. **SWIV Homing Swarm:** Launches `2–8` curved micro-missiles (`homing` bank) with smoke ribbons.
4. **Arc-Tesla Coil:** Chain-lightning bolt jumping across up to 5 nearby air/ground targets.
5. **Bunker-Buster Mortar (Jeep/Heli):** High-arc shell that detonates `rotobase` and `medtank` turrets with splash craters.
6. **Carpet Airstrike Beacon:** Calls a sweeping line of timed bombs across the scrolling lane.
7. **Cryo-EMP Wave:** Slows/freezes enemy turrets and clears incoming enemy bullet curtains.
8. **Tactical Mega-Bomb (`Space`/`B` Smart):** Screen-wide radial shockwave + brief `40 ms` hit-stop freeze.

### 5.2 Power-Ups, Tokens & Support Buddies
- **9 Power-Up Tokens (`token` bank):** `Weapon Lv.+1`, `Shield Over-Armour`, `Turbo Thrusters`, `Cluster Split`, `Drill-Pierce`, `Side-Pod Drone`, `Rainbow Invincibility (7 s)`, `2P Co-op Link Beam` (electric arc between Heli & Jeep when aligned!), `Mega-Score Multiplier`.
- **3 Active Support Buddies:**
  1. **Tethered Gun-Pod Orbs (×2):** Orbiting wing-pods that track the right thumbstick aim or auto-target nearest threat.
  2. **Autonomous Recon Drone:** Roaming mini-chopper that vacuums distant `token` drops and strafes `bird`/`goose` waves.
  3. **Deployable Flak Turret (Jeep):** Drops stationary ground AA turrets that cover the rear flank as the screen scrolls.
- **Bosses & Big-Hand 2P Co-op:** Multi-hardpoint Dreadnoughts, Giant Train (`train`), and Pyramid Core (`pyramid`) bosses; **Bottom-Left (P1 Cyan)** + **Bottom-Right (P2 Rose)** dual-stick layout with **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle.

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

## 7. Complete `FILES1/` & `FILES2/` Asset Directory & Biome Schedule

All 37 data files inside `FILES1/` and `FILES2/` unpack via the `LOADER` backwards LZ77 routine (`&7061C`) with zero checksum errors (`csum == 0x00000000`):

| Bank Path | Unpacked (B) | Frames | Frame Dimensions (`w×h`) | Role & Valid Frame Indices |
| :--- | :---: | :---: | :--- | :--- |
| `FILES2/cover` | `40,960` | `1` | `320 × 256` Mode 9 | Title / Attract cover screen (`0x13dbc` palette) |
| `FILES2/faces` | `40,960` | `1` | `320 × 256` Mode 9 | Pilot portrait & briefing screen (`0x13dbc`) |
| `FILES2/keyboard` | `40,960` | `1` | `320 × 256` Mode 9 | `F2` Key redefinition & options screen (`0x13dbc`) |
| `FILES1/jeepheli` | `16,728` | `44` | `17×32`..`32×36` | Heli (`0,5,6`), Rotor (`7,9` ONLY), Jeep (`21,22,23`) |
| `FILES1/bullet` | `4,864` | `57` | `5×5`..`16×3` | Player twin-shots, lasers, enemy orbs (`0..56`) |
| `FILES1/homing` | `1,980` | `16` | `8×16`..`16×13` | 16-angle directional homing missiles (`0..15`) |
| `FILES1/expl1` | `6,276` | `14` | `16×16`..`32×39` | Valid explosion sequence: `[2,3,4,5,8,9,10,12]` |
| `FILES1/expl2` | `11,332` | `7` | `32×43`..`32×64` | Heavy boss/tank fireball frames (`0,2,4,6`) |
| `FILES1/medtank` | `9,308` | `20` | `32×25` + `31×17` | Hull (`0`) + 14-angle rotating turret (`6..19`) |
| `FILES1/rotobase` | `6,016` | `13` | `32×32` | Rotating heavy turret emplacements (`4..12`) |
| `FILES1/bird` | `2,036` | `4` | `25×31`..`31×31` | Swooping aerial interceptor squadrons (`0..3`) |
| `FILES1/goose` | `9,328` | `21` | `14×32`..`32×64` | Heavy twin-wing bomber (`6..11`) |
| `FILES1/foddera` | `4,040` | `7` | `20×32`..`32×34` | Popcorn air drones (`0,1,2,3,5`) |
| `FILES1/flame` | `4,836` | `15` | `15×22`..`32×21` | Thruster jets & ground fire plumes (`0..4, 10..14`) |
| `FILES1/mine` | `5,648` | `13` | `18×18`..`28×28` | Spinning aerial/sea mines (`0..12`) |
| `FILES2/proxmine` | `3,532` | `16` | `12×16`..`30×24` | Proximity mines with pulsing beacons (`0..5`) |
| `FILES2/token` | `1,996` | `6` | `20×20` | Spinning power-up & weapon tokens (`0..5`) |
| `FILES2/popup` | `5,200` | `9` | `32×32`..`32×41` | Pop-up bunker turrets emerging from sand (`0..8`) |
| `FILES2/truck` | `1,620` | `4` | `16×16`..`32×32` | Supply convoy trucks (`0,1,3`) |
| `FILES1/usand` | `11,852` | `10` | `32×32`..`32×128` | Seamless desert sand tiles (`0`) & dunes (`3..6`) |
| `FILES1/uhouses` | `30,328` | `16` | `26×62`..`32×87` | Destructible desert compounds & hangars |
| `FILES1/uwall` | `7,992` | `6` | `22×18`..`32×18` | Fortified perimeter walls (`0..5`) |
| `FILES1/udeadtre` | `7,700` | `4` | `17×54`..`32×76` | Scorched desert trees & wrecks (`0..3`) |
| `FILES1/urunway` | `10,272` | `7` | `32×89` | Airfield tarmac & landing strips |
| `FILES1/ugrid` | `20,436` | `31` | `32×64` | Sci-Fi Fortress metallic floor grids |
| `FILES1/pyramid` | `19,252` | `9` | `32×107` | Desert Pyramid boss & monument structures |
| `FILES1/train` | `1,924` | `3` | `32×21` | Armoured railway cars (`urailway` track) |

---

## 8. Detailed 4K Sprite Regeneration Cookbook (`jeepheli`, Enemies & Terrain)

At **4K (`3×–4×` sprite baking)**, every SWIV craft and ground emplacement is rendered with **sleek metallic bevels, directional sunlight from top-left (`-45°`), and crisp separation between air and ground layers**:

1. **P1 Helicopter (`jeepheli[0,5,6]` + `[7,9]`):**
   - **Hull (`68×128` px at `4×`):** Brushed gunmetal-cyan fuselage (`#0891b2` -> `#00f0ff` rim), tinted glass cockpit canopy (`#bae6fd` specular slash), twin side-mounted missile pods, and animated banking roll (`±14°` perspective foreshortening on `5`/`6`).
   - **Rotor (`128×96` px at `4×`):** Replace the 2-frame crosshair blades with a dual-layer system: crisp dark-titanium blades rotating smoothly at `45°/tick` + a `35%`-alpha radial motion-blur disc with cyan tip-trails (`#00f0ff`).
   - **Elevation & Shadow:** Offset the helicopter's soft drop shadow `(+22, +26)` px down-right onto the terrain layer so altitude above ground tanks and `uhouses` is immediately readable.
2. **P2 Jeep (`jeepheli[21,22,23]`):**
   - **Chassis (`128×128` px at `4×`):** Hot-Rose (`#ff2e93`) & gunmetal armoured buggy with 4 animated knobby treaded tyres leaving persistent **tyre-track decals** on `usand` terrain, plus an independently rotating `360°` roof turret that tracks the right thumbstick!
3. **Ground Armour (`medtank`, `rotobase`, `popup`):**
   - Render `medtank[0]` hull with animated tread links and `medtank[6..19]` turret with metallic gun barrel recoil (`-4 px` kickback on shot) and muzzle flash bloom; leave charred **crater decals** when destroyed.
4. **Explosions (`expl1`, `expl2`) & Projectiles (`bullet`, `homing`):**
   - Layer `expl1` core fireballs (`#ffffff` -> `#facc15` -> `#f97316` -> `#dc2626`) with additive radial shockwave rings, flying metallic shrapnel sparks, and lingering dark smoke puffs.
   - Render `homing[0..15]` as sleek white-hot torpedoes with curved cyan/amber exhaust ribbons (`8`-point ring buffer trail).
5. **5-Biome Scrolling Pipeline:**
   - **Biome 1 (Desert):** `usand` + `uhouses` + `uwall` + `udeadtre` + `pyramid` with heat-haze shimmer.
   - **Biome 2 (Grasslands & River):** Lush emerald riverbank tiles + animated water caustics + bridges.
   - **Biome 3 (Airfield & Rail):** `urunway` tarmac + `urailway` tracks + armoured `train` convoys.
   - **Biome 4 (Arctic Ice):** Frosted blue-white tundra + blizzard snow particles + slipping ice physics for P2 Jeep.
   - **Biome 5 (Sci-Fi Fortress):** `ugrid` metallic plating + pulsing neon energy conduits + laser barrier gates.

---

## 9. 48 kHz Studio Audio Synthesis & `swiv-title` Mastering

- **`swiv-title` (`pactune`) Remaster:** Decode the 4-channel `M.K.` ProTracker module at **48,000 Hz** with stereo channel panning (`L/R/R/L` at `±35%` width instead of hard `100%` Amiga split), subtle bass saturation (`tanh` soft-clip), and a `180 ms` plate reverb send on snare and lead arpeggios.
- **Procedural Combat SFX (`48 kHz` Web Audio):**
  - **Vulcan Cannon:** Crisp `480 Hz -> 140 Hz` square/sawtooth transient (`45 ms`) + `1.8 kHz` band-passed noise click (`canPlay('shot', 55)`).
  - **Plasma Rail-Laser:** Swept FM carrier (`1,200 Hz -> 320 Hz`) with `220 Hz` modulator (`130 ms`).
  - **Heavy Explosion:** Layered sub-bass drop (`95 Hz -> 28 Hz`, `220 ms`) + low-pass filtered noise burst (`1.1 kHz -> 220 Hz`, `280 ms`), stereo-panned to blast X (`canPlay('expl', 75)`).
  - **Token Pickup:** Bright 3-note rising triad (`587 Hz -> 740 Hz -> 880 Hz`, `40 ms` each).
  - **Shield / Power-Up:** Swept resonant chord (`C5-G5-C6`) with shimmer chorus.

---

## 10. Escalating Bosses, Chaos Events & Shared-Tablet 2P Co-op

- **5 Multi-Phase Bosses:**
  1. *Desert Dreadnought (`pyramid` + `rotobase`)* — destructible twin flak cannons + central laser core.
  2. *Armoured War-Train (`train` + `urailway`)* — multi-car convoy with sweeping mortar carriages.
  3. *Sky-Fortress Goose (`goose`)* — giant twin-fuselage bomber spawning `bird` interceptors.
  4. *Subterranean Bunker Grid (`ugrid`)* — `popup` turret matrix with shielded power conduits.
  5. *Final Alien Reactor (`control`)* — articulated sweeping plasma tentacles + bullet-curtain phases.
- **2P Co-op Synergy & Big-Hand Layout:** P1 Helicopter (Electric Cyan `#00f0ff`, **Bottom-Left**) and P2 Jeep (Hot Rose `#ff2e93`, **Bottom-Right**) link an **electric Co-op Plasma Tether** when flying/driving within `90 px` of each other, slicing enemies between them. Includes **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle, `MUSHROOM` cheat (`Invincibility + Max Lv.5 Firepower`), and `F1`/`F2`/`Esc` controls.
- **Chaos / Frenzy Events:** Every `20,000` points or on collecting a Golden SWIV Emblem, trigger a **12-Second Overdrive Frenzy** where all player weapons fire dual-salvo streams, enemy bullets convert into score gems, and the soundtrack boosts `+6%` energy with additive cyan screen-edge glow.

---

## 11. Complete `bullet`, `homing`, `medtank` & `pactune` Technical Reference

### 11.1 `FILES1/bullet` (`57` Frames) & `FILES1/homing` (`16` Frames)
- **`bullet[0..7]`**: Player twin-cannon & spread-laser bolts (`15×15` down to `5×5`, centred `ox=7, oy=7` down to `2, 2`).
- **`bullet[8..15]`**: 8-direction glowing enemy plasma darts (`14×3`, `9×9`, `3×14`, `14×3`, etc. for N/NE/E/SE/S/SW/W/NW).
- **`bullet[16..23]`**: Heavy boss laser beams (`16×3`, `12×12`, `3×18`).
- **`bullet[24..55]`**: 16-angle medium & small directional shells (`12×5`..`5×12` and `9×5`..`5×9`).
- **`homing[0..15]`**: Full `360°` (`22.5°` per step) homing missile sprites (`16×8`, `16×12`, `15×15`, `12×16`, `8×16`, etc.) with exact rotation-centred `(ox, oy)` offsets.

### 11.2 `FILES1/medtank` (`20` Frames) & `FILES1/jeepheli` Complete Frame Breakdown
- **`medtank`**: `0` = desert tank hull (`32×25`, `ox=12, oy=11`); `2, 3, 5` = alternate tank hulls (`25×34`, `32×26`); `6..19` = `14` smooth turret rotation frames (`31×17`, `31×22`, `28×28`, `23×31`, `17×32`, `22×31`, `28×28`, `31×23`, `32×17`).
- **`jeepheli`**: `0` = Heli centre (`17×32`); `1, 3` = Heli shadow/glow masks (`32×32`); `5, 6` = Heli bank L/R (`23×36`, `24×35`); `7, 9` = Rotor blades (`32×24`); `11, 12` = Heli pitch forward/back (`23×34`, `24×34`); `13..20` = Rotor wash & debris (`19×10`..`17×18`); `21, 22, 23` = Jeep L/Centre/R (`27×23`, `32×32`, `23×27`); `24..28` = Jeep diagonal turns (`32×33`..`32×32`); `30..37` = Jeep turret angles (`31×19`..`27×28`); `38..43` = Shield/thruster flares (`15×13`..`14×7`).

### 11.3 `pactune` (`"swiv-title"`) ProTracker `M.K.` Audio Layout
- **Offset `0x000..0x013`**: Song title `"swiv-title\0..."`.
- **Offset `0x014..0x3B3`**: `31` sample headers (`30` bytes each: `22` B name, `u16be` length in words, `u8` finetune, `u8` volume `0..64`, `u16be` loop start, `u16be` loop length).
- **Offset `0x3B6..0x437`**: `song_len` (`u8`), `restart` (`u8`), `orders[128]`, and `"M.K."` signature at `0x438`.
- **Pattern Data (`0x43C+`)**: `64` rows × `4` channels × `4` bytes per cell (`period` mapped to `48,000 Hz` via `freq = 7093789.2 / (period * 2)` PAL Amiga clock).
- **Scoring & Wave Constants:** `bird` = `100` pts (`hp=1`), `medtank` = `200` pts (`hp=2`), `goose` = `250` pts (`hp=2`), `rotobase` = `400` pts (`hp=3`), `token` = `+500` pts + `+1` power level (`1..3` base, `1..5` in Neo-Arcade mode).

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

## 13. Extended Wave Choreography, Boss Hardpoints & Big-Hand 2P Co-op

- **Wave Choreography:** Alternate between `bird` V-formations (`4–6` units swooping along sine curves), `medtank` armoured columns firing `bullet[8..15]` aimed plasma darts, `rotobase` rotating coastal batteries, `popup` ambush bunkers emerging from `usand`, and `proxmine` drifting minefields.
- **Destructible Hardpoint Bosses:** Each end-of-biome boss exposes `2–4` independent sub-turrets (`hp = 12..25`) that flash white (`flash` canvas) on impact, spark smoke below `35%` HP, and trigger `expl2` + `40 ms` hit-stop when destroyed before exposing the main reactor core.
- **2P Co-op Shared-Glass Spacing:** P1 Helicopter (Electric Cyan `#00f0ff`) uses Bottom-Left dual sticks (`Move` + `Aim/Fire`); P2 Jeep (Hot Rose `#ff2e93`) uses Bottom-Right dual sticks. Toggle **`2P STICKS: WIDE / EXTRA WIDE`** in Start/Pause menus to adjust inner stick margin (`48 px` -> `88 px`) for large thumbs.

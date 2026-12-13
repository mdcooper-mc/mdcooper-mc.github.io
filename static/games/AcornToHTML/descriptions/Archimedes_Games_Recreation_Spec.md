# Acorn Archimedes (ARM2/RISC OS) Six-Title Technical Recreation Specification

**Target Titles:** *TwinWorld* (1991), *SWIV* (1992), *Terramex* (1988), *Zarch* (1989), *Conqueror* (1990), and *Lemmings* (1991).  
**Purpose:** A dense, implementation-grade engineering dossier extracted directly from the reconstructed RISC OS binaries, sprite areas, tilemaps, tracker modules, and BBC BASIC V scripts so that each title can be recreated with faithful graphics, 50 Hz PAL gameplay, and Acorn VIDC/tracker audio.

---

## 1. Shared Acorn Archimedes Hardware & Toolchain Baseline

Every title in this collection targets the **Acorn Archimedes (ARM2/ARM3, 26-bit RISC OS 2.00–3.11)** chipset: **MEMC** (memory/DMA controller), **VIDC1** (video & 8-channel logarithmic sound controller), and **IOC** (I/O & 50 Hz PAL VSync timers).

### 1.1 ARMv2 (`&8000`) Execution & Translation Rules
1. **Load Address & Pipeline:** Standard RISC OS Absolute (`&FF8`) executables load at **`&00008000`**. Because ARM2 uses a 3-stage pipeline (Fetch, Decode, Execute), any PC-relative `LDR` or `ADD Rd, R15, #imm` reads `R15` as **`instruction_address + 8`**, with PSR flags in bits `[31:26]` and mode bits in `[1:0]`.
2. **SWI Masking:** `SWI` (`EFxxxxxx`) encodes a 24-bit number; bit 17 (`&20000`) is the X-bit (return error in `R0` with `V` set instead of trapping). Mask with `&1FFFF` to identify the kernel/module call:
   - `&00` `OS_WriteC` / VDU stream (`VDU 19` palette, `VDU 22` mode change).
   - `&06` `OS_Byte`: `R0=19` (`&13`) Wait for 50 Hz PAL VSync; `R0=112/113` (`&70/&71`) swap write/display screen banks; `R0=121` (`&79`) scan internal key `R1 | &80`; `R0=129` (`&81`) `INKEY(-n)` (`k = n - 1`).
   - `&07` `OS_Word`: `R0=12` write VIDC palette entry; `R0=14` read palette; `R0=21` mouse bounding box.
   - `&08` `OS_File`: `R0=&FF` load named file to `R2`.
   - `&16` `OS_EnterOS`: enter Supervisor mode for direct hardware writes (`VIDC` at `&03400000`, `MEMC` at `&03600000`, `IOC` at `&03200000`).
   - `&1C` `OS_Mouse`: returns `R0=X` (OS units, `4` per Mode 9/13 pixel), `R1=Y` (bottom-up), `R2=buttons` (`4`=Select/L, `2`=Menu/M, `1`=Adjust/R).
   - `&31` `OS_ReadVduVariables`: reads `ScreenStart` (`148`), `DisplayStart` (`149`), `LineLength` (`6`), `ScreenSize` (`7`), `Log2BPP` (`9`).
   - `&40140..&40143` `Sound_Configure` / `Sound_Enable` / `Sound_Control` / `Sound_Stereo`.
3. **32-Bit Arithmetic in JS:** Force 32-bit signed wraparound with `| 0`, use `Math.imul(a, b)` for `MUL`/`MLA`, map `LSR` to `>>>`, `ASR` to `>>`, and `ROR #n` to `(v >>> n) | (v << (32 - n))`. Remember ARM2 has **no hardware divide**—watch for shift-and-subtract loops or fixed-point reciprocals.

### 1.2 VIDC1 Display Modes & Palette Decoding
All Archimedes framebuffers are **chunky (packed-pixel), little-endian** (low nibble = left pixel in 4 bpp modes):

| Mode | Resolution | Colours | BPP | Bytes/Line | Framebuffer | Aspect | Used By |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Mode 9** | `320 × 256` | 16 | 4 | `160` | `40,960 B` | 1:1 (4:3) | *TwinWorld* (200 visible), *SWIV*, *Terramex* |
| **Mode 12** | `640 × 256` | 16 | 4 | `320` | `81,920 B` | 2:1 tall px | *Lemmings* |
| **Mode 13** | `320 × 256` | 256 | 8 | `320` | `81,920 B` | 1:1 (4:3) | *Zarch*, *Conqueror* |

- **12-Bit VIDC Register (`0x0BGR`):** 4 bits per channel (`0..15`), expanded to 8-bit sRGB via `c8 = c4 * 17` (`(c4 << 4) | c4`). Note that RISC OS `OS_Word 12` / Sprite palettes store 32-bit `0xBBGGRR00` words (`r = (w>>8)&0xFF`, `g = (w>>16)&0xFF`, `b = (w>>24)&0xFF`), whereas direct VIDC1 hardware writes use `reg_index << 26 | 0x0BGR` (or 16-bit `0x0BGR` / `0x0RGB` tables depending on the game's converter).
- **Mode 13 Tint-Ramp Quirk:** VIDC has only 16 physical palette registers. Mode 13 encodes 256 colours per byte `px` as:
  - Bits `0..3`: base register `0..15`.
  - Bits `4..7` (`B3 G3 G2 R3`): override `r4 = (r4 & 7) | ((px & 0x10) >> 1)`, `g4 = (g4 & 3) | ((px & 0x60) >> 3)`, `b4 = (b4 & 7) | ((px & 0x80) >> 4)`.
- **RISC OS Sprite Area (`&FF9`):** Omits the 4-byte `area_size` word. Header: `num_sprites`, `first_off` (normally `16` -> file offset `12`), `free_off`. Each sprite has a 44-byte header: `next_off`, `name[12]`, `w_words_m1` (`stride = (w_words_m1 + 1) * 4`), `h_m1` (`height = h_m1 + 1`), `first_bit`, `last_bit`, `img_off`, `mask_off` (`== img_off` if unmasked), `mode`. Pixel width is `((w_words_m1 * 32) + last_bit + 1 - first_bit) / bpp`.

### 1.3 Acorn 8-Bit Logarithmic Audio & 50 Hz PAL Timing
- **Acorn Log PCM Byte Layout:** Bit `0` = sign (`1` = negative, `0` = positive); bits `1..4` = 4-bit mantissa `M` (`0..15`); bits `5..7` = 3-bit chord `C` (`0..7`). Exact linear amplitude `A` in `[-4063, +4063]`:
  ```js
  const sign = (b & 1) ? -1 : 1;
  const mantissa = (b >> 1) & 0x0F;
  const chord = (b >> 5) & 0x07;
  const linear = (((mantissa << 1) + 33) << chord) - 33;
  sampleFloat = (sign * linear) / 4063.0;
  ```
- **50 Hz Fixed-Timestep Accumulator:** All physics, AI, and tracker ticks run at **`PAL_STEP_MS = 20`** (`50 Hz`), decoupled from `requestAnimationFrame` (`frameDelta = Math.min(now - lastTime, 100)`).

---

## 2. *TwinWorld* (1991 — Ubi Soft / Cygnus Software)

- **Archetype:** C (2D Tile-Based Dual-World Platformer).
- **Archive:** 106 reconstructed files (`0` SHA-256 errors). Key files: `!RunImage` (`28,516 B`), `Screens/{TitlePage,Amulet,Dead,End,Panel}`, `Sets/SetA–SetI`, `Sprites/{YoungMan,OldMan,Monsters,CharSet,End,Panel}`, `Levels/LevelA–LevelW` (23 levels), `Maps/TMapA–W` & `BMapA–W`, `Tunes/Tune0–Tune6`, `Effects`.

### 2.1 Custom BPE Compression (`&09380`–`&094A0`)
Every asset except `Screens/Panel` and `Sprites/Panel` is compressed with a recursive 256-entry Byte-Pair Encoding (BPE) stream:
- Header: `u32` (or `u8` mode byte: `0` = raw, `2`/`3` = BPE), followed by `256`-byte `left[256]` and `256`-byte `right[256]` tables (`0x200` bytes read via `OS_GBPB`).
- Decode each input byte `c`: if `left[c] == c`, emit byte `c`; else recursively decode `left[c]` then `right[c]`. For `mode == 2`, nibbles are packed in pairs (`4 bpp`); for `mode == 3`, map pairs are interleaved.

### 2.2 Graphics: Screens, Tilesets (`SetA–I`), & Sprite Sheets
- **Screen Layout (`320 × 200` visible):** Top `320 × 160` playfield (`51,200` bytes? No, Mode 9 4 bpp = `160 B/line * 160 lines = 25,600 B`, plus `64 B` palette header = `25,664 B` for `TitlePage`, `Amulet`, `Dead`, `End`). Bottom `320 × 40` HUD (`Screens/Panel`, `6,400 B` raw Mode 9).
- **VIDC Palettes:**
  - `TitlePage`, `Amulet`, `Dead`, `End`, and `SetA–SetI` each begin with **64 bytes** (`16 × u32` VIDC words `0x0RGB`/`0x0BGR` mapped via `(w & 0xF)*17`, `((w>>4)&0xF)*17`, `((w>>8)&0xF)*17`).
  - `Screens/Panel` & `Sprites/Panel` use the dedicated 16-word VIDC palette embedded in `!RunImage` at **`&08630..&08670`**:
    `#000000, #330000, #eeccaa, #cc9988, #886655, #ffeedd, #ff4400, #0066dd, #774400, #bb6600, #ff9900, #bb0000, #006600, #000099, #88ff44, #ff8888`.
  - Playfield sprites (`YoungMan`, `OldMan`, `Monsters`, `CharSet`) are Mode 9 4 bpp with colour `0` transparent and use the **active world's `SetA–SetI` palette** (re-mapped dynamically when switching between Top and Bottom worlds).
- **Tilesets (`Sets/SetA–I`, `30,784 B` decompressed):** `64 B` palette + **`384` (`0x180`) tiles of `16 × 10` pixels** (`80` bytes per tile = `30,720 B`).
- **Sprite Banks:**
  - `YoungMan` (`68` sprites) & `OldMan` (`68` sprites): `0..11` walk **right**, `12..23` walk **left**, `24..26` jump **right**, `27..29` jump **left**, `30..31` climb, `32..34` fire **right**, `35..39` fire **left**, `59` crouch **right**, `60` crouch **left**, `65` standing shoot.
  - `Monsters` (`306` sprites): `0` (`1×1` blank placeholder), `1..28` walkers/flyers, `29..46` bats/critters, `47..94` ground monsters, `150` Sacred Amulet, `230..241` Red/Green/Blue Energy Bubbles (3 frames each), `256..259` Merchant Genie, `295..304` floating score digits `0–9`, `305` coin.
  - `CharSet` (`45` sprites): `0..9` digits, `10..35` `A–Z`, `36..42` bonus icons.
  - `Sprites/Panel` (`36` sprites): `0..9` HUD digits (`12×9`), `10..17` 8-angle clock hand (`7×7`), `18..21` carryable item icons (`10×13`, `18`=key), `22/23` amulet lit/dim (`7×7`), `24/25` item quantity pip (`2×1`), `26/27/28` lives bar pips (`2×3` brown/cyan/empty), `29..31` dim energy stars, `32..34` lit energy stars (`9×9`), `35` empty item slot (`10×13`).
  - **Bottom-Aligned Origin (`&0A46C`):** Every entity `y` coordinate in `LevelA–W` is its **feet/bottom**, so draw at `(x - camX, y - spriteHeight)`.
  - **HUD Exact Pixel Coordinates on `Screens/Panel` (`y = 160`):** Score 6 digits at `x = [32, 44, 56, 68, 80, 92], y = 12`; 3 item slots at `x = [119, 130, 141], y = 20` (with up to 10 `2×1` pips at `y = 18`); Amulet at `(160, 15)`; Bubble stars at `x = [173, 184, 195], y = 7`; Bubble count 2 digits at `x = 176, 188, y = 22`; Clock at `(229, 11)`; 10-pip Lives bar at `x = 288, y = 32` upward in `1 px` steps (`i < 7` brown `26`, `i >= 7` cyan `27`, missing `28`).

### 2.3 Map Format, 3-Layer Collision, & `LevelA–W`
- **Maps (`TMap` / `BMap`, `15,360 B` packed):** **Column-major `160 × 16` (`2560 × 160` px)** across **3 layers**: Layer 0 (front, `+0x0000`), Layer 1 (mid, `+0x1400`), Layer 2 (back/opaque, `+0x2800`). Cell offset: `layer * 0x1400 + (col * 16 + row) * 2`. Each 2-byte cell `(b0, b1)` encodes `tid = ((b0 & 1) << 8) | b1` (`0..383`) and `flags = b0 & 0xFE`.
- **Exact 3-Layer Collision (`&0C8C4`, `&0D95C`):**
  - Falling (`vy >= 0`): **Layer 0 & `0x80`** = solid floor (allows jumping up through platforms).
  - Jumping up (`vy < 0`): **Layer 2 & `0x10`** = solid ceiling.
  - Horizontal walls: **(Layer 1 | Layer 2) & `0x80`** = solid wall.
  - Climbable ladders: **Layer 0 & `0x20`**.
  - Doors: **Layer 0 & `0x40`**; locked if **Layer 2 & `0x40`**. Unlocking clears the `3×3` tile block around the door and consumes 1 key.
  - Pickups: **Layer 0 & `0x10`** or **Layer 1 & `0x20`** (`tid 0x17B` = Key, `0x17C` = Amulet, `0x17D–0x17F` = Bubble potions).
- **`LevelA–W` Header:** `p1, p2, p3, p4` (`4 × u32`). `p1..p2` = `104`-byte enemy records (`id` with `world = id & 1`, `x`, `y`, `baseSpr`, `pts`); `p2` = `startX, startY, world, packed(fg/bg/tune), time`; `p3..p4` = `16`-byte portal records (`mapOff, destX, destY, destWorld`); `p4..end` = `28`-byte animated tile records. Bonus levels (`E, J, O, T`) have only `BMap`.

### 2.4 Audio: `Tune0–6` Tracker & `Effects`
- **`Tune0–6` Format:** `15` instrument records at `0x000..0x12B` (`20` bytes each: `sample_off`, `loop_start`, `vol`, `len`, `loop_len` — `loop_len == 1` means one-shot). `0x12C` = `u32 order_count`, `0x130` = pattern order bytes, `0x1B0` = `64`-row × `4`-channel patterns (`8` bytes/row, `2` bytes/channel: `nibble0 = inst`, `bits 4..15 = note_idx`).
- **Playback (`&09684`, `&097A0`):** 4-channel tracker ticked every **6 VSyncs** (`8.333 rows/sec`) at the Archimedes `Sound_Configure` rate of **`20,833 Hz`** (`48 µs` period) using the **38-entry 16.16 phase-increment table** at `&097A0`. Volume attenuation subtracts `vol` from the raw Acorn log byte (`SUBS R0, R0, R6; MOVMI R0, #0`) before DAC lookup. Upsample to `41,666 Hz` with linear phase interpolation and an `8.5 kHz` low-pass filter to eliminate aliasing.
- **`Effects` (`&098E8..&09920`):** 7 digitized Acorn 8-bit log PCM SFX packed into one file (`eff[0]..eff[6]` lengths `5131, 1351, 6559, 3189, 725, 2461, 599`).

---

## 3. *SWIV* (1992 — Krisalis Software / The Sales Curve)

- **Archetype:** B (2D Vertical Scrolling Shoot-'Em-Up).
- **Archive:** 50 reconstructed files (`0` errors). `!Run` loads `MemMod` (`TequeMemory 1.00`), `MUSMOD2` (`MusicModule 1.02`, SWI `&41C40`), `JoyMod` (`Joystick 4.27`, SWI `&CFFC0`), and runs `LOADER` at `&70000`.

### 3.1 `LOADER` (`&70000`) Backwards LZ77 Decompressor (`&7061C`)
Every `pac*`, `FILES1/*`, and `FILES2/*` file is crunched with a **backwards MSB/LSB-bitstream LZ77 packer** (`&7061C`–`&707B4`):
- Stream ends with `[u32 packed_end_rel][u32 unpacked_size][u32 checksum_init][u32 first_word]` (XOR checksum verification `csum == 0`).
- Unpacking `paccode` (`42,344 B` -> **`113,396 B`** of ARM2 code at `&08000`), `pactune` (`111,604 B` -> **`135,166 B`**), `pacfx` (`94,572 B` -> **`105,256 B`**), and all 37 `FILES1/` + `FILES2/` assets yields `csum == 0x00000000` on every file.

### 3.2 Graphics: Mode 9 Screens, Palettes, & 31 Sprite Banks
- **Load-Base Offset Rule:** `paccode` loads at **`&08000`**, so any disassembly/string address `A` maps to file offset **`A - 0x8000`**.
- **Exact Mode 9 Palettes (in `paccode`):**
  - `cover` / `faces` / `keyboard` (`0x13dbc`, `0x0BGR` 12-bit): `#000, #512, #222, #444, #555, #333, #222, #111, #eee, #ddd, #ccc, #bbb, #aaa, #432, #331, #fff` (or `#215` for index 1 in `0x0BGR` on cover).
  - In-game Desert (`0x13d7c`, `0x0RGB` 12-bit): `#000, #dc7, #ca3, #a83, #972, #752, #641, #431, #cce, #eef, #b93, ...`
  - In-game Town (`0x13d9c`, `0x0RGB` 12-bit): `#000, #533, #666, #888, #999, #777, #555, #333, #442, #543, #453, #553, #554, #986, #775, #ccc`.
  - Sprites / HUD (`0x13de8`, `0x0RGB` 12-bit): `#000, #866, #a88, #caa, #000, #ca0, #ec0, #ee0, #000, #4a4, #6c6, #8e8, #eca, #ca8, #a86, #fff`.
- **Full-Screen Mode 9 Images (`40,960 B` = `320 × 256` @ 4 bpp):** `FILES2/cover`, `FILES2/faces`, `FILES2/keyboard`.
- **Custom Sprite Bank Format (`FILES1/*`, `FILES2/*`):**
  - `u32 count` followed by `count` sequential sprite records:
  - `12`-byte header: `u32 data_bytes`, `u8 w_px`, `u8 h_px`, `u8 origin_x`, `u8 origin_y`, `u8 transparent_idx`, `u8 b5`, `u8 b6`, `u8 b7`.
  - Followed by `((w_px + 1) // 2) * h_px` packed 4 bpp pixel bytes (low nibble = left pixel, `nibble == transparent_idx` -> alpha `0`), padded to `data_bytes`.
  - **Key Banks & Valid Frame Indices (avoiding alignment slivers):**
    - `jeepheli` (`44` sprites): `0` = heli level, `5/6` = heli bank L/R, **`7` & `9`** = `32×24` rotor blades (frames `8, 10` are `2×7`/`2×4` slivers—do NOT cycle `7..10`), `21/22/23` = jeep L/center/R.
    - `medtank` (`20` sprites): `0` = `32×25` hull, `6..19` = 14-angle rotating turret.
    - `rotobase` (`13` sprites): `4..12` = `32×32` rotating base.
    - `bird` (`4` sprites): `0..3` flapping wings.
    - `goose` (`21` sprites): `6..11` flying frames.
    - `expl1` (`14` sprites): valid explosion frames `[2, 3, 4, 5, 8, 9, 10, 12]` (`1, 11, 13` are alignment slivers).
    - `bullet` (`57` sprites), `homing` (`16`), `token` (`6`), `popup` (`9`), `proxmine` (`16`), `usand` (`10`, `usand[0]` is `32×32` seamless desert tile), `uwall` (`6`), `uhouses` (`16`), `udeadtre` (`4`).

### 3.3 Gameplay, Cheats, & Audio (`pactune` / `pacfx`)
- **Play Modes & Controls:** 1P Helicopter, 1P Jeep, or 2P Simultaneous Co-op (`F1` Pause/Options, `F2` Keyboard screen, `ESC` Cover).
- **Original Cheat (`paccode` `0x11ecb`):** Typing **`MUSHROOM`** toggles invincibility and max weapon power (`power = 3`, 5-way spread).
- **`pactune` (`135,166 B`):** Standard 4-channel Amiga **ProTracker `M.K.` module** (`swiv-title` by Andrew Barnabas, `0x438 = "M.K."`, `70.08 s` loop). Renderable offline via Amiga period table (`3579545 / (period * 2)`) or inline `AudioWorklet`.
- **`pacfx` (`105,256 B`):** Packed Acorn 8-bit log PCM sound effects played via `Sound_Configure`/`Sound_Control` (`&18D24` in `paccode`, stereo panned via `Sound_Control` at `&18E70`).

---

## 4. *Terramex* (1988 — Grand Slam Entertainments)

- **Archetype:** D (2D Flip-Screen / Scrolling Explorer Adventure).
- **Archive:** 8 reconstructed files (`0` errors): `!Run`, `!Sprites`, `TERRACODE` (`400,912 B`, uncompressed ARM2 `AL=0.72`), and `EXP1RSC`–`EXP5RSC` (`32,768 B` each).

### 4.1 Code & Hardware Setup (`TERRACODE`)
- Enters Mode 9 (`VDU 22, 9` at `0x00028`/`0x00168`), disables cursor (`VDU 23,1,0...`), claims `OS_Claim` vectors (`0x00130`), and sets palette via **`VDU 19`** (`0x007C0`–`0x00824`).
- **Exact Mode 9 16-Colour Palette (`0x007f4..0x00824`, RGB triples):**
  `[0] #000000`, `[1] #20c040` (cactus green), `[2] #008000` (scrub), `[3] #e0e000` (yellow), `[4] #a0a000`, `[5] #6060c0` (mid-sky), `[6] #0000c0` (deep sky), `[7] #e08080` (skin), `[8] #e06060`, `[9] #e08000` (sand), `[10] #a06000` (earth), `[11] #804000` (mesa/wood), `[12] #000000` (transparent), `[13] #808080` (stone), `[14] #60e0e0` (horizon cyan), `[15] #e0e0e0` (white/helmet).

### 4.2 Graphics: `EXP1RSC–EXP5RSC` & Embedded `TERRACODE` Tiles
- **`EXP1RSC`–`EXP5RSC` (`32,768 B` each):** **NOT** a `256×256` 2D bitmap. Each file is **64 sequential `32 × 32` Mode 9 4 bpp sprites** (`512` bytes per frame, `16` bytes/row × `32` rows; low nibble = left pixel; nibble `0` or `12` = transparent).
  - Frames `0..3`: walking **left** (mirror horizontally when walking right).
  - Frame `4`: standing idle.
  - Frame `21`: VAC flight / jump pose.
  - `EXP1–EXP5` correspond to the 5 selectable explorers (plus Bearer NPC & Professor Eyestrain).
- **`TERRACODE` Embedded Graphics (`0x20000..0x3ffff`):** `16 × 16` Mode 9 4 bpp terrain tiles (`128` bytes/tile) using the exact `0x007f4` palette, referenced by room/map tables at `0x18000..0x1ffff`.

### 4.3 Gameplay & Controls
- **28-Day Countdown:** Meteor impact countdown (`28d 00h`); goal is to locate Professor Eyestrain (`Eyestrain` at `0x00e8b`).
- **Original Controls:** `Z`/`X` (Left/Right), `P`/`L` (VAC Up/Down over power nodes), `Space` (Jump), `S` (Swap item with Bearer NPC), `F3`/`F4` (Fast/Normal speed), `Esc` (Pause), plus `Cheat mode on!` (`0x00c79`).

---

## 5. *Zarch* (1989 — David Braben / Superior Software)

- **Archetype:** A (3D Heightfield & Faceted Polygon Lander).
- **Archive:** 8 reconstructed files (`0` errors): `!Run`, `!Sprites`, `!RunImage` (`99,736 B`), `MakeZarch` (`29,415 B` BASIC V), `NewWorld` (`2,657 B` BASIC V), `HighScores` (`200 B`), `HS` (`200 B`).

### 5.1 Embedded Data (`HighScores`, `NewWorld`, `MakeZarch V1.01`)
- **`HighScores` (`200 B` = `10 × 20 B`):** `u32 score` + `16 B` name:
  `37898 DAVID`, `36072 David Bilsby`, `35941 David Rules`, `30000 --Acceptable`, `29819 David`, `21508 DAVID`, `20000 --Mediocre`, `18239 David B`, `17459 david`, `14674 DAVID`.
- **`NewWorld` (`112` BASIC V lines):** Patches `!RunImage` heightfield coefficients for 8 presets (`Normal`, `Very Hilly`, `Medium Hilly`, `Slightly Hilly`, `Alt 1`, `Alt 2`, `Flat Land`, `Sea`) plus custom user parameters.
- **`MakeZarch V1.01` (`629` BASIC V lines, Richard K. Lloyd 1989):** Switches to Mode 13 (`320 × 256`, 256 colours) and documents the exact cheat memory addresses:
  - `&B050`: Infinite Lives
  - `&A1D4`: Infinite Missiles
  - `&DE70`: Infinite Smart Bombs

### 5.2 3D Heightfield, Physics, & Mode 13 Rendering
- **Toroidal `256 × 256` World:** Continuous multi-octave sinusoidal heightmap `h(x, y)` with `h <= 0` rendered as blue sea (`#0044aa`/`#0055cc`), `124..132` flattened as the grey refuelling launch pad, and scattered 3D faceted green trees (`tt === 3`).
- **Painter's Algorithm (Axis-Aligned Back-to-Front Sort):** Sort visible cells strictly by camera-space depth `rz = dx*sin(yaw) + dy*cos(yaw)` (never sample rotated integer grid offsets, which tears/flickers on yaw turns). Render ground contact shadows beneath every 3D enemy craft.
- **Lander Controls:** Mouse (`OS_Mouse` / Pointer Lock + drag fallback) or `Arrow`/`WASD` pitch & yaw; `Right Mouse` / `Shift` / `Up` thrust; `Down` airbrake; `H` hover; `Left Mouse` / `Space` cannon; `M` homing missile; `B` smart bomb. Gentle touchdown on the launch pad refuels.

---

## 6. *Conqueror* (1990 — Jonathan Griffiths & David Braben / Superior Software)

- **Archetype:** A (3D Tactical Tank Simulation).
- **Archive:** 2 reconstructed files (`0` errors): `!conqueror`, `ConqProgs/Conqueror` (`327,680 B` uncompressed ARM2 `AL=0.46`).

### 6.1 Embedded Tank Specification Table (`0x00bb8`, stride `0x80` = 128 B)
All 12 playable/enemy WWII tanks are stored consecutively from `0x00bb8`:
`+0x00` 15-byte name, `+0x10` `u16 cost`, `+0x12..+0x15` `front/side1/rear/side2` armour (mm), `+0x16` `top`, `+0x17` `penetration` (mm), `+0x18` `ammo`, `+0x1B` `road_speed`:

| # | Tank | Cost | Front / Side / Rear | Pen | Ammo | Speed |
| :---: | :--- | ---: | :---: | ---: | ---: | ---: |
| 0 | `Panzer III` | 1130 | `55 / 30 / 40` | 59 | 92 | 40 |
| 1 | `Panther` | 4836 | `120 / 57 / 46` | 124 | 81 | 46 |
| 2 | `Tiger I` | 3960 | `110 / 80 / 80` | 110 | 92 | 38 |
| 3 | `King Tiger` | 9373 | `200 / 90 / 90` | 185 | 72 | 35 |
| 4 | `Chaffee` | 1493 | `40 / 20 / 19` | 70 | 48 | 56 |
| 5 | `M36 90mmGMC` | 3744 | `60 / 22 / 20` | 135 | 47 | 48 |
| 6 | `Sherman Firefly` | 3408 | `93 / 38 / 38` | 121 | 77 | 40 |
| 7 | `Pershing` | 4896 | `120 / 76 / 51` | 135 | 70 | 32 |
| 8 | `T34/76` | 3373 | `73 / 60 / 40` | 69 | 100 | 55 |
| 9 | `KV-1S` | 2842 | `86 / 60 / 40` | 69 | 114 | 45 |
| 10 | `KV-85` | 3427 | `86 / 60 / 40` | 96 | 80 | 40 |
| 11 | `JS II` | 7269 | `186 / 95 / 60` | 145 | 28 | 37 |

### 6.2 Mode 13 Sprites (`0x14950`) & Audio (`0x092ac..0x09330`)
- **10 Embedded Mode 13 (`320×256`, 8 bpp) RISC OS Sprites (`img_off=44`, `mask_off=44`):**
  `conqueror` (`119×16`), `scanner` (`40×40`), `shells` (`16×16`), `minefield` (`16×16`), `sparelives` (`19×16`), `german` (`16×16`), `allied` (`16×16`), `russian` (`16×16`), `soundoff` (`16×16`), `soundon` (`16×16`). Decode using `DEFAULT_MODE13_VIDC16` tint-ramp LUT with colour `0` transparent.
- **3 Embedded Acorn 8-Bit Log PCM Samples:** `ShotSound` (`0x092ac`), `ExplSound` (`0x092d8`), `TrackSound` (`0x09304`) — decode via `ACORN_LOG_LUT` at `20,833 Hz`.
- **3D Rendering & Controls:** Hull steering (`W/S/A/D` or `Arrows`), independent turret rotation (`Q/E`), gun elevation (`R/F`), fire (`Space`), Strategy Map (`M`). Render enemy tanks as faceted 3D hulls + treads + turrets + barrels with ground shadows, and place the `CONQUEROR` logo and Mode 13 HUD icons in a dedicated bottom dashboard strip.

---

## 7. *Lemmings* (1991 — DMA Design / Krisalis Software)

- **Archetype:** E (Pixel-Mask Destructible Terrain Simulation, **Mode 12 `640×256` 16-colour**).
- **Archive:** 61 reconstructed files (`0` errors): `!Run`, `Boot`, `LemBoot` (`4,492 B`), `MemMod` (`TequeMemory`), `musmod2` (`MusicModule2`, SWI `&41C40`), `LRestMouse`, `ToDesk`, `Lemmings/{DmaLogo,Krisalis,Psygno,LemGrafP,LemProg,OddTable,SampdatP}`, `LemGrafix/{ArcGrn1P–5P,ArcObj1P–5P,Arcpan1p,SPECIAL0–3}`, `LemLevels/{LEMMUS0,LEMMUS1,LEVEL000–024,LEVELDAT,MUSINFO}`.

### 7.1 Boot Sequence & Packing Status
- `!Run` switches to **Mode 12** (`echo <22> <12>`), claims `TequeMemory` (`WimpSlot 496K–664K`), loads `MusicModule2` (`Mussamplerate 3`), and runs `LemBoot` (`4,492 B` uncompressed ARM2 `AL=0.56`).
- `LemBoot` initializes palettes (`Krisalis` / `Psygno` 16-colour VIDC words at `0x8c40..0x8c60` and `0x8cd8..0x8cf4`), loads `LemProg` (`68,772 B`), `ArcGrn1P–5P` (terrain tilesets), `ArcObj1P–5P` (trap/exit/entrance objects), `Arcpan1p` (skill panel), `SPECIAL0–3` (special graphics levels), and `LEVEL000–024` (compressed with Krisalis's custom packer in `LemBoot`).
- **Audio Assets:** `LEMMUS0` (`152,808 B`, header `lemms\0...`), `LEMMUS1` (`75,950 B`), `MUSINFO` (`258 B`), and `SampdatP` (`58,072 B` SFX bank).

### 7.2 Simulation Invariants for Mode 12 Recreation
- **Pixel Aspect:** `640 × 256` internal canvas styled with `aspect-ratio: 4 / 3; image-rendering: pixelated;` so `2:1` tall Mode 12 pixels render square on modern displays.
- **Destructible vs. Steel Mask:** Maintain a `1600 × 160` (or `1584 × 160`) collision/material buffer (`0`=air, `1`=destructible terrain, `2`=steel, `3`=one-way-L, `4`=one-way-R) updated in-place by Bashers, Miners, Diggers, and Bombers (`5`-second countdown).
- **Lethal Fall Height & 8 Skills:** Exact 50 Hz fall-distance counter (lethal threshold `> 63` pixels unless Floater); 8 skills (`Climber`, `Floater`, `Bomber`, `Blocker`, `Builder`, `Basher`, `Miner`, `Digger`) plus release-rate `1..99` and nuke (`F12`/double-click).

---

## 8. Neo-Arcade Browser Verification Checklist (Vol. 4 & Vol. 6)

Before shipping any single-file `<lang="en-GB">` HTML5 port:
1. **Focus & Controls:** Blur active `<button>`/`<select>` on game start and focus `<canvas tabIndex="0">` so `Space`/`Arrows` never re-trigger UI buttons. Bind `window.blur` to clear all held keys and active `pointerId` touches.
2. **Non-Blocking 4-Overlay Contract:** `#start-overlay`, `#pause-overlay`, `#victory-overlay`, `#legend-overlay` with `.overlay.hidden { display: none !important; pointer-events: none !important; }`.
3. **Zero Global Leaks & Fixed 50 Hz Loop:** Strict `'use strict';` IIFE, `PAL_STEP_MS = 20`, pre-allocated object pools, seeded PRNG, and dirty-checked DOM HUD updates.

---

## 9. Reference Implementation Snippets & Binary Decoders

### 9.1 Mode 9 & Mode 13 Framebuffer / Palette Decoders (JavaScript)
```javascript
/**
 * Convert 16-entry 12-bit VIDC palette (0x0BGR) to little-endian 0xAABBGGRR LUT
 * for Mode 9 (4 bpp, 320x256) and Mode 13 (8 bpp, 320x256).
 */
function buildMode9PaletteABGR(vidc16) {
  const lut = new Uint32Array(16);
  for (let i = 0; i < 16; i++) {
    const w = vidc16[i];
    const r8 = (w & 0x0F) * 17;
    const g8 = ((w >> 4) & 0x0F) * 17;
    const b8 = ((w >> 8) & 0x0F) * 17;
    lut[i] = (0xFF << 24) | (b8 << 16) | (g8 << 8) | r8;
  }
  return lut;
}

function buildMode13PaletteABGR(vidc16) {
  const lut = new Uint32Array(256);
  for (let px = 0; px < 256; px++) {
    const base = vidc16[px & 0x0F];
    const r4 = (base & 0x07) | ((px & 0x10) >> 1);
    const g4 = ((base >> 4) & 0x03) | ((px & 0x60) >> 3);
    const b4 = ((base >> 8) & 0x07) | ((px & 0x80) >> 4);
    lut[px] = (0xFF << 24) | ((b4 * 17) << 16) | ((g4 * 17) << 8) | (r4 * 17);
  }
  return lut;
}

/** Little-endian 4 bpp Mode 9 blit: low nibble = left pixel, high nibble = right pixel. */
function blitMode9(srcBytes, dstUint32, pal16ABGR) {
  let d = 0;
  for (let i = 0; i < srcBytes.length; i++) {
    const b = srcBytes[i];
    dstUint32[d++] = pal16ABGR[b & 0x0F];
    dstUint32[d++] = pal16ABGR[b >> 4];
  }
}
```

### 9.2 *SWIV* Backwards LZ77 Unpacker (Python)
```python
import struct

def unpack_swiv_lz(data: bytes) -> bytes:
    """Exact port of !Swiv/LOADER (&7061C..&707B4) backwards bitstream LZ77."""
    unpacked_size = struct.unpack_from("<I", data, len(data) - 12)[0]
    pos_in = len(data) - 16
    out = bytearray(unpacked_size)
    pos_out = unpacked_size
    csum = struct.unpack_from("<I", data, len(data) - 8)[0]
    bits = struct.unpack_from("<I", data, len(data) - 4)[0]
    csum ^= bits

    def next_word():
        nonlocal pos_in, csum, bits
        pos_in -= 4
        w = struct.unpack_from("<I", data, pos_in)[0]
        csum ^= w
        bits = w | 0x80000000
        return w

    def read_bit() -> int:
        nonlocal bits
        c = bits & 1
        bits >>= 1
        if bits == 0:
            next_word()
            c = bits & 1
            bits >>= 1
        return c

    def read_bits(n: int) -> int:
        v = 0
        for _ in range(n):
            v = (v << 1) | read_bit()
        return v

    while pos_out > 0:
        if read_bit() == 0:
            if read_bit() == 0:
                lit_count = read_bits(3) + 1
            else:
                # 2-bit match length=2
                dist = read_bits(8)
                for _ in range(2):
                    pos_out -= 1
                    out[pos_out] = out[pos_out + dist]
                continue
        else:
            sel = read_bits(2)
            if sel == 3:
                lit_count = read_bits(8) + 9
            elif sel == 2:
                length = read_bits(8) + 1
                dist = read_bits(12)
                for _ in range(length):
                    pos_out -= 1
                    out[pos_out] = out[pos_out + dist]
                continue
            else:
                length = sel + 2
                dist = read_bits(9 + sel)
                for _ in range(length):
                    pos_out -= 1
                    out[pos_out] = out[pos_out + dist]
                continue

        for _ in range(lit_count):
            pos_out -= 1
            out[pos_out] = read_bits(8)
    return bytes(out)
```

### 9.3 *TwinWorld* 3-Layer Column-Major Collision & BPE Decoder
```javascript
/**
 * Column-major 160x16x3 map lookup matching !TwinWorld/!RunImage (&0B564, &0C9E0).
 * Layer 0 (+0x0000): floor solid (0x80), doors (0x40), climb (0x20), pickups (0x10)
 * Layer 1 (+0x1400): wall solid (0x80), pickups (0x20)
 * Layer 2 (+0x2800): wall solid (0x80), locked door (0x40), ceiling solid (0x10)
 */
function twinWorldCell(mapBytes, col, row, layer) {
  if (col < 0 || col >= 160 || row < 0 || row >= 16) return { flags: 0, tid: 0 };
  const off = layer * 0x1400 + (col * 16 + row) * 2;
  const b0 = mapBytes[off], b1 = mapBytes[off + 1];
  return { flags: b0 & 0xFE, tid: ((b0 & 1) << 8) | b1 };
}
```

### 9.4 Acorn 8-Bit Logarithmic PCM Decoder & 50 Hz PAL Harness
```javascript
const ACORN_LOG_LUT = (() => {
  const lut = new Float32Array(256);
  for (let b = 0; b < 256; b++) {
    const sign = (b & 1) ? -1 : 1;
    const mantissa = (b >> 1) & 0x0F;
    const chord = (b >> 5) & 0x07;
    lut[b] = (sign * ((((mantissa << 1) + 33) << chord) - 33)) / 4063.0;
  }
  return lut;
})();

function decodeAcornLogPCM(audioCtx, rawBytes, sampleRate = 20833) {
  const buf = audioCtx.createBuffer(1, rawBytes.length, sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < rawBytes.length; i++) ch[i] = ACORN_LOG_LUT[rawBytes[i]];
  return buf;
}
```

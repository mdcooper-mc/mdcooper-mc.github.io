# TwinWorld (1991) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2 / ARM3, RISC OS 2.00 / 3.11)  
**Publisher / Developer:** Ubi Soft / Cygnus Software (1991)  
**Engine Archetype:** Category C — 2D Multi-Layer Tile-Based Twin-World Platformer  
**Native Video Mode:** RISC OS Mode 13 / Custom 320×200 (160 px Playfield + 40 px Status Panel, 16-colour VIDC Palette per World)  
**Native Audio:** 4-Channel Acorn 8-Bit Logarithmic PCM Custom Tracker (`Tunes/Tune0–6`) + Digitised SFX (`Effects`) at 20,833 Hz  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*TwinWorld: Land of Vision* is a sprawling 23-level (`LevelA` through `LevelW`) side-scrolling action-platformer built around a dual-plane world mechanic: the player controls **Ulopa**, a young hooded sorcerer (or, via sprite swap, **OldMan**, an elderly bearded wizard), who traverses a bright, verdant **Top World** (`TMap`) and a subterranean, perilous **Bottom World** (`BMap`) linked by portals, locked doors, and pit transitions.

To recreate *TwinWorld* with parity in **high-resolution (1080p/4K) graphics** and **high-definition (48 kHz) audio**, a developer or artist must preserve three foundational pillars discovered in the `!TwinWorld` binary:
1. **Exact 16×10 Tile & 3-Layer Column-Major World Geometry:** Unlike standard 16×16 platformers, *TwinWorld* renders `384` (`0x180`) tiles of `16×10` pixels across three independent layers (`L2` background, `L1` midground, `L0` foreground) in a `160×16` tile grid (`2,560 × 160` native pixels), with distinct collision bitmasks per layer.
2. **Per-World VIDC Palette Swapping:** All in-game sprites (`YoungMan`, `OldMan`, `Monsters`, `CharSet`) share the active 16-colour VIDC palette of the current tileset (`SetA` through `SetI`), while the bottom 40-pixel HUD (`Screens/Panel` and `Sprites/Panel`) uses its own locked 16-colour VIDC palette (`0x08630..0x08670`).
3. **Logarithmic Sampled Tracker Audio:** Music is driven by a custom 4-channel VSync-stepped tracker (`&09684`) with a 38-entry 16.16 fixed-point phase-increment table (`&097A0`) and 8-bit Acorn logarithmic PCM instruments attenuated per channel.

---

## 2. Binary Architecture, Compression & Memory Map

### 2.1 File Manifest & Asset Roles

The reconstructed `!TwinWorld` directory contains **106 verified files** across seven subdirectories:

| Path | Raw Size (B) | Decompressed Size (B) | Role |
| :--- | ---: | ---: | :--- |
| `!Run` | 81 | 81 | Sets `TwinWorld$Dir` and executes `!RunImage` |
| `!RunImage` | 28,516 | 28,516 | Uncompressed ARMv2 executable loaded at `&08000` (`&6F64` bytes) |
| `Screens/TitlePage` | 12,690 | 25,664 | 320×160 4bpp title screen + 64-byte VIDC palette |
| `Screens/Amulet` | 2,652 | 25,664 | 320×160 4bpp inter-level Sacred Amulet screen + palette |
| `Screens/Dead` | — | 25,664 | 320×160 4bpp Game Over screen + palette |
| `Screens/End` | 7,819 | 25,664 | 320×160 4bpp Victory screen + palette |
| `Screens/Panel` | 6,400 | 6,400 | Uncompressed 320×40 4bpp bottom scoreboard HUD |
| `Sets/SetA` – `SetI` | ~8,371 | 30,784 | 64-byte palette + 384 tiles (`16×10` px, 80 B/tile = 30,720 B) |
| `Maps/TMapA` – `TMapW` | ~2,961 | 30,720 | Top World `160×16×3` column-major 16-bit tile/flag grid |
| `Maps/BMapA` – `BMapW` | ~4,801 | 30,720 | Bottom World `160×16×3` column-major 16-bit tile/flag grid |
| `Levels/LevelA` – `LevelW` | 7,220–34,556 | 7,220–34,556 | Enemy tables, start coords, world palette, portals, animated tiles |
| `Sprites/YoungMan` | 11,504 | 49,684 | 68-frame player sprite sheet (4bpp + mask) |
| `Sprites/OldMan` | 13,149 | 57,156 | 68-frame alternate wizard sprite sheet (4bpp + mask) |
| `Sprites/Monsters` | 48,102 | 150,012 | 306-frame enemy, bubble, genie, coin & popup digit sheet |
| `Sprites/CharSet` | 2,869 | 10,872 | 45-frame bitmap font (`0–9`, `A–Z`, bonus icons) |
| `Sprites/Panel` | 2,288 | 2,288 | Uncompressed 36-sprite HUD element sheet |
| `Sprites/End` | 1,550 | 8,604 | 2-frame ending animation sprites |
| `Tunes/Tune0` – `Tune6` | 24,140–61,212 | 24,140–61,212 | Uncompressed 4-channel custom tracker modules |
| `Effects` | 107,301+ | 107,301+ | Uncompressed 8-bit Acorn log PCM SFX bank |

### 2.2 Recursive Byte-Pair Encoding (BPE) Decompressor (`&09380`)

Compressed files begin with a mode byte (`0x02` for interleaved 4bpp/planar or `0x03` for byte streams; `Sprites/Panel` and `Screens/Panel` have no compression header). The decompressor at `&09380` reads a 256-entry pair table:
1. Initialize `left[i] = i` for `i = 0..255`.
2. Read `count` byte `c`: if `c > 127`, skip `c - 127` identity entries; otherwise read `c + 1` entries (`v = next_byte(); left[i] = v; if v != i: right[i] = next_byte()`).
3. Read 16-bit little-endian block length `blk_len` and expand each token recursively via an explicit stack (`push right[ch], push left[ch]` until `left[ch] == ch`).

### 2.3 `!RunImage` Key Addresses & `R12` Workspace

- **Entry & Init (`&08048`):** Configures Mode 9/13 320×200 double-buffered screen banks (`R12+0x00` write bank, `R12+0x0C` display bank, 25,600 bytes per `320×160` playfield).
- **VSync & Audio Tick (`&087F0..&0887C`):** Every VSync, decrements a 6-tick counter at `[R12, #201]` (`0xC9`); when it wraps to `0`, calls `&09684` (tracker row advance), giving a fixed **8.33 rows/sec** (`120 ms/row`) tempo at 50 Hz PAL.
- **Level Loader (`&08DB4..&08F94`):** Reads `LevelA..W` pointers (`+0x00` enemy table offset, `+0x04` metadata block, `+0x08` portal table offset, `+0x0C` animated tile table offset).
- **Tile Blitter (`&0B500..&0B614`):** Loops `160` columns × `16` rows, blitting `16×10` tiles (`80` bytes each) from `SetX` (`tid = ((b0 & 1) << 8) | b1`, valid `0 < tid < 0x180`).
- **Vertical Physics & One-Way Platforms (`&0C8C4..&0CA58`):** Checks Layer 0 bit `7` (`0x80`) when falling (`vy >= 0`), Layer 2 bit `4` (`0x10`) as solid ceiling when jumping (`vy < 0`), and Layer 1/2 bit `7` (`0x80`) for walls (`&0D95C`).

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 Colour System & VIDC Palettes

Every `Screens/*` and `Sets/*` file begins with **64 bytes** (16 × 4-byte VIDC control words `0xBBGGRR00` or `0x00000BGR` nibbles). Each 4-bit channel `c4` (`0..15`) maps to 8-bit sRGB via `c4 * 17`:

- **`SetA` (Default Top World — Forest & Ruins):** `#000000`, `#ee7733`, `#994411`, `#553311`, `#004400`, `#008822`, `#00cc22`, `#aa6600`, `#886622`, `#664422`, `#aa8822`, `#442222`, `#880000`, `#cceecc`, `#ffcc00`, `#ee0000`.
- **`SetB` (Cavern / Catacombs):** `#000000`, `#ee8822`, `#aa4400`, `#664400`, `#004400`, `#226600`, `#888800`, `#aa6600`, `#664400`, `#886600`, `#442200`, `#222200`, `#aa8822`, `#cceeee`, `#eecc00`, `#cc0000`.
- **`SetC` / `SetD` (Highland / Dusk Stone):** `#000000`, `#ee8822`, `#884400`, `#664400`, `#004400`, `#006600`, `#66aa00`, `#aa6600`, `#664422`, `#442222`, `#886622`, `#222222`, `#880000`, `#eeeeee`, `#eeaa00`, `#cc0000`.
- **`SetE` (Autumn / Ember):** `#000000`, `#ee8822`, `#664422`, `#442200`, `#004400`, `#006600`, `#668800`, `#886600`, `#884400`, `#aa6600`, `#884400`, `#222200`, `#cc8800`, `#cceeee`, `#eeaa00`, `#cc0000`.
- **`SetF` (Night / Crystal):** `#000000`, `#888866`, `#446666`, `#444444`, `#004422`, `#226622`, `#668800`, `#666600`, `#224444`, `#001133`, `#222222`, `#000022`, `#668888`, `#cceeaa`, `#88aa88`, `#882200`.
- **`SetG` / `SetH` / `SetI` (Volcanic / Iron Fortress):** Shifts midtones into `#333333`, `#666666`, `#888888` steel greys (`SetI`) with `#ee8822` magma accents and `#cceecc` specular highlights.
- **`Screens/Panel` & `Sprites/Panel` (Locked HUD Palette from `&08630`):** `#000000`, `#330000`, `#eeccaa`, `#cc9988`, `#886655`, `#ffeedd`, `#ff4400`, `#0066dd`, `#774400`, `#bb6600`, `#ff9900`, `#bb0000`, `#006600`, `#000099`, `#88ff44`, `#ff8888`.

### 3.2 Character Design & High-Res Sprite Anatomy

#### Ulopa (`Sprites/YoungMan` — 68 frames, ~23×29 px native)
- **Silhouette & Anatomy:** Compact, heroic platformer proportions (head is ~45% of total height for readability). Wears a **bright emerald-green hooded tunic** (`#008822` base, `#004400` folds/outline, `#00cc22` rim highlight) with a short flared hem, **auburn/chestnut swept hair** (`#994411` / `#553311`) peeking from under the hood, **warm peach skin** (`#ee7733` / `#ffcc00`), and **dark brown boots** (`#553311`).
- **Frame Map (Verified Pixel-by-Pixel):**
  - `0..11`: **Run Right** (12-frame fluid stride: arms pump opposite legs, tunic hem flares at apex, boots kick back cleanly).
  - `12..23`: **Run Left** (12-frame dedicated left-facing cycle).
  - `24..26`: **Jump Right** (knees tucked, arms raised forward, hood swept back); `27..29`: **Jump Left**.
  - `30..31`: **Climb** (back-facing 2-frame alternating hand-over-hand ladder climb).
  - `32..34`: **Fire Right** (arm extended forward casting an energy orb); `35..37`: **Fire Left**.
  - `59`: **Crouch Right** (`25×25` compressed tuck); `60`: **Crouch Left** (`27×21` low duck).
- **HD Recreation Notes:** Render Ulopa at `4×` (`92×116` px) or `8×` (`184×232` px) with soft cloth shading on the green tunic, rim lighting from above, and an emissive glow on the casting hand during frames `32..37`.

#### OldMan (`Sprites/OldMan` — 68 frames, ~23×32 px native)
- **Silhouette:** Tall pointed wizard hat/hood, long flowing beard (`#cceecc` / `#eeeeee` highlight), and long robe matching the same 68-slot state table as `YoungMan`.

### 3.3 Monsters, Projectiles, Merchant & Collectibles (`Sprites/Monsters` — 306 frames)

All coordinates in `LevelA–W` anchor sprites by their **bottom-centre/feet (`y - fh`)**:
- **Walkers (`baseSpr = 1`, `26×30`):** Stocky goblin/imp bruisers with hunched shoulders, horned silhouette, and 4-frame heavy stomp cycle.
- **Flyers / Bats (`baseSpr = 29`, `27×14`):** Wide winged silhouettes (`#880000` / `#ee0000` wing membranes) with a 4-frame flap cycle; patrol horizontally in mid-air.
- **Crawlers / Slimes (`baseSpr = 47`, `28×18`):** Low-profile segmented grubs/slimes hugging platform tops.
- **Bosses / Heavy Guardians (`baseSpr = 95, 129, 155, 181, 220`):** Multi-hit armoured beasts and turrets (`5+ HP` in `LevelA`).
- **Energy Bubbles (`230–241`, `9×9`):** Red (`236–238`, arcing gravity fireball), Green (`230–232`, bouncing diagonal orb), and Blue (`233–235`, high-speed ricochet bolt).
- **Merchant Genie (`256–259`, `28×31`):** Floating turbaned spirit summoned with `M` that materialises in a 4-frame hover cycle to restock all three bubble types.
- **Sacred Amulet (`150`, `12×17`):** Ornate golden-framed talisman with crimson jewel centre.
- **Score Popups (`295–304`, `4×6`):** Crisp mini-digits spawned on enemy defeat or coin pickup.

### 3.4 Environment Tiles (`Sets/SetA–I` — `16×10` px × 384 tiles)

Each `Set` sheet is `384` tiles (`24×16` grid of `16×10` cells):
- **Layer 2 (Opaque Background):** Sky gradients, distant mountain silhouettes, stone brickwork, cavern walls, and locked-door backing (`0x40` lock bit).
- **Layer 1 (Midground):** Decorative vines, pillars, waterfalls, torches, and pickup items (`0x20` flag).
- **Layer 0 (Foreground):** Walkable grass/stone ledges (`0x80` solid top), spikes/lava hazards (`0x40`), ladders (`0x20`), and doors (`0x40` + `L2 & 0x40` if locked).
- **HD Recreation Notes:** When upscaling `16×10` tiles (note the `1.6:1` aspect of each tile!), preserve the **bevelled stone edge highlights** (`#aa8822` top-left, `#442222` bottom-right) and **animated 28-byte tile strips** (lava ripples, shimmering water, flickering torches).

### 3.5 Status Panel HUD (`Screens/Panel` + `Sprites/Panel`)

The `320×40` bottom bar is framed in burnished gold/bronze (`#ff9900`, `#bb6600`, `#774400`) over a deep navy (`#000099`) and dark maroon (`#330000`) recess:
- **Score (`x = 32, 44, 56, 68, 80, 92; y = 12`):** 6 digits (`Sprites/Panel[0..9]`, `12×9` each).
- **3 Carryable Item Boxes (`x = 119, 130, 141; y = 20`):** Empty `10×13` dark-blue slot (`Panel[35]`) or item icon (`Panel[18..21]`, e.g. Key `18`), topped by up to 10 `2×1` quantity pips (`Panel[24]` at `y = 18`).
- **Amulet Slot (`x = 160, y = 15`):** Lit (`Panel[22]`) or dim (`Panel[23]`) `7×7` icon.
- **Bubble Selector & Counter (`x = 173, 184, 195; y = 7`):** Three `9×9` star icons (`29..31` dim, `32..34` lit for Red/Green/Blue) above a 2-digit counter (`x = 176, 188; y = 22`).
- **Timer Clock (`x = 229, y = 11`):** 8-frame rotating `7×7` clock hand (`Panel[10..17]`).
- **Lives Bar (`x = 288, y = 32` upward in 1px steps):** 10 vertical `2×3` pips (`Panel[26]` lower 7 brown, `Panel[27]` upper 3 cyan, `Panel[28]` empty).

### 3.6 Complete 23-Level (`LevelA–W`) & World Progression Matrix

Every `Levels/LevelX` file in `!TwinWorld` defines the level's starting coordinates `(sx, sy)`, starting world (`0 = Top`, `1 = Bottom`), active tileset pair (`SetA–I`), music track (`Tune0–6`), countdown timer, enemy spawn list (`104`-byte structs), portal teleport table (`16`-byte structs), and animated background tile strips (`28`-byte structs):

| Level | World / Biome | Tilesets (`FG` / `BG`) | Tune | Timer | Enemies | Portals | Anim Strips | Notes |
| :---: | :--- | :---: | :---: | ---: | ---: | ---: | ---: | :--- |
| `A` | World 1-1 (Forest / Caves) | `SetA` / `SetB` | `0` | 1500 | 24 | 12 | 38 | Intro forest, locked doors, keys, amulet |
| `B` | World 1-2 | `SetA` / `SetB` | `0` | 1700 | 29 | 34 | 93 | Multi-tier vertical shafts & portals |
| `C` | World 1-3 | `SetA` / `SetB` | `0` | 1700 | 38 | 17 | 78 | Dense flyer patrols & hidden caches |
| `D` | World 1-4 | `SetA` / `SetB` | `0` | 1700 | 45 | 14 | 19 | World 1 climax |
| `E` | Bonus Stage 1 | `SetB` only | `4` | 350 | 11 | 7 | 0 | Single-world bonus coin & potion sprint |
| `F` | World 2-1 (Highlands) | `SetC` / `SetD` | `1` | 1700 | 36 | 30 | 29 | Stone ruins & mossy battlements |
| `G` | World 2-2 | `SetC` / `SetD` | `1` | 1700 | 57 | 33 | 24 | Heavy ground & aerial enemy density |
| `H` | World 2-3 | `SetC` / `SetD` | `1` | 1300 | 61 | 21 | 31 | Tight timer, hazard pits |
| `I` | World 2-4 | `SetC` / `SetD` | `1` | 1500 | 51 | 13 | 29 | World 2 boss/guardian encounter |
| `J` | Bonus Stage 2 | `SetD` only | `4` | 350 | 10 | 14 | 112 | Animated waterfall/lava bonus vault |
| `K` | World 3-1 (Ember / Night) | `SetE` / `SetF` | `2` | 1700 | 55 | 14 | 42 | Shift from warm amber to crystal night |
| `L` | World 3-2 | `SetE` / `SetF` | `2` | 1700 | 64 | 11 | 32 | High monster count |
| `M` | World 3-3 | `SetE` / `SetF` | `2` | 1700 | 54 | 16 | 25 | Vertical ladder gauntlets |
| `N` | World 3-4 | `SetE` / `SetF` | `2` | 3000 | 50 | 11 | 34 | Extended maze |
| `O` | Bonus Stage 3 | `SetF` only | `4` | 1000 | 11 | 10 | 0 | Crystal bonus cavern |
| `P` | World 4-1 (Volcanic) | `SetG` / `SetH` | `3` | 1500 | 60 | 21 | 60 | Magma hazards & narrow ledges |
| `Q` | World 4-2 | `SetG` / `SetH` | `3` | 3000 | 53 | 22 | 69 | Complex portal network |
| `R` | World 4-3 | `SetG` / `SetH` | `3` | 3000 | 61 | 26 | 54 | Multi-key fortress gates |
| `S` | World 4-4 | `SetG` / `SetH` | `3` | 3000 | 60 | 17 | 56 | World 4 climax |
| `T` | Bonus Stage 4 | `SetH` only | `4` | 475 | 15 | 14 | 0 | Final bonus sprint |
| `U` | Endgame 1 (Iron Citadel) | `SetI` / `SetH` | `5` | 3000 | 67 | 30 | 33 | Steel-grey citadel & heavy guardians |
| `V` | Endgame 2 | `SetI` / `SetH` | `5` | 3000 | 68 | 34 | 36 | Peak enemy density |
| `W` | Final Sanctum | `SetI` / `SetH` | `6` | 3000 | 2 | 8 | 8 | Final boss confrontation & `Screens/End` |

---

## 4. High-Definition Audio Reproduction Guide

### 4.1 Tracker Engine Architecture (`Tunes/Tune0–6`)

Each `Tune` file is a self-contained 4-channel sample-based module:
- **Header:** `15` × 20-byte instrument headers (`0x000..0x12B`: sample offset, length, volume `0..64`, loop start, loop length — `loop_len == 1` indicates one-shot), order count at `0x12C`, order list (`0..N-1`) at `0x130..0x1AF`, and 64-row × 4-channel pattern data starting at `0x1B0` (`2` bytes per cell: `note = word >> 4`, `inst = word & 0xF`).
- **Pitch & Timing:** Played at **20,833 Hz** (`48 µs` VIDC period) with **6 VSyncs per row** (`120 ms` per row = `125 BPM` 16th-note feel). Pitch uses the exact 38-entry 16.16 phase-increment table at `&097A0`:
  - `0`: `0x00000001` (rest)
  - `1..12`: `0x2847` (`0.1573×`), `0x2AC0`, `0x2D41`, `0x2FE7`, `0x32D7`, `0x35D1`, `0x38F7`, `0x3C76`, `0x4000` (`0.2500×`), `0x43BE`, `0x47E7`, `0x4C1B`
  - `13..24`: `0x508F` (`0.3147×`), `0x5581`, `0x5A82`, `0x5FCE`, `0x65AF`, `0x6BA2`, `0x71EE`, `0x78EC`, `0x8000` (`0.5000×`), `0x877D`, `0x8FCE`, `0x9837`
  - `25..37`: `0xA11F` (`0.6294×`), `0xAB03`, `0xB504`, `0xBF9C`, `0xCB5E`, `0xD744`, `0xE3DD`, `0xF1D9`, `0x10000` (`1.0000×`), `0x10EFA`, `0x11F9C`, `0x1306F`, `0x1423F` (`1.2588×`).
- **Acorn 8-Bit Logarithmic PCM Decoding:** Each sample byte `b` encodes sign (`bit 0`), 4-bit mantissa (`bits 1..4`), and 3-bit chord (`bits 5..7`):  
  `linear = (-1)^(b & 1) * (((((b >> 1) & 15) * 2 + 33) << ((b >> 5) & 7)) - 33) / 4063.0`.
  Volume attenuation is applied **in logarithmic domain** (`SUBS R0, R0, R6`) before DAC lookup.

### 4.2 Musical & SFX Profiles for HD Audio Recreation

| Track / SFX | File | Role & Mood | Instrumentation & Acoustic Profile |
| :--- | :--- | :--- | :--- |
| **World 1 Theme** | `Tune0` | Title & Forest (`21` orders, `6` insts) | Upbeat medieval-fantasy synth; crisp plucked lute/harpsichord lead, warm square bassline, snappy noise snare/hi-hat |
| **World 2 Theme** | `Tune1` | Catacombs (`16` orders, `3` insts) | Driving minor-key arpeggios with two sustained looped pad/bass voices (`lstart=8478/7958`) and percussive stabs |
| **World 3 Theme** | `Tune2` | Highlands (`14` orders, `3` insts) | Syncopated bass + bright bell-lead with volume-attenuated (`vol=34`) harmonic backing |
| **World 4 Theme** | `Tune3` | Ruins (`9` orders, `4` insts) | Short, punchy percussive ostinato with staccato synth stabs |
| **Bonus Theme** | `Tune4` | Bonus stages `E,J,O,T` (`4` orders, `4` insts) | Fast, cheerful 4-bar loop with bright arcade lead |
| **World 5 Theme** | `Tune5` | Fortress (`14` orders, `5` insts) | Heroic march rhythm with layered synth brass and crisp percussion |
| **Final Theme** | `Tune6` | Endgame (`13` orders, `5` insts) | Urgent, dense 5-instrument climax with rapid bass runs |
| **Bubble Fire** | `Effects[0]` | `5,131` B (`~246 ms`) | Short frequency-swept pop/chirp (`800 Hz -> 220 Hz`) with airy release |
| **Jump / Bounce** | `Effects[1]` | `1,351` B (`~65 ms`) | Crisp upward pitch blip (`240 Hz -> 520 Hz`) |
| **Pickup / Door** | `Effects[2]` | `6,559` B (`~315 ms`) | Bright shimmering chime / arpeggiated sparkle |
| **Player Hurt** | `Effects[3]` | `3,189` B (`~153 ms`) | Gritty descending noise-modulated thud |
| **Empty / Locked** | `Effects[4]` | `725` B (`~35 ms`) | Dry low percussive click |
| **Amulet / Fanfare** | `Effects[5,6]` | `2,461` B / `599` B | Resonant crystal chime & short victory flourish |

---

## 5. Gameplay Mechanics, Controls & Level Structure

- **23 Levels (`A–W`):** Organized in 4 worlds of 4 main levels + 1 bonus level (`A–D` + `E`, `F–I` + `J`, `K–N` + `O`, `P–S` + `T`), followed by `U`, `V`, `W` (endgame).
- **Twin-World Switching:** Falling off the bottom of `TMap` (`y >= 160`) drops Ulopa into `BMap` at `y = 2`. Doors (`L0 & 0x40`) teleport between worlds or level zones via the level's 16-byte portal table (`p3..p4`); locked doors (`L2 & 0x40`) require a collected Key (`0x17B`).
- **Controls (Archimedes `OS_Byte 121` -> Modern):** `ArrowLeft/Right` (Walk), `ArrowUp` (Jump / Climb / Enter Door), `ArrowDown` (Crouch / Climb Down), `Space`/`Ctrl` (Fire Bubble), `Z` (Cycle Bubble), `M` (Summon Merchant for 100 pts), `P` (Pause).

---

## 6. Reference Decoders for Porting

```javascript
// Exact TwinWorld 3-layer column-major cell lookup (160x16x3)
function cellAt(mapBytes, col, row, layer) {
  const off = layer * 0x1400 + (col * 16 + row) * 2;
  const b0 = mapBytes[off], b1 = mapBytes[off + 1];
  return { flags: b0 & 0xFE, tid: ((b0 & 1) << 8) | b1 };
}

// Acorn 8-bit logarithmic PCM -> Float32 (-1..+1)
function decodeAcornLogByte(b) {
  const sign = (b & 1) ? -1 : 1;
  const mantissa = (b >> 1) & 0x0F;
  const chord = (b >> 5) & 0x07;
  return (sign * ((((mantissa << 1) + 33) << chord) - 33)) / 4063.0;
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
   - Map each of the 16/256 native palette indices to a **material PBR/cel-shading ramp** (e.g., matte cloth, brushed gunmetal, specular glass canopy, emissive plasma, weathered sandstone) rather than smooth airbrushing. Smooth gradients destroy retro readability; stepped 3-band or 4-band cel shading preserves it.
3. **Sub-Pixel Camera & 50 Hz Simulation Decoupling:**
   - Keep all physics, collision, gravity, timers, and AI state machines locked to a **deterministic 50 Hz (`20 ms`) fixed-timestep accumulator** (`PAL_STEP_MS = 20`).
   - Store `prevX, prevY` and `currX, currY` per entity and interpolate at `alpha = accumulator / 20` during the `requestAnimationFrame` render pass so 120 Hz / 144 Hz / 240 Hz displays look silky-smooth while retaining frame-exact 50 Hz Archimedes gameplay parity.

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

Before signing off on any HD recreation or WebAssembly/HTML5 port of this title, execute the following deterministic verification suite:

1. **50 Hz Traversal & Physics Parity:**
   - Measure edge-to-edge player traversal, jump apex height, terminal fall velocity, and projectile travel speed against the original Archimedes binary running at 50 Hz PAL (`20 ms/tick`).
   - Confirm zero speed drift on 60 Hz, 120 Hz, and 144 Hz monitors by verifying that `update50Hz()` executes strictly 50 times per second regardless of `requestAnimationFrame` cadence.
2. **Zero-Allocation Hot Loop & Heap Stability:**
   - Pre-allocate all entity pools (bullets, enemies, explosions, particles, floating popups) at startup using fixed-length `TypedArray`s or monomorphic object pools.
   - Verify zero garbage-collection hitches during intense multi-enemy waves or screen-clearing smart-bomb/explosion sequences.
3. **Deterministic PRNG & Replay Verification:**
   - Replace `Math.random()` inside simulation logic with a seeded 32-bit PRNG (`mulberry32` or the original ARM LFSR/LCG).
   - Log `(tick, inputBitmask)` pairs and confirm identical final `score`, `lives`, and entity positions across repeated runs.
4. **Desktop & Tablet Multi-Touch Safety:**
   - Verify `canvas.focus()` immediately follows overlay dismissal so `Space` and `Arrow` keys work on the very first frame without clicking the canvas a second time.
   - Verify `pointerId`-isolated touch pods, `window.blur` input clearing, and `localStorage` high-score persistence with graceful fallback.

# Terramex (1988) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2, RISC OS 2.00 / Arthur)  
**Publisher / Developer:** Grand Slam Entertainments Ltd. (1988)  
**Engine Archetype:** Category D — 2D Flip-Screen Puzzle-Adventure  
**Native Video Mode:** RISC OS Mode 9 (320×256, 4 bpp, 16-colour `VDU 19` Palette)  
**Native Audio:** RISC OS `Sound_Control` / Beep & Noise Effects  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*Terramex* is an eccentric, humour-filled flip-screen puzzle-adventure in which a giant asteroid is hurtling toward Earth—**28 days to impact**—and you must guide one of **five selectable explorers** (`EXP1RSC` through `EXP5RSC`) across a sprawling, interconnected world of deserts, canyons, caves, and laboratories to locate **Professor Eyestrain** and save the planet.

Unlike *TwinWorld* or *SWIV*, `!Terramex` uses **zero external compressed archives**: all code, room maps, `16×16` background tiles, and palette tables live inside a single `400,912`-byte uncompressed ARMv2 executable (`TERRACODE`), paired with five raw `32,768`-byte sprite banks (`EXP1RSC–EXP5RSC`). Recreating *Terramex* in HD requires:
1. **Exact `TERRACODE` `VDU 19` Palette:** Extracting the 48-byte RGB table at `0x007f4..0x00824` (written via `SWI 0` `OS_WriteC` `VDU 19, col, 16, r, g, b`), avoiding the garish neon colours of the default desktop palette.
2. **Sequential `32×32` Sprite Slicing (`EXP1RSC–EXP5RSC`):** Each `32,768`-byte file is **64 sequential `32×32` 4bpp frames** (`512` bytes/frame, `16` bytes/row), *not* a `256×256` 2D grid.
3. **Flip-Screen Room Graph & Bearer Puzzle Loop:** Preserving the item-swapping mechanic with your trailing **Bearer** (`S`), **VAC** personal flight pack over power nodes, and `F3`/`F4` speed toggle.

---

## 2. Binary Architecture & Memory Map

### 2.1 File Manifest

| File | Size (B) | Format | Role |
| :--- | ---: | :--- | :--- |
| `!Run` | 29 | Obey | `Dir <Obey$Dir>` / `Run TerraCode` |
| `!Sprites` | 1,132 | `&FF9` Sprite Area | 2 desktop icon sprites |
| `TERRACODE` | 400,912 | ARMv2 Absolute (`&8000`) | Game engine, `VDU 19` palette, room layouts, `16×16` tiles |
| `EXP1RSC`–`EXP5RSC` | 32,768 each | Raw 4bpp (`&FFD`) | 64 sequential `32×32` frames per explorer character |

### 2.2 `TERRACODE` Internal Layout

- **`0x00000..0x0C000`:** Uncompressed ARMv2 game engine (`AL-ratio = 0.72`). Includes `VDU 22, 9` (Mode 9), `VDU 23, 1, 0` (cursor off), `OS_Byte 19` (VSync), `OS_Byte 121` (keyboard scan), and `OS_Word 12/21`.
- **`0x007bc..0x00824`:** `VDU 19` palette loader (`16` entries × `3` bytes `R, G, B`).
- **`0x00c79` / `0x00e57` / `0x00e8b`:** Embedded strings (`"Cheat mode on!"`, `"TERRAMEX"`, `"Professor Eyestrain"`).
- **`0x18000..0x1FFFF`:** Flip-screen room tilemaps (16-bit tile indices referencing the tile bank).
- **`0x20000..0x3FFFF`:** `16×16` 4bpp background/foreground terrain tiles (`128` bytes per tile, `8` bytes/row).

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 Exact `TERRACODE` Mode 9 Palette (`0x007f4..0x00824`)

| Index | RGB | Hex | Semantic Role |
| :---: | :---: | :---: | :--- |
| `0` | `(0, 0, 0)` | `#000000` | Transparent sprite key / deep outline shadow |
| `1` | `(32, 192, 64)` | `#20c040` | Bright cactus & jungle foliage |
| `2` | `(0, 128, 0)` | `#008000` | Midground scrub & shaded leaves |
| `3` | `(224, 224, 0)` | `#e0e000` | Bright sun / gold / power node pulse |
| `4` | `(160, 160, 0)` | `#a0a000` | Khaki pith helmet / ochre highlight |
| `5` | `(96, 96, 192)` | `#6060c0` | Mid-sky gradient blue |
| `6` | `(0, 0, 192)` | `#0000c0` | Upper zenith sky blue |
| `7` | `(224, 128, 128)` | `#e08080` | Warm skin / peach highlight |
| `8` | `(224, 96, 96)` | `#e06060` | Skin shadow / terracotta accent |
| `9` | `(224, 128, 0)` | `#e08000` | Bright desert sand / orange rock |
| `10` | `(160, 96, 0)` | `#a06000` | Mid sandstone / tan uniform |
| `11` | `(128, 64, 0)` | `#804000` | Dark cliff / leather boots / mesa shadow |
| `12` | `(0, 0, 0)` | `#000000` | Black outline / cave interior |
| `13` | `(128, 128, 128)` | `#808080` | Stone grey / metallic machinery |
| `14` | `(96, 224, 224)` | `#60e0e0` | Horizon cyan / water / VAC glow |
| `15` | `(224, 224, 224)` | `#e0e0e0` | Crisp white / cloud / shirt highlight |

### 3.2 Explorer Characters & Sprite Strips (`EXP1RSC–EXP5RSC`)

Each explorer sheet contains **64 `32×32` frames** (`0..63`), where **index `0` and `12` are transparent**:
- **Frames `0..3` (Walk Left — flip horizontally for Right):** Classic 4-frame British-explorer stride wearing a **wide-brimmed khaki pith helmet** (`#a0a000` / `#e0e000`), **safari jacket & shorts** (`#a06000` / `#e08000`), **peach face** (`#e08080` / `#e06060`), and **dark leather boots** (`#804000`) with swinging arms and crisp `1px` black outline.
- **Frames `4..7`:** Idle / front-facing / turning transitions.
- **Frames `8..19`:** Climbing ladders, pushing boulders, interacting with switches, and carrying items overhead.
- **Frames `20..27` (incl. `21` VAC Flight):** Airborne hover pose with legs tucked and **VAC jetpack/levitation** cyan exhaust (`#60e0e0`).
- **Frames `28..63`:** Hazard reactions, falling, dizzy/stunned loops, and victory animations.
- **5 Distinct Explorers (`EXP1RSC–EXP5RSC`):** Each file customises the explorer's outfit, hat style, hair/beard colour, and personality (pith-helmeted archaeologist, safari ranger, mountaineer, desert scout, and lab-coat eccentric).
- **Bearer NPC:** Follows 34 px behind the player carrying a second inventory item; shares the `32×32` explorer anatomy with a backpack/bundle pose.
- **HD Recreation Notes:** Upscale to `128×128` (`4×`) or `256×256` (`8×`) retaining the **bold cartoon-adventure ink outlines**, **two-tone cel shading** on clothing, and **warm sunset desert lighting**.

### 3.3 `EXP1RSC–EXP5RSC` 64-Frame Animation Strip Breakdown

| Frame Range | Action / State | Visual & Anatomical Detail |
| :---: | :--- | :--- |
| `0..3` | **Walk Cycle (Left)** | 4-frame stride: arms swing in opposition to knees; khaki pith helmet (`#a0a000`/`#e0e000`) bobs `1 px` vertically on contact frames `1` and `3`; boots (`#804000`) lift cleanly off ground. Mirror horizontally for Right. |
| `4..7` | **Idle / Turn** | Front-facing and 3/4-profile standing poses showing backpack straps, safari jacket pockets, and facial expression. |
| `8..15` | **Climb / Ladder** | Back-facing and side-facing climbing poses with alternating raised arms (`8..11`) and rope/vine shimmy (`12..15`). |
| `16..19` | **Interact / Push** | Leaning forward with both hands extended to push boulders, pull levers, or swap items with the **Bearer**. |
| `20..27` | **Jump & VAC Flight** | Frame `21` is the iconic airborne **VAC levitation pose** (knees tucked, arms balancing, glowing cyan `#60e0e0` thruster plume beneath boots). |
| `28..39` | **Swim / Crouch / Duck** | Low-profile crouch (`28..31`) and paddling/wading frames (`32..39`) for oasis/river crossings. |
| `40..55` | **Hazard / Dizzy / Fall** | Comic slapstick reactions: spinning stars, flattened/squashed impact frames, and tumbling falls. |
| `56..63` | **Victory / Emote** | Waving pith helmet and celebratory hops upon reaching **Professor Eyestrain**. |

### 3.4 `TERRACODE` Tile Bank (`0x20000`) & Flip-Screen Room Architecture

Inspecting `TERRACODE` from `0x18000` to `0x3FFFF` reveals how rooms are constructed:
- **Room Grid (`0x18000..0x1FFFF`):** Each flip-screen room is stored as a compact array of 16-bit tile descriptors (`0x0574`, `0x0575`, `0x0581`, `0x0582`, `0x059a`, `0x0378`, etc.) referencing `16×16` 4bpp tiles in the `0x20000` bank.
- **Tile Types (`0x20000..0x3FFFF`):**
  - **Solid Rock & Sandstone Platforms:** Layered `#e08000` top crust, `#a06000` speckled rock face, and `#804000` undercut shadows.
  - **Cacti & Oasis Flora:** Bright `#20c040` ribbed cactus trunks with `#008000` shaded arms and `#e0e000` desert blossoms.
  - **Power Nodes (VAC Launch Pads):** Metallic `#808080` plates inlaid with pulsing `#e0e000` / `#60e0e0` energy coils.
  - **Laboratory & Ruins:** Stepped `#808080` / `#e0e0e0` masonry blocks, arched doorways, and subterranean pipes leading to Professor Eyestrain's hidden bunker.

---

## 4. High-Definition Audio Reproduction Guide

Because *Terramex* is an atmospheric flip-screen puzzle-adventure set under an impending asteroid impact:
1. **Environmental Ambience (48 kHz Stereo):** Layer a gentle, wide-stereo desert breeze (band-passed pink noise sweeping slowly between `250 Hz` and `650 Hz` over an `8 s` LFO) that crossfades into a subtle, resonant subterranean cave drone (`65 Hz` + `97.5 Hz` fifth) when entering underground rooms.
2. **Foley & Action Cues:**
   - **Footsteps:** Soft, dry sandy crunch (`35 ms` high-passed noise burst at `2.4 kHz`) synced to walk frames `1` and `3`.
   - **Jump (`Space`):** Crisp `90 ms` upward square/triangle sweep (`320 Hz -> 560 Hz`).
   - **VAC Hover (`ArrowUp` / `P` over Power Node):** Shimmering dual-oscillator hum (`110 Hz` sawtooth + `220 Hz` triangle through a `400 Hz` resonant low-pass filter) with subtle `6 Hz` vibrato.
   - **Bearer Item Swap (`S`):** Playful two-tone wooden/metallic clink (`580 Hz -> 820 Hz`, `80 ms`).
   - **Asteroid Countdown Warning:** Deep, ominous brass/bell toll (`130.8 Hz` C3 + `196 Hz` G3) every time a day ticks off the 28-day clock.

---

## 5. Gameplay Mechanics, Puzzles & Controls

- **28-Day Countdown:** Ticks down continuously unless **Cheat mode on!** (`TERRACODE` `0x00c79`) is enabled.
- **Inventory & Bearer (`S`):** Player holds 1 active item (starting with **VAC**); pressing `S` near the **Bearer** swaps your active item (`Formula Note`, keys, tools) with the Bearer's pack.
- **VAC Flight:** Standing over a **Power Node** while holding **VAC** and pressing `Up` (`P` / `ArrowUp`) lifts the explorer into vertical flight to reach high ledges.
- **Controls (Original -> Modern):** `Z`/`X` or `ArrowLeft`/`ArrowRight` (Move), `P`/`L` or `ArrowUp`/`ArrowDown` (VAC Fly/Descend), `Space` (Jump), `S` (Swap with Bearer), `F3`/`F4` (Fast/Normal speed), `Esc` (Pause).

---

## 6. Reference Decoder for Porting

```python
# Decode EXP1RSC..EXP5RSC (64 sequential 32x32 4bpp frames, 512 B each)
def decode_terramex_sheet(raw_bytes, pal_rgb):
    sheet = bytearray(256 * 256 * 4)
    for f in range(64):
        gx, gy = (f % 8) * 32, (f // 8) * 32
        frame = raw_bytes[f * 512 : (f + 1) * 512]
        for y in range(32):
            for x in range(32):
                b = frame[y * 16 + (x // 2)]
                col = (b >> 4) if (x & 1) else (b & 0x0F)
                r, g, bl = pal_rgb[col]
                a = 0 if col in (0, 12) else 255
                idx = ((gy + y) * 256 + (gx + x)) * 4
                sheet[idx:idx+4] = bytes((r, g, bl, a))
    return sheet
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


---

## 9. Deep World Design, Explorer Roster & Puzzle Chain (`Terramex`)

To recreate *Terramex* in high resolution while preserving its quirky 1988 British adventure charm, implement these exact visual, narrative, and mechanical details:

### 9.1 The Five Selectable Explorers (`EXP1RSC–EXP5RSC`)
Each `32,768`-byte sprite file defines a complete 64-frame (`32×32` 4bpp) character using the `TERRACODE` `VDU 19` palette (`0x007f4..0x00824`):
1. **`EXP1RSC` (The Classic Pith-Helmet Explorer):** Khaki safari jacket (`#a06000`), wide-brimmed pith helmet (`#a0a000` / `#e0e000`), dark boots (`#804000`), and warm peach face (`#e08080`). Ideal reference silhouette for HD vector/pixel-art tracing.
2. **`EXP2RSC` (The Desert Ranger):** Darker olive/umber tunic with contrasting trim and rugged field hat.
3. **`EXP3RSC` (The Mountaineer / Alpine Scout):** High-contrast cool-blue (`#6060c0` / `#60e0e0`) accents and climbing gear.
4. **`EXP4RSC` (The Oasis Adventurer):** Bright sandstone/orange (`#e08000`) vest and white (`#e0e0e0`) tropical shirt.
5. **`EXP5RSC` (The Eccentric / Professor's Colleague):** Lab-coat / bright highlight (`#e0e0e0` / `#808080`) silhouette—also suitable as the visual base for **Professor Eyestrain** in the final bunker.

### 9.2 Flip-Screen Room Biome & Tile Art Direction (`0x20000`)
*Terramex* is divided into distinct interconnected flip-screen zones rather than a single scrolling strip. In an HD recreation, each screen (`320×256` native -> `2560×2048` 4K) should feature:
- **Zone 1 — Sun-Baked Desert & Mesas:** Three-stop stepped sky (`#0000c0` -> `#6060c0` -> `#60e0e0`), hard-edged `#e0e000` sun disc, flat-topped `#804000` mesas, ribbed `#20c040` / `#008000` saguaro cacti, and layered sandstone platforms (`16×16` tiles from `0x20000`).
- **Zone 2 — Oasis & Jungle Canopy:** Deep emerald foliage (`#008000` / `#20c040`), reflective `#60e0e0` / `#0000c0` water pools, and rope bridges spanning chasm pits.
- **Zone 3 — Subterranean Caves & Ancient Ruins:** Dark `#000000` cavern backdrops framed by `#808080` cut-stone blocks, glowing `#e0e000` crystals, and vertical ladders (`EXP*RSC` frames `8..15`).
- **Zone 4 — Professor Eyestrain's Underground Lab:** Industrial `#808080` / `#e0e0e0` metal plating, blinking `#e0e000` / `#60e0e0` control consoles, and the Professor's shelter.

### 9.3 Complete Item & Puzzle Progression Rules
1. **The Bearer & Two-Slot Inventory (`S`):**
   - The player can hold only **one active item** at a time. Your loyal **Bearer** trails `~34 px` behind, carrying a **second item**.
   - Pressing `S` swaps your held item with the Bearer's item, accompanied by a crisp two-tone chime (`580 Hz -> 820 Hz`).
2. **VAC Personal Flight Pack & Power Nodes:**
   - When holding the **VAC**, standing over any pulsing **Power Node** (`#808080` pad with `#e0e000` coils) and pressing `ArrowUp` / `P` engages vertical levitation (`frame 21`), allowing access to upper cave ledges and mesa bridges.
3. **28-Day Asteroid Countdown & Speed Toggle (`F3` / `F4`):**
   - The HUD displays `IMPACT: 28d 00h` ticking down in real time (`10` in-game minutes per 50 Hz second). `F3` activates Fast Walk (`2.8 px/tick`), `F4` restores Normal Walk (`1.7 px/tick`), and `"Cheat mode on!"` freezes the countdown.
4. **Screen-Edge Transitions:** Walking off the left, right, top, or bottom edge of a room flips immediately (`1` frame, zero fade delay) into the adjacent room in the N/S/E/W connectivity graph, repositioning the Bearer smoothly beside the explorer.


---

## 10. `TERRACODE` (`400,912` B) SWI Interface, Key Scan & 4K Visual Polish

### 10.1 Verified `TERRACODE` SWI & Hardware Calls
- **`SWI &00` (`OS_WriteC`):** Issues `VDU 22, 9` (Mode 9), `VDU 23, 1, 0` (cursor off), and `VDU 19` palette definitions (`0x007bc..0x00824`).
- **`SWI &06` (`OS_Byte`):** Polls `OS_Byte 121` (`&79`) for internal keycodes (`Z`, `X`, `P`, `L`, `Space`, `S`, `F3`, `F4`, `Esc`) and waits for VSync (`OS_Byte 19`).
- **`SWI &07` (`OS_Word`):** Configures palette & hardware timers (`0x005a0`, `0x01790`, `0x06694`, `0x0674c`).
- **`SWI &1F` / `&31` / `&36`:** Claims event/ticker vectors and queries VDU variables (`XWindLimit`, `YWindLimit`, `ScreenStart`).

### 10.2 Complete Explorer & Bearer 4K Remastering Guide
- **Explorer Silhouette Fidelity:** Each of the 5 explorers (`EXP1RSC–EXP5RSC`) must retain its iconic `1:1` head-to-body cartoon-adventure proportions (oversized pith helmet/hat, expressive eyes, clearly readable backpack/held-item silhouette, and distinct swinging boots).
- **Parallax & Atmospheric Depth:** While the original 1988 Archimedes engine flips static `320×256` Mode 9 rooms, a 4K HD recreation should preserve the instant flip-screen room transitions while rendering multi-plane parallax within each room:
  - **Far Plane (`0.25×`):** Stepped Mode 9 cobalt-to-cyan sky (`#0000c0` -> `#6060c0` -> `#60e0e0`), crisp `#e0e000` desert sun, and distant flat-topped `#804000` mesas.
  - **Mid Plane (`0.6×`):** Weathered sandstone spires, oasis palms, and ancient carved monoliths.
  - **Playfield Plane (`1.0×`):** Crisp `16×16` tiles (`TERRACODE` `0x20000`) with high-contrast walkable top edges, ribbed `#20c040` cacti, and glowing `#e0e000` / `#60e0e0` **Power Nodes**.
- **28-Day Asteroid Sky Progression:** As days tick down from `28d 00h` toward `0d 00h`, subtly enlarge the approaching asteroid in the upper-right sky and shift ambient lighting slightly warmer toward impact—giving immediate visual tension without cluttering the clean Mode 9 HUD.
- **Bearer AI & Item Clarity:** Display a crisp floating icon above both the Explorer and the Bearer showing their currently held items (`VAC`, `Formula Note`, `Key`, `Rope`, `Dynamite`) so players never forget what they are carrying before pressing `S` to swap.


---

## 11. Room-by-Room Visual Composition, Hazard Design & Audio Foley (`Terramex`)

### 11.1 High-Resolution Room Composition & Lighting Rules
When painting or procedurally generating *Terramex* rooms at 4K (`2560×2048` or `2880×2160` 4:3), follow the exact visual grammar of `TERRACODE`:
1. **Hard-Edged Mode 9 Silhouette Contrast:** Every foreground platform, boulder, cactus, and ladder must use dark `#804000` / `#000000` undersides against `#e08000` / `#a06000` sunlit tops so walkable surfaces are unmistakable at a glance.
2. **Animated Environmental Landmarks:**
   - **Power Nodes:** Recessed `#808080` metallic floor plates with twin `#e0e000` / `#60e0e0` pulsing coils (`8`-tick strobe) that emit faint vertical cyan sparkles to telegraph **VAC** flight zones.
   - **Oasis Pools & Underground Springs:** Shimmering `#0000c0` -> `#6060c0` -> `#60e0e0` water bands with animated surface ripples.
   - **Professor Eyestrain's Camp (`profX`):** Canvas expedition shelter (`#804000` frame, `#e0e0e0` roof) flanked by blinking scientific instruments and the Professor sprite (`EXP5RSC` variant).

### 11.2 Hazard & Enemy Archetypes in 4K
- **Desert Scorpions, Snakes & Rockfalls:** Compact `16×16` to `32×24` sprites rendered in warm `#e06060` / `#804000` / `#e0e000` hues with crisp 2-frame or 4-frame patrol cycles.
- **Bottomless Chasms & Spike Pits:** Clearly bordered by jagged `#808080` stone teeth or warning markers (`#e0e000`).
- **Slapstick Collision Feedback:** On hazard contact, trigger frames `40..55` (dizzy stars / comic squash) accompanied by a descending `300 Hz -> 90 Hz` comical slide-whistle cue (`180 ms`) rather than harsh gore.

### 11.3 Detailed UI, HUD & Touch Controls
- **Minimal Top HUD (`24 px`):** Displays `ITEM: <Active Item>` (plus `[CHEAT]` badge when active), `IMPACT: XXd XXh` countdown in crisp monospace, and `AUDIO` / `PAUSE` / `CONTROLS` buttons.
- **Desktop & Tablet Controls:** `ArrowLeft/Right` or `Z`/`X` (Walk), `ArrowUp` / `P` (VAC Fly over Power Nodes), `ArrowDown` / `L` (Descend), `Space` (Jump), `S` (Swap Item with Bearer), `F3`/`F4` (Fast/Normal speed), `Esc` (Pause). Touch devices use a left D-pad pod and right `JUMP` + `SWAP` action buttons.


---

## 12. Detailed UI/UX, Attract Loop & Remastering Reference (`Terramex`)

### 12.1 Attract Mode & Translucent Start Overlay
- Behind `#start-overlay`, render a live, animated 50 Hz Mode 9 desert vista with gently drifting clouds/mesas, pulsing `#e0e000` Power Node coils, and an idle explorer sprite (`EXP1RSC`–`EXP5RSC`) breathing/looking around.
- Allow selecting any of the 5 explorers (`EXP1RSC`–`EXP5RSC`) and toggling `"Cheat mode on!"` directly from the Start overlay before dismissing it with `PLAY` (which immediately calls `unlockAudio()`, `canvas.focus()`, and starts the 28-day countdown).

### 12.2 High-Resolution Audio & Visual Polish Checklist
1. **Explorer Colour Preservation:** Verify every pixel of `EXP1RSC`–`EXP5RSC` uses the exact `TERRACODE` `0x007f4..0x00824` `VDU 19` 16-colour palette (no neon desktop fallback colours).
2. **Sequential Frame Slicing:** Verify all 64 frames (`512` B each, `32×32` px, `16` B/row) slice cleanly with zero vertical or horizontal wrapping.
3. **Direction Mirroring:** Verify walk frames `0..3` face **Left** naturally and mirror horizontally (`scale(-1, 1)`) when moving **Right**.
4. **48 kHz Audio Mastering:** Synthesise the desert wind bed (`250–650 Hz` LFO-swept pink noise), sandy footsteps, `Space` jump chirp, `VAC` hover oscillator, and `S` Bearer swap chime through a unified `DynamicsCompressorNode`.


---

## 13. Complete `TERRACODE` Reference Loop & Audio-Visual Cue Table (`Terramex`)

### 13.1 50 Hz PAL Simulation & Flip-Screen Loop
```javascript
// Exact Terramex 50 Hz PAL simulation step (20 ms/tick)
function updateTerramex50Hz(State, keys, keysJust, playTone) {
  State.tick++;
  if (keysJust.has('F3')) State.fast = true;
  if (keysJust.has('F4')) State.fast = false;
  if (!State.cheat && State.tick % 50 === 0) {
    State.minsLeft = Math.max(0, State.minsLeft - 10);
  }
  const p = State.player;
  const spd = State.fast ? 2.8 : 1.7;
  p.vx = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyZ')) { p.vx = -spd; p.facing = -1; p.frame += 0.18; }
  if (keys.has('ArrowRight') || keys.has('KeyX')) { p.vx = spd; p.facing = 1; p.frame += 0.18; }
  const overPower = State.nodes.some((nx) => Math.abs(p.x - nx) < 28);
  if ((keys.has('ArrowUp') || keys.has('KeyP')) && overPower && p.item === 'VAC') {
    p.vy = -1.6;
  } else if (keys.has('ArrowDown') || keys.has('KeyL')) {
    p.vy = 2.0;
  } else if (keysJust.has('Space') && p.y >= 163) {
    p.vy = -4.2;
    playTone(320, 560, 0.09);
  } else {
    p.vy = Math.min(4.0, p.vy + 0.22);
  }
  p.x += p.vx; p.y = Math.min(164, p.y + p.vy);
  if (p.y >= 164) { p.y = 164; if (p.vy > 0) p.vy = 0; }
  if (keysJust.has('KeyS') && Math.abs(p.x - State.bearer.x) < 40) {
    const tmp = p.item; p.item = State.bearer.item; State.bearer.item = tmp;
    playTone(580, 820, 0.08);
  }
  State.bearer.x += (p.x - 34 - State.bearer.x) * 0.04;
}
```

### 13.2 Audio & Visual Cue Synchronisation Matrix
| Event | Visual Cue (`EXP*RSC` / Screen) | Audio Cue (`48 kHz` Synthesis) |
| :--- | :--- | :--- |
| **Walk Step** | Frames `1` and `3` foot contact | `35 ms` `2.4 kHz` high-passed sand crunch (`-18 dB`) |
| **Jump** | Frame `21` tuck / lift-off | `90 ms` square sweep `320 Hz -> 560 Hz` |
| **VAC Levitation** | Frame `21` + cyan `#60e0e0` thruster plume | Continuous `110 Hz` + `220 Hz` LPF hover pad |
| **Bearer Swap (`S`)** | Floating item icon exchange above Explorer & Bearer | `80 ms` two-note chime `580 Hz -> 820 Hz` |
| **Day Elapsed** | HUD `IMPACT: XXd XXh` decrements | `130.8 Hz` + `196 Hz` low bell toll |
| **Hazard Hit** | Frames `40..55` dizzy / squashed reaction | `180 ms` descending slide-whistle `300 Hz -> 90 Hz` |

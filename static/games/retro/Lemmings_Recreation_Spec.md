# Lemmings (1991) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2 / ARM3, RISC OS 2.00 / 3.11)  
**Publisher / Developer:** Krisalis Software Ltd. / DMA Design (1991)  
**Engine Archetype:** Category E — Pixel-Mask Destructible Terrain & 100-Entity State Machine  
**Native Video Mode:** RISC OS Mode 12 (640×256, 4 bpp, 16-colour VIDC Palette, 2:1 tall pixels -> 4:3 CRT)  
**Native Audio:** 4-Channel ProTracker `M.K.` Modules (`LEMMUS0` `"lemms"`, `LEMMUS1` `"extras"` via `MusicModule2`) + Digitised SFX (`SampdatP`)  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*Lemmings* on the Acorn Archimedes is a pixel-exact conversion of DMA Design's puzzle classic running in **Mode 12 (`640×256`, 16 colours)**, where every terrain pixel is simultaneously visual artwork and collision mask. Up to **100 autonomous Lemmings** pour from a trapdoor and march toward an exit while the player assigns **8 classic skills** (Climber, Floater, Bomber, Blocker, Builder, Basher, Miner, Digger) via mouse-driven skill icons.

Recreating *Lemmings* in high resolution (`1080p`/`4K`) and 48 kHz audio requires strict adherence to five core Archimedes invariants verified in `!Lemmings`:
1. **Mode 12 Aspect Ratio (`640×256` -> `4:3`):** Mode 12 pixels are **2:1 tall rectangular**. In any HD or pixel-exact port, render at `640×256` internally and scale vertically `2×` (`640×512` -> `4:3` CSS) so Lemmings, arches, and circular UI buttons are never squashed.
2. **Destructible vs. Steel Pixel Mask:** Every terrain pixel must distinguish **Empty (0)**, **Destructible Dirt/Brick (1)**, **One-Way Left/Right (2/3)**, and **Indestructible Steel (4)** so Bashers, Miners, Diggers, and Bombers carve exact pixel tunnels.
3. **Frame-Exact Lethal Fall Height (`~63` native px):** A falling Lemming without a **Floater** umbrella must survive falls up to ~62 px and splat fatally at `>= 63` px.
4. **Authentic `LemBoot` Palettes & `LemGrafix` Tilesets:** Preserving the 5 terrain themes (`ArcGrn1P–5P` / `ArcObj1P–5P`: Dirt, Fire, Marble, Pillar, Crystal) plus the 4 special crossover levels (`SPECIAL0–3`, including *Menacing*, *Shadow of the Beast*, *Awesome*).
5. **ProTracker Soundtracks (`LEMMUS0` & `LEMMUS1`):** Recreating all classic tunes (`"lemms"` and `"extras"`) with their verified SoundTracker instrument rosters.

---

## 2. Binary Architecture, Modules & File Manifest

### 2.1 File Manifest (`61` Verified Files)

| Path | Size (B) | Role |
| :--- | ---: | :--- |
| `!Run` / `!RunCold` | 563 / 532 | Loads `MemMod` (`TequeMemory`), `musmod2` (`MusicModule2`), sets `WimpSlot 664K`, runs `LemBoot` |
| `Boot` / `LemBoot` | 952 / 4,492 | Uncompressed ARMv2 bootstrap, Mode 12 setup, custom crunch unpacker, Krisalis/Psygnosis palettes |
| `LRestMouse` | 56 | Restores RISC OS mouse pointer bounds on exit |
| `MemMod` / `musmod2` | 628 / 13,004 | Relocatable Modules (`TequeMemory 1.00`, `MusicModule2 1.02`, SWI `&41C40`) |
| `ToDesk` | 30 | Tokenised BBC BASIC V desktop return utility |
| `Lemmings/DmaLogo`, `Krisalis`, `Psygno` | 5,964 / 3,708 / 6,452 | Crunched intro logos (DMA Design, Krisalis, Psygnosis) |
| `Lemmings/LemProg` | 68,772 | Crunched main ARMv2 game engine |
| `Lemmings/LemGrafP` | 7,804 | Lemming sprite animations (Walk, Climb, Float, Dig, Bash, Mine, Build, Block, Explode, Splat) |
| `Lemmings/SampdatP` | 58,072 | Crunched digitised SFX bank ("Let's go!", "Oh no!", "Yippee!", splat, chink, boing) |
| `Lemmings/OddTable` | 4,480 | Level difficulty ordering & password/rating tables (Fun, Tricky, Taxing, Mayhem) |
| `LemGrafix/ArcGrn1P–5P` | 10,448–14,664 | 5 terrain tilesets (Dirt, Hell/Fire, Marble, Pillar, Crystal) |
| `LemGrafix/ArcObj1P–5P` | 9,056–13,428 | 5 interactive object sets (Trapdoors, Exits, Water, Lava, Traps, Shredders) |
| `LemGrafix/Arcpan1p` | 1,532 | Bottom Mode 12 skill-bar & minimap panel |
| `LemGrafix/SPECIAL0–3` | 18,980–34,696 | 4 full-screen custom artwork levels |
| `LemLevels/LEMMUS0`, `LEMMUS1` | 152,808 / 75,950 | Uncompressed 4-channel ProTracker `M.K.` music modules |
| `LemLevels/LEVEL000–024` | 1,184–5,368 | 25 level data files + `LEVELDAT` (`4,756` B) + `MUSINFO` (`258` B) |

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 `LemBoot` Verified VIDC Palettes (`0x8c40` & `0x8cd8`)

- **Krisalis / In-Game Palette (`LemBoot` `0x8c40`):**  
  `#000000` (void), `#00aa88` / `#00cc88` (Lemming green hair!), `#4488aa` (blue tunic), `#ccaa66` / `#eeeeaa` (skin & sand), `#aa6644` / `#884400` (earth/brick), `#ee6644` / `#cc0000` (fire/lava), `#0000ee` (water/sky).
- **Psygnosis / Menu Palette (`LemBoot` `0x8cd8`):**  
  Rich gold, amber, and sapphire gradient (`#000000`, `#002244`, `#224466`, `#446688`, `#88aacc`, `#eeeeaa`, `#ccaa00`, `#ee6600`).

### 3.2 Lemming Sprite Anatomy & 10+ Animation States (`LemGrafP`)

In Mode 12 (`640×256` with `2:1` tall pixels -> `16×20` effective screen aspect), each Lemming is a **vivid, unmistakable miniature character**:
- **Signature Silhouette:**
  - **Bright Emerald Hair (`#00cc44` / `#00aa88`):** Swept-forward tuft framing a **tiny peach face (`#eeeeaa` / `#ccaa66`)**.
  - **Royal Blue Tunic (`#0044cc` / `#4488aa`):** Simple A-line smock that contrasts sharply against brown earth, grey marble, and red brick.
  - **White/Tan Feet:** Alternating 8-frame pixel stride (`1 px` per tick horizontal speed).
- **Required HD Animation States:**
  1. **Walker (`8` frames):** Brisk march; climbs `1–6 px` steps automatically, turns around on walls `>= 7 px` or **Blocker** hitboxes.
  2. **Climber (`8` frames):** Scales vertical walls hand-over-hand; flips over the top lip or falls if hitting an overhang.
  3. **Floater (`4+4` frames):** Opens a bright **striped umbrella** above the head after falling `~16` ticks, slowing descent to `2 px/tick` safely.
  4. **Bomber (`16` countdown + `1` explosion + particles):** Displays floating `5..1` digits above the head, pauses (`"Oh no!"`), and detonates an **oval crater** (`~16×22` native px) into non-steel terrain, scattering 80 coloured pixel sparks.
  5. **Blocker (`16` frames):** Stands with arms outstretched (`left/right` traffic cop wave), creating an invisible `10×16` solid reversal wall for other Lemmings.
  6. **Builder (`16` frames):** Places `12` diagonal `6×1` brick steps upward (`1` step every 16 frames), shrugging if head hits ceiling or bricks run out (playing `"chink"` warning on final 3 bricks).
  7. **Basher (`32` frames):** Swings horizontally forward, carving `~6 px` wide tunnels across dirt/one-way walls; stops when reaching air or **Steel** (playing metallic `"ting!"`).
  8. **Miner (`24` frames):** Swings a **pickaxe** diagonally downward (`2:1` slope), carving staircase tunnels.
  9. **Digger (`16` frames):** Drills straight downward with hands/drill, leaving a vertical shaft (`9 px` wide).
  10. **Splatter (`16` frames) & Drowner (`16` frames):** Comic pancake splat on lethal falls (`>= 63 px`) and splash bubbles in water/lava hazards.

### 3.3 The 5 Terrain Biomes (`ArcGrn1P–5P` & `ArcObj1P–5P`)

1. **Set 1 — Dirt & Grass:** Rich brown soil (`#884400` / `#aa6644`) topped with lush `#00cc44` moss, wooden trapdoors, stone exits, and blue rippling water pools.
2. **Set 2 — Fire / Hell:** Charcoal volcanic rock, glowing `#ee4400` / `#ffcc00` magma rivers, iron chains, and horned demon-mouth exits.
3. **Set 3 — Marble / Temple:** Cool grey-green veined marble pillars (`#88aa88` / `#aaccee`), Greek pediments, and swinging/crushing traps.
4. **Set 4 — Pillar / Classic Stone:** Bright cyan-blue and sandstone blocks, mechanical gears, and industrial shredders.
5. **Set 5 — Crystal / Ice:** Faceted translucent `#66ccff` / `#ffffff` crystal formations and laser/electrocuting hazards.

### 3.4 Bottom Mode 12 Panel (`Arcpan1p`) & Minimap

- **Skill Bar (Left to Right):** Release Rate `-` / `+` (`0..99`), **8 Skill Buttons** (each showing icon + remaining count `00..99` + white active border), **Pause (`||`)**, and **Nuke (`☢` — double-click to trigger 5-second countdown on all Lemmings)**.
- **Live Minimap (Bottom-Right):** Real-time `104×20` scaled view of the entire `1600×160` level terrain + green/white dots for every Lemming + draggable viewport rectangle.

---

## 4. High-Definition Audio Reproduction Guide

### 4.1 Verified ProTracker `M.K.` Modules (`LEMMUS0` & `LEMMUS1`)

Both music files are uncompressed **4-channel Amiga/Archimedes ProTracker `.mod` (`M.K.`)** files played via `musmod2` (`MusicModule2`):

1. **`LEMMUS0` (`"lemms"`, `152,808` B, `77` song positions, `64` patterns):**
   - **Verified Sample Roster (`14` instruments):**
     - `ST-01:sy77softsax.ss` (`11,672` B) — Warm Yamaha SY77 FM saxophone lead
     - `ST-01:sy77icepian.ss` (`17,914` B) — Sparkling FM electric/ice piano chords
     - `ST-01:sy77-synbas2.ss` (`10,946` B) — Punchy FM synth bass
     - `ST-01:tftrumpet.ss` (`4,080` B) & `ST-01:starbrassmajor` (`5,888` B) — Bright brass fanfares
     - `ST-01:vibe2` (`3,488` B), `ST-01:flute` (`2,578` B), `ST-01:mixsynth3` (`1,440` B), `ST-01:stork` (`8,046` B), `ST-01:dogbark1` (`2,548` B)
     - **Percussion:** `ST-01:kicknoise1` (`4,946` B), `ST-01:tsnare1` (`5,402` B), `ST-01:tsnare2` (`5,734` B), `ST-01:tshaker` (`1,506` B).
   - **Musical Feel:** Upbeat, whimsical classical/synth-pop arrangements (evoking *Can-Can*, *Dance of the Reed Flutes*, *Rondo Alla Turca*, and *How Much Is That Doggie in the Window?*—note `dogbark1`!).
2. **`LEMMUS1` (`"extras"`, `75,950` B, `25` song positions, `16` patterns):**
   - **Verified Sample Roster (`13` instruments):**
     - `ST-01:b2bal2` (`5,858` B), `ST-01:b2bal` (`3,294` B), `ST-01:b1min` (`3,882` B), `ST-01:b1maj` (`3,620` B), `ST-01:b1bass` (`3,664` B), `ST-01:b1pan` (`4,532` B), `ST-01:basscool` (`7,474` B), `ST-01:ag1` (`846` B), `ST-01:git3` (`12,826` B)
     - **Percussion:** `ST-01:kickhouse1` (`1,700` B), `ST-01:snare` (`3,686` B), `ST-01:hihat5` (`1,190` B), `ST-01:hihatop2` (`5,910` B).
   - **Musical Feel:** Energetic house/rock-tinged tracks for special & high-difficulty levels.

### 4.2 Digitised SFX (`SampdatP` — `58,072` B Crunched)

- **Voice Samples:** `"Let's go!"` (level start), `"Oh no!"` (bomber pre-detonation), `"Yippee!"` (entering exit).
- **Mechanical & Hazard Cues:** Skill-select click, Builder `"chink"` (last 3 bricks), Steel `"ting!"` (basher/miner hits indestructible metal), Bomber `"pop"`, Fall `"splat"`, Water `"glug"`, Fire `"sizzle"`, and Trapdoor `"creak"`.

---

## 5. Gameplay Mechanics & Controls

- **100-Entity Fixed-Pool State Machine:** Pre-allocate `100` Lemming slots at level boot (`x, y, dir, state, fallDist, timer, hasClimber, hasFloater`).
- **Mouse-First + Keyboard Shortcuts:** Left-click a skill button (or press `1–8` / `F1–F8`), then click a Lemming on the playfield; drag minimap or edge-pan to scroll `1600 px` wide levels; `Space` / `P` pauses; `F` toggles Fast-Forward (`2×` / `4×` 50 Hz ticks).

---

## 6. Reference Pixel-Mask & Fall-Height Logic

```javascript
// Exact Lemmings 50Hz Walker / Fall-Height Check
function stepLemming(l, mask, W, H) {
  const footBelow = maskAt(mask, l.x, l.y + 1);
  if (footBelow === 0) {
    l.fallDist += (l.hasFloater && l.fallDist > 16) ? 2 : 3;
    l.y += (l.hasFloater && l.fallDist > 16) ? 2 : 3;
    if (l.y >= H) l.state = 'DEAD';
  } else {
    if (l.fallDist >= 63 && !l.hasFloater) { l.state = 'SPLAT'; return; }
    l.fallDist = 0;
    // Step up 1..6 px slopes, or reverse on >= 7 px walls / Blocker
    let climbed = false;
    for (let dy = 0; dy <= 6; dy++) {
      if (maskAt(mask, l.x + l.dir, l.y - dy) === 0) {
        l.x += l.dir; l.y -= dy; climbed = true; break;
      }
    }
    if (!climbed) {
      if (l.hasClimber) l.state = 'CLIMB';
      else l.dir = -l.dir;
    }
  }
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

## 9. Deep Level Format, Skill Physics & 4K Remastering (`Lemmings`)

### 9.1 `LEVEL000–024` & `OddTable` Structure
The `!Lemmings` archive contains 25 crunched level files (`LEVEL000–024`), `LEVELDAT` (`4,756` B), `MUSINFO` (`258` B), and `OddTable` (`4,480` B) covering the classic ratings (**Fun**, **Tricky**, **Taxing**, **Mayhem**):
- **Level Header Constants:** Each level specifies `releaseRate` (`0..99`), `numLemmings` (`10..100`), `numToRescue` (target %), `timeLimit` (`1..9` minutes), `startScreenX` (initial camera scroll), `tileset` (`0..4` -> `ArcGrn1P–5P`), `skillCounts[8]` (Climber, Floater, Bomber, Blocker, Builder, Basher, Miner, Digger), and `musicTrack` (indexed via `MUSINFO` into `LEMMUS0` / `LEMMUS1`).
- **Terrain & Object Assembly:**
  1. Clear the `1600×160` Mode 12 terrain & collision buffers.
  2. Stamp up to `400` terrain pieces (`x, y, pieceId, flags: upsideDown, noOverwrite, erase`) from `ArcGrn*P` into both the colour buffer and the `1600×160` collision mask (`0=Empty, 1=Dirt, 2/3=OneWay, 4=Steel`).
  3. Stamp interactive objects (`Trapdoor`, `Exit`, `Water`, `Lava`, `BearTrap`, `Shredder`, `OneWayArrows`) from `ArcObj*P`, registering their animated frame loops and trigger bounding boxes.

### 9.2 Frame-Exact Skill Mechanics (50 Hz PAL Parity)
To guarantee every puzzle is solvable with the exact timing of the 1991 Archimedes release:
- **Release Rate Formula:** `spawnIntervalTicks = Math.max(4, Math.floor((104 - releaseRate) * 0.5))` (at `99`, Lemmings drop every ~4–5 ticks; at `1`, every ~51 ticks).
- **Builder (`12` Bricks):** Places a `6×1` pixel step forward (`x..x+5` or `x-5..x`) every `16` ticks, stepping up `1 px` and forward `2 px`. If `maskAt(x + dir*2, y - 9)` is solid (head hit) or `maskAt(x + dir*2, y - 1)` is solid (wall hit), immediately reverts to **Walker** and reverses direction.
- **Basher:** Carves a `9 px` tall horizontal tunnel (`y - 8 .. y`) forward `1 px` every `2` active swing frames. If **Steel (`4`)** or **Wrong-Way One-Way Wall** is hit, plays `"ting!"` and reverts to **Walker** (reversing if Steel). If air is reached for `>= 4` consecutive pixels under feet, transitions to **Faller**.
- **Miner:** Carves a `14×10` diagonal shaft (`dx = 2 * dir, dy = 1` per stroke), reverting to **Walker** on **Steel** (`"ting!"`) or falling if ground disappears.
- **Digger:** Carves a `9 px` wide horizontal slice (`x - 4 .. x + 4`) downward `1 px` per stroke; reverts to **Faller** when all 9 pixels below are empty.
- **Bomber (`5..1`):** Counts down `80` ticks (`~5` seconds at 16 ticks/digit), enters `OH_NO` pose for `16` ticks (`"Oh no!"`), then erases an oval mask (`rx=8, ry=11`) of non-steel pixels and spawns `80` coloured pixel sparks.

### 9.3 High-Resolution (1080p / 4K) Pixel-Mask Rendering
- **Crisp Mode 12 Aspect (`2:1` -> `4:3`):** Render the `1600×160` playfield to an offscreen `640×256` (or `2×` `1280×512`) canvas with `image-rendering: pixelated` so every pixel carved by a Basher, Miner, or Digger remains 100% legible and aligned with the collision mask.
- **HD Audio Mastering (`LEMMUS0` / `LEMMUS1`):** Decode the `14` (`"lemms"`) and `13` (`"extras"`) SoundTracker `ST-01:` instruments at `48 kHz` using 4-point sinc interpolation, pan channels `[-0.5, +0.5, +0.35, -0.35]`, and trigger `SampdatP` voice/SFX cues (`"Let's go!"`, `"Oh no!"`, `"Yippee!"`, `"ting!"`, `"chink!"`) cleanly over the music bus.


---

## 10. Detailed 4K Visuals, UI Ergonomics & Audio Mastering (`Lemmings`)

### 10.1 High-Resolution Lemming & Terrain Art Direction
When rendering *Lemmings* at 1080p/4K while preserving 100% pixel-mask gameplay accuracy:
1. **Pixel-Exact Collision Mask + Crisp `2:1` Mode 12 Aspect:**
   - Maintain a `1600×160` `Uint8Array` collision mask (`0=Empty, 1=Dirt, 2=OneWayLeft, 3=OneWayRight, 4=Steel`) alongside the `1600×160` colour buffer.
   - Render onto a `640×256` canvas scaled in CSS to `4:3` (`aspect-ratio: 4 / 3; image-rendering: pixelated;`) so Mode 12's `2:1` tall pixels display with authentic Amiga/Archimedes proportions.
   - For an optional **4K HD Vector/Sprite Mode**, draw each Lemming at `8×` (`128×160` px) with crisp dark ink outlines, vibrant `#00cc44` emerald hair, `#4488aa` royal blue tunic, and brightly coloured skill tools (striped **Floater** umbrella, yellow **Builder** brick bag, steel **Miner** pickaxe).
2. **Interactive Trap & Hazard Readability:**
   - **Trapdoors (`ArcObj*P`):** Wooden/iron hinged hatches that swing open (`"Let's go!"`) at level start and drop Lemmings cleanly into the playfield.
   - **Exits:** Glowing stone/marble archways with flickering twin torches (`#ffcc00` / `#ee4400`); entering triggers `"Yippee!"` and increments the `IN %` counter.
   - **Water & Lava:** Animated 4-frame surface wave strips (`#0044cc`/`#60e0e0` or `#ee4400`/`#ffcc00`) that drown non-swimming Lemmings.
   - **One-Way Arrows:** Animated directional chevrons (`>>>` or `<<<`) overlaid on `type 2/3` terrain so players immediately see which way Bashers/Miners can carve.

### 10.2 Complete 48 kHz Audio & `SampdatP` Foley Specification
- **`LEMMUS0` (`"lemms"`) & `LEMMUS1` (`"extras"`):** Upsample all `14` (`"lemms"`) and `13` (`"extras"`) SoundTracker `ST-01:` PCM instruments to `48 kHz` using 4-point sinc interpolation, preserving the quirky FM sax (`sy77softsax.ss`), ice piano (`sy77icepian.ss`), synth bass (`sy77-synbas2.ss`), and percussion (`kicknoise1`, `tsnare1`, `tshaker`).
- **Voice & SFX Cues (`SampdatP`):**
  - `"Let's go!"` at trapdoor open; `"Oh no!"` at Bomber `0` countdown; `"Yippee!"` on exit rescue.
  - Skill select click (`1–8`), Steel `"ting!"` (`1.9 kHz` metallic bell), Builder `"chink!"` (last 3 bricks), and Nuke alarm.

### 10.3 Ergonomic Desktop & Tablet Controls
- **Desktop:** Left-click skill button (or `1–8`) -> click target Lemming; right-click or `Shift+Click` to select only Walkers/specific directions; drag minimap or move mouse to screen edges to pan `1600 px` levels; `P` / `Space` to Pause; `F` for Fast-Forward (`2×` / `4×`).
- **Tablet / Touch:** Direct tap on Lemmings with a generous `20 px` nearest-Lemming hit radius, pinch/two-finger drag to pan camera, and `44×44 px` skill buttons along the bottom `Arcpan1p` bar.


---

## 11. Complete 50 Hz State Machine, SoundTracker Map & 4K UI Spec (`Lemmings`)

### 11.1 Complete Lemming State Machine (`LemProg` 100-Entity Pool)
| State | Speed (px/tick) | Terrain Interaction | Exit / Transition Condition |
| :--- | :---: | :--- | :--- |
| `WALKER` | `1 * dir` | Steps up `1..6 px`; reverses on `>= 7 px` wall or Blocker | Air under foot -> `FALLER`; Climber hits wall -> `CLIMBER` |
| `FALLER` | `0` X, `+3` Y | Checks ground `y + 1` | `fallDist >= 16` & Floater -> `FLOATER`; Land with `fallDist >= 63` -> `SPLAT` |
| `FLOATER` | `0` X, `+2` Y | Opens striped umbrella | Ground reached -> `WALKER` (`fallDist = 0`) |
| `CLIMBER` | `0` X, `-1` Y | Scales vertical wall | Top lip reached -> `WALKER`; Overhang -> `FALLER` |
| `BLOCKER` | `0` | Projects `10×16` reversal field | Floor removed underneath -> `FALLER`; Nuke/Bomber -> `OH_NO` |
| `BUILDER` | `+2` X, `-1` Y / 16t | Places `6×1` brick step (`12` max) | `12` bricks used or head/wall hit -> `WALKER` (reverse on wall) |
| `BASHER` | `+1` X / 2t | Carves `9 px` horizontal tunnel | Steel (`4`) -> `"ting!"` & reverse; Air ahead -> `WALKER` |
| `MINER` | `+2` X, `+1` Y / stroke | Carves `14×10` diagonal shaft | Steel (`4`) -> `"ting!"` & reverse; Air below -> `FALLER` |
| `DIGGER` | `+1` Y / stroke | Carves `9 px` wide vertical shaft | All 9 pixels below empty -> `FALLER` |
| `BOMBER` | `0` (during `OH_NO`) | Counts `5..1` (`80` ticks), erases `16×22` oval | Spawns `80` sparks -> `DEAD` |

### 11.2 `LEMMUS0` (`"lemms"`) & `LEMMUS1` (`"extras"`) 48 kHz Mastering Table
- **Channel Panning:** Ch 1 (`-0.50` Left), Ch 2 (`+0.50` Right), Ch 3 (`+0.35` Mid-Right), Ch 4 (`-0.35` Mid-Left).
- **Instrument Fidelity:** Preserve the iconic `ST-01:` Yamaha SY77 FM timbres (`sy77softsax.ss`, `sy77icepian.ss`, `sy77-synbas2.ss`, `tftrumpet.ss`, `starbrassmajor`) alongside `dogbark1`, `kicknoise1`, `tsnare1/2`, and `tshaker` using 4-point sinc resampling to `48,000 Hz`.
- **Mode 12 UI & Minimap Polish:** Keep the `Arcpan1p` bottom skill bar crisp at `640×256` (scaled `2×` vertically to `4:3`), highlighting the selected skill button with a `2 px` `#ffffff` border and rendering all 100 Lemmings as bright `#00cc44` dots on the live `104×20` minimap.


---

## 12. Special Levels (), Ratings &  Art Notes ()

### 12.1 Difficulty Ratings &  Structure
*Lemmings* organises its levels across four classic difficulty tiers stored in  ( B) and  ( B):
1. **Fun:** Introductory single-skill tutorials (Diggers, Builders, Climbers, Floaters, Bashers) with generous  skill counts and forgiving release rates.
2. **Tricky:** Combines multiple skills (e.g., Miner + Builder bridges, Blocker containment + Bomber release) across  (Fire) and  (Marble).
3. **Taxing:** Tight time limits ( minutes), steel-maze routing, and multi-trapdoor synchronisation.
4. **Mayhem:** Peak puzzle density requiring frame-accurate Bomber timing, pixel-perfect Builder bridges, and crowd-splitting Climber scouts.

### 12.2  Custom Artwork Levels
Unlike standard levels assembled from  tiles,  ( B),  ( B),  ( B), and  ( B) store **full-screen custom bitmaps** (including *Awesome*, *Shadow of the Beast*, and *Menacing* crossover stages) paired with dedicated  () music tracks. When recreating these in 4K, preserve their iconic silhouette landmarks (giant beast heads, rocky skulls, sci-fi hulls) with crisp pixel-mask collision alignment.


---

## 12. Special Levels (`SPECIAL0–3`), Ratings & `ArcGrn1P–5P` Art Notes (`Lemmings`)

### 12.1 Difficulty Ratings & `OddTable` Structure
*Lemmings* organises its levels across four classic difficulty tiers stored in `Lemmings/OddTable` (`4,480` B) and `LemLevels/LEVELDAT` (`4,756` B):
1. **Fun:** Introductory single-skill tutorials (Diggers, Builders, Climbers, Floaters, Bashers) with generous `99` skill counts and forgiving release rates.
2. **Tricky:** Combines multiple skills (e.g., Miner + Builder bridges, Blocker containment + Bomber release) across `ArcGrn2P` (Fire) and `ArcGrn3P` (Marble).
3. **Taxing:** Tight time limits (`2–4` minutes), steel-maze routing, and multi-trapdoor synchronisation.
4. **Mayhem:** Peak puzzle density requiring frame-accurate Bomber timing, pixel-perfect Builder bridges, and crowd-splitting Climber scouts.

### 12.2 `SPECIAL0–3` Custom Artwork Levels
Unlike standard levels assembled from `ArcGrn1P–5P` tiles, `LemGrafix/SPECIAL0` (`30,052` B), `SPECIAL1` (`18,980` B), `SPECIAL2` (`22,988` B), and `SPECIAL3` (`34,696` B) store **full-screen custom bitmaps** (including *Awesome*, *Shadow of the Beast*, and *Menacing* crossover stages) paired with dedicated `LEMMUS1` (`"extras"`) music tracks. When recreating these in 4K, preserve their iconic silhouette landmarks (giant beast heads, rocky skulls, sci-fi hulls) with crisp pixel-mask collision alignment.

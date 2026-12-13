# SWIV (1992) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2 / ARM3, RISC OS 2.00 / 3.11)  
**Publisher / Developer:** Krisalis Software Ltd. (Conversion by Nigel Little; Music by Andrew Barnabas)  
**Engine Archetype:** Category B — 2D Vertically Scrolling Arcade Shoot-'Em-Up (1P / 2P Simultaneous Co-op)  
**Native Video Mode:** RISC OS Mode 9 (320×256, 4 bpp, 16-colour VIDC Palette)  
**Native Audio:** 4-Channel ProTracker `M.K.` Module (`pactune` via `MUSMOD2`) + Digitised Acorn Log SFX (`pacfx`)  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*SWIV* (*Special Weapons Interdiction Vehicle*) is a relentless, vertically scrolling arcade shoot-'em-up supporting simultaneous **1P Helicopter**, **1P Jeep**, or **2P Co-op (Helicopter + Jeep)** gameplay across a continuous multi-biome warzone (Desert, Town, River/Jungle, Ice, Sci-Fi, and Final Fortress).

Unlike tile-grid shooters with small sprites, the Archimedes port of *SWIV* uses **large, chunky, metallic-shaded 4bpp sprites** with explicit `(ox, oy)` anchor origins and an aggressive **backwards LZ77 bitstream cruncher** (`LOADER` at `&70000`) that compresses code, music, SFX, screens, and all 37 sprite/scenery banks. Recreating *SWIV* in HD requires:
1. **Unpacking All 40 Crunched Files:** Using the exact backwards LZ77 bitstream format (`&7061C`) to recover `paccode` (`113,396` B), `pactune` (`135,166` B), `pacfx` (`105,256` B), and all `FILES1/` & `FILES2/` banks with `csum == 0x00000000`.
2. **Accurate Mode 9 Palette Mapping:** Distinguishing between `0x0BGR` screen palettes (`cover`/`faces`/`keyboard` at `0x13dbc`) and `0x0RGB` in-game biome palettes (`Desert` at `0x13d7c`, `Town` at `0x13d9c`, `Sprites` at `0x13de8`) after subtracting the `&08000` load base from `paccode`.
3. **Faithful Helicopter vs. Jeep Mechanics:** The Helicopter flies freely over all terrain and obstacles, firing forward/spread plasma, while the Jeep drives on ground-level sand/roads with an independently aimable 8-way/360° turret.

---

## 2. Binary Architecture, Unpacking & Memory Map

### 2.1 Boot Sequence & Relocatable Modules (`!Run`)

1. `RMLoad MemMod` (`TequeMemory 1.00`) — Manages contiguous DMA/screen memory.
2. `RMLoad MUSMOD2` (`MusicModule 1.02`, SWI chunk `&41C40`) — 4-channel ProTracker module player.
3. `Load LOADER` at `&70000`, `Go 70000` — Loads `paccode` to `&60000`, decompresses backwards to `&08000` (`113,396` bytes), and branches to `&08000`.

### 2.2 Backwards LZ77 Bitstream Unpacker (`&7061C`)

Every crunched file (`paccode`, `pactune`, `pacfx`, `FILES1/*`, `FILES2/*`) shares this exact header/footer layout:
- **Bytes `0..3`:** Little-endian `uint32` decompressed size `out_len`.
- **Last 8 bytes:** Initial bitstream word `r0` and running XOR checksum seed `r5`.
- **Decompression Direction:** Writes `out[out_len - 1]` down to `out[0]`, reading 32-bit words backwards from `len - 4` and maintaining `r5 ^= word`. When `out_len` reaches `0`, `r5 == 0` proves a clean unpack.
- **Bit Tokens:**
  - `00` + 3 bits: literal run (`1..8` bytes).
  - `01` + 9 bits: 2-byte match at `offset + 2`.
  - `1` + 2-bit selector: `0/1` = 3/4-byte match (`9/10`-bit offset), `2` = variable length (`8` bits `+ 3`, `12`-bit offset), `3` = long literal run (`8` bits `+ 9` bytes).

### 2.3 Sprite Bank Binary Format (`FILES1/*` & `FILES2/*`)

Each unpacked sprite bank (excluding the three raw `40,960`-byte Mode 9 screens `cover`, `faces`, `keyboard` and map files `mark`, `town`) uses this structure:
- **Bytes `0..3`:** `uint32 count` (number of sprites in bank).
- **Per-Sprite Record:**
  - `uint32 data_size` (pixel byte length, multiple of 4).
  - `uint8 w_px, h_px, ox, oy, transp, b5, b6, b7` (8-byte header).
  - `data_size` bytes of 4bpp pixels: stride is `((w_px + 7) // 8) * 4` bytes/row; low nibble = left pixel, high nibble = right pixel; `col == transp` is transparent.
  - **Crucial Alignment Note:** Several banks (`jeepheli` frames `2, 4, 8, 10, 29`; `medtank` frames `1, 4`; `expl1` frames `1, 11, 13`) contain tiny `1×1` or `2×7` alignment/shadow slivers used by the original blitter's multi-part assembly—never blindly cycle `0..count-1` without filtering to full sprite frames.

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 Verified Mode 9 Palettes (4 bpp, 16 Colours)

- **Title / Cover / Faces (`paccode` `0x13dbc`, `0x0BGR`):** `#000000`, `#221155`, `#222222`, `#444444`, `#555555`, `#333333`, `#222222`, `#111111`, `#eeeeee`, `#dddddd`, `#cccccc`, `#bbbbbb`, `#aaaaaa`, `#223344`, `#113333`, `#ffffff`.
- **In-Game Desert Biome (`paccode` `0x13d7c`, `0x0RGB`):** `#000000`, `#ddcc77`, `#ccaa33`, `#aa8833`, `#997722`, `#775522`, `#664411`, `#443311`, `#ccccee`, `#eeeeff`, `#bb9933`, `#000000`, `#000000`, `#000000`, `#000000`, `#000000`.
- **In-Game Town Biome (`paccode` `0x13d9c`, `0x0RGB`):** `#000000`, `#553333`, `#666666`, `#888888`, `#999999`, `#777777`, `#555555`, `#333333`, `#444422`, `#554433`, `#445533`, `#555533`, `#555544`, `#998866`, `#777755`, `#cccccc`.
- **Sprites / Explosions / Tokens (`paccode` `0x13de8`, `0x0RGB`):** `#000000`, `#886666`, `#aa8888`, `#ccaaaa`, `#000000`, `#ccaa00`, `#eecc00`, `#eeee00`, `#000000`, `#44aa44`, `#66cc66`, `#88ee88`, `#eeccaa`, `#ccaa88`, `#aa8866`, `#ffffff`.

### 3.2 High-Res Vehicle, Enemy & Scenery Design Blueprint

- **Player 1 — Attack Helicopter (`jeepheli`):**
  - **Hull (`0, 5, 6`):** Sleek, angular gunship fuselage (`17×32` to `24×35` native) in gunmetal grey (`#888888`–`#cccccc`) with a **glossed cyan/white cockpit canopy** (`#ccccee` / `#eeeeff`), stubby side weapon pylons, and twin tail fins. Frames `5` and `6` bank/roll left and right by ~15°, shifting specular highlights across the fuselage.
  - **Rotor (`7, 9`):** Wide `32×24` translucent-motion cross-blade assembly alternating every 2 ticks (`25 Hz` strobe) above the hub (`ox=17, oy=11`).
  - **HD Recreation:** Render at `4K` with brushed-titanium normal maps, dynamic rotor motion-blur disc, twin-exhaust heat shimmer, and cast ground shadow offset `(x + 12, y + 18)` over the desert floor.
- **Player 2 — Assault Jeep (`jeepheli` `21, 22, 23`):**
  - **Chassis (`22`, `32×32`):** Heavy 4×4 desert buggy with chunky treaded tyres, roll-cage bars, and a roof-mounted rotating turret (`21` left turn, `23` right turn).
- **Ground & Air Enemies:**
  - **`medtank` (20 frames):** Two-piece sprite—armoured tracked hull (`0`, `32×25`) + 14-angle rotating turret (`6..19`) with recoil muzzle flash.
  - **`rotobase` (13 frames):** Heavy `32×32` circular bunker turret (`4..12`) with spinning twin barrels and concrete apron.
  - **`bird` (4 frames, `25×31`) & `goose` (21 frames):** Agile swept-wing interceptor drones (`bird`) and heavy twin-boom bomber (`goose`, frames `6..11`) that swoop across the canopy.
  - **`pyramid` (9 frames, `32×107`), `camogun` (4 frames), `mine` (13 frames), `proxmine` (16 frames):** Camouflaged desert turrets, bouncing proximity mines, and towering sandstone monuments.
- **Projectiles, Explosions & Pickups:**
  - **`bullet` (57 frames) & `homing` (16 frames):** Glowing gold/white twin bolts (`0..4`), spread plasma (`5..7`), and 16-angle rotating heat-seeking missiles.
  - **`expl1` (14 frames, valid `2,3,4,5,8,9,10,12`) & `expl2` (7 frames, `0,2,4,6`):** Expanding fireball rings transitioning from `#ffffff` white-hot core -> `#eeee00` bright yellow -> `#eecc00` -> `#aa8866` smoke puffs.
  - **`token` (6 frames, `20×20`):** Spinning metallic shield/weapon upgrade badges.

### 3.3 Complete Sprite Bank Catalogue (`FILES1/` & `FILES2/`)

| Bank | Frames | Frame 0 Size | Role & Visual Description |
| :--- | ---: | :---: | :--- |
| `FILES1/jeepheli` | 44 | `17×32` | P1 Helicopter (`0, 5, 6`, rotor `7, 9`), P2 Jeep (`21–23`), and assembly parts |
| `FILES1/bullet` | 57 | `15×15` | Player twin/spread plasma bolts (`0–4`), directional cannon shots (`8–39`), and enemy orbs (`40–56`) |
| `FILES1/homing` | 16 | `16×8` | 16-angle (`22.5°` steps) rotating seeker missiles with bright exhaust tail |
| `FILES1/expl1` | 14 | `32×34` | Medium vehicle/air explosion sequence (valid frames `2,3,4,5,8,9,10,12`) |
| `FILES1/expl2` | 7 | `32×44` | Heavy boss/building explosion sequence (`0,2,4,6`, scaling up to `32×64`) |
| `FILES1/flame` | 15 | `28×24` | Animated jet/thruster & ground fire tongues |
| `FILES1/bird` | 4 | `25×31` | Fast swooping interceptor aircraft with 4-frame wing/roll animation |
| `FILES1/goose` | 21 | `17×55` | Large twin-boom heavy bomber (`6–11`) + wing/turret sub-sprites |
| `FILES1/foddera` | 7 | `32×32` | Light scout drones and cannon fodder flyers |
| `FILES1/medtank` | 20 | `32×25` | Armoured desert tank: tracked hull (`0`) + 14-angle rotating turret (`6–19`) |
| `FILES1/rotobase` | 13 | `8×32` | Circular concrete bunker (`4–12`, `32×32`) with rotating twin cannon barrels |
| `FILES1/camogun` | 4 | `25×37` | Camouflaged desert pop-up gun emplacement |
| `FILES1/control` | 5 | `32×33` | Command/radar tower & destructible bunker roof |
| `FILES1/mine` | 13 | `28×28` | Floating/ground spiked naval & land mines with pulsing core |
| `FILES1/plop` | 3 | `19×19` | Water splash / impact ripple rings |
| `FILES1/pyramid` | 9 | `32×107` | Multi-piece monumental desert pyramid structure |
| `FILES1/train` | 3 | `32×21` | Armoured railcar & locomotive carriages |
| `FILES1/usand` | 10 | `32×32` | Seamless wind-rippled desert sand tiles & `32×128` dune ridges |
| `FILES1/uhouses` | 16 | `32×32` | Desert adobe/concrete buildings, roofs (`32×64`), and `32×87` towers |
| `FILES1/uwall` | 6 | `32×14` | Cracked sandstone perimeter walls & barricades |
| `FILES1/udeadtre` | 4 | `32×65` | Gnarled, leafless desert trees with cast ground shadows |
| `FILES1/uditch` | 2 | `32×57` | Desert trench & ravine edges |
| `FILES1/ugrid` | 31 | `32×64` | Sci-Fi / industrial metal floor plating & energy grid tiles |
| `FILES1/urailway` | 6 | `32×21` | Steel railway sleepers & track segments |
| `FILES1/urunway` | 7 | `32×89` | Airbase tarmac strips, chevron markings, and landing lights |
| `FILES1/ustop` | 4 | `13×13` | Roadblock/buffer stops |
| `FILES2/cover` | 1 | `320×256` | Full-screen Mode 9 title artwork (`40,960` B) |
| `FILES2/faces` | 1 | `320×256` | Full-screen Mode 9 pilot/jeep-driver portrait & mission briefing screen |
| `FILES2/keyboard` | 1 | `320×256` | Full-screen Mode 9 keyboard/joystick configuration screen |
| `FILES2/mill` | 1 | `17×31` | Rotating windmill/radar vane |
| `FILES2/popup` | 9 | `32×32` | Pop-up subterranean ambush turrets |
| `FILES2/proxmine` | 16 | `26×24` | Proximity mines with expanding warning rings |
| `FILES2/token` | 6 | `20×20` | Spinning metallic weapon/shield upgrade tokens |
| `FILES2/town` | Data | `3,632` B | Town biome tilemap & object placement script |
| `FILES2/truck` | 4 | `32×32` | Supply convoy truck (`34,16` origin) |
| `FILES2/yellow` | 5 | `16×29` | Yellow desert/industrial hazard beacons & pickups |

### 3.4 Biome Progression & Visual Atmosphere

*SWIV* transitions seamlessly without loading pauses between distinct biomes (referenced in `paccode` `0x11d64..0x11ec4`):
1. **Desert & Airbase (`URUNWAY`, `USAND`, `UDEADTRE`, `UHOUSES`):** Sun-baked ochre sand (`#ddcc77` / `#aa8833` / `#775522`), concrete runway strips with white/yellow chevrons, walled compounds, and camouflaged `camogun` / `medtank` ambushes.
2. **Town & Railway (`TOWN`, `URAILWAY`, `TRAIN`, `MILL`):** Desaturated concrete/brick urban blocks (`0x13d9c`), armoured trains running along steel tracks, and pop-up street turrets.
3. **Jungle & River (`UGREEN`, `UCORN`, `UJUNGLE`, `ULAKE`, `SEAPLANE`):** Lush green canopy islands, coastal gunboats (`LAKESUB`, `LAKEGUN`), and hovercraft (`HOVER`).
4. **Arctic & Ice (`UARCTIC`, `ICE`, `SKI`):** High-contrast ice-blue shelves and snow-camouflaged tanks.
5. **Sci-Fi Fortress & Bosses (`UGRID`, `ULAVA`, `REACTOR`, `BOS`, `ORB`, `FROG`):** Metallic grid decking, glowing lava channels, multi-core `REACTOR` bosses, and the final `CONGRAT1`/`CONGRAT2` victory sequence.

---

## 4. High-Definition Audio Reproduction Guide

### 4.1 Title & In-Game Music (`pactune` — ProTracker `M.K.`)

`pactune` unpacks to a **`135,166`-byte 4-channel ProTracker `.mod` (`M.K.`)** titled **`"swiv-title"`** by **Andrew Barnabas** (with embedded credits: `"by andrew barnabas"`, `"alias nightshade/xtc"`, `"for the game swiv..."`).
- **Channel Architecture:** 4-channel Amiga/Archimedes Paula-style tracker played through `MusicModule2` (`SWI &41C40..&41C4E`) at 50 Hz VSync (`6` ticks/row).
- **Acoustic & Timbral Profile:**
  - **Ch 1 & 2 (Hard Left/Right Rhythm & Bass):** Punchy, driving synth-bass (`8th/16th` octave-jumping arpeggios in D minor / F major) paired with crisp sampled snare (`white noise + 200 Hz body`) and tight closed hi-hat ticks.
  - **Ch 3 (Lead):** Expressive, slightly detuned synth-brass / lead guitar sample playing soaring heroic melodies with ProTracker portamento (`3xx`) and vibrato (`4xy`).
  - **Ch 4 (Harmony/Arp):** Rapid `0xy` 3-note chord arpeggios filling the midrange with classic European demo-scene energy.

### 4.2 Sound Effects Bank (`pacfx` — `105,256` B Unpacked)

`pacfx` contains digitised 8-bit Acorn logarithmic PCM effects triggered by `paccode` (`&18D20..&18EA8`) via `Sound_Control` (`SWI &40142`) with alternating left/right stereo panning (`&7F` / `-&7F`):
- **Primary Cannon (`shot`):** Rapid `55 ms` crisp square/noise transient (`520 Hz -> 190 Hz` exponential drop), soft-gated so 5-way spread shots never clip.
- **Explosion (`expl`):** Deep, punchy `160–320 ms` filtered white-noise burst with low-pass sweep (`1.8 kHz -> 120 Hz`) and sub-bass thump (`90 Hz -> 35 Hz`).
- **Token Pickup (`token`):** Bright ascending `90 ms` triangle-wave chime (`760 Hz -> 1,140 Hz`).
- **Boss Alarm / Laser:** Resonant metallic sweep with stereo panning across the 4 VIDC channels.

---

## 5. Gameplay Mechanics, Cheats & Controls

- **Co-op & Modes:** 1P Helicopter, 1P Jeep, or 2P Simultaneous Co-op; `F1` pauses, `F2` displays `FILES2/keyboard`, `Esc` returns to `FILES2/cover`.
- **Weapon Progression:** Collecting `token` drops upgrades firepower from Lv.1 (twin forward) -> Lv.2 (3-way spread) -> Lv.3 (5-way spread + homing/missiles).
- **Original Cheat (`MUSHROOM`):** Typing `MUSHROOM` during gameplay toggles invincibility and maximum Lv.3 firepower (`paccode` `0x11ecb`).
- **Controls:** P1 Helicopter (`ArrowLeft/Right/Up/Down` + `Space`/`RCtrl`), P2 Jeep (`W/A/S/D` + `LShift`/`E`).

---

## 6. Reference Decoders for Porting

```python
# Exact SWIV 4bpp Sprite Bank Decoder (FILES1/*, FILES2/*)
def decode_swiv_bank(data):
    count = struct.unpack_from("<I", data, 0)[0]
    pos = 4
    sprites = []
    for _ in range(count):
        sz = struct.unpack_from("<I", data, pos)[0]; pos += 4
        w, h, ox, oy, transp, *_ = struct.unpack_from("<8B", data, pos); pos += 8
        stride = ((w + 7) // 8) * 4
        pixels = data[pos : pos + sz]; pos += sz
        sprites.append((w, h, ox, oy, transp, stride, pixels))
    return sprites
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

## 9. Deep Enemy AI, Boss Formations & HD Visual Scripting (`SWIV`)

To recreate *SWIV*'s signature relentless pacing in high resolution, implement the exact entity archetypes, hitbox radii, and visual polish rules below:

### 9.1 Enemy Formation & Wave Archetypes
1. **Airborne Interceptor Squadrons (`FILES1/bird`, 4 frames, `25×31` px):**
   - **Flight Pattern:** Spawn in V-formations of 3–5 aircraft along the top edge (`y = -24`), banking inward toward the player's X coordinate with sinusoidal weave (`vx = sin(tick * 0.08 + phase) * 1.6`, `vy = 1.4`).
   - **HD Visuals:** Sleek swept-wing delta fighters with dark charcoal fuselages (`#444444`), bright `#ccccee` cockpit canopies, and glowing `#eeee00` afterburner cones. Cast a crisp silhouette shadow `16 px` below and `10 px` right onto the scrolling desert/town floor.
2. **Heavy Twin-Boom Bombers (`FILES1/goose`, frames `6..11`, `32×32` px + wing pods):**
   - **Flight Pattern:** Slow, high-HP (`4–6` hits) aerial cruisers descending down the centre lane, firing 3-way spreads of orange plasma orbs (`FILES1/bullet[40..56]`).
   - **HD Visuals:** Twin-tail metallic gunships with spinning wing-mounted propellers, riveted olive/tan armour plating (`#aa8866` / `#ccaa88`), and white hit-flash frames when struck.
3. **Armoured Desert Tanks (`FILES1/medtank`, hull `0` + turret `6..19`):**
   - **Behaviour:** Tracked ground units rolling along `usand` / `urunway` roads. The hull (`0`) remains aligned to the road while the turret (`6..19`) rotates across 14 discrete angles to track the Helicopter or Jeep (`angle = atan2(py - ey, px - ex)`).
   - **HD Visuals:** Leave subtle dual-tread tracks in the sand behind the hull; flash a bright `#eeee00` muzzle flare and recoil `2 px` opposite the barrel vector when firing.
4. **Rotating Bunker Turrets (`FILES1/rotobase`, frames `4..12`, `32×32` px):**
   - **Behaviour:** Stationary fortified pillboxes embedded in concrete aprons. Immune to collision damage from the Helicopter (since the Helicopter flies overhead), but hazardous to the Jeep and capable of firing aimed bursts.
5. **Pop-Up Ambush Turrets (`FILES2/popup`, 9 frames, `32×32` px) & Camouflaged Guns (`FILES1/camogun`):**
   - **Behaviour:** Remain concealed as flat sand/hatch tiles until the player approaches within `110 px`, then animate open (`0..4`), fire a 3-shot burst, and retract.
6. **Proximity & Naval Mines (`FILES1/mine`, `FILES2/proxmine`):**
   - **Behaviour:** Pulse with an expanding `#eeee00` / `#ff4400` warning ring before detonating into an 8-way shrapnel burst (`FILES1/bullet[8..39]`).
7. **Multi-Core Bosses (`REACTOR`, `BOS`, `ORB`, `FROG`):**
   - **Architecture:** Large multi-sprite structures (`pyramid` / `control` / `uhouses` scale) featuring destructible outer shield pylons, rotating laser cores, and `FILES1/expl2` (`32×44` -> `32×64`) chain-reaction explosions upon defeat.

### 9.2 Full-Screen Mode 9 Screens & UI Layout (`FILES2/cover`, `faces`, `keyboard`)
- **`FILES2/cover` (`320×256`):** Iconic metallic *SWIV* title emblem over dramatic dark-indigo (`#221155`) and steel-grey (`#888888`–`#ffffff`) battle artwork. In HD, display behind a translucent glassmorphic menu overlay (`rgba(5, 7, 10, 0.55)`) so the artwork remains visible.
- **`FILES2/faces` (`320×256`):** Pilot & Jeep-driver portraits used on the mission briefing / high-score screens.
- **`FILES2/keyboard` (`320×256`):** Interactive key-redefinition screen (`F2`) displaying the classic Archimedes keyboard layout.
- **In-Game HUD:** Top-left P1 Score (`6` digits), top-right P2 Score / Lives & Shield meter, and bottom-corner power-level badge (`Lv.1` Twin, `Lv.2` 3-Way, `Lv.3` 5-Way + Homing).

### 9.3 Detailed Audio Synthesis & `pacfx` Breakdown
- **Helicopter Rotor Hum (HD Enhancement):** Subtle, non-fatiguing `28 Hz` amplitude-modulated low-pass filtered noise (`120 Hz` cutoff at `-24 dB`) panning slightly with P1's X position.
- **5-Way Spread Cannon:** Layer a `55 ms` `520 Hz -> 190 Hz` square transient with a `25 ms` crisp `3.2 kHz` click so rapid fire cuts cleanly through `swiv-title` music.
- **Chain Explosion (`expl2`):** Trigger 3 staggered noise bursts (`0 ms`, `70 ms`, `150 ms`) with descending low-pass cutoffs (`2,200 Hz`, `1,200 Hz`, `600 Hz`) and `35 ms` haptic pulse.


---

## 10. `paccode` SWI Interface, Map Data (`mark` / `town`) & 4K Shader Guide

### 10.1 Verified `paccode` (`113,396` B @ `&08000`) SWI Table
- **`SWI &00000` (`OS_WriteC`):** VDU mode & palette setup (`&08114`, `&0811C`).
- **`SWI &00006` (`OS_Byte`):** VSync wait (`R0=19`), screen bank flip (`R0=112/113`), keyboard scan (`R0=121` at `&080E8`).
- **`SWI &00007` (`OS_Word`):** Palette programming (`R0=12` at `&08184`, `&19E00`).
- **`SWI &00008` (`OS_File`):** Loads `files1.*`, `files2.*`, `pactune` (`&12294`), and `pacfx` (`&18D78`).
- **`SWI &00140` / `&00142` (`Sound_Configure` / `Sound_Control`):** Initializes 4-channel sound (`&18E0C`) and triggers panned SFX (`&18E44..&18E8C`).
- **`SWI &01C40..&01C4E` (`MusicModule2`):** Controls `pactune` playback, tempo, volume, and sub-song resets (`&1225C..&1232C`).
- **`SWI &0FFC0` / `&0FFC1` (`Joystick`):** Polls analogue/digital joysticks (`&1C318`, `&1C35C`, `&1C368`).

### 10.2 `FILES1/mark` (`134` B) & `FILES2/town` (`3,632` B)
- `FILES1/mark` stores compact enemy formation markers and trigger offsets.
- `FILES2/town` encodes the Town biome's `16`-bit tilemap layout (`0x6080`, `0x8588`, `0x1f32`, `0x2e43`, etc.) mapping `uhouses`, `uwall`, `urailway`, and `popup` turret placements onto the scrolling playfield.

### 10.3 4K Visual Polish & Lighting Guidelines
- **Water & Sand Speculars:** Add subtle `20%` additive shimmer on river/lake tiles (`ULAKE`, `SEAPLANE`) and warm golden directional lighting from top-left (`-45°`) across all `uhouses`, `pyramid`, and `medtank` bevels.
- **Muzzle & Thruster Bloom:** Apply an additive `#eeee00` / `#ffffff` radial bloom (`8–14 px` radius) around `bullet` plasma bolts, `homing` exhaust plumes, and `expl1`/`expl2` fireballs while preserving sharp crisp edges on the Helicopter and Jeep silhouettes.
- **Screen-Space Ground Shadows:** Render dark semi-transparent (`rgba(0,0,0,0.42)`) offset shadows under all airborne units (`jeepheli`, `bird`, `goose`) so players can immediately judge altitude and distinguish ground targets (`medtank`, `rotobase`) from air targets.


---

## 11. Complete Control, Touch & Audio Mixing Specification (`SWIV`)

### 11.1 Desktop, Joystick & Shared-Tablet Controls
- **1P Helicopter Mode:** `ArrowLeft/Right/Up/Down` OR `WASD` for 8-way flight (`2.6 px/tick` horizontal, `2.4 px/tick` vertical); `Space` / `ControlRight` / `ShiftLeft` / `KeyE` to fire primary & spread weapons (`6`-tick cooldown).
- **1P Jeep Mode:** `ArrowLeft/Right/Up/Down` OR `WASD` for 8-way ground movement (`2.2 px/tick`); `Space` / `ShiftLeft` / `KeyE` to fire turret cannon (`7`-tick cooldown).
- **2P Simultaneous Co-op:** P1 Helicopter uses `Arrows + Space/RCtrl`; P2 Jeep uses `WASD + LShift/KeyE`. Both players share the same `320×256` scrolling viewport, with P1 flying freely over `uhouses`, `uwall`, `uditch`, and `pyramid` obstacles while P2 steers around ground cover.
- **Shared-Tablet Multi-Touch:** Left-edge floating thumbstick / D-pad (`pointerId`-tracked) + right-edge `FIRE` button (`>= 44×44 px` tap target, `touch-action: none`).

### 11.2 48 kHz Audio Bus & Dynamic Range Specification
- **Music Bus (`swiv-title`):** `GainNode` at `0.35` nominal (`-9 dB`) with `setTargetAtTime` smooth mute transitions (`20 ms` time constant) so toggling audio never clicks.
- **SFX Bus (`pacfx`):** Rate-limited per cue (`55 ms` for player cannon, `75 ms` for explosions) so simultaneous 5-way spread shots and chain explosions stay punchy and distortion-free.

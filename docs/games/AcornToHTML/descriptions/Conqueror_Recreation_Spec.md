# Conqueror (1990) — High-Detail Recreation & HD Porting Specification

**Original Platform:** Acorn Archimedes (ARM2 / ARM3, RISC OS 2.00 / 3.11)  
**Publisher / Developer:** Superior Software / Jonathan Griffiths & David Braben (1990)  
**Engine Archetype:** Category A — 3D Tactical Tank Simulation & Real-Time/Strategic Hybrid  
**Native Video Mode:** RISC OS Mode 13 (320×256, 8 bpp, 256-colour VIDC Tint-Ramp Palette)  
**Native Audio:** 3 Digitised Acorn 8-Bit Log PCM Samples (`ShotSound`, `ExplSound`, `TrackSound`)  
**Target Frame Rate:** 50 Hz PAL VSync (`OS_Byte 19`, 20 ms fixed timestep)

---

## 1. Executive Overview & Recreation Goals

*Conqueror* fuses *Zarch*'s smooth 3D Mode 13 heightfield engine with tactical armoured warfare. Players command one of **12 historically authentic World War II tanks** across three factions (**German**, **Allied**, **Russian**), driving over rolling hills, bridges, and road networks while independently rotating the turret, elevating the main gun, consulting the strategic map, and engaging enemy platoons.

Recreating *Conqueror* at 1080p/4K and 48 kHz audio requires preserving the exact technical and tactical data embedded in `ConqProgs/Conqueror` (`327,680` bytes):
1. **Exact 12-Tank Binary Roster (`0x00bb8`, stride `0x80`):** Every tank's front/side/rear armour thickness, shell penetration, ammo capacity, road speed, cross-country speed, and point cost.
2. **Real Mode 13 HUD Sprites (`0x14950`):** All 10 embedded Mode 13 sprites (`conqueror`, `scanner`, `shells`, `minefield`, `sparelives`, `german`, `allied`, `russian`, `soundoff`, `soundon`) decoded with the exact Volume 2/5 Mode 13 `256`-colour LUT.
3. **Ballistic Shell Drop & Directional Armour:** Shells follow parabolic gravity arcs (`elev` + `vz` drop) and penetrate based on impact angle against front, side, or rear armour.

---

## 2. Binary Architecture & Extracted Data Tables

### 2.1 File Manifest

| File | Size (B) | Format | Role |
| :--- | ---: | :--- | :--- |
| `!conqueror` | 35 | Obey | Launches `ConqProgs.Conqueror` |
| `ConqProgs/Conqueror` | 327,680 | ARMv2 Absolute (`&8000`) | Full 3D engine, 12-tank table, 10 Mode 13 sprites, 3 PCM sounds |

### 2.2 Complete 12-Tank Roster (`ConqProgs/Conqueror` `0x00bb8`, Stride `128` Bytes)

| # | Tank Name | Faction | Cost | Front Armour | Side Armour | Rear Armour | Penetration | Shells | Road Spd | Cross-Country |
| :---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | **Panzer III** | German | 1,130 | 55 | 30 | 40 | 59 | 92 | 40 | 25 |
| 1 | **Panther** | German | 4,836 | 120 | 57 | 46 | 124 | 81 | 46 | 25 |
| 2 | **Tiger I** | German | 3,960 | 110 | 80 | 80 | 110 | 92 | 38 | 20 |
| 3 | **King Tiger** | German | 9,373 | 200 | 90 | 90 | 185 | 72 | 35 | 20 |
| 4 | **Chaffee** | Allied | 1,493 | 40 | 20 | 19 | 70 | 48 | 56 | 40 |
| 5 | **M36 90mmGMC** | Allied | 3,744 | 60 | 22 | 20 | 135 | 47 | 48 | 29 |
| 6 | **Sherman Firefly** | Allied | 3,408 | 93 | 38 | 38 | 121 | 77 | 40 | 25 |
| 7 | **Pershing** | Allied | 4,896 | 120 | 76 | 51 | 135 | 70 | 32 | 20 |
| 8 | **T34/76** | Russian | 3,373 | 73 | 60 | 40 | 69 | 100 | 55 | 38 |
| 9 | **KV-1S** | Russian | 2,842 | 86 | 60 | 40 | 69 | 114 | 45 | 30 |
| 10 | **KV-85** | Russian | 3,427 | 86 | 60 | 40 | 96 | 80 | 40 | 26 |
| 11 | **JS II** | Russian | 7,269 | 186 | 95 | 60 | 145 | 28 | 37 | 20 |

### 2.3 Embedded Mode 13 Sprite Area (`0x14950`)

| Index | Name | Size (px) | Role |
| :---: | :--- | :---: | :--- |
| 0 | `conqueror` | `119×16` | Metallic bevelled *CONQUEROR* title nameplate |
| 1 | `scanner` | `40×40` | Circular/square tactical radar housing |
| 2 | `shells` | `16×16` | Brass artillery shell ammunition icon |
| 3 | `minefield` | `16×16` | Red/yellow hazard minefield marker |
| 4 | `sparelives` | `19×16` | Mini tank silhouette for remaining lives/reserves |
| 5 | `german` | `16×16` | Wehrmacht / German faction emblem |
| 6 | `allied` | `16×16` | Allied star faction emblem |
| 7 | `russian` | `16×16` | Soviet star faction emblem |
| 8 | `soundoff` | `16×16` | Muted speaker icon |
| 9 | `soundon` | `16×16` | Active speaker icon |

---

## 3. High-Resolution Graphics Reproduction Guide

### 3.1 Mode 13 Battlefield Terrain, Roads & Foliage
- **Sky & Horizon:** Crisp twilight/overcast tactical sky (`#0c1828`) meeting a distant dark-olive ridge (`#1a2e14`).
- **Heightfield & Roads:** Axis-aligned back-to-front painter's sort across `16×25` tiles (`d = 16..1, s = -12..12`), shading grass tiles by elevation (`rgb(42, g, 34)` / `rgb(55, g-16, 30)`) and cutting smooth **compacted dirt/gravel roads** (`#6b655c` where `isRoad(wx, wz)`) that grant full `road` speed while off-road terrain limits tanks to `xc` cross-country speed.
- **3D Trees, Buildings & Bridges:** Faceted `#15803d` pine trees, stone farmhouses, and bridge spans over valleys.

### 3.2 3D Tank Models & First-Person Turret View
- **Enemy 3D Tanks (No Flat Boxes!):** Each enemy tank must render as a multi-part 3D polygon vehicle:
  1. **Ground Contact Shadow** (`rgba(0,0,0,0.45)`).
  2. **Dark Steel Treads** (`#1f2937`) hugging the terrain slope.
  3. **Sloped Armoured Hull** (olive drab `#4d5d33`, panzer grey `#4b5563`, or crimson/rust enemy accent `#b91c1c` with bevelled glacis plate).
  4. **Rotating Turret & Long Gun Barrel** oriented toward the player when engaging.
- **Player Cockpit / Periscope View:**
  - **Gun Barrel:** Tapered steel barrel (`#475569`) projecting from bottom-centre toward the horizon, recoiling backward on fire.
  - **Elevation Crosshair Sight:** Dynamic yellow reticle (`rgba(253,224,71,0.75)`) whose Y position tracks `p.elev` (`108 - p.elev * 90`) so players can lead distant targets over hills.
  - **Bottom Dashboard Strip:** Houses `conqueror`, `shells`, faction badge (`german`/`allied`/`russian`), `sparelives`, `soundon`/`soundoff`, and the `40×40` `scanner` radar so the 3D viewport remains unobstructed.
- **Strategic Map (`M`):** Full-screen tactical overview plotting the road network, faction icon at player position, minefields (`minefield`), and enemy tank blips.

---

## 4. High-Definition Audio Reproduction Guide

`ConqProgs/Conqueror` embeds three raw Acorn 8-bit logarithmic PCM samples (`0x092ac`, `0x092d8`, `0x09304`):
1. **`ShotSound` (Main Gun):** Heavy, concussive `180 ms` cannon report—sharp `1.5 kHz` breech crack followed by a resonant `110 Hz -> 38 Hz` barrel thump and `140 ms` echo tail.
2. **`ExplSound` (Armour Penetration / Destruction):** Deep `320 ms` low-passed noise explosion with metallic shrapnel crackle (`2.2 kHz` band-pass).
3. **`TrackSound` (Caterpillar Treads):** Cyclic `45 Hz`–`90 Hz` rhythmic clanking/rattling loop whose playback rate and gain scale proportionally with `Math.abs(p.speed)` (`0.05..0.22`), stopping cleanly when the tank halts.

**HD Audio Mastering:** Upsample all 3 PCM samples to `48 kHz` with subtle sub-bass reinforcement (`60 Hz` +3 dB on `ShotSound` and `ExplSound`) and add a faint turret-traverse electric servo hum (`140 Hz` triangle at `-28 dB`) when holding `Q`/`E`.

---

## 5. Gameplay Mechanics & Controls

- **Hull vs. Turret Independence:** Driving (`W`/`S`, `A`/`D` or `Arrows`) steers the tank hull; `Q`/`E` rotates the turret independently (`ang = hull + turret`); `R`/`F` elevates/depresses the barrel.
- **Ballistics & Armour:** Shells travel at `0.7` units/tick with `0.012` gravity drop/tick; hitting an enemy subtracts penetration damage scaled by hull facing (rear/side hits deal bonus damage).
- **Controls:** `W/S/A/D` or `Arrows` (Drive), `Q/E` (Turret), `R/F` (Elevation), `Space` (Fire), `M` (Strategy Map), `Esc` (Pause).

---

## 6. Reference Mode 13 Sprite Decoder

```python
# Decode Conqueror's 10 embedded Mode 13 (8bpp) sprites using Volume 2/5 LUT
def build_mode13_lut():
    vidc16 = [0x000,0x111,0x222,0x333, 0x004,0x115,0x226,0x337,
              0x400,0x511,0x622,0x733, 0x404,0x515,0x626,0x737]
    lut = []
    for px in range(256):
        b = vidc16[px & 0x0F]
        r4 = ((b & 0x0F) & 0x07) | ((px & 0x10) >> 1)
        g4 = (((b >> 4) & 0x0F) & 0x03) | ((px & 0x60) >> 3)
        b4 = (((b >> 8) & 0x0F) & 0x07) | ((px & 0x80) >> 4)
        lut.append((r4 * 17, g4 * 17, b4 * 17))
    return lut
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

## 9. Deep 3D Battlefield Architecture, AI Tactics & Ballistics (`Conqueror`)

### 9.1 Tactical Map, Road Network & Terrain Deformation
*Conqueror* takes place across a continuous hilly European countryside sector (`64×64` or `128×128` heightfield tiles) featuring:
- **Compacted Road Network (`isRoad(x, z)`):** Winding `#6b655c` gravel highways connecting strategic towns, bridges, and supply depots. Driving on roads grants full `road` speed (`32–56` from the 12-tank binary table), whereas off-road mud/grass restricts movement to `xc` cross-country speed (`20–40`).
- **Strategic Map View (`M`):** Pressing `M` switches instantaneously from the first-person turret periscope to an overhead tactical chart (`#111827` slate grid) plotting road ribbons, your faction badge (`german`, `allied`, or `russian`), enemy platoon positions, and `minefield` hazard markers.
- **Destructible Trees & Crater Decals:** High-explosive shells striking terrain leave dark `#292524` blast craters and flatten nearby pine trees (`#15803d`).

### 9.2 Enemy Tank AI & Platoon Behaviour
Enemy tanks are not static targets—in a faithful HD recreation, each enemy unit runs a 3-state tactical AI:
1. **Patrol / Advance:** Follows road waypoints or flanks along ridge crests using `altAt(x, z)` slope checks.
2. **Acquire & Aim:** Within `28` world units, rotates its polygonal turret toward the player's `(x, z)` coordinates, calculates ballistic elevation `atan2(dy + 0.5 * g * t^2, dist)`, and fires glowing `#fde047` armour-piercing shells.
3. **Damage & Penetration Model:** Using the 12-tank table (`0x00bb8`), compare incoming shell `pen` (`59–185`) against the struck face's armour (`front: 40–200`, `side: 20–95`, `rear: 19–90`). Rear/flank shots penetrate light and medium armour in 1–2 hits, rewarding hull-down ridge positioning and flanking manoeuvres!

### 9.3 High-Resolution Periscope HUD & Instrument Polish
- **Bottom Dashboard (`320×44` native -> `4K` scaled):**
  - Left: `shells` (`16×16`) icon + remaining round count, active faction emblem (`german`/`allied`/`russian`), `sparelives` (`19×16`) tank reserve icons, and `soundon`/`soundoff` toggle.
  - Centre: `conqueror` (`119×16`) metallic nameplate + hull-vs-turret heading compass indicator (showing hull angle vs. turret offset so players never lose orientation).
  - Right: `scanner` (`40×40`) circular/square radar plotting relative enemy blips (`dx, dz` rotated into turret space).
- **4K Gun Barrel & Recoil Animation:** Tapered steel barrel (`#475569` with `#94a3b8` top specular highlight) kicks back `6 px` over `2` ticks (`40 ms`) on fire and smoothly returns over `8` ticks (`160 ms`), accompanied by a brief `#fde047` muzzle flash and drifting `#cbd5e1` gunsmoke puff.


---

## 10. Detailed 4K Visuals, Tank Physics & Audio Mastering (`Conqueror`)

### 10.1 High-Resolution 3D Battlefield & Tank Anatomy
To elevate *Conqueror* to 1080p/4K while staying 100% faithful to the 1990 Superior Software original:
1. **3D Tank Silhouettes by Faction:**
   - **German (`Panzer III`, `Panther`, `Tiger I`, `King Tiger`):** Angular dark-panzer-grey (`#4b5563` / `#374151`) hulls with sloped glacis plates (on `Panther` / `King Tiger`), wide box-turrets, and long high-velocity barrels.
   - **Allied (`Chaffee`, `M36 90mmGMC`, `Sherman Firefly`, `Pershing`):** Olive-drab (`#4d5d33` / `#3f4d28`) rounded/cast hulls, white Allied star stencil, and tall turret profiles.
   - **Russian (`T34/76`, `KV-1S`, `KV-85`, `JS II`):** Deep Soviet forest-green (`#2f4f2f`) sloped armour, rounded cast turrets, and heavy 122mm (`JS II`) muzzle brakes.
2. **Ballistic Shell & Tracer Visuals:**
   - Fired shells travel with a glowing `#fde047` incandescent tracer core and a faint `4`-frame `#cbd5e1` smoke trail.
   - Impacting terrain raises a `240 ms` dirt-and-smoke plume (`#78716c` -> `#44403c`) and stamps a permanent scorch crater; impacting tank armour triggers a bright `#ffffff` -> `#f97316` armour-spark burst (ricochet if `pen < armour`, or full `ExplSound` hull detonation if penetrated).
3. **Bottom Mode 13 Dashboard (`320×44` -> 4K):**
   - Keep the 3D periscope viewport cleanly framed above a dark-slate (`#0f172a`) instrument console housing the real `conqueror` (`119×16`), `scanner` (`40×40`), `shells` (`16×16`), `sparelives` (`19×16`), faction emblem (`german`/`allied`/`russian`), and `soundon`/`soundoff` sprites.

### 10.2 48 kHz Audio Mastering & Tactical Feedback
- **`ShotSound` (`0x092ac`):** Decode 8-bit Acorn log PCM to 48 kHz, layer a `+3 dB` `60 Hz` breech punch, and trigger `25 ms` haptic vibration on fire.
- **`ExplSound` (`0x092d8`):** Stereo-panned by target azimuth (`rx / rz`), with a `320 ms` low-pass sweep (`1.8 kHz -> 80 Hz`) and `40 ms` haptic thud.
- **`TrackSound` (`0x09304`):** Pitch-modulate playback rate between `0.75×` and `1.35×` proportionally to tank speed (`p.speed`), fading smoothly to silence when stationary.
- **Turret Traverse Servo:** Subtle `140 Hz` filtered triangle hum at `-28 dB` while rotating the turret with `Q` / `E`.

### 10.3 Real-Time vs. Strategic Map (`M`) Loop
- Toggle seamlessly between first-person 3D turret view and the overhead **Strategic Map (`M`)**, showing the winding `#6b655c` road network, minefield hazard markers (`minefield`), player faction icon, and enemy tank positions.
- Support both desktop keyboard (`W/S/A/D` or `Arrows` + `Q/E` + `R/F` + `Space`) and responsive tablet touch controls (`DRIVE` D-pad + `TURRET L/R` + `FIRE`).


---

## 11. Complete 50 Hz Ballistics, Tank Spec & Audio-Visual Matrix (`Conqueror`)

### 11.1 50 Hz PAL Tank Physics & Ballistic Shell Loop
```javascript
// Exact Conqueror 50 Hz PAL movement, turret aim & ballistic shell step
function stepConqueror50Hz(State, keys, keysJust, altAt, playWav) {
  const p = State.player;
  const spec = GAME_DATA.tanks[State.tankIdx];
  const maxRoad = spec.road * 0.0045;
  const maxOff = spec.xc * 0.0045;
  const cap = isRoad(p.x, p.z) ? maxRoad : maxOff;

  if (keys.has('KeyW') || keys.has('ArrowUp')) p.speed = Math.min(cap, p.speed + 0.01);
  else if (keys.has('KeyS') || keys.has('ArrowDown')) p.speed = Math.max(-cap * 0.55, p.speed - 0.01);
  else p.speed *= 0.92;

  if (keys.has('KeyA') || keys.has('ArrowLeft')) p.hull -= 0.03;
  if (keys.has('KeyD') || keys.has('ArrowRight')) p.hull += 0.03;
  if (keys.has('KeyQ')) p.turret -= 0.035;
  if (keys.has('KeyE')) p.turret += 0.035;
  if (keys.has('KeyR')) p.elev = Math.min(0.45, p.elev + 0.015);
  if (keys.has('KeyF')) p.elev = Math.max(-0.05, p.elev - 0.015);

  p.x += Math.sin(p.hull) * p.speed;
  p.z += Math.cos(p.hull) * p.speed;
  if (Math.abs(p.speed) > 0.05) playWav('track', 0.2);

  if (State.reload > 0) State.reload--;
  if ((keysJust.has('Space') || (keys.has('Space') && State.reload === 0)) && (p.ammo > 0 || State.infAmmo)) {
    if (!State.infAmmo) p.ammo--;
    State.reload = 16; // 320 ms reload cycle at 50 Hz
    playWav('shot', 0.55);
    const ang = p.hull + p.turret;
    // Spawn shell with ballistic gravity (vz -= 0.012/tick)
  }
}
```

### 11.2 High-Resolution Material & Palette Guide
| Element | Native Mode 13 Palette | 4K Material & Lighting Rule |
| :--- | :--- | :--- |
| **Sky & Ridge** | `#0c1828` sky, `#1a2e14` ground | Overcast tactical sky with crisp distant hill silhouettes |
| **Grass / Fields** | `rgb(42, g, 34)` / `rgb(55, g-16, 30)` | Flat-shaded checkerboard facets scaled by elevation |
| **Road Network** | `#6b655c` | Smooth compacted gravel ribbon with subtle wheel-rut contrast |
| **German Armour** | `#4b5563` / `#374151` | Angular panzer-grey steel plates with crisp bevel highlights |
| **Allied Armour** | `#4d5d33` / `#3f4d28` | Matte olive-drab hull with white identification star |
| **Russian Armour** | `#2f4f2f` / `#1e3a1e` | Deep Soviet green cast turret & sloped glacis |
| **Enemy Hostiles** | `#b91c1c` / `#dc2626` | High-contrast crimson-accented turrets & dark `#1f2937` treads |
| **Shell Tracer** | `#fde047` -> `#ffffff` | Bright incandescent core + 4-frame `#cbd5e1` smoke trail |

### 11.3 Audio & Haptic Cue Table (`ShotSound`, `ExplSound`, `TrackSound`)
| Cue | Source Offset | Acoustic & Haptic Profile |
| :--- | :--- | :--- |
| **`ShotSound`** | `0x092ac` | `180 ms` cannon crack + `60 Hz` breech thump + `25 ms` haptic pulse |
| **`ExplSound`** | `0x092d8` | `320 ms` stereo-panned explosion + shrapnel crackle + `40 ms` haptic pulse |
| **`TrackSound`** | `0x09304` | `45–90 Hz` caterpillar tread loop scaled by `p.speed` (`0.75×`–`1.35×` rate) |
| **Turret Servo** | Procedural | Subtle `140 Hz` filtered triangle hum at `-28 dB` during `Q`/`E` traverse |
| **Ricochet** | Procedural | High-Q `1.8 kHz -> 900 Hz` metallic ping (`95 ms`) when `pen < armour` |


---

## 12. Strategic Campaign, Minefields & 4K HUD Layout ()

### 12.1 Tactical Sector & Campaign Progression
In *Conqueror*, each battlefield sector pits your chosen tank (–) and AI wingmen against an enemy armoured platoon defending towns, bridges, and road junctions:
- **Faction Selection:** Choosing **German** (), **Allied** (), or **Russian** () sets your tank's ,  armour, etration,  capacity,  speed,  cross-country speed, and bottom-HUD faction badge (, , ).
- **Minefields (, ):** Placed along strategic chokepoints and bridge approaches; visible on the  Strategic Map. Driving over an active minefield damages treads and hull armour () with an  detonation.
- **Bridge & Town Chokepoints:** Roads () funnel heavy tanks (, , ) across narrow river crossings, making ridge-line hull-down ambushes and / elevation ranging critical.

### 12.2 4K Periscope & Dashboard Layout ( -> )
- **Upper  Viewport:** Unobstructed 3D Mode 13 terrain, trees, roads, enemy polygon tanks, tracer shells, and dynamic yellow elevation crosshair + recoiling steel gun barrel.
- **Lower  Instrument Console:** Cleanly houses the  () title plate,  () counter, faction icon (),  () reserve indicator, / () toggle, and the   tactical radar—ensuring zero overlap with the top  /  /  HUD bar.
- **Attract Mode Loop:** Behind , smoothly orbit the player turret across the 3D hilly countryside () so the start screen immediately showcases the live 3D engine.


---

## 12. Strategic Campaign, Minefields & 4K HUD Layout (`Conqueror`)

### 12.1 Tactical Sector & Campaign Progression
In *Conqueror*, each battlefield sector pits your chosen tank (`Panzer III`–`JS II`) and AI wingmen against an enemy armoured platoon defending towns, bridges, and road junctions:
- **Faction Selection:** Choosing **German** (`0`), **Allied** (`1`), or **Russian** (`2`) sets your tank's `cost`, `front/side/rear` armour, `pen`etration, `ammo` capacity, `road` speed, `xc` cross-country speed, and bottom-HUD faction badge (`german`, `allied`, `russian`).
- **Minefields (`minefield`, `16×16`):** Placed along strategic chokepoints and bridge approaches; visible on the `M` Strategic Map. Driving over an active minefield damages treads and hull armour (`-35 HP`) with an `ExplSound` detonation.
- **Bridge & Town Chokepoints:** Roads (`#6b655c`) funnel heavy tanks (`Tiger I`, `King Tiger`, `JS II`) across narrow river crossings, making ridge-line hull-down ambushes and `R`/`F` elevation ranging critical.

### 12.2 4K Periscope & Dashboard Layout (`320×256` -> `2880×2160`)
- **Upper `320×212` Viewport:** Unobstructed 3D Mode 13 terrain, trees, roads, enemy polygon tanks, tracer shells, and dynamic yellow elevation crosshair + recoiling steel gun barrel.
- **Lower `320×44` Instrument Console:** Cleanly houses the `conqueror` (`119×16`) title plate, `shells` (`16×16`) counter, faction icon (`16×16`), `sparelives` (`19×16`) reserve indicator, `soundon`/`soundoff` (`16×16`) toggle, and the `40×40` `scanner` tactical radar—ensuring zero overlap with the top `SCORE` / `TANK` / `SHELLS` HUD bar.
- **Attract Mode Loop:** Behind `#start-overlay`, smoothly orbit the player turret across the 3D hilly countryside (`p.turret += 0.01; p.z += 0.04`) so the start screen immediately showcases the live 3D engine.

### 12.3 Complete Sound & Haptic Cue Balancing
- Route `ShotSound`, `ExplSound`, and `TrackSound` through a master `GainNode` wired to a `DynamicsCompressorNode` (`threshold: -14 dB`, `ratio: 4:1`).
- Gate `TrackSound` to `120 ms` intervals and scale playback rate linearly with tank velocity so accelerating from standstill to `56` road speed (`Chaffee`) produces an unmistakable mechanical caterpillar-tread cadence.

### 12.4 Mode 13 HUD Sprite Anatomy & Pacing Toggle
- ** ():** Brushed-steel bevelled serif/stencil lettering with bright  top-edge rim and  drop shadow.
- ** ():** Circular emerald-tinted CRT radar bezel in  /  housing with cardinal tick marks and crisp  enemy blips.
- ** () &  ():** Miniature side-profile tank silhouettes and brass-tipped artillery rounds ( / ) rendered cleanly in the bottom dashboard.
- **Pacing Toggle (Real-Time vs. Tactical Pause):** Allow pausing ( or  Strategic Map) at any moment to inspect enemy platoon movements, adjust turret/elevation targets, and plan flanking routes across the road network without losing situational awareness.

- **Faction Emblems (`german`, `allied`, `russian` — `16×16`):** Crisp iconic insignia badges rendered in high-contrast Mode 13 colours so the player can immediately identify their selected nation and enemy unit types on both the bottom dashboard and the `M` Strategic Map.
- **Audio Toggle Icons (`soundon`, `soundoff` — `16×16`):** Clean speaker glyph in the bottom console reflecting mute state alongside the top HUD `AUDIO: ON/OFF` button.

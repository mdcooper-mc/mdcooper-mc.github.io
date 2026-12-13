# Universal Game Modernisation & Neo-Arcade Build Specification (v2.0)

**Target Audience:** AI Coding Agents, Game Engineers & Remaster Pipelines  
**Locale & Spelling Standard:** British English (`en-GB` — *colour, armour, centre, behaviour, optimisation, initialise, remaster*)  
**Delivery Format:** Self-contained single-file `.html` (`<html lang="en-GB">`), zero bundlers, zero external image/audio files *(Three.js CDN permitted for 3D WebGL titles)*.

---

## 1. Purpose & Core Design Philosophy

Use this specification as the **mandatory quality and feature contract** when building a new arcade game or modernising/remastering any classic title (e.g., Acorn Archimedes, 16-bit, or retro arcade games).

Every deliverable must fuse **rock-solid 50/60 Hz simulation parity** with **sleek, high-definition modern visuals, studio-grade 48 kHz Web Audio, deep upgradable weapon/support-buddy ecosystems, and big-hand-friendly 1–4P tabletop/desktop ergonomics**.

### Non-Negotiable Architectural Invariants
1. **Single-File Self-Contained Deliverable:** All HTML, CSS, and JavaScript reside in one `.html` file (`lang="en-GB"`). Zero build steps, zero external audio/image assets, zero `alert()`/`confirm()` dialogs.
2. **Strict IIFE Encapsulation:** Wrap all JavaScript inside `(function () { 'use strict'; ... })();` so **zero** globals leak onto `window`.
3. **Live Attract / Demo Backdrop:** The Start overlay sits translucently over a live, animated attract-mode battlefield or pre-rendered arena—never a flat black screen.
4. **Zero-Allocation Hot Loop:** Pre-allocate entity, projectile, and particle pools at boot (fixed-capacity Struct-of-Arrays `Float32Array`/`Uint8Array` or monomorphic object pools with `O(1)` swap-pop removal). Never allocate `{}` or `[]` inside `update()` or `render()`.
5. **Deterministic Simulation + Smooth Render:** Lock physics, AI, timers, and ballistics to a fixed timestep (e.g. `20 ms` / 50 Hz PAL for retro ports, or capped `dt <= 0.05` with `lerp(prev, curr, alpha)` render interpolation for 60 / 120 / 144 Hz monitors). Use a seeded 32-bit PRNG (`mulberry32`) instead of `Math.random()` inside gameplay simulation.
6. **Loop Error Isolation:** Wrap `update()` and `render()` in `try { ... } catch (err) { ... }` inside `requestAnimationFrame` so a transient edge case never freezes the canvas.

---

## 2. Anti-Black-Screen Browser Shell & Multi-Stage Resize

Mobile Safari, iPadOS, and embedded preview iframes frequently report `0×0` or stale dimensions during initial load and orientation changes. Every game **MUST** use this exact shell and resize pipeline.

### 2.1 Mandatory HTML & Base CSS
```html
<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>GAME TITLE // NEO-ARCADE EDITION</title>
</head>
```

```css
:root {
  --bg: #05070e;
  --panel: rgba(9, 13, 26, 0.90);
  --border: rgba(148, 184, 232, 0.28);

  /* Canonical 4-Player Identity Palette */
  --p1: #00f0ff;  /* Electric Cyan — Bottom / Bottom-Left (0deg) */
  --p2: #ff2e93;  /* Hot Rose      — Top / Top-Right (180deg)   */
  --p3: #39ff14;  /* Acid Lime     — Top-Left (180deg)          */
  --p4: #ffb800;  /* Solar Amber   — Bottom-Right (0deg)        */

  /* Semantic Accents */
  --gold: #facc15;
  --emerald: #34d399;
  --violet: #c084fc;
  --crimson: #ff2a55;
  --text: #f8fafc;
  --muted: #94a3b8;

  --sans: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --mono: ui-monospace, 'SF Mono', 'Fira Code', 'Consolas', monospace;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
}

html, body {
  width: 100%;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  overscroll-behavior: none;
  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  touch-action: none;
}

#gameCanvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 1;
  touch-action: none;
  outline: none;
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: rgba(5, 7, 14, 0.72);
  backdrop-filter: blur(6px);
  padding: 20px;
  overflow-y: auto;
  touch-action: pan-y;
}

.overlay.hidden {
  display: none !important;
  pointer-events: none !important;
}
```

### 2.2 Multi-Stage Viewport Measurement (`dpr <= 2.0`)
Wire `resize`, `orientationchange` (`120 ms` delay), `visualViewport.resize`, `ResizeObserver`, and `load` (plus an immediate `setTimeout(..., 120)`):
```javascript
const View = {
  viewW: 360, viewH: 640, dpr: 1,
  measure() {
    const vw = Math.max(
      window.visualViewport ? window.visualViewport.width : 0,
      window.innerWidth || 0,
      document.documentElement.clientWidth || 0,
      320
    );
    const vh = Math.max(
      window.visualViewport ? window.visualViewport.height : 0,
      window.innerHeight || 0,
      document.documentElement.clientHeight || 0,
      480
    );
    return { vw: Math.floor(vw), vh: Math.floor(vh) };
  },
  resize() {
    const { vw, vh } = this.measure();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    this.viewW = vw;
    this.viewH = vh;
    canvas.width = Math.max(1, Math.floor(vw * this.dpr));
    canvas.height = Math.max(1, Math.floor(vh * this.dpr));
    if (ctx) ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }
};
```

---

## 3. Sleek High-Definition Visual Craft & Rendering Pipeline

Generic geometric placeholders (plain circles or flat untextured rectangles standing in for characters, vehicles, or terrain) are **unacceptable**. Every title must look like a polished modern arcade production.

### 3.1 Craft Tiers (Match to Genre)
1. **Obsidian Neon-Arcade (2D Vector / Shooters):** Deep dark backgrounds (`#05070e`–`#0a0d16`), frosted dark-titanium panels, high-contrast glowing edges, velocity-reactive ribbon trails, radial shockwaves, additive bloom, and an optional toggleable CRT scanline overlay (`#crt-overlay`).
2. **Anatomical HD Pixel Art (Platformers / Top-Down Action):** Pre-baked `3×`–`4×` offscreen sprite canvases with clear silhouette anatomy—helmets, armour plating, arms, distinct held weapons, shields, and multi-frame striding legs—plus crisp horizontal mirroring and pre-baked `source-atop` white hit-flash frames.
3. **Textured 2.5D Industrial & Procedural Terrain:** Multi-stage cracking brick/concrete cover, bevelled flagstones, animated water/lava/ice shelves, procedural noise coastlines, and persistent offscreen decal layers (tyre skids, tank treads, scorch marks, blast craters, charred wrecks).
4. **High-Contrast Metallic 3D (3D Flight / Tank Combat):** Hardware-accelerated **Three.js WebGL** with sculpted heightfields, directional sunlight, cast shadows, multi-part articulated 3D vehicles (tracks, sloped hulls, rotating turrets, recoiling barrels), tracer projectiles, dynamic volumetric fog, and crisp 2D instrument dashboards (radar scanner, compass, elevation reticle).

### 3.2 Rendering Performance & Cross-Browser Safety
* **Pre-Bake Static Layers:** Bake static terrain, backdrops, ocean bathymetry, and sprite atlases onto offscreen canvases once at boot (or level load) and blit with a single `ctx.drawImage()`.
* **Safe Canvas Helpers:** Always wrap `roundRect` with an `arcTo` fallback and clamp `arc` radii (`Math.max(0.1, r)`) so `NaN` or negative radii never throw.
* **Velvety Fog of War:** Render fog into a low-resolution offscreen buffer (`1 px` per tile or `192×160`) and stretch over the viewport with `imageSmoothingEnabled = true`.
* **Dirty-Checked DOM HUD:** Cache previous HUD values (`_lastScore`, `_lastLives`, `_lastAmmo`) and mutate `textContent` / `style.width` **only** when values actually change. Never rebuild grid DOM via `innerHTML` per frame.
* **Locator Visibility:** On huge/zoomed maps, maintain readability via subtle player locator halos, overhead tags, and offscreen edge compasses/beacons.

---

## 4. Studio-Grade 48 kHz Web Audio & Tactile Feedback

Audio must work reliably across desktop browsers, Safari/iPadOS, and embedded preview iframes, with zero external `.mp3`/`.wav` files.

### 4.1 Bulletproof `AudioContext` Unlock
* Bind a capture-phase gesture listener (`pointerdown`, `touchstart`, `mousedown`, `keydown`) that creates/resumes `AudioContext` and triggers a synchronous **1-sample silent buffer kick** to unlock restricted browser audio pipelines immediately.
* Always allocate procedural noise/reverb buffers using `audioCtx.sampleRate || 48000` (never hardcode incompatible sample rates).

### 4.2 Mastering, Toggles & Rate-Limiting
* **Master Chain:** Route music and SFX through a `DynamicsCompressorNode` (`threshold: -14 dB`, `ratio: 3.5–4:1`) into `audioCtx.destination`.
* **Independent Toggles:** Provide separate **`MUSIC: ON/OFF`** and **`SFX: ON/OFF`** toggles in both the HUD and Start/Pause menus.
* **Tempo Decoupling:** Keep music tempo decoupled from Fast-Forward or slow-motion gameplay multipliers.
* **Per-Cue Rate Limiting:** Gate rapid SFX (`canPlay(key, minMs)`) so machine-gun fire or chain explosions never clip or distort.
* **Spatial & Tactile Juice:** Pan SFX dynamically by screen/world X azimuth via `StereoPannerNode`, and pair heavy impacts with:
  - Guarded haptics (`if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {}`)
  - Brief hit-stop freezes (`25–55 ms`) on heavy kills/impacts
  - Exponentially decaying directional screen shake
  - Floating monospace damage/combo callouts (rotated `180°` when triggered by P2/P3 in tabletop mode)

---

## 5. Deep Gameplay: Weapons, Upgrades, Support Buddies & Bosses

Every modernised game must offer rich, build-defining progression where every pickup changes **how** the player plays rather than merely nudging a stat.

| System Category | Target Breadth | Mandatory Design Characteristics |
| :--- | :--- | :--- |
| **Upgradable Weapons (`Lv.1–Lv.5`)** | **6–12 distinct types** | Zero duplication. Distinct delivery & physics per weapon: rapid/spread cannons, piercing rail lasers, chain-lightning/Tesla arcs, high-arc over-obstacle mortars, line carpet-bombing airstrikes, terrain-obliterating tactical nukes, wall-bouncing orbs, melee parry arcs, and area-denial napalm/cryo/EMP strikes. |
| **Power-Ups & Hull Evolution** | **7–11 pickups + stacks** | Multi-layered progression: weapon level-ups (`Lv.1–Lv.5`), physical craft/hull evolution (`MK-I`–`MK-V`), secondary modifiers (cluster, drill-pierce, singularity vortex, micro-swarm, salvo count), active escape bursts (Phase Boost / Dash), shields/over-armour, and timed transformations (Rainbow invincibility, Titan bulk, Turbo). |
| **Support Buddies & Emplacements** | **2–4 active allies** | Autonomous helpers: physically tethered trailing gun-pods firing 360° independently, roaming mini-hunters that collect loot and harass enemies, flanking AI escort craft, and buildable defensive turrets placed on terrain. |
| **Bosses, Third-Party & Frenzy** | **Multi-phase + Chaos** | Early/frequent bosses (plus optional Boss Rush toggle) with articulated tentacles, destructible hardpoints, and minion-spawning carriers; reactive raiders/thieves/explosive barrels/Team Golems; periodic 3–5 s Chaos/Frenzy events. |
| **Arena Scales, Biomes & Puzzles** | **3–5 scales, 3–6 biomes** | Named arena presets (`LARGE` → `MASSIVE` → `TITAN` → `RIDICULOUS` → `LUDICROUS`), toroidal wrap-around with wrap-safe rendering (`wrapDelta`), rotating biomes + weather, BFS-verified procedural maps, and 2–5 solo-completable puzzle layers. |

### Balance & Clarity Guardrails
* **Visual Signature:** Every weapon and pickup needs a distinct colour, projectile trail, icon, cooldown bar, and audio cue.
* **Controlled Drop Economy:** Keep drops generous enough to feel build-defining, while capping active drops on screen so the arena stays readable.
* **Fair Localised Status Effects:** EMP, freeze, or control-reverse must apply strictly to the struck unit on a short visible countdown timer—never locking out an entire team or halting basic movement.

---

## 6. Big-Hand Dual-Stick Ergonomics & Tabletop Multiplayer

Controls must work effortlessly on **desktop (keyboard/mouse/gamepad)** and **shared tablets (1–4P face-to-face without rotating the device)**, specifically accommodating **larger hands**.

### 6.1 Dual-Stick Corner Topology & Spacing
* **Twin-Stick Independence:** Separate **Movement / Hull Steering** (left stick) from **Aiming / Turret / Firing** (right stick), plus dedicated secondary action buttons (Smart Bomb, Dash, Map).
* **1P Layout:** Left stick in **bottom-left**, right stick in **bottom-right**, with secondary buttons positioned **34 px+ above** the sticks so thumbs never collide.
* **2P–4P Tabletop Seats:**
  - **2P:** P1 Bottom (`0°`, Cyan `#00f0ff`), P2 Top (`180°`, Rose `#ff2e93`).
  - **3P–4P:** P1 Bottom-Left (`0°`), P2 Top-Right (`180°`), P3 Top-Left (`180°`, Lime `#39ff14`), P4 Bottom-Right (`0°`, Amber `#ffb800`).
  - Include a live **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle in both Start and Pause menus.
* **Fat-Finger Clearances:** Minimum `24–36 px` gap between thumbsticks and action buttons; `36–56 px` tap targets; `22–40 px` compact HUD strips with `pointer-events: none` on structural wrappers.

### 6.2 Multi-Touch & Keyboard Safety Rules
1. **180° Thumbstick Knob Inversion:** Inside `rotate(180deg)` pods (P2/P3), negate the visual knob translation (`vx = isRotated180 ? -dx : dx`) so the knob tracks the user's thumb 1:1.
2. **Pointer Isolation:** Track contacts strictly by `PointerEvent.pointerId` with `setPointerCapture`; clear all held keys and pointers on `pointerup`, `pointercancel`, `window.blur`, and `visibilitychange`.
3. **Focus Management:** Call `e.preventDefault()` on Arrow/Space keys (`{ passive: false }`) and call `canvas.focus()` (`tabIndex = 0`) immediately when dismissing any overlay so buttons/selects never trap keyboard input.
4. **Collision-Free 1–4P Keyboard & Gamepad Parity:**
   - **P1:** `WASD` (+ `Arrows` in 1P mode), `Space`/`E` (Fire), `ShiftLeft`/`Q` (Special/Dash)
   - **P2:** `Arrows`, `Enter`/`ShiftRight` (Fire), `Backslash`/`Slash` (Special)
   - **P3:** `IJKL`, `U` (Fire), `O`/`P` (Special)
   - **P4:** `TFGH` or `Numpad8456`, `R`/`Numpad0` (Fire), `Y`/`NumpadAdd` (Special)
   - **Gamepad:** Support `navigator.getGamepads()` dual-stick polling.

---

## 7. 4-Overlay Contract & Synchronised Menus

Every game **MUST** implement these four overlays:
1. `#start-overlay`: Translucent over live attract mode; player count (`1P–4P`), `AI FILL: ON/OFF`, Arena Scale, Speed/Pacing, `2P STICKS`, Audio/CRT toggles, `PLAY` CTA.
2. `#pause-overlay`: Mirrors key session toggles **synchronised bidirectionally** with `#start-overlay`, plus `RESUME`, `RESTART`, `MAIN MENU`.
3. `#victory-overlay`: Ranked 1–4P stat podium (mirrored at `180°` for 2P), `localStorage` best score, `INSTANT REMATCH`, `MAIN MENU`.
4. `#legend-overlay`: Scrollable (`touch-action: pan-y`) 2-column guide for weapons, power-ups, support buddies, and controls.

---

## 8. Agent Pre-Flight Verification Checklist

Before delivering any `.html` game file, verify every item:
- [ ] **Single-File & Locale:** `<html lang="en-GB">`, zero external image/audio files, zero leaked globals on `window`.
- [ ] **No Placeholders:** All characters, vehicles, terrain, and bosses use multi-part HD vector/pixel/3D geometry and offscreen-baked textures.
- [ ] **Anti-Black-Screen & Overlays:** `100dvh`, `ResizeObserver` + `visualViewport` + `orientationchange`, `dpr <= 2.0`, hidden overlays use `display: none !important; pointer-events: none !important;`.
- [ ] **Controls & Focus:** Every button/selector is wired; dismissing overlays calls `canvas.focus()`; `window.blur` resets input; 180° top-edge stick knobs invert visually; `2P STICKS: WIDE / EXTRA WIDE` works.
- [ ] **48 kHz Audio:** Capture-phase unlock + 1-sample silent kick, `DynamicsCompressorNode`, per-cue rate limiter, separate `MUSIC` and `SFX` toggles, tempo decoupled from game speed.
- [ ] **Gameplay Depth:** 6–12 upgradable weapons (`Lv.1–Lv.5`), 7–11 power-ups, 2–4 support buddies, multi-phase bosses, and solo-completable mechanics.

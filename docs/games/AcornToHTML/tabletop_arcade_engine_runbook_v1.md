# Tabletop Arcade Engine — Procedural Build Runbook (v1.0.0)

**Target Audience:** AI Coding Agents & Systems Engineers  
**Purpose:** Deterministic architectural specification and boilerplate runbook for building new games—or upgrading existing ones—to be 100% compatible with the 15-title **Clash / Arcade** local-multiplayer tablet portfolio.

---

## 1. Master Architectural Mandate & Portfolio Taxonomy

Every game built under this specification **MUST** adhere to the following non-negotiable invariants:

1. **Single-File Self-Contained Deliverable:** All HTML, CSS, and JavaScript live inside one `.html` file (`lang="en-GB"`). Zero external build steps, zero bundlers, zero external image/audio files. (Exception: 3D WebGL titles such as `zarch.html` may load `three.min.js` via CDN.)
2. **Strict IIFE Encapsulation:** Wrap all JavaScript inside `(function () { 'use strict'; ... })();` so zero globals leak onto `window`.
3. **Zero-Dependency Procedural Assets:** All sprites, textures, terrain, lighting, and sound effects are generated procedurally at boot via Canvas 2D offscreen buffers and the Web Audio API.
4. **Tablet-First Local Multiplayer (1–4P):** Every multiplayer title supports face-to-face play on a shared iPad/tablet without rotating the device, paired with full collision-free 1–4P desktop keyboard support.
5. **Live Attract / Preview Backdrop:** The Start overlay sits translucently over a live, animated attract-mode or pre-rendered arena—never a flat black screen.

### Reference Portfolio Matrix (15 Analysed Titles)

| Archetype | Reference Titles | Rendering Engine | Primary Tablet Control Model |
| :--- | :--- | :--- | :--- |
| **Action / Twin-Stick** | `smash_tv.html`, `tank_clash.html`, `crossfire.html`, `astro_clash.html` | Canvas 2D (full-bleed) | 4-Quadrant Floating Twin-Stick, Corner Pods, or Face-to-Face Decks |
| **Arena / Physics** | `hyper_bump.html`, `dirt_drift.html`, `dragon_duel.html` | Canvas 2D (decoupled world) | Direct Finger-Bash, Finger-Tow, or Floating 360° Ring + Bite Button |
| **Grid / Maze / Tactical** | `bomberman.html`, `labyrinth_clash.html`, `fleet_armada.html` | Canvas 2D + Pre-Baked Terrain | Corner Pods (Stick + Actions), Rail Stick / D-Pad, or Tabletop Edge Decks |
| **Board / Puzzle Duel** | `bamboozle.html`, `beanies.html`, `chinese_checkers.html`, `othello_panic.html` | DOM + Canvas FX or Canvas 2D | Direct Tap/Drag + Opposed 180° Edge Docks & Centre Hand-Clash Bridge |
| **3D Flight / Combat** | `zarch.html` | Three.js WebGL + 2D HUD/Radar | Polar Mouse Tilt + Virtual Joystick + Right Action Cluster |

---

## 2. HTML Shell, Viewport & Anti-Black-Screen Boilerplate

Mobile Safari, iPadOS, and embedded preview panes frequently report `0×0` or stale dimensions during initial load and orientation changes. Every game **MUST** use this exact document shell and multi-stage resize observer.

### 2.1 Mandatory `<head>` & Base CSS

```html
<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>GAME TITLE // SUBTITLE</title>
</head>
```

```css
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
}
```

**Critical Touch-Scroll Rule:** Keep `touch-action: none` on the canvas and interactive control zones, but explicitly set `touch-action: pan-y; overflow-y: auto;` on `.overlay` and `.card` so tall settings modals remain scrollable on compact screens.

### 2.2 Multi-Stage Viewport Measurement & DPR Cap

Never rely on a single `window.onload` resize. Cap `devicePixelRatio` at `2.0` to protect GPU fill-rate on 3× mobile displays, and wire all four resize signals:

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
  },

  ensureSized() {
    const { vw, vh } = this.measure();
    if (canvas.width === 0 || canvas.height === 0 ||
        Math.abs(vw - this.viewW) > 2 || Math.abs(vh - this.viewH) > 2) {
      this.resize();
    }
  }
};

// Bootstrap wiring (handles both already-loaded and deferred DOM states)
function boot() {
  View.resize();
  window.addEventListener('resize', () => View.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => View.resize(), 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => View.resize());
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => View.resize()).observe(document.body);
  setTimeout(() => View.resize(), 120);
}
if (document.readyState === 'complete') boot();
else window.addEventListener('load', boot);
```

---

## 3. Visual Design System & CSS Tokens

All titles share a cohesive **Dark Titanium / Neo-Arcade** identity so the entire suite feels like one unified console ecosystem.

### 3.1 Canonical `:root` Colour & Typography Tokens

```css
:root {
  --bg: #05070e;
  --panel: rgba(9, 13, 26, 0.90);
  --border: rgba(148, 184, 232, 0.28);

  /* Canonical 4-Player Identity Palette */
  --p1: #00f0ff;  /* Electric Cyan — Bottom / Bottom-Left (Upright) */
  --p2: #ff2e93;  /* Hot Rose      — Top / Top-Right (Rotated 180°) */
  --p3: #39ff14;  /* Acid Lime     — Top-Left (Rotated 180°)        */
  --p4: #ffb800;  /* Solar Amber   — Bottom-Right (Upright)         */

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
```

### 3.2 Standard UI Components

* **Glassmorphic Cards (`.card`):** `border-radius: 20px`, `background: rgba(10, 14, 28, 0.94)`, `border: 2px solid var(--p1)` (or `var(--gold)`), `backdrop-filter: blur(6px)`, max-width `410px–450px` (`95vw` on phones).
* **Gradient Title & Primary CTA (`.primary-btn`):** Horizontal `linear-gradient(135deg, var(--p1), var(--gold), var(--p2))`, dark ink text (`#05070e`), `border-radius: 99px`, `font-family: var(--mono)`, `font-weight: 900`, tactile press scale `transform: scale(0.96)`.
* **Segmented Selectors (`.seg`):** Dark trough (`rgba(5, 7, 14, 0.92)`), `border-radius: 10px`, `padding: 2px`, active button uses `linear-gradient(135deg, #0284c7, #7c3aed)` with `#ffffff` text.
* **Dual-Oriented Floating Banners (`#banner-p1` & `#banner-p2`):** Every match announcement mirrors simultaneously at the bottom (upright) and top (`transform: translateX(-50%) rotate(180deg)`) with `pointer-events: none`.
* **Toggleable Retro CRT Overlay (`#crt-overlay`):** Optional fixed `pointer-events: none` scanline layer (`repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px 1px, transparent 1px 3px)`) toggled via `.off { display: none; }`.

---

## 4. Tablet Ergonomics & Multi-Touch Control Topologies

Select the control topology strictly by matching the game's core mechanic. **Never** force players to rotate the tablet between turns.

### 4.1 Tabletop Seat Geometry (1–4P Standard)

| Player | 1P–2P Seat | 3P–4P Seat | CSS Rotation | Colour |
| :--- | :--- | :--- | :--- | :--- |
| **P1** | Bottom (full) | Bottom-Left | `0deg` (upright) | `#00f0ff` Cyan |
| **P2** | Top (full) | Top-Right | `rotate(180deg)` | `#ff2e93` Rose |
| **P3** | — | Top-Left | `rotate(180deg)` | `#39ff14` Lime |
| **P4** | — | Bottom-Right | `0deg` (upright) | `#ffb800` Amber |

Apply `document.body.classList.toggle('quad-mode', totalPlayers >= 3)` to automatically compact HUD bars and corner pods for 3P/4P play. Always respect device notches with `env(safe-area-inset-top/bottom/left/right)`.

### 4.2 Control Scheme Selection Matrix

| Game Mechanic | Recommended Tablet Pattern | Reference Implementation |
| :--- | :--- | :--- |
| **Dungeon / Action with Move + 2–3 Actions** | **Dedicated Corner Controller Pods** (fixed thumbstick + action buttons) | `labyrinth_clash.html`, `astro_clash.html`, `crossfire.html` |
| **Twin-Stick Arena Shooter** | **4-Quadrant Floating Twin-Stick** (left hand moves, right hand aims & fires) or **L-Stagger Corner Twin-Sticks** for 3P–4P | `tank_clash.html`, `smash_tv.html` |
| **Top-Down Racer / Steer-Only** | **Finger-Tow** (drag near vehicle; elastic dashed tow-beam) + corner Item button | `dirt_drift.html`, `dragon_duel.html` |
| **Air Hockey / Pinball / Arena Bash** | **Direct 1:1 Finger-Bash** (up to 2 fingers per player inside their open territory) | `hyper_bump.html` |
| **Grid / Falling Blocks** | **Opposed Edge Decks** with DAS-enabled `◀ ▶ ↻ ▼` buttons + direct canvas drag/tap/swipe | `beanies.html`, `bomberman.html` |
| **Turn-Based / Simultaneous Board** | **Direct Board Tap/Drag** + opposed 180° HUD/weapon/palette docks + centre hand-clash orb | `bamboozle.html`, `chinese_checkers.html`, `othello_panic.html`, `fleet_armada.html` |

### 4.3 Mandatory Fat-Finger & 180° Rotation Rules

1. **Fat-Finger Spacing:** Inside corner pods, enforce a minimum `24px–36px` horizontal gap between the thumbstick and action buttons, and a `12px–16px` vertical gap between stacked action buttons (`labyrinth_clash.html` standard). Minimum button hit-target is `36px–48px`.
2. **180° Rotated Virtual Thumbstick Knob Inversion:** Inside any container with `transform: rotate(180deg)` (P2 and P3), raw screen-space pointer deltas `(dx, dy)` drive world movement directly, **but the visual knob translation must be negated** so the knob tracks the player's thumb 1:1:
   ```javascript
   const vx = isRotated180 ? -dx : dx;
   const vy = isRotated180 ? -dy : dy;
   knob.style.transform = `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0)`;
   ```
3. **Pointer Isolation & Cleanup:**
   * Track active touches in a `Map<pointerId, state>`.
   * Call `e.preventDefault()` on `touchstart`/`touchmove` (`{ passive: false }`) on the canvas to block Safari rubber-banding and pinch-zoom.
   * Use `setPointerCapture(e.pointerId)` on fixed stick/button zones.
   * Bind `pointerup`, `pointercancel`, and `window.addEventListener('blur', () => Input.resetAll())` so controls never stick.
   * Use `pointer-events: none` on HUD wrapper bands and `pointer-events: auto` strictly on interactive buttons/sticks.

### 4.4 Collision-Free 1–4P Desktop Keyboard Standard

| Player | Movement | Primary Action / Fire | Secondary / Special / Dash |
| :--- | :--- | :--- | :--- |
| **P1** | `WASD` (+ `Arrows` in 1P mode) | `Space` / `KeyE` | `ShiftLeft` / `KeyQ` |
| **P2** | `ArrowUp/Down/Left/Right` | `Enter` / `ShiftRight` | `Backslash` / `Slash` |
| **P3** | `IJKL` | `KeyU` | `KeyO` / `KeyP` |
| **P4** | `TFGH` (or `Numpad8456`) | `KeyR` / `Numpad0` | `KeyY` / `NumpadAdd` |
| **Global** | `Escape` (Pause/Resume toggle) | `KeyM` (Map/Cam) | `KeyF` (Fog) |

Always call `e.preventDefault()` on `Arrow*` and `Space` in `keydown`.

---

## 5. Menus, Overlays & Live-Synchronised Settings Contract

### 5.1 Required Overlay Set

Every game ships with four standard overlays controlled strictly by `.overlay.hidden { display: none !important; pointer-events: none !important; }`:

1. **Start / Setup Overlay (`#start-overlay`):** Translucent backdrop over live attract mode; player count (`1P–4P`), AI Fill toggle, Arena Scale / Speed / Mode selectors, primary `PLAY / LAUNCH` CTA, and optional Legend trigger.
2. **Pause / Settings Overlay (`#pause-overlay`):** Mirrors key setup toggles (Audio, Haptics, AI, Arena Scale, CRT) and **synchronises** active button states bidirectionally with the Start overlay. Includes `RESUME`, `RESTART`, and `MAIN MENU`.
3. **Victory / Game Over Overlay (`#victory-overlay`):** Displays a ranked 1–4P podium (or dual-oriented 180° mirrored cards for 2P) with match stats, `INSTANT REMATCH`, and `MAIN MENU`.
4. **Legend / Controls Modal (`#legend-overlay`):** Compact 2-column grid explaining power-ups, bosses, and touch/keyboard bindings.

### 5.2 Standard `bindSeg` & `bindTog` Helpers

```javascript
const bindSeg = (id, cb) => {
  document.querySelectorAll(`#${id} button`).forEach((b) => {
    b.addEventListener('click', () => {
      document.querySelectorAll(`#${id} button`).forEach((x) => x.classList.toggle('active', x === b));
      cb(b);
    });
  });
};
```

---

## 6. Arena Scaling, Camera & Spatial Physics Patterns

### 6.1 Decoupled World-Space Scaling (`LARGE` → `LUDICROUS`)

For large-scale games (`astro_clash.html`, `dragon_duel.html`, `fleet_armada.html`), decouple logical world coordinates from screen pixels:
* Store a `scale` factor (e.g. `1.55×`, `2.25×`, `3.10×`, `4.25×`, `8.50×`).
* Render with `ctx.setTransform(View.dpr / View.scale, 0, 0, View.dpr / View.scale, 0, 0)` for world-space entities, then reset to `ctx.setTransform(View.dpr, 0, 0, View.dpr, 0, 0)` for crisp screen-space perimeter frames and floating touch rings.
* Scale speeds sub-linearly (`Math.pow(scale, 0.65)`) and entity sizes (`Math.pow(scale, 0.36)`) so ships and pickups remain readable and tappable even at `8.5×`–`12×` scale.
* Add a subtle screen-space locator halo around player ships when `scale >= 2.2`.

### 6.2 Toroidal Wrap-Around Math

For seamless edge-wrapping arenas (`astro_clash.html`, `dragon_duel.html`), always compute shortest-path deltas across wrap boundaries:

```javascript
function wrapDelta(dx, span) {
  if (dx > span * 0.5) return dx - span;
  if (dx < -span * 0.5) return dx + span;
  return dx;
}
```

Skip drawing ribbon trails or laser tethers across segments where `Math.abs(b.x - a.x) > worldW * 0.45` to prevent screen-spanning streak artefacts.

### 6.3 Multi-Player Dynamic Bounding-Box Camera

For oversized mazes/arenas with 1–4 players (`labyrinth_clash.html`, `bomberman.html`):
* Compute the axis-aligned bounding box of **all active characters** plus a `2.2`-tile world margin.
* Reserve screen margins (`padX`, `padY`) for corner controller pods.
* Compute `targetScale = clamp(Math.min(safeW / boxW, safeH / boxH), minScale, maxZoom)` and enforce a hard `maxSafeScale` ceiling so fast-separating players never outrun the zoom lerp.
* Zoom out faster (`11.0 * dt`) than zooming in (`4.2 * dt`).
* Display a compact radar minimap whenever `isZoomed` is true.

### 6.4 Grid-Locked Rail Movement & Corner Auto-Align

For grid-based action games (`bomberman.html`, `tank_clash.html`), prevent players from snagging on wall corners:
* When steering perpendicular to the current rail, check adjacent tiles within `0.68` tiles (`TURN_ASSIST_REACH`) and smoothly slide the player onto the open corridor centreline before turning.
* In circular-vs-tile collision (`tank_clash.html`), apply corner nudging (`maxNudge = radius * 0.35`) along the perpendicular axis.

### 6.5 Procedural Map Connectivity Guarantee

Every procedural map generator (`bomberman.html`, `dirt_drift.html`, `fleet_armada.html`, `labyrinth_clash.html`, `tank_clash.html`) **MUST**:
1. Clear guaranteed safe spawn pockets (`3×3` or L-shaped clearings) around every player spawn.
2. Verify reachability between spawns/objectives via BFS flood-fill (carving a fallback corridor if disconnected).
3. Enforce Poisson-disc or minimum-distance spacing on hazards, islands, and power-ups.

---

## 7. Graphics & Performance Pipeline

### 7.1 Cross-Browser Canvas Safety Helpers

Never call `ctx.roundRect()` directly without a fallback, and never pass a negative or `NaN` radius to `ctx.arc()`:

```javascript
function drawRoundRect(c, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r || 0, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function safeArc(c, x, y, r, s, e, ccw) {
  c.arc(x, y, Number.isFinite(r) ? Math.max(0.1, r) : 0.1, s, e, !!ccw);
}
```

### 7.2 60 FPS Optimisation Patterns

1. **Fixed-Cap `dt`:** Always clamp frame delta: `const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));`.
2. **Pre-Baked Offscreen Canvases:** Bake static terrain, procedural tracks, ocean bathymetry, and grid lines once into an offscreen `terrainCanvas` / `bgCanvas` and blit with a single `ctx.drawImage()` per frame (`astro_clash.html`, `dirt_drift.html`, `fleet_armada.html`, `labyrinth_clash.html`).
3. **16-Bit Pixel-Art Sprite Baking:** For retro arcade aesthetics (`smash_tv.html`, `labyrinth_clash.html`), define character frames as ASCII string matrices, bake them once at boot into offscreen canvases with `imageSmoothingEnabled = false`, and pre-generate horizontal flips and `source-atop` white hit-flash variants.
4. **Zero-Allocation SoA Particle Pools:** For high-intensity combat (`fleet_armada.html`, `labyrinth_clash.html`), store particles in fixed-capacity `Float32Array` / `Uint8Array` Struct-of-Arrays with `O(1)` swap-pop removal to eliminate GC pauses.
5. **Velvety Fog of War:** Render fog into a low-resolution offscreen canvas (1 px per tile or `192×160`) and draw it stretched over the world with `ctx.imageSmoothingEnabled = true`.
6. **Dirty-Checked DOM HUD Updates:** Cache the last written string/integer for every HUD element and only mutate `textContent` / `style.width` when the value actually changes (`astro_clash.html`, `labyrinth_clash.html`, `zarch.html`). For DOM-based boards (`bamboozle.html`, `othello_panic.html`), build the grid DOM once per match and mutate classes in place—never rebuild `innerHTML` per move.

---

## 8. Procedural Web Audio & Haptics Boilerplate

Never load `.mp3`/`.wav` files. Use a lazy-initialised `Sound` singleton unlocked on the first user `pointerdown` / `keydown` gesture, with per-cue millisecond rate-limiting to prevent audio clipping during multi-hit chains:

```javascript
const Sound = {
  ctx: null,
  enabled: true,
  haptics: true,
  lastSfx: {},

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (_) { this.ctx = null; }
  },

  canPlay(key, ms) {
    const now = performance.now();
    if (this.lastSfx[key] && now - this.lastSfx[key] < ms) return false;
    this.lastSfx[key] = now;
    return true;
  },

  vibrate(pattern) {
    if (!this.haptics || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (_) {}
  },

  tone(f1, f2, dur, type = 'triangle', vol = 0.11) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.01);
    } catch (_) {}
  },

  noise(dur, vol = 0.12) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * dur), sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = this.ctx.createBufferSource(); s.buffer = buf;
      const g = this.ctx.createGain(); g.gain.value = vol;
      s.connect(g); g.connect(this.ctx.destination); s.start();
    } catch (_) {}
  }
};
```

**Canonical Cue Recipes:**
* **Laser / Shot:** `sawtooth`/`square` downward pitch sweep (`920 → 210 Hz`, `0.06s–0.09s`).
* **Explosion / Goal:** Low `sawtooth` (`150 → 28 Hz`, `0.34s`) + decaying white noise (`0.26s`).
* **Combo / Chain Pop:** Pentatonic scale step (`[392, 440, 523, 587, 659, 784, 880, 1046]`).
* **Power-Up / Victory:** 4–5 note ascending `triangle` arpeggio (`523, 659, 784, 1046, 1318 Hz` at `45–80ms` intervals).

---

## 9. Core Gameplay Loops, Juice & AI Companions

1. **Tactile Game Feel ("Juice"):**
   * **Hit-Stop:** `0.025s–0.055s` simulation freeze on ultra-fast smashes or boss kills.
   * **Screen Shake:** Exponentially decaying canvas translation offset (`shake = Math.max(0, shake - dt * 28)`).
   * **Floating Callouts:** Rising monospace text (`+250`, `CHAIN ×3!`, `WARP!`), rotated `180°` when triggered by P2/P3.
2. **Centre Hand-Clash / Frenzy Events:** Across tabletop duels (`bamboozle.html`, `beanies.html`, `chinese_checkers.html`, `hyper_bump.html`, `othello_panic.html`), periodic 3–5 second Frenzy or Golden Clash Orb events invite players to physically reach into the centre of the tablet for high-stakes bonuses.
3. **Co-Op Teammate Revives:** In co-op titles (`crossfire.html`, `labyrinth_clash.html`, `smash_tv.html`), downed players enter an `SOS` state with a pulsing ring; standing nearby fills a radial revive arc so teams stay engaged.
4. **AI Fill / Wingmen:** Support an `AI FILL: ON/OFF` toggle that populates empty player slots with autonomous companions. In Fog-of-War games, restrict AI perception strictly to visible tiles and bounded BFS (`<= 95` nodes) so AI plays fairly at 60 FPS.

---

## 10. Pre-Flight Verification & QA Checklist

Before delivering any new or updated game file, the building agent **MUST** verify every item below:

- [ ] **Single-File Integrity:** Exactly one `<!DOCTYPE html>` and one `</html>`; zero stray Markdown fences inside the HTML file.
- [ ] **Zero Unwired Controls:** Every `<button id="...">` and `.seg` container in the markup has a matching event listener in `Input.init()` / `UI.init()`.
- [ ] **No Duplicate Declarations:** Zero duplicate function or method names that could silently override each other via hoisting.
- [ ] **Overlay Non-Blocking Rule:** Every hidden overlay uses `display: none !important; pointer-events: none !important;`.
- [ ] **Tablet Multi-Touch Safety:** `touch-action: none` on canvas, `touch-action: pan-y` on scrollable modals, `180°` visual knob inversion on top-edge sticks, and `window.blur` input reset.
- [ ] **Loop Error Isolation:** Wrap `update(dt)` and `render()` in `try / catch` inside the `requestAnimationFrame` loop so a transient edge case never freezes the canvas permanently.
- [ ] **UK English & Naming:** Consistent `en-GB` spelling across UI labels, comments, and identifiers (`colour`, `armour`, `centre`, `optimisation`, `behaviour`).
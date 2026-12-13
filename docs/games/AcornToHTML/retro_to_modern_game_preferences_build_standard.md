# Personal Game Preferences & Neo-Arcade Build Standard (v2.0)

**Target Platform:** Desktop, Tablet (iPad / Android), and Mobile Web Browsers  
**Language & Locale:** British English (`en-GB` — *colour, armour, centre, behaviour, initialise, remaster*)  
**Delivery Format:** Self-contained single-file `.html` Canvas downloads (zero bundlers, zero external image/audio files; Three.js CDN permitted for 3D WebGL titles).

---

## 1. Core Philosophy: Authentic Retro Soul, Modern HD Execution

Every classic Acorn Archimedes (or retro) recreation should fuse **frame-exact 50 Hz PAL simulation parity** with **modern, high-definition visuals, studio-grade Web Audio, and big-hand-friendly ergonomics**:

1. **Preserve the Original Design Truth:**
   - Lock core simulation, physics, AI, timers, and ballistics to a deterministic **50 Hz PAL (`20 ms`) fixed-timestep accumulator**, decoupled from `requestAnimationFrame` with smooth render interpolation (`lerp(prev, curr, alpha)`) for 60 / 120 / 144 Hz displays.
   - Retain authentic binary data tables (e.g., *Conqueror*'s exact 12-tank armour/penetration/speed roster, *Lemmings*'s 63 px lethal fall height & 8 skills, *SWIV*'s 5 biomes & `MUSHROOM` cheat).
   - Provide an optional **Retro / CRT Scanline** toggle without compromising the default modern HD presentation.

2. **Modernised HD Visuals (No Flat Placeholders):**
   - **2D Titles:** High-resolution (`3×`) bevelled procedural textures, multi-layer parallax backdrops, dynamic lighting/additive bloom, grounded contact shadows, expressive animated characters/vehicles, white hit-flash frames, and floating in-world callouts.
   - **3D Titles (*Conqueror*, *Zarch*):** Hardware-accelerated **Three.js WebGL** with sculpted terrain heightfields, directional sunlight, cast shadows, multi-part faceted 3D vehicles (hulls, treads, rotating turrets, recoiling barrels), tracer projectiles, blast craters, and crisp 2D canvas instrument dashboards (radar scanner, compass, elevation reticle).

---

## 2. Ergonomics & Big-Hand Dual-Stick Control Standards

Controls must feel effortless on both touchscreens and desktops, specifically accommodating **larger hands** without accidental button presses:

1. **Dual-Stick Separation & Corner Topology:**
   - **Twin-Stick Independence:** Always separate **Movement / Hull Steering** (left stick) from **Aiming / Turret / Firing** (right stick), plus a dedicated secondary action button (e.g., **Smart Bomb**, **Fire**, or **Strategic Map**).
   - **1P Layout:** Left stick anchored in the **bottom-left corner**, right stick anchored in the **bottom-right corner**, with secondary action buttons positioned cleanly **34 px+ above** the sticks so thumbs never collide.
   - **2P Shared-Screen Co-op Layout:** **P1 (Electric Cyan `#00f0ff`)** operates from the **bottom-left corner** and **P2 (Hot Rose `#ff2e93`)** operates from the **bottom-right corner**, with a generous horizontal gap between each player's own two sticks—plus a live **`2P STICKS: WIDE / EXTRA WIDE`** spacing toggle in both Start and Pause menus.
2. **Touch & Input Safety:**
   - Track every thumbstick and action button strictly by **`pointerId`** with `setPointerCapture` for true multi-finger play.
   - Clear all held keys and active pointers on `window.blur` and `visibilitychange`.
   - Call `e.preventDefault()` on Arrow/Space keys and `canvas.focus()` immediately when dismissing menus.
3. **Full Desktop & Gamepad Parity:**
   - Support collision-free keyboard bindings (WASD + Arrows/Mouse/Q-E-R-F) alongside plug-and-play **Gamepad API** dual-stick support.

---

## 3. Reliable 48 kHz Studio Web Audio Standard

Audio must **always** work reliably across desktop browsers, Safari/iPadOS, and embedded preview iframes:

1. **Bulletproof AudioContext Unlock:**
   - Bind a capture-phase gesture listener (`pointerdown`, `touchstart`, `mousedown`, `keydown`) that creates/resumes the `AudioContext` and plays a synchronous **1-sample silent buffer kick** to unlock restricted browser audio pipelines immediately.
   - Always create procedural noise/reverb buffers using the device's native `audioCtx.sampleRate || 48000` (never hardcode incompatible sample rates).
2. **Modern Mastering & Independent Toggles:**
   - Route all sound through a master `DynamicsCompressorNode` (`threshold: -14 dB`, `ratio: 3.5–4:1`) with separate **`MUSIC: ON/OFF`** and **`SFX: ON/OFF`** toggles in the HUD and menus.
   - Decouple music tempo from Fast-Forward/slow-motion gameplay multipliers.
   - Enforce per-cue millisecond rate-limiting (`canPlay(key, ms)`) so rapid fire or chain explosions never distort, and pan SFX dynamically by stereo azimuth (`StereoPannerNode`).
   - Pair heavy impacts with guarded haptic vibration (`navigator.vibrate`).

---

## 4. Neo-Arcade Browser Shell & Performance Invariants

Every game deliverable must obey these structural standards:

- **Anti-Black-Screen Shell:** `100dvh`, `viewport-fit=cover`, `overscroll-behavior: none`, `ResizeObserver` + `visualViewport` + `orientationchange` (`120 ms` delay), and `dpr <= 2.0`.
- **Non-Blocking 4-Overlay Contract:** `#start-overlay`, `#pause-overlay`, `#victory-overlay`, and `#legend-overlay` controlled strictly by `.overlay.hidden { display: none !important; pointer-events: none !important; }`, with bidirectional setting synchronisation between Start and Pause menus.
- **Live Attract Mode:** The Start overlay sits translucently over a live, animated 2D/3D battlefield—never a blank black screen.
- **Zero Global Leaks & Zero-Allocation Loops:** Strict `'use strict';` IIFE, seeded 32-bit PRNG (`mulberry32`), pre-allocated entity/particle pools, dirty-checked DOM HUD updates, `localStorage` persistence, and zero `alert()` / `confirm()` dialogs.
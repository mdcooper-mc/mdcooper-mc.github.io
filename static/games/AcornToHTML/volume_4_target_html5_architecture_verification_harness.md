# Volume 4: Target HTML5 Architecture & Verification Harness

This volume is the final part of the four-volume engineering blueprint for rebuilding Acorn Archimedes (ARM2/ARM3, RISC OS) games into modern HTML5/JavaScript web applications. It defines the exact target browser architecture—bridging authentic 50Hz Archimedes mechanics with the **Tabletop Arcade Engine (Neo-Arcade)** single-file HTML5 standards—and establishes a deterministic verification harness to guarantee gameplay parity against the original binaries.

---

## 1. Locking the Port Strategy: Faithful vs. Neo-Arcade

Before writing code from a **Volume 3 Deconstruction Dossier**, lock in which of the two target modes you are building for that title:

| Dimension | Mode A: 1:1 Faithful Retro Port | Mode B: Clean-Room Neo-Arcade Remake |
| :--- | :--- | :--- |
| **Deliverable** | Single-file `.html` (`lang="en-GB"`), strict IIFE | Single-file `.html` (`lang="en-GB"`), strict IIFE |
| **Visuals** | Exact extracted Mode 9/12/13/15 palettes, sprites & tilemaps embedded as compressed `Uint8Array` / Base64 | Procedural Canvas 2D offscreen buffers or Three.js WebGL (e.g., `zarch.html`) with modern lighting & juice |
| **Audio** | Decoded Acorn 8-bit log PCM (`AudioBuffer`) + `StereoPannerNode` / tracker playback | Procedural Web Audio API synthesis (oscillators, noise buffers, filters) |
| **Physics & AI** | Exact 50Hz fixed-point equations, hitboxes, and entity state machines from disassembly | Exact extracted design truth (level layouts, wave scripts, physics feel) tuned for modern displays |
| **Controls** | Original Acorn keyboard/mouse + optional modern bindings | Tablet-first 1–4P touch controls + collision-free desktop keyboard/mouse |

> **Hybrid Rule:** You can combine Mode A's **exact 50Hz simulation core** with Mode B's **Neo-Arcade shell** (live attract backdrop, tablet touch pods, dirty-checked HUD, and Web Audio unlock overlay).

---

## 2. Non-Negotiable Single-File HTML5 Invariants

Every rebuilt game **MUST** satisfy these structural invariants:

1. **Single-File Self-Contained Deliverable:** All HTML, CSS, and JavaScript reside inside one `.html` file (`<html lang="en-GB">`). Zero bundlers, zero external image/audio files. *(Exception: 3D WebGL titles such as `zarch.html` may load `three.min.js` via CDN.)*
2. **Strict IIFE Encapsulation:** Wrap all JavaScript inside `(function () { 'use strict'; ... })();` so zero globals leak onto `window`.
3. **Live Attract / Preview Backdrop:** The Start overlay sits translucently over a live, animated attract-mode or pre-rendered arena—never a flat black screen.
4. **Zero-Allocation Hot Loop (V8 Mechanical Sympathy):**
   * Pre-allocate entity pools (particles, bullets, enemies) at boot using fixed-size object pools or `TypedArray`s (Structure-of-Arrays).
   * Never allocate temporary `{}` objects, `[]` arrays, or closures inside `update50Hz()` or `render()`—this eliminates V8 garbage-collection hitches.
   * Keep entity object shapes monomorphic (always initialise all properties in the same order with consistent types).
5. **Dirty-Checked HUD:** Never write to `element.textContent` or `element.style` on every frame. Cache previous HUD values (`lastScore`, `lastLives`, `lastFuel`) and only touch the DOM when a value actually changes to prevent layout thrashing.

---

## 3. Core Engine Subsystems

### A. Deterministic 50Hz PAL Simulation + Decoupled Render
All Archimedes game logic runs at **50Hz (`20ms` per tick)** inside a fixed-timestep accumulator, decoupled from the monitor's refresh rate (60Hz / 120Hz / 144Hz):

* **Deterministic PRNG:** Replace `Math.random()` inside the simulation with a seeded 32-bit PRNG (e.g., `mulberry32` or the original ARM LFSR/LCG extracted in Volume 3). This enables exact replay verification.
* **Interpolation (Optional):** For smooth 120Hz rendering on modern displays, store `prevX, prevY` and `x, y` per entity and render at `lerp(prev, curr, accumulator / 20)`. For strict retro pixel-snapping, render directly at `curr | 0`.

### B. Rendering Pipelines by Archetype
* **Pixel-Exact Retro (Mode 9 / 12 / 13 / 15):**
  * Maintain a `Uint32Array` backing buffer sized to the native mode (e.g., `320×256` or `640×256`) and blit via `ctx.putImageData()`.
  * Apply CSS `image-rendering: pixelated; aspect-ratio: 4 / 3;` so 640×256 rectangular pixels display with authentic 4:3 CRT proportions.
* **Canvas 2D Procedural / Sprite Sheet:**
  * Pre-bake static terrain, tiles, and multi-layered sprites onto offscreen `<canvas>` buffers at boot.
  * Draw active entities via `ctx.drawImage()` using integer coordinates.
* **3D WebGL (`Zarch`, `Conqueror`):**
  * Use Three.js WebGL for the 3D heightfield, polygon meshes, and particles, layered beneath a transparent 2D `<canvas>` HUD/radar overlay.

### C. Unified Input Abstraction (Desktop + Shared-Tablet)
Never scatter `keydown` or `touchstart` checks inside game physics. Route all inputs through a single `InputState` snapshot sampled once per 50Hz tick:

```javascript
const Input = {
  // Logical digital/analogue channels mapped from Acorn INKEY / OS_Mouse
  p1: { moveX: 0, moveY: 0, fire: false, thrust: false, alt: false },
  p2: { moveX: 0, moveY: 0, fire: false, thrust: false, alt: false },
  mouse: { dx: 0, dy: 0, x: 0, y: 0, buttons: 0 },
  pause: false
};
```

* **Desktop Mapping:** Bind both the authentic Acorn keys (`Z/X/Space/Return`) and modern ergonomic equivalents (`WASD` / `Arrow Keys` / `Pointer Lock` for 3D mouse-tilt games like *Zarch*).
* **Tablet-First Local Multiplayer (1–4P):**
  * Use `touch-action: none; user-select: none;` on the viewport.
  * Track multi-touch contacts strictly by `PointerEvent.pointerId`.
  * Match the control overlay to the game archetype:
    * **3D Flight (*Zarch*, *Conqueror*):** Virtual Joystick + Right Action Cluster (Thrust / Fire / Hover).
    * **2D Shmup / Platformer (*SWIV*, *TwinWorld*, *Terramex*):** Corner Pods (Floating Stick + Fire/Jump buttons) or 2P Face-to-Face Edge Decks.
    * **Pixel-Mask Puzzle (*Lemmings*):** Direct Tap/Drag on the playfield + bottom skill bar + pinch/drag camera pan.

### D. Web Audio API Lifecycle
* Instantiate `AudioContext` lazily and call `audioCtx.resume()` inside the Start overlay's first pointer/key gesture (satisfies browser Autoplay Policy).
* Route all sound effects and music through a master `GainNode` wired to a Mute toggle in the HUD.
* For decoded Acorn 8-bit log PCM samples (Volume 2), pre-decode all `AudioBuffer`s once at boot and trigger them via lightweight `AudioBufferSourceNode` + `StereoPannerNode`.

---

## 4. Production Single-File HTML5 Boilerplate

Use this clean, zero-dependency shell as the starting point for any rebuilt Archimedes game:

```html
<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Archimedes Port — Game Title</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: #05070a; color: #e2e8f0;
      font-family: system-ui, -apple-system, monospace;
      touch-action: none; user-select: none; -webkit-user-select: none;
    }
    #stage {
      position: relative; width: 100%; height: 100%;
      display: flex; align-items: center; justify-content: center;
    }
    #gameCanvas {
      width: min(100vw, calc(100vh * 4 / 3));
      height: min(100vh, calc(100vw * 3 / 4));
      image-rendering: pixelated;
      background: #000;
      box-shadow: 0 0 40px rgba(0, 0, 0, 0.85);
    }
    #hud {
      position: absolute; top: 12px; left: 16px; right: 16px;
      display: flex; justify-content: space-between; pointer-events: none;
      font-size: 16px; font-weight: 700; text-shadow: 0 2px 4px #000;
    }
    #overlay {
      position: absolute; inset: 0;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: rgba(5, 7, 10, 0.55); backdrop-filter: blur(4px);
      transition: opacity 0.25s ease;
    }
    #overlay.hidden { opacity: 0; pointer-events: none; }
    .btn {
      margin-top: 16px; padding: 12px 28px; font-size: 18px; font-weight: 700;
      border: 2px solid #38bdf8; border-radius: 8px; cursor: pointer;
      background: rgba(14, 165, 233, 0.2); color: #fff;
    }
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="gameCanvas" width="320" height="256"></canvas>
    <div id="hud">
      <div id="hudScore">SCORE: 000000</div>
      <div id="hudLives">LIVES: 3</div>
    </div>
    <div id="overlay">
      <h1>GAME TITLE</h1>
      <p>Acorn Archimedes HTML5 Rebuild</p>
      <button id="startBtn" class="btn">CLICK OR TAP TO START</button>
    </div>
  </div>

  <script>
  (function () {
    'use strict';

    const PAL_STEP_MS = 20; // Exact 50Hz PAL VSync
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const overlay = document.getElementById('overlay');
    const startBtn = document.getElementById('startBtn');
    const hudScore = document.getElementById('hudScore');
    const hudLives = document.getElementById('hudLives');

    // --- State & Dirty-Checked HUD ---
    const State = {
      mode: 'ATTRACT', // ATTRACT | PLAYING | PAUSED | GAMEOVER
      tick: 0,
      score: 0,
      lives: 3,
      _lastScore: -1,
      _lastLives: -1
    };

    // --- Seeded 32-bit PRNG (Mulberry32) ---
    let rngState = 0x1987ACED;
    function nextRand() {
      rngState |= 0;
      rngState = (rngState + 0x6D2B79F5) | 0;
      let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    // --- AudioContext (Unlocked on Start) ---
    let audioCtx = null;
    function unlockAudio() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }

    // --- Input ---
    const keys = new Set();
    window.addEventListener('keydown', (e) => { keys.add(e.code); });
    window.addEventListener('keyup', (e) => { keys.delete(e.code); });

    startBtn.addEventListener('click', () => {
      unlockAudio();
      State.mode = 'PLAYING';
      State.score = 0;
      State.lives = 3;
      overlay.classList.add('hidden');
    });

    // --- 50Hz Simulation Step ---
    function update50Hz() {
      State.tick++;
      if (State.mode === 'ATTRACT') {
        // Animate live attract backdrop here
        return;
      }
      if (State.mode === 'PLAYING') {
        // Execute extracted ARM/BASIC 50Hz game logic here
      }
    }

    // --- Render & Dirty-Checked HUD ---
    function render() {
      ctx.fillStyle = '#0a0f1c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw playfield / sprites / 3D scene here

      if (State.score !== State._lastScore) {
        State._lastScore = State.score;
        hudScore.textContent = 'SCORE: ' + String(State.score).padStart(6, '0');
      }
      if (State.lives !== State._lastLives) {
        State._lastLives = State.lives;
        hudLives.textContent = 'LIVES: ' + State.lives;
      }
    }

    // --- Master Loop ---
    let lastTime = performance.now();
    let accumulator = 0;
    function mainLoop(now) {
      requestAnimationFrame(mainLoop);
      const delta = Math.min(now - lastTime, 100);
      lastTime = now;
      accumulator += delta;

      try {
        while (accumulator >= PAL_STEP_MS) {
          update50Hz();
          accumulator -= PAL_STEP_MS;
        }
        render();
      } catch (err) {
        console.error('[Engine Loop Error]', err);
      }
    }

    requestAnimationFrame(mainLoop);
  })();
  </script>
</body>
</html>
```

---

## 5. Verification & Parity Testing Harness

Before marking any rebuilt Archimedes game as complete, run it through this four-part verification protocol against the original game running in **Arculator** or **RPCEmu**.

### 1. Side-by-Side 50Hz Parity Checks
* [ ] **Timing & Speed:** Measure a full screen-crossing traversal (e.g., player walking/flying edge-to-edge or a wave scroll) in both the emulator and HTML5 build. They must match within $\pm 1$ frame (20ms).
* [ ] **Physics & Gravity:** Verify jump apex height, fall terminal velocity (critical for *Lemmings* lethal fall height), and thrust/drag curves (*Zarch*).
* [ ] **Collision & Hitboxes:** Test edge-case pixel collisions (wall grazing, steel vs. destructible terrain, projectile hits).
* [ ] **Audio Pitch & Panning:** Verify decoded Acorn logarithmic samples play without clipping/distortion and stereo panning matches `Sound_Stereo`.

### 2. Deterministic Replay & State-Hash Check
* [ ] Add a debug toggle (`?record=1` / `?replay=1`) that logs `(tick, inputBitmask)` pairs.
* [ ] Replaying the same input log with the same PRNG seed must produce the exact same final `State.score`, `State.lives`, and entity positions on every run.

### 3. Browser Performance & Memory Audit
* [ ] **Zero Global Leaks:** Run `Object.keys(window)` before and after loading; confirm zero leaked game variables.
* [ ] **Heap Stability:** Record a 60-second Chrome DevTools Memory timeline during intense action; confirm a flat sawtooth with zero unbounded heap growth.
* [ ] **Frame Pacing:** Verify consistent 16.6ms (60Hz) / 8.3ms (120Hz) frame times with zero GC spikes or forced synchronous layouts.

### 4. Multi-Device & Ergonomics Check
* [ ] Test on desktop (Chrome, Firefox, Safari) with keyboard & mouse.
* [ ] Test on tablet / touch viewport (portrait & landscape) confirming zero accidental page scrolling, pinch-zooming, or stuck `pointerId` contacts.
* [ ] Verify `localStorage` high-score persistence across page reloads and graceful fallback if `localStorage` is blocked.
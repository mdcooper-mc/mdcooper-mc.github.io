# Volume 6: Neo-Arcade Shell & Runbook Alignment

This companion volume resolves all conflicts between **Volume 4** and `Neo-Arcade Runbook.md`. Every rebuilt Acorn Archimedes game targeting the **Tabletop Arcade Engine (Neo-Arcade)** portfolio **MUST** use this aligned shell, overlay contract, multi-touch safety layer, and UK English (`en-GB`) standard.

---

## 1. Resolving Volume 4 vs. `Neo-Arcade Runbook.md` Conflicts

| Conflict Area | Required Standard (`Neo-Arcade Runbook.md`) |
| :--- | :--- |
| **Audio & Tracker Music** | **Zero external audio files.** Embed decoded Acorn 8-bit log PCM or tracker data inline as compressed Base64 `Uint8Array`s, or synthesise procedurally via Web Audio API / inline `AudioWorklet`. |
| **Anti-Black-Screen Shell** | Mandatory `viewport-fit=cover`, `100dvh`, `overscroll-behavior: none`, `ResizeObserver` + `visualViewport` + `orientationchange` (120 ms delay), and `dpr = Math.min(window.devicePixelRatio || 1, 2.0)`. |
| **4-Overlay Non-Blocking Contract** | Provide `#start-overlay`, `#pause-overlay`, `#victory-overlay`, and `#legend-overlay`. Hidden overlays **MUST** use `.overlay.hidden { display: none !important; pointer-events: none !important; }`. Scrollable modals use `touch-action: pan-y`. |
| **Tablet Multi-Touch Safety** | Track contacts by `pointerId`, apply **180° thumbstick inversion** (`vx = isRotated180 ? -dx : dx`) on top-edge sticks, reset all inputs on `window.blur`, and call `e.preventDefault()` on Arrow/Space keys. |
| **Audio Rate-Limiting & Haptics** | Gate rapid sound effects with a per-cue millisecond rate limiter (`canPlay(key, ms)`) and trigger `navigator.vibrate()` on impacts (guarded for iOS/Safari). |
| **UK English (`en-GB`)** | Consistent British English across all UI labels, comments, and identifiers (`colour`, `armour`, `centre`, `behaviour`, `optimisation`, `initialise`). |

---

## 2. Production Neo-Arcade Aligned Single-File Boilerplate

```html
<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>GAME TITLE // ARCHIMEDES NEO-ARCADE</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100dvh; overflow: hidden;
      overscroll-behavior: none;
      background: #05070a; color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
      touch-action: none; user-select: none; -webkit-user-select: none;
    }
    #stage { position: relative; width: 100%; height: 100dvh; overflow: hidden; }
    #gameCanvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
    #hud {
      position: absolute; top: env(safe-area-inset-top, 10px); left: 16px; right: 16px;
      display: flex; justify-content: space-between; align-items: center;
      pointer-events: none; font-weight: 700; text-shadow: 0 2px 4px #000;
    }
    #hud button { pointer-events: auto; padding: 6px 12px; border-radius: 6px; border: 1px solid #38bdf8; background: rgba(15,23,42,0.8); color: #fff; }
    .overlay {
      position: absolute; inset: 0; z-index: 20;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: rgba(5, 7, 10, 0.65); backdrop-filter: blur(5px);
      padding: 20px; text-align: center;
    }
    .overlay.hidden { display: none !important; pointer-events: none !important; }
    .modal-body { max-height: 65dvh; overflow-y: auto; touch-action: pan-y; margin: 12px 0; max-width: 520px; }
    .btn {
      margin: 8px; padding: 12px 26px; font-size: 16px; font-weight: 700;
      border: 2px solid #38bdf8; border-radius: 8px; cursor: pointer;
      background: rgba(14, 165, 233, 0.25); color: #fff;
    }
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="gameCanvas"></canvas>
    <div id="hud">
      <div id="hudScore">SCORE: 000000</div>
      <div>
        <button id="pauseBtn" type="button">PAUSE</button>
        <button id="legendBtn" type="button">CONTROLS</button>
      </div>
      <div id="hudLives">LIVES: 3</div>
    </div>

    <div id="start-overlay" class="overlay">
      <h1>GAME TITLE</h1>
      <p>Acorn Archimedes 50Hz Engine // Neo-Arcade Edition</p>
      <button id="startBtn" class="btn" type="button">PLAY</button>
    </div>

    <div id="pause-overlay" class="overlay hidden">
      <h2>PAUSED</h2>
      <button id="resumeBtn" class="btn" type="button">RESUME</button>
      <button id="restartBtn" class="btn" type="button">RESTART</button>
    </div>

    <div id="victory-overlay" class="overlay hidden">
      <h2 id="victoryTitle">GAME OVER</h2>
      <p id="victoryStats"></p>
      <button id="playAgainBtn" class="btn" type="button">PLAY AGAIN</button>
    </div>

    <div id="legend-overlay" class="overlay hidden">
      <h2>CONTROLS &amp; LEGEND</h2>
      <div class="modal-body">
        <p>Desktop: Arrow Keys / WASD / Z, X, Space. Tablet: Multi-touch pods.</p>
      </div>
      <button id="closeLegendBtn" class="btn" type="button">CLOSE</button>
    </div>
  </div>

  <script>
  (function () {
    'use strict';

    const PAL_STEP_MS = 20; // Exact 50Hz PAL VSync
    const stage = document.getElementById('stage');
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d', { alpha: false });

    const Overlays = {
      start: document.getElementById('start-overlay'),
      pause: document.getElementById('pause-overlay'),
      victory: document.getElementById('victory-overlay'),
      legend: document.getElementById('legend-overlay')
    };

    const hudScore = document.getElementById('hudScore');
    const hudLives = document.getElementById('hudLives');

    // --- Anti-Black-Screen Multi-Stage Resize ---
    let viewW = 320, viewH = 256, dpr = 1;
    function resizeCanvas() {
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      viewW = Math.floor(rect.width);
      viewH = Math.floor(rect.height);
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    new ResizeObserver(resizeCanvas).observe(stage);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));
    resizeCanvas();

    // --- Audio Rate-Limiter & Haptics ---
    let audioCtx = null;
    const cueTimes = new Map();
    function unlockAudio() {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    }
    function canPlay(key, minMs) {
      const now = performance.now();
      if (now - (cueTimes.get(key) || 0) < minMs) return false;
      cueTimes.set(key, now);
      return true;
    }
    function haptic(ms) {
      if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (_) {} }
    }

    // --- Input Safety (Desktop + 180° Tablet Inversion + Blur Reset) ---
    const keys = new Set();
    const PREVENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    window.addEventListener('keydown', (e) => {
      if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      keys.add(e.code);
    }, { passive: false });
    window.addEventListener('keyup', (e) => { keys.delete(e.code); });
    window.addEventListener('blur', () => { keys.clear(); });

    function mapStickVector(dx, dy, isRotated180) {
      return { vx: isRotated180 ? -dx : dx, vy: isRotated180 ? -dy : dy };
    }

    // --- State & Overlay Transitions ---
    const State = { mode: 'ATTRACT', tick: 0, score: 0, lives: 3, _lastScore: -1, _lastLives: -1 };
    function showOnly(target) {
      Object.values(Overlays).forEach((el) => el.classList.add('hidden'));
      if (target) target.classList.remove('hidden');
    }

    document.getElementById('startBtn').addEventListener('click', () => {
      unlockAudio(); haptic(12);
      State.mode = 'PLAYING'; State.score = 0; State.lives = 3;
      showOnly(null);
    });
    document.getElementById('pauseBtn').addEventListener('click', () => {
      if (State.mode === 'PLAYING') { State.mode = 'PAUSED'; showOnly(Overlays.pause); }
    });
    document.getElementById('resumeBtn').addEventListener('click', () => {
      State.mode = 'PLAYING'; showOnly(null);
    });
    document.getElementById('restartBtn').addEventListener('click', () => {
      State.mode = 'PLAYING'; State.score = 0; State.lives = 3; showOnly(null);
    });
    document.getElementById('playAgainBtn').addEventListener('click', () => {
      State.mode = 'PLAYING'; State.score = 0; State.lives = 3; showOnly(null);
    });
    document.getElementById('legendBtn').addEventListener('click', () => {
      if (State.mode === 'PLAYING') State.mode = 'PAUSED';
      showOnly(Overlays.legend);
    });
    document.getElementById('closeLegendBtn').addEventListener('click', () => {
      showOnly(State.mode === 'ATTRACT' ? Overlays.start : null);
      if (State.mode === 'PAUSED') State.mode = 'PLAYING';
    });

    // --- 50Hz Simulation & Render ---
    function update50Hz() {
      State.tick++;
      // Run live attract backdrop when ATTRACT, or game physics when PLAYING
    }

    function render() {
      ctx.fillStyle = '#0a0f1c';
      ctx.fillRect(0, 0, viewW, viewH);
      if (State.score !== State._lastScore) {
        State._lastScore = State.score;
        hudScore.textContent = 'SCORE: ' + String(State.score).padStart(6, '0');
      }
      if (State.lives !== State._lastLives) {
        State._lastLives = State.lives;
        hudLives.textContent = 'LIVES: ' + State.lives;
      }
    }

    let lastTime = performance.now(), accumulator = 0;
    function mainLoop(now) {
      requestAnimationFrame(mainLoop);
      accumulator += Math.min(now - lastTime, 100);
      lastTime = now;
      try {
        while (accumulator >= PAL_STEP_MS) { update50Hz(); accumulator -= PAL_STEP_MS; }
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
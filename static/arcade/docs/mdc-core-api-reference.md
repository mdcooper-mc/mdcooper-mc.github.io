# MDC Core v1.9.0 — Complete Usage & API Reference (Agent & LLM Specification)

This document is the authoritative specification for building portable HTML5 Canvas/WebGL2 games on **`mdc-core-bundle-v1.9.0.zip`**. Every module is self-contained, zero-dependency, Hugo-independent, and works identically on GitHub Pages (`github.io`) or local `file://` URLs.

---

## 1. Bundle Structure & Load Order

```text
static/arcade/
├── index.html                        # Portable Arcade Launcher Hub (local & mdcooper-mc.github.io)
├── docs/
│   └── mdc-core-api-reference.md     # Published copy of this API specification
├── engine/
│   ├── mdc-core.css                  # Shared @layer base styles, 4P tokens, HUDs, overlays, CRT
│   ├── mdc-core-loader.js            # Local-first + https://mdcooper-mc.github.io/arcade/engine/ fallback loader
│   └── core/                         # 16 standalone modules (C_e = 0; load in ANY order)
│       ├── mdc-core-ns.js            # MDCCore.VERSION ('1.9.0'), PLAYERS, DEFAULT_PALETTE, EventTypes
│       ├── mdc-core-types.js         # MDCCore.Types (Vec2/Point, Dimensions, Rect, Circle, Segment, GameEvent, Specs)
│       ├── mdc-core-math.js          # MDCCore.Math (4096 Trig LUT, mulberry32, Noise2D, Torus, Geometry)
│       ├── mdc-core-pool.js          # MDCCore.Pool (ObjectPool w/ telemetry, EnTT SparseSet)
│       ├── mdc-core-spatial.js       # MDCCore.Spatial (Flat CSRGrid w/ unrolled 3x3 stencil)
│       ├── mdc-core-particles.js     # MDCCore.Particles (SparkPool, RingPool, FloatTextPool)
│       ├── mdc-core-events.js        # MDCCore.Events (Power-of-2 Typed Ring Buffer EventBus)
│       ├── mdc-core-loop.js          # MDCCore.Loop (Fixed/variable dt, hitStop, Vec2 shake, O(1) LOD governor)
│       ├── mdc-core-viewport.js      # MDCCore.Viewport (FastDOM ResizeObserver, DPR<=2, LRU Colour LUTs)
│       ├── mdc-core-audio.js         # MDCCore.Audio (Compressor, cached 1s noise, StereoPanner, haptics)
│       ├── mdc-core-settings.js      # MDCCore.Settings (Strategy widgets, Presets, O(1) Map sync, AbortController)
│       ├── mdc-core-ui.js            # MDCCore.UI (WeakMap DirtyHUD, 4-Overlay Mediator, DualBanner, Podium)
│       ├── mdc-core-vector.js        # MDCCore.Vector (LRU GlowCache, 2-Pass Bloom, 2-Bone IK, SpineRig, BoltPool, WebGL2QuadBatch)
│       ├── mdc-core-beautify.js      # MDCCore.Beautify (5 Presets, Pre-Baked Backdrop/Vignette, 12-Event JuiceDirector)
│       ├── mdc-core-controls.js      # MDCCore.Controls (4 Swappable 1–4P Strategies, Fat Fingers, Keyboard/Gamepad, Turns)
│       └── mdc-core-ai.js            # MDCCore.AI (Reynolds Steering, Predictive Lead-Aim, FSM, UtilityBrain)
├── games/
│   ├── starter-demo.html             # Core runtime sandbox
│   ├── vector-beautify-demo.html     # SpineRig + 2-Bone IK + Beautify preset showcase
│   ├── standalone-fallback-template.html # 1–4P Arena & All 4 Controls template
│   └── ai-arena-demo.html            # Autonomous AI Tactics, Flocking & Debug Overlay showcase
└── tests/
    └── mdc-core-bench.html           # Shuffled-order unit tests & TFBO microbenchmark runner
```

Include only the modules your game uses via `<script defer>` (classic scripts on `window.MDCCore`, no ES module CORS failures on `file://`):

```html
<link rel="stylesheet" href="../engine/mdc-core.css?v=1.3" />
<script defer src="../engine/core/mdc-core-ns.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-types.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-math.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-spatial.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-particles.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-events.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-loop.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-viewport.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-audio.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-settings.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-ui.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-vector.js?v=1.3"></script>
<script defer src="../engine/core/mdc-core-beautify.js?v=1.3"></script>
```

---

## 2. Mandatory Architecture & Performance Invariants

Agents generating games against `mdc-core` **MUST** obey these rules:

1. **Strict IIFE + `DOMContentLoaded` Boot:** Wrap all game code in `window.addEventListener('DOMContentLoaded', () => { 'use strict'; ... });` — zero globals on `window`.
2. **Zero Cross-Dependencies & Dependency Injection:** Core modules never call each other directly. Wire subsystems together in your game's composition root (e.g., `beautify.attach({ bus, audio, loop, sparks, rings, floats, viewport })`).
3. **Zero Hot-Loop Allocations:** Never allocate `{}`, `[]`, `new Vec2()`, `rgba(...)` strings, `createRadialGradient()`, or inline arrow closures inside `onUpdate()` or `onRender()`. Pre-allocate scratch `Types.*` instances and hoist callbacks outside the loop.
4. **Zero `ctx.shadowBlur`:** Use `Vector.drawGlow()`, `Vector.drawContactShadow()`, and `Vector.strokeBloom()` instead.
5. **Representational Objects Over Positional Primitives:** Pass `Point`/`Vec2` (`{ x, y }`), `Dimensions` (`{ width, height }`), `Circle` (`{ x, y, radius }`), `Rect` (`{ x, y, width, height }`), `Segment`, `GameEvent`, `SparkSpec`, and `RingSpec`.
6. **Deferred DOM Writes Only:** Never mutate `.textContent` or `.style.width` directly inside simulation ticks. Queue changes through `MDCCore.UI.createDirtyHUD()` and flush once per frame via `Loop`'s `onFlushHUD`.
7. **Deterministic Teardown:** Every stateful subsystem exposes `.destroy()` (backed by `AbortController`, `WeakMap`, or explicit GPU/canvas disposal) — invoke on scene unmount or SPA route transitions to prevent detached DOM/VRAM leaks.
8. **`CSRGrid` Sizing Invariant:** Always set `cellSize >= 2 * maxEntityRadius` so all potential collisions fall inside the unrolled 3×3 stencil.

---

## 3. Complete Module API Reference

### 3.1 `mdc-core-ns.js` (`window.MDCCore`)
* `MDCCore.VERSION` → `'1.9.0'`
* `MDCCore.PLAYERS` → Frozen 4-element array: `[{ id, tag, name, colour, dark, glow, rot180 }]`
  * P1 Cyan `#00f0ff` (`0°`), P2 Rose `#ff2e93` (`180°`), P3 Lime `#39ff14` (`180°`), P4 Amber `#ffb800` (`0°`).
* `MDCCore.DEFAULT_PALETTE` → Frozen 12-colour hex array.
* `MDCCore.EventTypes` → `{ NONE:0, SHOOT:1, HIT:2, KILL:3, EXPLOSION:4, PICKUP:5, UPGRADE:6, DASH:7, WARP:8, GOAL:9, FRENZY:10, ALARM:11, WIN:12, UI_CLICK:13 }`.

### 3.2 `mdc-core-types.js` (`MDCCore.Types`)
Monomorphic ES6 classes with direct public fields for peak V8 inline-cache speed:
* `new Vec2(x=0, y=0)` (alias `Types.Point`): `.x`, `.y`, `.set(x,y)`, `.copy(o)`, `.add(o)`, `.sub(o)`, `.scale(s)`, `.addScaled(v,s)`, `.dot(o)`, `.lengthSq()`, `.length()`, `.normalise()`, `.equals(o)`, `.clone()`. Frozen `Vec2.ZERO`.
* `new Dimensions(width=0, height=0)`: `.width`, `.height`, `.set(w,h)`, `.copy(o)`, `.area()`, `.aspect()`, `.equals(o)`, `.clone()`. Frozen `Dimensions.ZERO`.
* `new Rect(x=0, y=0, width=0, height=0)`: `.set(x,y,w,h)`, `.setFromCenter(center,size)`, `.containsPoint(pt)`, `.intersects(other)`, `.clone()`.
* `new Circle(x=0, y=0, radius=0)`: `.set(x,y,r)`, `.setAt(point,r)`, `.clone()`.
* `new Segment(ax=0, ay=0, bx=0, by=0)`: `.a` (`Vec2`), `.b` (`Vec2`), `.setPoints(ptA, ptB)`.
* `new GameEvent(type=0)`: `.type`, `.position` (`Vec2`), `.velocity` (`Vec2`), `.value`, `.colour`, `.flags`, `.set(type, pos, vel=Vec2.ZERO, value=1, colour=0, flags=0)`, `.reset()`.
* `new SparkSpec(colour='#facc15', radius=3, life=0.42, speed=160, count=12)`
* `new RingSpec(colour='#facc15', expandSpeed=210, life=0.42, startRadius=8)`

### 3.3 `mdc-core-math.js` (`MDCCore.Math`)
* Constants: `TWO_PI`, `SIN_LUT` (`Float32Array(4096)`).
* Scalars & Trig: `clamp(v,lo,hi)`, `lerp(a,b,t)`, `fastSin(rad)`, `fastCos(rad)`, `wrapAngle(a)`, `angleDiff(a,b)`, `lerpAngle(a,b,t)`, `wrapVal(v,span)`, `wrapDelta(d,span)`.
* Determinism & Noise: `mulberry32(seed) -> () => [0,1)`, `hash2D(ix,iy,seed)`, `valueNoise2D(x,y,seed)`, `fbm2D(x,y,seed)`, `swapPop(arr,idx)`.
* Structural Geometry: `distSq(ptA,ptB)`, `wrapPoint(pt,bounds)`, `torusDelta(ptA,ptB,bounds,outVec)`, `torusDistSq(ptA,ptB,bounds)`, `torusAngle(ptA,ptB,bounds)`, `intersectsCircle(circleA,circleB)`, `closestPointOnSegment(pt,seg,outPt) -> t`, `resolveCircleRect(circle,rect) -> boolean`.

### 3.4 `mdc-core-pool.js` (`MDCCore.Pool`)
* `createObjectPool(factoryFn, resetFn, initialCap=128, maxCap=2048)` → `acquire()`, `release(obj)`, `clear()`, `.available`, `getStats()` (`{ available, capacity, created, maxCap }`).
* `createSparseSet(maxEntityId=2048)` → `has(id)`, `indexOf(id)`, `add(id) -> denseIdx`, `remove(id) -> movedEntityId | -1`, `clear()`, `.count`, `.dense` (`Int32Array`), `.sparse` (`Int32Array`).

### 3.5 `mdc-core-spatial.js` (`MDCCore.Spatial`)
* `createGrid(worldSize, cellSize=64, maxEntities=1024)` → Flat Counting-Sort CSR Grid:
  * `resize(worldSize, cellSize?)`, `clear()`, `insert(entityId, point)`, `build()`, `query(point, (id) => boolean?)` (return `false` for early exit).

### 3.6 `mdc-core-particles.js` (`MDCCore.Particles`)
* `createSparks(capacity=512, palette?)` → `registerColour(hex) -> idx`, `clear()`, `spawn(pos,vel,spec)`, `burst(origin,spec,rng=Math.random)`, `update(dt, dampPerSec=0.08, wrapBounds=null)`, `render(ctx)`.
* `createRings(capacity=64)` → `clear()`, `spawn(origin,spec)`, `update(dt)`, `render(ctx, lineScale=1)`.
* `createFloats(capacity=24)` → `clear()`, `add(origin, text, colour='#facc15', rot180=false, life=1.25, vy=-28)` (evicts soonest-expiring slot when full), `update(dt)`, `render(ctx, fontSize=11)` (cached font string).

### 3.7 `mdc-core-events.js` (`MDCCore.Events`)
* `Events.Types` — mirrors `MDCCore.EventTypes`.
* `create(capacity=256, maxEventTypes=32, scratchEvent=null)` (auto-rounds `capacity` up to power of 2):
  * `emit(gameEvent) -> boolean`, `on(type, fn) -> unsubFn`, `off(type, fn)`, `flush()`, `clear()`, `destroy()`, `.capacity`, `.dropped`.

### 3.8 `mdc-core-loop.js` (`MDCCore.Loop`)
* `create({ onUpdate, onRender, onFlushHUD, onFps, onError, fixedHz=0, maxDt=0.05, maxSteps=4, budgetMs=16.67, renderWhenPaused=true, shakeOffset })`:
  * Methods: `start()`, `stop()`, `pause()`, `resume()`, `hitStop(sec)`, `shake(magnitude, directionVec=null)`.
  * State fields: `.running`, `.paused`, `.time`, `.tick`, `.fps`, `.avgFrameMs`, `.quality` (`1.0 | 0.75 | 0.5`), `.shakeOffset` (`{ x, y }`).
  * Automatically pauses simulation/rendering when `document.hidden` is true (thermal/battery guard).

### 3.9 `mdc-core-viewport.js` (`MDCCore.Viewport`)
* `create(canvasOrSel, { container, alpha=false, desynchronized=true, worldScale=1.0, maxDpr=2.0, pixelated=false, view, world, offset, onResize })`:
  * State: `.canvas`, `.ctx`, `.view` (`Dimensions`), `.world` (`Dimensions`), `.offset` (`Point`), `.dpr`, `.worldScale`.
  * Methods: `onResize(fn) -> unsub` (post-init listener), `resize(force=false, notify=true)` (initial `create()` sizes synchronously with `notify=false` to prevent TDZ ReferenceErrors), `setWorldScale(s)`, `setMaxDpr(d)`, `clientToScreen(inPt, outPt)`, `clientToWorld(inPt, outPt)`, `worldToScreen(inPt, outPt)`, `applyWorldTransform()`, `applyScreenTransform()`, `destroy()`.
* Static helpers: `getColorLUT(hex, steps=32)` (LRU max 128), `rgbaLUT(lut, alpha)`, `clearCaches()`, `makeOffscreen(dimensions, alpha=true)`, `drawCircle(ctx, circle)`, `drawRoundRect(ctx, rect, radius=0)`.

### 3.10 `mdc-core-audio.js` (`MDCCore.Audio`)
* `create({ enabled=true, haptics=true, volume=0.85 })`:
  * Lifecycle: `unlock()`, `setEnabled(on)`, `setHaptics(on)`, `setVolume(v)`, `canPlay(key, minMs)`, `vibrate(pattern)`, `destroy()` (auto-suspends `AudioContext` on tab hide).
  * Primitives: `tone(f1, f2, dur=0.08, type='triangle', vol=0.1, pan=0, delay=0)`, `noise(dur=0.16, vol=0.11, lpHz=1200, pan=0, delay=0)`, `arpeggio(freqs, step=0.045, dur=0.11, type='triangle', vol=0.1, pan=0)`.
  * Canonical Cues: `playLaser(pan, heavy)`, `playExplosion(pan, big)`, `playHit(pan)`, `playPop(combo, pan)`, `playPickup(pan)`, `playWarp(pan)`, `playAlarm()`, `playVictory()`.

### 3.11 `mdc-core-settings.js` (`MDCCore.Settings`)
Standardised 3-section Settings UI with 6-tier **Setup Presets** at top, always-visible **Controls & Players** outside, and a collapsed-by-default logically grouped **Customisations** accordion with `AUTO` defaults.

* **6 Canonical Setup Presets (`Settings.SETUP_PRESETS`, `Settings.SETUP_PRESET_ORDER`):**
  * `'basic'` (`0 Bots · LARGE 1×`), `'advanced'` (`4 Bots · MASSIVE 1.75×`), `'hulk'` (`6 Bots · TITAN 2.75×`), `'titan'` (`8 Bots · RIDICULOUS 4.25×`), `'universe'` (`10 Bots · OMEGA 17×`), `'ludicrous'` (`12 Bots · GALACTIC 34×`).
* **7-Tier Arena Size Ladder (`Settings.ARENA_SIZES`, `Settings.ARENA_SIZE_ORDER`, `Settings.getArenaScale(key)`, `Settings.getArenaMetrics(key, baseCell=64)`):**
  * `large` (`1.0×`), `massive` (`1.75×`), `titan` (`2.75×`), `ridiculous` (`4.25×`), `ludicrous` (`8.5×`), **`omega` (`17.0×` — 2× Ludicrous)**, **`galactic` (`34.0×` — 4× Ludicrous)**.
* **Standardised Field Presets (`Settings.Presets`):**
  * *Controls & Players (`section: 'controls'`):* `players({ min, max, default })`, `controls({ options, autoValue })`, `touchUI()`, `spacing()`, `fatFingers()`.
  * *Customisations (`section: 'custom'`, `default: 'auto'` where applicable):* `bots()` (always `AUTO / 0 / 4 / 8 / 12`), `difficulty()`, `speed()`, `land({ lands })` (multi-column grid), `juice()`, `crt()`, `audio()`, `haptics()`, `arenaSize()` (1×–34×), `edgeWrap()` (`AUTO / WRAP AROUND / CONTAIN WALLS`), plus legacy `aiFill()`.
* **`create({ storageKey, storage, presets=false, defaultPreset='advanced', presetOverrides, schema, onChange })`:**
  * `get(key)` (raw value, e.g. `'auto'`), `resolve(key)` (effective value resolved against active Setup Preset), `getPreset()`, `set(key, val, silent=false)`, `toggle(key)`, `applyPreset(presetId, silent=false)` (resets `'auto'`-capable customisations while leaving Controls untouched), `resetCustomisations(silent=false)`, `reset(silent=false)`, `subscribe(key, (resolvedVal, rawVal, all) => void) -> unsub`, `mountScope(containerElOrSel, scope)`, `destroy()`.

### 3.12 `mdc-core-ui.js` (`MDCCore.UI`)
* `createDirtyHUD()` → WeakMap-keyed (safe with both string IDs and raw `HTMLElement`s): `setText(idOrEl, val)`, `setWidth(idOrEl, pct)`, `setClass(idOrEl, cls, on)`, `setAttr(idOrEl, attr, val)`, `flush()`, `invalidate()`, `destroy()`.
* `createOverlays(idMap, focusTarget=null)` → `show(key)`, `hideAll()`, `getActive()`.
* `createDualBanner(botId='banner-p1', topId='banner-p2')` → `show(text, col='#facc15', ms=1700, mirrorTop=true)`, `hide()`, `destroy()`.
* `renderPodium(hostOrId, rows)` → `rows: [{ id, tag, colour, score, stats }]`.

### 3.13 `mdc-core-vector.js` (`MDCCore.Vector`)
* Flyweight Caches (LRU bounded): `getColorLUT(hex, steps=32)`, `rgbaLUT(lut, alpha)`, `getGlowSprite(hex, size=64)` (max 64), `getContactShadowSprite()`, `clearCaches()`.
* Zero-`shadowBlur` Drawing: `drawGlow(ctx, point, radius, hex, alpha=0.85, additive=true)`, `drawContactShadow(ctx, point, w, h, alpha=0.7)`, `strokeBloom(ctx, traceFn, outerHex, coreHex, baseWidth, quality=1.0, outerAlpha=0.28)`, `shouldDetail(worldRadius, screenScale=1.0, minPx=5.0)`.
* Kinematics: `solveTwoBoneIK(rootPt, targetPt, len1, len2, bendDir, outIK)` (`outIK = { joint, end }`).
* `createSpine({ count, spacing, torsoCount, maxTorsoBend, maxTailBend, waveAmp, waveFreq, widthScale, widthProfile, baseRadius, bounds })` → `reset(originPt, angle)`, `update(headPt, headAngle, phase, scale)`, `traceSilhouette(ctx)`, `traceSpineLine(ctx)`, `getAnchor(segIdx, lateralRatio, outPt)`. Exposes `.x`, `.y`, `.ang`, `.cos`, `.sin`, `.rad`, `.leftX/Y`, `.rightX/Y`, `.bounds` (`Circle`).
* `createRibbon(capacity=28)` → `clear()`, `push(point)`, `render(ctx, outerHex, coreHex, width=3, quality=1.0, wrapSkipDist=260)`.
* `createBolts(capacity=128)` → `registerColour(hex)`, `clear()`, `spawn(pos, vel, { size, life, spin, curve, style, colour, owner=-1, team=0 })` (with synced `.owner` & `.team` typed arrays), `update(dt, wrapBounds=null)`, `render(ctx, quality=1.0)` (2-pass composite-batched).
* `createWebGL2Batch(canvas, maxInstances=4096)` → `begin()`, `push(point, radius, r, g, b, alpha=1)`, `flush(viewSize)`, `destroy()`, `.ready`.

### 3.14 `mdc-core-beautify.js` (`MDCCore.Beautify`)
* Built-in **10 Animated Lands** (`Beautify.LAND_LIST` & `Beautify.PRESETS`, plus backwards-compatible `'tabletop-duel'`):
  * `'ocean-tactical'` (Ocean waves & foam), `'volcano-caldera'` (Molten lava rivers, bubbles & embers), `'emerald-forest'` (Sunbeams, leaves & fireflies), `'frozen-glacier'` (Aurora borealis & snow flurries), `'desert-dunes'` (Sand streaks, heat haze & dust devils), `'storm-peaks'` (Driving rain & forked lightning), `'obsidian-neon'` (Nebula stars & meteors), `'mythic-ink'` (Sanctum ripples & petals), `'retro-16bit'` (Synthwave scanlines), `'toxic-swamp'` (Rising/popping gas bubbles).
* `registerPreset(name, config)`, `clearCaches()`.
* `create({ preset, overrides, intensity=1.0, crt, crtElement, size, seed })`:
  * `attach({ bus, audio, loop, sparks, rings, floats, viewport, eventTypes, palette })` — wires all 12 gameplay `EventTypes` (`SHOOT`, `HIT`, `KILL`, `EXPLOSION`, `PICKUP`, `UPGRADE`, `DASH`, `WARP`, `GOAL`, `FRENZY`, `ALARM`, `WIN`).
  * `setPreset(name, size?)`, `setCRT(on)`, `setIntensity(0..2)`, `resize(dimensions)`, `update(dt)`, `renderBackground(ctx, targetSize, time, quality=1.0, accentOverride=null)`, `renderBoundary(ctx, targetSize, mode='wrap'|'contain', accentOverride?)`, `renderForeground(ctx, targetSize, boundaryMode=null, accentOverride?)`, `destroy()`.

### 3.15 `mdc-core-loader.js` (`window.MDCCoreLoader`) — Local-First + GitHub Pages Fallback
Resolves `mdc-core.css` and selected `core/mdc-core-*.js` modules from a local relative path first (`../engine/`), falling back automatically to `https://mdcooper-mc.github.io/arcade/engine/` if any local file is missing (for example, when testing a standalone `.html` file outside the repo).

* **Hosted & Local Path Resolution Matrix (`https://mdcooper-mc.github.io/`):**

| Local Disk Path (Hugo Repo) | Local HTTP Server | Live GitHub Pages URL |
|---|---|---|
| `static/arcade/index.html` | `http://localhost:1313/arcade/` | `https://mdcooper-mc.github.io/arcade/` |
| `static/arcade/engine/mdc-core-loader.js` | `http://localhost:1313/arcade/engine/mdc-core-loader.js` | `https://mdcooper-mc.github.io/arcade/engine/mdc-core-loader.js` |
| `static/arcade/games/<game>.html` | `http://localhost:1313/arcade/games/<game>.html` | `https://mdcooper-mc.github.io/arcade/games/<game>.html` |
| `static/arcade/docs/mdc-core-api-reference.md` | `http://localhost:1313/arcade/docs/mdc-core-api-reference.md` | `https://mdcooper-mc.github.io/arcade/docs/mdc-core-api-reference.md` |

* **Recommended Declarative `<head>` Boot Block:**
  ```html
  <script>
    window.MDC_CORE_BOOT = {
      modules: ['ns','types','math','spatial','particles','events','loop','viewport','audio','settings','ui','vector','beautify'],
      css: true,
      localBase: '../engine/',
      remoteBase: 'https://mdcooper-mc.github.io/arcade/engine/',
      version: '1.9.0'
    };
  </script>
  <script src="../engine/mdc-core-loader.js?v=1.9.0"
          onerror="(function(){var s=document.createElement('script');s.src='https://mdcooper-mc.github.io/arcade/engine/mdc-core-loader.js?v=1.9.0';document.head.appendChild(s);})()"></script>
  ```
* **Boot Lifecycle:** `MDCCoreLoader` automatically waits for `DOMContentLoaded` before dispatching `mdc-core-ready`. Guard inline scripts with `if (window.MDCCoreReady) boot(); else window.addEventListener('mdc-core-ready', boot, { once: true });` (or call `MDCCoreLoader.ready(boot)`).
* **Module Short Names:** `'ns'`, `'types'`, `'math'`, `'pool'`, `'spatial'`, `'particles'`, `'events'`, `'loop'`, `'viewport'`, `'audio'`, `'settings'`, `'ui'`, `'vector'`, `'beautify'`, `'controls'`, `'ai'`, or `'all'`.
* **API:**
  * `MDCCoreLoader.load({ modules='all', css=true, localBase, remoteBase, version }) -> Promise<status>`
  * `MDCCoreLoader.ready(callback?) -> Promise<status>`
  * `MDCCoreLoader.status` → `{ version, localBase, remoteBase, source: 'local'|'remote'|'mixed'|'failed', cssSource, loaded: string[], failed: string[] }`
  * `window.MDCCoreReady` → `true` once all requested modules finish loading.

### 3.16 `mdc-core-controls.js` (`MDCCore.Controls`) — Centralised 1–4P Controllers & Turn Manager
Provides four hot-swappable tabletop control schemes, automatic 1–4P seat geometry (`P1` bottom `0°`, `P2` top `180°`, `P3` top-left `180°`, `P4` bottom-right `0°`, plus `body.mdc-quad-mode` / `body.quad-mode`), 180° thumbstick knob inversion, collision-free 1–4P keyboard bindings, Gamepad polling, and turn-based pacing.

* **Constants:**
  * `Controls.STYLES` → `{ ARCADE_DECK: 'arcade-deck', FINGER_TOW: 'finger-tow', TWIN_STICK: 'twin-stick', TACTICAL_DIRECT: 'tactical-direct' }`
  * `Controls.SEAT_PALETTE` → Canonical P1–P4 colour & rotation definitions.
* **`Controls.create(opts)` Options:**
  * `viewport` or `canvas`, `container` (default `document.body`), `players` (`1..4`), `style` (`'arcade-deck' | 'finger-tow' | 'twin-stick' | 'tactical-direct'`), `touchUI` (`'auto' | 'on' | 'off'`), `spacing` (`'compact' | 'wide' | 'extra-wide'`), `fatFingers` (`boolean`, doubles stick & button clearance + staggers action buttons for large hands), `active` (`boolean`, hide pods while menus are open), `turns` (optional `Turns` manager), `deadzoneRadius` (for `finger-tow`, default `14`), `getEntityPos: (pIdx) => Point`, `buttons: [{ bit, label }]`, `onTap(pIdx, worldPt)`, `onDragRelease(pIdx, startPt, endPt)`.
* **Controller Methods:**
  * `sample()` — Call once per simulation tick; merges touch, keyboard, and Gamepad into pre-allocated snapshots (0 GC).
  * `get(pIdx)` → Pre-allocated snapshot `{ id, move: {x,y}, aim: {x,y}, aimActive, target: {x,y}, dragStart: {x,y}, hasTarget, actions, pressed }`.
  * `renderOverlay(ctx)` — Draws elastic dashed tow-beams (`finger-tow`) and drag-aim reticles (`tactical-direct`).
  * `setPlayers(1..4)`, `setStyle(style)`, `setTouchUI('auto'|'on'|'off')`, `setSpacing('compact'|'wide'|'extra-wide')`, `setFatFingers(bool)`, `setActive(bool)`, `setTurns(turnMgr)`, `resetAll()`, `destroy()`.
* **`Controls.createTurns({ players=2, mode='turn', streakCap=3, watchdogSec=0, onTurnChange, onWatchdog })`:**
  * `canAct(pIdx) -> boolean`, `commitAction(pIdx, keepTurn=false) -> boolean`, `nextTurn() -> pIdx`, `setMode('turn'|'simultaneous'|'frenzy')`, `setPlayers(1..4)`, `setCurrent(pIdx)`, `update(dt)`, `reset()`.
  * Read-only getters: `.players`, `.mode`, `.currentPlayer`, `.streak`, `.turnAge`.
* **Desktop Keyboard Parity (Always Active):**
  * **P1:** `WASD` (+ `Arrows` in 1P mode), `Space`/`E` (bit 1), `LShift`/`Q` (bit 2), `F` (bit 4).
  * **P2:** `Arrows`, `Enter`/`RShift` (bit 1), `/`/`\` (bit 2), `.` (bit 4).
  * **P3:** `IJKL`, `U` (bit 1), `O` (bit 2), `P` (bit 4).
  * **P4:** `TFGH` / `Numpad8456`, `R`/`Numpad0` (bit 1), `Y`/`NumpadAdd` (bit 2), `V` (bit 4).

### 3.17 `mdc-core-ai.js` (`MDCCore.AI`) — Zero-Allocation Steering, Lead-Aim, FSM & Utility AI
Provides composable, zero-GC autonomous behaviors built to pair directly with `MDCCore.Spatial` (`CSRGrid`) and `MDCCore.Types`.

* **Difficulty Presets (`AI.DIFFICULTIES`):** `'rookie'`, `'veteran'`, `'apex'` (`{ speedScale, reactionSec, leadAccuracy, dodgeRadius, fireInterval, jitterRad }`).
* **Steering Behaviors (`AI.Steering` — all write into pre-allocated `outForce` / `outPoint`):**
  * `seek(pos, vel, targetPos, maxSpeed, outForce)`
  * `flee(pos, vel, threatPos, maxSpeed, panicRadius, outForce)`
  * `arrive(pos, vel, targetPos, maxSpeed, slowRadius, outForce)`
  * `pursue(pos, vel, targetPos, targetVel, maxSpeed, maxLeadSec, outForce, outInterceptPt?)`
  * `evade(pos, vel, threatPos, threatVel, maxSpeed, panicRadius, outForce)`
  * `orbit(pos, vel, centerPos, radius, tangentSign, maxSpeed, outForce)`
  * `wander(pos, vel, wanderState, maxSpeed, outForce, rng?)`
  * `avoidBounds(pos, bounds, margin, maxSpeed, outForce)`
  * `accumulateSeparation(myPos, otherPos, sepRadiusSq, outAccum)` — call inside `CSRGrid.query()` for $O(N)$ flocking separation.
  * `leadIntercept(shooterPos, projSpeed, targetPos, targetVel, outPoint, accuracy=1.0) -> interceptTimeSec` — exact quadratic lead-aim solver.
  * `blendForce(accumForce, addForce, weight)`, `integrateVelocity(vel, force, maxForce, maxSpeed, dt)`.
* **Finite State Machine (`AI.createFSM({ initial, minStateTime=0, states })`):**
  * State descriptors `{ enter(ctx, prev), update(dt, ctx, fsm) -> nextState?, exit(ctx, next) }`.
  * Methods: `transition(name, ctx?, force=false)`, `update(dt, ctx?) -> current`, `reset(initial?)`. Getters: `.current`, `.previous`, `.age`.
* **Utility Brain (`AI.createUtilityBrain([{ id, score(ctx), hysteresis }])`):**
  * `select(ctx) -> winningId`, `.current`, `.lastScore`.

---

## 4. CSS Contract (`mdc-core.css`)

Cascade layers: `@layer reset, tokens, shell, hud, controls, overlays, fx;` — override `--mdc-core-*` tokens in a tiny per-game `<style>` block without `!important`.

* **Tokens:** `--mdc-core-bg`, `--mdc-core-panel`, `--mdc-core-border`, `--mdc-core-text`, `--mdc-core-muted`, `--mdc-core-p1..p4`, `--mdc-core-p1..p4-glow`, `--mdc-core-gold`, `--mdc-core-emerald`, `--mdc-core-violet`, `--mdc-core-crimson`, `--mdc-core-sans`, `--mdc-core-mono`, `--mdc-core-deck-h`.
* **Classes:** `.mdc-core-canvas`, `.mdc-core-crt` (`.off`), `.mdc-core-hud-pill`, `.mdc-core-badge`, `.mdc-core-rim`, `.mdc-core-rim-btn`, `.mdc-core-banner` (`#banner-p1`, `#banner-p2`, `.show`), `.mdc-core-overlay` (`.hidden`), `.mdc-core-card`, `.mdc-core-kicker`, `.mdc-core-title`, `.mdc-core-sub`, `.mdc-core-seg`, `.mdc-core-tog-row`, `.mdc-core-tog` (`.on`), `.mdc-core-range-row`, `.mdc-core-range-val`, `.mdc-core-opt-lbl`, `.mdc-core-btn-primary`, `.mdc-core-btn-sec`, `.mdc-core-pod-row` (`.first`), `.mdc-core-pod-rank`, `.mdc-core-pod-stats`.
* **Accessibility Built-In:** Respects `prefers-reduced-motion: reduce` and `prefers-reduced-transparency: reduce`, plus `contain: layout style` / `contain: strict` isolation on HUD and CRT layers.

---

## 5. Agent Preflight Checklist (Before Shipping Any Game)

- [ ] Load `static/arcade/tests/mdc-core-bench.html` and confirm **0 failed tests** and frame times stay well under **4 ms** on target device.
- [ ] Verify zero `shadowBlur`, zero per-frame `createRadialGradient`, and zero `hexToRgba` string allocations in game render code.
- [ ] Verify all DOM HUD updates go through `DirtyHUD` and are flushed once via `Loop`'s `onFlushHUD`.
- [ ] Verify `CSRGrid` cell size is at least `2 * maxEntityRadius`.
- [ ] Verify all `EventBus` emits reuse a pre-allocated `GameEvent` scratch instance.
- [ ] Call `.destroy()` / `.stop()` on teardown if mounting inside a dynamic host.

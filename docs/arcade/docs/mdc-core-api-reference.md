# MDC Core v2.3.5 — Developer Documentation & Complete API Specification

> **Zero-build, zero-dependency (`C_e = 0`), 60 Hz HTML5 Canvas, Three.js 3D & Tabletop/Desktop Neo-Arcade Engine.**
> Portable across `hugo server` (localhost), `file://`, and `https://mdcooper-mc.github.io/`.

---

## Table of Contents

1. [Overview & Audience Guide](#1-overview--audience-guide)
2. [60-Second Quick-Start & Repository Path Matrix](#2-60-second-quick-start--repository-path-matrix)
3. [Architecture & Non-Negotiable Performance Invariants](#3-architecture--non-negotiable-performance-invariants)
4. [Complete Module API Specification (All 22 Scripts)](#4-complete-module-api-specification-all-22-scripts)
   - [4.1 `mdc-core-loader.js` (`window.MDCCoreLoader`)](#41-mdc-core-loaderjs-windowmdccoreloader)
   - [4.2 `mdc-core-ns.js` (`window.MDCCore`)](#42-mdc-core-nsjs-windowmdccore)
   - [4.3 `mdc-core-types.js` (`MDCCore.Types`)](#43-mdc-core-typesjs-mdccoretypes)
   - [4.4 `mdc-core-math.js` (`MDCCore.Math`)](#44-mdc-core-mathjs-mdccoremath)
   - [4.5 `mdc-core-pool.js` (`MDCCore.Pool`)](#45-mdc-core-pooljs-mdccorepool)
   - [4.6 `mdc-core-spatial.js` (`MDCCore.Spatial`)](#46-mdc-core-spatialjs-mdccorespatial)
   - [4.7 `mdc-core-particles.js` (`MDCCore.Particles`)](#47-mdc-core-particlesjs-mdccoreparticles)
   - [4.8 `mdc-core-events.js` (`MDCCore.Events`)](#48-mdc-core-eventsjs-mdccoreevents)
   - [4.9 `mdc-core-loop.js` (`MDCCore.Loop`)](#49-mdc-core-loopjs-mdccoreloop)
   - [4.10 `mdc-core-viewport.js` (`MDCCore.Viewport`)](#410-mdc-core-viewportjs-mdccoreviewport)
   - [4.11 `mdc-core-audio.js` (`MDCCore.Audio`)](#411-mdc-core-audiojs-mdccoreaudio)
   - [4.12 `mdc-core-settings.js` (`MDCCore.Settings`)](#412-mdc-core-settingsjs-mdccoresettings)
   - [4.13 `mdc-core-ui.js` (`MDCCore.UI`)](#413-mdc-core-uijs-mdccoreui)
   - [4.14 `mdc-core-vector.js` (`MDCCore.Vector`)](#414-mdc-core-vectorjs-mdccorevector)
   - [4.15 `mdc-core-beautify.js` (`MDCCore.Beautify`)](#415-mdc-core-beautifyjs-mdccorebeautify)
   - [4.16 `mdc-core-controls.js` (`MDCCore.Controls`)](#416-mdc-core-controlsjs-mdccorecontrols)
   - [4.17 `mdc-core-ai.js` (`MDCCore.AI`)](#417-mdc-core-aijs-mdccoreai)
   - [4.18 `mdc-core-lands.js` (`MDCCore.Lands`)](#418-mdc-core-landsjs-mdccorelands--procedural-lands-surface-zones--biome-physics-v211)
   - [4.19 `mdc-core-weapons.js` (`MDCCore.Weapons`)](#419-mdc-core-weaponsjs-mdccoreweapons--composable-weapons--projectile-movement-library-v211)
   - [4.20 `mdc-core-horde.js` (`MDCCore.Horde`)](#420-mdc-core-hordejs-mdccorehorde--horde-director-crowd-separation--loot-scaler-v211)
   - [4.21 `mdc-core-3d.js` (`MDCCore.ThreeD`)](#421-mdc-core-3djs-mdccorethreed--shared-threejs-3d-stage-procedural-bakers--instanced-fx-v220)
   - [4.22 `mdc-core-collision.js` (`MDCCore.Collision`)](#422-mdc-core-collisionjs-mdccorecollision--unified-2d--3d-zero-allocation-collision-engine-v230)
5. [CSS Cascade Layers & Token Contract (`mdc-core.css`)](#5-css-cascade-layers--token-contract-mdc-corecss)
6. [Migrating Legacy Single-File HTML Games & Game Portfolio](#6-migrating-legacy-single-file-html-games--game-portfolio)
7. [Troubleshooting & Failure Modes](#7-troubleshooting--failure-modes)
8. [Verification, Preflight Checklist & Changelog](#8-verification-preflight-checklist--changelog)

---

## 1. Overview & Audience Guide

**MDC Core** eliminates duplicated game-loop, multi-touch, desktop input, Web Audio, particle, spatial broadphase, settings UI, and rendering boilerplate across static single-file HTML5 arcade games. Every core module is a strict IIFE attaching to `window.MDCCore` with **zero cross-module imports (`C_e = 0`)**, allowing arbitrary load order, parallel `async` loading, and selective inclusion.

| Reader | Start Here | Companion Artifact |
|---|---|---|
| **Building a new game** | [§2 Quick-Start](#2-60-second-quick-start--repository-path-matrix) & [§4 Module API](#4-complete-module-api-specification-all-22-scripts) | `static/arcade/games/standalone-fallback-template.html` |
| **Migrating an existing game** | [§6 Migration Guide](#6-migrating-legacy-single-file-html-games--game-portfolio) & [§5 CSS Contract](#5-css-cascade-layers--token-contract-mdc-corecss) | `static/games/astro_clash.html`, `mythos_flow.html`, `retro/swiv.html` |
| **IDE / TypeScript Autocomplete** | Reference `docs/mdc-core.d.ts` | `docs/mdc-core.d.ts` |
| **LLM / AI Coding Agents & Tooling** | [§3 Invariants](#3-architecture--non-negotiable-performance-invariants) & [§8 Preflight](#8-verification-preflight-checklist--changelog) | `docs/mdc-core-api-spec.json` |
| **Testing & Performance Audits** | [§8 Verification](#8-verification-preflight-checklist--changelog) | `static/arcade/tests/mdc-core-bench.html` (29 tests) |

---

## 2. 60-Second Quick-Start & Repository Path Matrix

### Exact Hugo / GitHub Pages Path Resolution

Every game HTML file loads `mdc-core-loader.js` locally first and falls back automatically to `https://mdcooper-mc.github.io/arcade/engine/` if opened standalone or offline from another folder. Match `localBase` and the `<script src>` path to the file's depth:

| Local Disk Path (Hugo Repo) | `localBase` Value | Local (`hugo server`) | Live (`github.io`) |
|---|---|---|---|
| `static/games/<game>.html` | **`../arcade/engine/`** | `http://localhost:1313/games/<game>.html` | `https://mdcooper-mc.github.io/games/<game>.html` |
| `static/games/retro/<game>.html` | **`../../arcade/engine/`** | `http://localhost:1313/games/retro/<game>.html` | `https://mdcooper-mc.github.io/games/retro/<game>.html` |
| `static/arcade/games/<demo>.html` | `../engine/` | `http://localhost:1313/arcade/games/<demo>.html` | `https://mdcooper-mc.github.io/arcade/games/<demo>.html` |
| `static/arcade/index.html` | `./engine/` | `http://localhost:1313/arcade/` | `https://mdcooper-mc.github.io/arcade/` |
| `static/arcade/tests/mdc-core-bench.html` | `../engine/` | `http://localhost:1313/arcade/tests/mdc-core-bench.html` | `https://mdcooper-mc.github.io/arcade/tests/mdc-core-bench.html` |

### Minimal Copy-Paste Game Shell (`static/games/my_game.html`)

```html
<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <title>MY GAME // MDC CORE</title>
  <script>
    window.MDC_CORE_BOOT = {
      modules: ['ns','types','math','particles','events','loop','viewport','audio','settings','ui','beautify','controls'],
      css: true,
      localBase: '../arcade/engine/',
      remoteBase: 'https://mdcooper-mc.github.io/arcade/engine/',
      version: '2.3.4'
    };
  </script>
  <script src="../arcade/engine/mdc-core-loader.js?v=2.3.4"
          onerror="(function(){var s=document.createElement('script');s.src='https://mdcooper-mc.github.io/arcade/engine/mdc-core-loader.js?v=2.3.4';document.head.appendChild(s);})()"></script>
</head>
<body>
  <canvas id="gameCanvas" tabindex="0"></canvas>
  <div id="crt-overlay" class="mdc-core-crt off"></div>

  <script>
    function boot() {
      'use strict';
      const { Types, Math: M, Loop, Viewport, Audio, Settings, UI, Beautify, Controls } = window.MDCCore;

      const view     = Viewport.create('#gameCanvas', { worldScale: 1.0 });
      const sfx      = Audio.create();
      const hud      = UI.createDirtyHUD();
      const settings = Settings.create({
        storageKey: 'my_game_v1',
        schema: [
          Settings.Presets.players({ min: 1, max: 4, default: 2 }),
          Settings.Presets.controls({ autoValue: 'arcade-deck' }),
          Settings.Presets.pointerMode({ default: 'auto' }),
          Settings.Presets.keybinds(),
          Settings.Presets.land({ lands: Beautify.LAND_LIST }),
          Settings.Presets.audio({ default: true }),
          Settings.Presets.screenShake({ default: true })
        ]
      });
      const beautify = Beautify.create({ preset: settings.resolve('land'), size: view.view });
      const controls = Controls.create({
        viewport: view,
        players: settings.get('players'),
        style: settings.resolve('controlStyle'),
        pointerMode: settings.resolve('pointerMode'),
        buttons: [{ bit: 1, label: 'FIRE' }, { bit: 2, label: 'DASH' }]
      });

      const loop = Loop.create({
        fixedHz: 60,
        onUpdate(dt) { controls.sample(); beautify.update(dt); },
        onRender(alpha, dt, lp) {
          view.applyScreenTransform();
          beautify.renderBackground(view.ctx, view.view, lp.time, lp.quality);
          view.applyWorldTransform();
          controls.renderOverlay(view.ctx);
          view.applyScreenTransform();
          beautify.renderForeground(view.ctx, view.view, 'wrap');
        },
        onFlushHUD: () => hud.flush()
      });

      loop.setShakeEnabled(settings.get('screenShake'));
      loop.start();
    }
    if (window.MDCCoreReady) boot();
    else window.addEventListener('mdc-core-ready', boot, { once: true });
  </script>
</body>
</html>
```

---

## 3. Architecture & Non-Negotiable Performance Invariants

Every game and engine contribution must uphold these 12 invariants (verified by `static/arcade/tests/mdc-core-bench.html`):

| # | Invariant | Rule & Rationale |
|---|---|---|
| 1 | **Zero Cross-Module Coupling (`C_e = 0`)** | No core module may call or depend on another core module internally. Communicate through structural contracts (`{ x, y }`, `{ width, height }`) or explicit Dependency Injection (`beautify.attach({ bus, audio, ... })`). |
| 2 | **Zero `ctx.shadowBlur`** | Never call `ctx.shadowBlur` in render paths (catastrophic CPU rasterisation stall on tablets). Use `Vector.drawGlow()`, `Vector.strokeBloom()`, or `Vector.drawContactShadow()`. |
| 3 | **Zero `innerHTML` on Dynamic Content** | Build DOM programmatically with `createElement` + `textContent` (prevents XSS, GC churn, and layout thrashing). |
| 4 | **Zero Hot-Loop Allocations** | Pre-allocate scratch `Types.Vec2`, `Types.Point`, `Types.Rect`, `Types.GameEvent`, and `Types.SparkSpec` outside `onUpdate`/`onRender`. Never construct arrays, closures, or objects per frame. |
| 5 | **Two-Phase FastDOM Viewport** | `Viewport.create()` sizes synchronously without firing `onResize` callbacks during construction (preventing JavaScript TDZ `ReferenceError` on `const` variables declared below it). |
| 6 | **O(1) Swap-Pop & SoA Pools** | Use `Math.swapPop(arr, i)` instead of `arr.splice(i, 1)` on unordered entity lists; use `Particles.*`, `Vector.BoltPool`, and `Pool.ObjectPool` for high-frequency bursts. |
| 7 | **Deferred WeakMap DirtyHUD** | Queue DOM updates during `onUpdate` via `hud.setText/setWidth/setClass/setAttr`; commit once per frame inside `onFlushHUD`. |
| 8 | **Deterministic `AbortController` Teardown** | Every subsystem with DOM/window listeners (`Loop`, `Viewport`, `Audio`, `Settings`, `Controls`, `UI`, `Beautify`) implements `.destroy()` to prevent leaks on hot restarts. |
| 9 | **Bounded Caches** | Flyweight LUTs (max 128) and glow sprites (max 64) use LRU eviction and expose `clearCaches()`. |
| 10 | **Bounded Shake & Accessibility** | Camera shake is capped (`maxShake = 9.0` CSS px default) and toggleable live via `loop.setShakeEnabled(bool)` + `#btn-shake` rim button + `Settings.Presets.screenShake()`. |
| 11 | **Overflow-Free Settings Grids** | All CSS Grid tracks in `.mdc-core-card` (`min(740px, 96vw)`) use `minmax(0, 1fr)` with `min-width: 0` so no label or tile can overflow its panel on any viewport. |
| 12 | **Desktop + Tablet Parity** | Every game mounts `Settings.Presets.pointerMode()` + `Settings.Presets.keybinds()` (`controls.mountKeyBinder()`) alongside touch pods, giving laptop/desktop users Mouse Aim, Trackpad Glide, Drag Steer, and 1–4P key remapping. |

---

## 4. Complete Module API Specification (All 22 Scripts)

### 4.1 `mdc-core-loader.js` (`window.MDCCoreLoader`)

**Purpose:** Local-first asset loader with automatic GitHub Pages fallback (`https://mdcooper-mc.github.io/arcade/engine/`), parallel non-blocking execution (`async = true`, safe because all 21 core scripts are `C_e = 0`), evergreen semver resolution (`maxSemver(DEFAULT_VERSION, opts.version)` unless `pinVersion: true`), incremental `load()`, and `CustomEvent('mdc-core-ready', { detail: status })` dispatch covering all **21 core modules**.

| Export | Type / Signature | Description |
|---|---|---|
| `MODULE_FILES` | `Readonly<Record<ModuleKey, string>>` | Maps all 21 short module keys (`'ns'`, `'types'`, `'math'`, `'pool'`, `'spatial'`, `'particles'`, `'events'`, `'loop'`, `'viewport'`, `'audio'`, `'settings'`, `'ui'`, `'vector'`, `'beautify'`, `'controls'`, `'ai'`, `'collision'`, `'horde'`, `'lands'`, `'weapons'`, `'3d'`) to `core/mdc-core-*.js`. |
| `status` | `LoaderStatus` | Live telemetry: `{ version, localBase, remoteBase, source, cssSource, loaded[], failed[] }` (`DEFAULT_VERSION = '2.3.4'`). Also exports `VERSION`, `DEFAULT_REMOTE`, `MODULE_MAP`, and `ALL_MODULES`. |
| `load(opts?)` | `(opts?: LoadOptions) => Promise<LoaderStatus>` | Loads requested modules + optional `mdc-core.css`, waits for `DOMContentLoaded` if still parsing, sets `window.MDCCoreReady = true`, and dispatches `CustomEvent('mdc-core-ready', { detail: status })`. |
| `ready(cb?)` | `(cb?: (status, MDCCore) => void) => Promise<LoaderStatus>` | Runs `cb(status, window.MDCCore)` when the active or newly started `load()` promise resolves. |

**Key v2.3.4 Reliability Guarantees:**
* **No 404 storm on fallback:** If the loader script itself fell back to `remoteBase` via `<script onerror>`, `skipLocal` activates automatically so modules load directly from `remoteBase`.
* **Canonical URL comparison:** Resolves `primaryUrl` and `fallbackUrl` via `new URL(url, location.href).href` so hosted pages never double-fetch identical URLs.
* **Fresh `<link>` replacement + 5 s timeout:** Replaces errored or timed-out `<link>` nodes (`link.remove()`) instead of mutating `href` (prevents WebKit/Safari boot deadlock and duplicate CSS links) and inserts before inline `<style>` tags.

---

### 4.2 `mdc-core-ns.js` (`window.MDCCore`)

| Export | Value / Type | Description |
|---|---|---|
| `VERSION` | `'2.3.4'` | Canonical engine version string. |
| `PLAYERS` | `readonly PlayerIdentity[4]` | Seat definitions: **P1** `#00f0ff` (CYAN, upright), **P2** `#ff2e93` (ROSE, `rot180: true`), **P3** `#39ff14` (LIME, `rot180: true`), **P4** `#ffb800` (AMBER, upright). |
| `DEFAULT_PALETTE` | `readonly string[12]` | Canonical 12-colour hex palette aligned with `SparkPool` and `EventBus` colour indices `0..11`. |
| `EventTypes` | `EventTypeMap` | Frozen integer enum (`NONE: 0` through `UI_CLICK: 13`). |

---

### 4.3 `mdc-core-types.js` (`MDCCore.Types`)

Monomorphic V8 shapes for zero-GC math, physics, and event payloads.

| Class | Constructor Defaults | Key Methods |
|---|---|---|
| `Vec2` (alias `Point`) | `new Vec2(x = 0, y = 0)` | `set(x,y)`, `copy(v)`, `add(v)`, `sub(v)`, `scale(s)`, `addScaled(v,s)`, `dot(v)`, `lengthSq()`, `length()`, `normalise()`, `equals(v, eps=1e-5)`, `clone()`. Static `Vec2.ZERO`. |
| `Dimensions` | `new Dimensions(w = 0, h = 0)` | `set(w,h)`, `copy(d)`, `area()`, `aspect()`, `equals(d)`, `clone()`. |
| `Rect` | `new Rect(x=0, y=0, w=0, h=0)` | `set(x,y,w,h)`, `setFromCenter(cx,cy,w,h)`, `containsPoint(pt)`, `intersects(other)`, `clone()`. |
| `Circle` | `new Circle(x=0, y=0, r=0)` | `set(x,y,r)`, `setAt(pt,r)`, `clone()`. |
| `Segment` | `new Segment(ax=0,ay=0,bx=0,by=0)` | `setPoints(ptA, ptB)`. |
| `GameEvent` | `new GameEvent(type=0, pos?, vel?, val=1, col=0, flags=0)` | `set(type, pos, vel, val, col, flags)`, `reset()`. |
| `SparkSpec` | `new SparkSpec('#facc15', 3, 0.42, 160, 12)` | Mutable reusable spec for `SparkPool.spawn` / `.burst`. |
| `RingSpec` | `new RingSpec('#facc15', 210, 0.42, 8)` | Mutable reusable spec for `RingPool.spawn`. |

---

### 4.4 `mdc-core-math.js` (`MDCCore.Math`)

| Category | Signatures | Notes |
|---|---|---|
| **Scalars & LUT Trig** | `TWO_PI`, `SIN_LUT`, `clamp(v,lo,hi)`, `lerp(a,b,t)`, `fastSin(rad)`, `fastCos(rad)` | 4096-entry `Float32Array` sine LUT with V8 Smi bitwise indexing. |
| **Angles** | `wrapAngle(rad)`, `angleDiff(a,b)`, `lerpAngle(a,b,t)` | Shortest signed angular delta in `[-π, π]`. |
| **Procedural Noise & PRNG** | `mulberry32(seed)`, `hash2D(ix,iy,seed?)`, `valueNoise2D(x,y,seed?)`, `fbm2D(x,y,seed?)` | Deterministic seeded PRNG (`() => [0,1)`) and 3-octave FBM. |
| **Arrays & Bounds** | `swapPop(arr, idx)`, `wrapVal(v, span)`, `wrapDelta(d, span)`, `wrapPoint(pt, bounds)`, `applyBounds(pt, vel, bounds, mode='wrap', radius=0, restitution=0.8)` | `applyBounds` supports `'wrap'`, `'contain'`, `'bounce'` and returns bitmask (`0`=inside, `1`=X, `2`=Y, `3`=both). |
| **Torus & Geometry** | `distSq(a,b)`, `torusDelta(a,b,bounds,outVec)`, `torusDistSq(a,b,bounds)`, `torusAngle(a,b,bounds)`, `intersectsCircle(cA,cB)`, `closestPointOnSegment(pt,seg,outPt)`, `resolveCircleRect(circle,rect)` | All vector/point outputs write into caller-supplied `out` objects (zero allocation). |

---

### 4.5 `mdc-core-pool.js` (`MDCCore.Pool`)

| Factory / Class | Signature & Methods |
|---|---|
| `createObjectPool(factory, reset?, initCap=128, maxCap=2048)` | Returns `ObjectPool<T>` with `acquire()`, `release(obj)`, `stats()` (`{ available, capacity, created, maxCap }`). |
| `createSparseSet(maxId=2048)` | Returns EnTT-style `SparseSet` (`Int32Array` `dense` & `sparse`) with O(1) `has(id)`, `indexOf(id)`, `add(id)`, `remove(id)` (returns swapped ID or `-1`), `clear()`, and `count`. |

---

### 4.6 `mdc-core-spatial.js` (`MDCCore.Spatial`)

**`Spatial.createGrid(worldSize, cellSize = 64, maxEntities = 1024)`** → `CSRGrid`

Flat Compressed Sparse Row broadphase grid using prefix-summed `Int32Array` arrays and a fully unrolled 3×3 cell stencil (zero nested loops, zero pointer chasing).

* **Invariant:** Set `cellSize >= 2 * maxEntityRadius` (or use `Settings.getArenaMetrics(arenaSize).gridCellSize`) so every collision pair lies within the 3×3 stencil.
* **Per-Frame Flow:** `grid.clear()` → `grid.insert(id, pt)` for each entity → `grid.build()` → `grid.query(pt, (otherId) => { /* return false to stop */ })`.
* **Resize:** `grid.resize(worldSize, cellSize?)` recomputes power-of-two shift and flat cell buckets.

---

### 4.7 `mdc-core-particles.js` (`MDCCore.Particles`)

Archetype Structure-of-Arrays (SoA) typed-array pools with 4× unrolled loop fission and flat counting-sort rendering (minimises `fillStyle` state changes):

| Factory | Capacity Default | Methods |
|---|---|---|
| `createSparks(cap = 512, palette?)` | 512 (up to 32 colours) | `registerColour(hex)`, `spawn(pos, vel, sparkSpec)`, `burst(origin, sparkSpec, rng?)`, `update(dt, drag=0.08, wrapBounds=null)`, `render(ctx)`, `clear()`. |
| `createRings(cap = 64)` | 64 | `spawn(origin, ringSpec)`, `update(dt)`, `render(ctx, lineScale=1)`, `clear()`. |
| `createFloats(cap = 24)` (`FloatTextPool`) | 24 (oldest-slot eviction) | `add(origin, text, colour='#facc15', rot180=false, life=1.0)`, `update(dt)`, `render(ctx, fontSize=11)`, `clear()`. |

---

### 4.8 `mdc-core-events.js` (`MDCCore.Events`)

**`Events.create(capacity = 256, maxTypes = 32, scratchEvent?)`** → `EventBus`

Power-of-two typed ring buffer decoupling simulation from audio/VFX juice.

* `emit(gameEvent)` → `boolean` (copies numeric fields into typed arrays; returns `false` only if buffer is full).
* `on(typeId, listener)` → `unsubscribeFn`; `off(typeId, listener)`.
* `flush()` — drains queued events into the pre-allocated `scratchEvent` and invokes listeners (fast single-listener path avoids array iteration).
* `clear()`, `destroy()`.

---

### 4.9 `mdc-core-loop.js` (`MDCCore.Loop`)

**`Loop.create(opts)`** → `LoopState`

Fixed-timestep accumulator (`fixedHz: 60` default, spiral-of-death clamped by `maxDt: 0.05` & `maxSteps: 4`), directional camera shake with hard cap & toggle, hit-stop freeze frames, and O(1) thermal LOD governor (`quality` in `[0.45, 1.0]`).

| Option / Property | Default | Description |
|---|---|---|
| `fixedHz` | `0` (pass `60`) | Fixed physics step rate in Hz (`0` = variable `dt`). |
| `budgetMs` | `16.67` | Target frame budget (use `8.33` for 120 Hz ProMotion). |
| `maxShake` | `9.0` | Peak camera displacement cap in CSS pixels. |
| `shakeEnabled` | `true` | Initial screen-shake enabled state. |
| `onUpdate(dt, state)` | no-op | Fixed-step simulation hook (skipped while `paused` or `hitStopT > 0`). |
| `onRender(alpha, dt, state)` | no-op | Render hook receiving interpolation `alpha`, frame `dt`, and `state.shakeOffset` / `state.quality`. |
| `onFlushHUD()` | `null` | Called once per frame after render (ideal for `hud.flush()`). |
| `onFps(fps, quality, avgMs)` | `null` | Emitted every `0.5 s`. |

**Instance Methods:** `start()`, `stop()`, `pause()`, `resume()`, `hitStop(sec)`, `shake(magnitude, directionVec?)`, `setShakeEnabled(bool)`, `destroy()`.

---

### 4.10 `mdc-core-viewport.js` (`MDCCore.Viewport`)

**`Viewport.create(canvasOrSelector, opts?)`** → `ViewportInstance`

* **Properties:** `canvas`, `ctx`, `view` (`{ width, height }` CSS px), `world` (`{ width, height }` scaled world units), `offset` (`{ x, y }`), `dpr` (capped by `maxDpr = 2`), `worldScale`.
* **Transforms:** `applyWorldTransform()` (maps world space `0..world.width` onto full canvas at DPR), `applyScreenTransform()` (1:1 CSS pixels at DPR).
* **Coordinate Conversion (Zero-Alloc):** `clientToScreen(clientPt, outPt)`, `clientToWorld(clientPt, outPt)`, `worldToScreen(worldPt, outPt)`.
* **Lifecycle:** `onResize(fn)` (returns unsubscribe), `setWorldScale(scale)`, `resize(force?, notify?)`, `destroy()`.
* **Rolling World Camera (`v2.2.0`):** `vp.camera` (`{ active, x, y, zoom }`), `vp.setCamera(x, y, zoom?)`, `vp.followCamera(targetX, targetY, dt, smooth=8.5, zoom?)`, `vp.clearCamera()`, `vp.getCameraBounds(outRect, pad=0)` (zero-GC visible world AABB; `clientToWorld`, `worldToScreen`, and `applyWorldTransform` honour `vp.camera` automatically).
* **Static Utilities:** `getColorLUT(hex, steps=32)`, `rgbaLUT(lut, alpha)`, `clearCaches()`, `makeOffscreen(size, alpha=true)`, `drawCircle(ctx, circle)`, `drawRoundRect(ctx, rect, radius=0)`, `drawCompass(ctx, targetWorldPt, vp, opts)` (offscreen objective signpost).

---

### 4.11 `mdc-core-audio.js` (`MDCCore.Audio`)

**`Audio.create(opts?)`** → `AudioFacade`

Single `AudioContext` with master `GainNode`, `DynamicsCompressorNode`, dual `sfxBus` + `musicBus` (with optional `ConvolverNode` reverb send via `{ reverb: true }`), cached white-noise & Acorn 8-bit log-PCM noise buffers, per-cue rate limiter, optional `StereoPannerNode`, automatic iOS/Safari gesture unlock, and `visibilitychange` suspend/resume.

* **Control:** `unlock()`, `setEnabled(bool)`, `setHaptics(bool)`, `setVolume(0..1)`, `canPlay(key, minMs)`, `vibrate(pattern)`, `destroy()`.
* **Primitives:** `tone(f1, f2, dur, type, vol, pan, delay)`, `noise(dur, vol, cutoff, pan)`, `arpeggio(freqs, step, dur, type, vol, pan)`.
* **Music Bus & 50 Hz Tracker (`v2.2.0`):** `setMusicEnabled(bool)`, `setMusicVolume(0..1)`, `musicTone(f1, f2, dur, type, vol, pan, detune)`, `musicNoise(dur, vol, f0, f1, pan, fType)`, `createTracker({ bass, lead, bossLead, chords, normalStep?, fastStep? })` (`reset()`, `tick50Hz(isPlaying, bossActive, fast)`), plus bus accessors `getContext()`, `getSfxBus()`, `getMusicBus()`, `getLogNoiseBuffer()`.
* **Static Studio Helpers (`v2.2.0`):** `Audio.ACORN_LOG_LUT` (256-entry `Float32Array`), `Audio.midiToFreq(midi)`, `Audio.createPinkNoiseBuffer(ctx, seconds?)`, `Audio.createSaturationCurve(drive?)`.
* **Built-In Arcade Cues:** `playLaser(pan?, heavy?)`, `playExplosion(pan?, big?)`, `playHit(pan?)`, `playPop(step?, pan?)`, `playPickup(step?, pan?)`, `playWarp(pan?)`, `playAlarm(pan?)`, `playVictory()`.

---

### 4.12 `mdc-core-settings.js` (`MDCCore.Settings`)

**`Settings.create(opts)`** → `SettingsStore`

Standardised 3-zone settings engine with automatic `localStorage` persistence (injectable via `storage` adapter, e.g. `Settings.MemoryStorageAdapter` for tests), live Start+Pause bidirectional binding, and `AUTO` cascade resolution from 6 Setup Presets.

* **Zone 1 — Setup Presets (`presets: true`, `SETUP_PRESETS`, `SETUP_PRESET_ORDER`):** `basic` (`1×`), `advanced` (`1.75×`), `hulk` (`2.75×`), `titan` (`4.25×`), `universe` (`17×`), `ludicrous` (`34×`). Customisable per game via `presetOverrides`.
* **Zone 2 — Controls & Players (Always Visible, Outside Customisations):** Includes auto-detected `TABLET / TOUCH` vs `DESKTOP · MOUSE & KEYS` badge plus a one-click **`👥 2P · NO AI`** quick-mode button (`settings.applyTwoPlayerNoAI()`, `settings.isTwoPlayerNoAI()`) rendered automatically whenever `players` allows `max >= 2` (sets `players = 2`, `bots = 0`, `aiFill = false` across both Start and Pause menus). Presets: `players()`, `controls()`, `pointerMode()`, `touchUI()`, `spacing()`, `fatFingers()`, `keybinds()` (`type: 'slot'`).
* **Zone 3 — Collapsible Customisations (Collapsed by Default):** Grouped under `Match & AI` (`bots()`, `difficulty()`, `speed()`, `aiFill()`), `World & Visuals` (`arenaSize()`, `edgeWrap()`, `land()`, `juice()`, `crt()`), and `Audio & Feedback` (`audio()`, `haptics()`, `screenShake()`). Includes live override counter badge and `↺ RESET CUSTOMISATIONS TO AUTO`.
* **Arena Scaling Helpers (`ARENA_SIZES`, `ARENA_SIZE_ORDER`):** `Settings.getArenaScale(sizeIdOrNum)` returns the numeric world multiplier; `Settings.getArenaMetrics(sizeIdOrScale, baseCellSize = 96)` returns `{ id, scale, entityScale, speedScale, gridCellSize, showLocator }` across 7 scales (`large: 1×` up to `galactic: 34×`).
* **Custom Widget Strategy:** `Settings.registerWidget(type, factoryFn)` registers custom field renderers alongside built-in `seg`, `tog`, `range`, and `slot` types.
* **Slot Mounting (`C_e = 0`):** Call `settings.getSlots('keybinds')` and pass the returned `HTMLElement[]` to `controls.mountKeyBinder(...)`.

---

### 4.13 `mdc-core-ui.js` (`MDCCore.UI`)

| Factory | Methods | Description |
|---|---|---|
| `createDirtyHUD()` | `setText(el, val)`, `setWidth(el, pct)`, `setClass(el, cls, on)`, `setAttr(el, attr, val)`, `flush()`, `invalidate()`, `destroy()` | WeakMap-keyed dirty check; mutates DOM only when values actually change. |
| `createOverlays(map, focusFallback?)` | `show(name)`, `hideAll()`, `getActive()` | Mediates mutually exclusive Start/Pause/GameOver/Legend modals and restores canvas focus on hide. |
| `createDualBanner(botId, topId?)` | `show(text, borderHex?, ms=1700, mirrorTop=true)`, `hide()`, `destroy()` | Dual-oriented tabletop announcement toasts (P2 banner rotated 180°). |
| `renderPodium(hostOrId, rows)` | Static helper | Safely renders ranked `1ST..4TH` podium cards using `textContent` only. |

---

### 4.14 `mdc-core-vector.js` (`MDCCore.Vector`)

High-performance procedural vector graphics with **zero `ctx.shadowBlur`**:

| Feature | API | Details |
|---|---|---|
| **Flyweight Glows & Shadows** | `drawGlow(ctx, pt, r, hex, alpha?, additive?)`, `drawContactShadow(ctx, pt, w, h, alpha?)`, `getGlowSprite(hex, size?)`, `getContactShadowSprite()` | Pre-rendered radial sprites cached in bounded LRU (max 64). |
| **2-Pass Vector Bloom & LOD** | `strokeBloom(ctx, tracePathFn, outerHex, coreHex, baseWidth, quality?, outerAlpha?)`, `shouldDetail(worldRadius, screenScale?, minPx=5)` | Additive outer halo skipped automatically when `quality < 0.7`; `shouldDetail` skips micro-detail at extreme zoom-out. |
| **Analytic 2-Bone IK** | `solveTwoBoneIK(rootPt, targetPt, len1, len2, bendDir, outIK)` | Law-of-cosines 2-segment leg/arm/wing solver, zero allocation. |
| **Articulated `SpineRig`** | `createSpine(opts)` → `reset`, `update`, `traceSilhouette`, `traceSpineLine`, `getAnchor` | Pass-fused spine chain caching per-segment trig, left/right silhouette vertices, and bounding circle. |
| **Tapered `RibbonTrail`** | `createRibbon(cap=28)` → `push(pt)`, `render(ctx, outer, core, width, quality, wrapSkipDist=260)`, `clear()` | Ring-buffer motion contrails with automatic wrap-seam suppression. |
| **State-Batched `BoltPool`** | `createBolts(cap=128)` → `spawn(pos, vel, opts)`, `update(dt, wrapBounds?)`, `render(ctx, quality?)`, `clear()` | Splits glow & core into 2 composite passes; supports 4 visual styles (`0` plasma, `1` lance, `2` orb, `3` shard). |
| **Opt-In `WebGL2QuadBatch`** | `createWebGL2Batch(canvas, max=4096)` → `begin`, `push`, `flush(viewSize)`, `destroy()` | Instanced GPU quad batch for massive particle/projectile counts. |

---

### 4.15 `mdc-core-beautify.js` (`MDCCore.Beautify`)

**`Beautify.create(opts)`** → `BeautifyInstance`

10 animated procedural lands (`LAND_LIST` / `PRESETS`): `ocean-tactical`, `volcano-caldera`, `emerald-forest`, `frozen-glacier`, `desert-dunes`, `storm-peaks`, `obsidian-neon`, `mythic-ink`, `retro-16bit`, `toxic-swamp` (plus custom lands via `Beautify.registerPreset(name, cfg)`). Exposes underlying `BackdropLayer` and `JuiceDirector` classes.

* **Render Pipeline:** Call `beautify.update(dt)` in `onUpdate`; in `onRender`, call `beautify.renderBackground(ctx, view.view, time, quality)` in screen space before world entities, and `beautify.renderForeground(ctx, view.view, edgeMode)` in screen space after world entities (draws cached vignette + `WRAP`/`CONTAIN` arena rim).
* **Event-Driven Juice:** `beautify.attach({ bus, audio, loop, sparks, rings, floats, viewport, eventTypes })` automatically wires `SHOOT`, `HIT`, `KILL`, `EXPLOSION`, `PICKUP`, `UPGRADE`, `DASH`, `WARP`, `GOAL`, `ALARM`, and `WIN` events to calibrated audio, sparks, rings, haptics, hit-stop, and capped camera shake.

---

### 4.16 `mdc-core-controls.js` (`MDCCore.Controls`)

**`Controls.create(opts)`** → `ControlsInstance`

Unified 1–4P controller unifying **Touch Pods**, **Desktop Mouse & Trackpad**, **Customisable 1–4P Keyboards**, and **Gamepad API**.

#### Touch Strategies (`Controls.STYLES`)
| Style | Behaviour |
|---|---|
| `'arcade-deck'` | Virtual thumbstick (automatic 180° knob inversion on P2/P3) + 1–3 action buttons (`FIRE`, `MSL`, `BST`). |
| `'finger-tow'` | Direct drag anywhere near craft with elastic neon tow-beam, deadzone & action buttons. |
| `'twin-stick'` | Independent Left Move + Right Aim/Fire virtual sticks (plus optional auxiliary buttons). |
| `'tactical-direct'` | Tap/drag world targeting reticle with `Controls.createTurns()` turn/frenzy routing. |

#### Desktop Mouse & Trackpad Modes (`Controls.POINTER_MODES`)
| Mode | Steering & Aiming (P1) | Click / Trackpad Actions |
|---|---|---|
| `'auto'` | `'cursor-follow'` when style is `'finger-tow'`; `'mouse-aim'` otherwise | Same as resolved mode |
| `'mouse-aim'` | Cursor sets `aim` & `aimActive`; draws crosshair; keyboard steers movement | L-Click = Act 1 (`bit 1`) · R-Click / 2-Finger = Act 2 (`bit 2`) · Mid-Click = Act 3 (`bit 4`) |
| `'cursor-follow'` | Hover/glide cursor smoothly steers & aims P1 without holding click | L-Click = Act 1 · R-Click / 2-Finger = Act 2 · Mid-Click = Act 3 |
| `'drag-steer'` | Click-and-drag tow-steers P1 on canvas | R-Click / 2-Finger = Act 2 · Mid-Click = Act 3 |
| `'off'` | Disabled (Keyboard & Gamepad only) | — |

#### Collision-Free Default 1–4P Keyboard Bindings (`Controls.DEFAULT_KEY_MAPS`)
| Player | Move (Up / Down / Left / Right) | Act 1 (`bit 1`) | Act 2 (`bit 2`) | Act 3 (`bit 4`) |
|---|---|---|---|---|
| **P1** | `W` / `S` / `A` / `D` *(+ Arrows in 1P)* | `SPACE` *(or `E`)* | `L-SHIFT` | `Q` |
| **P2** | `↑` / `↓` / `←` / `→` | `ENTER` *(or `R-SHIFT`)* | `/` *(or `\`)* | `.` |
| **P3** | `I` / `K` / `J` / `L` | `U` | `O` | `P` |
| **P4** | `T` / `G` / `F` / `H` *(or Numpad `8/5/4/6`)* | `R` *(or `NUM 0`)* | `Y` *(or `NUM +`)* | `V` |

* **Interactive Remapper & Key Helpers:** Call `controls.mountKeyBinder(settings.getSlots('keybinds'))` to render P1–P4 tabs (`SEAT_PALETTE`), clickable keycaps (auto-deduplicates conflicts, persists via `loadKeyMaps()` / `saveKeyMaps()`, formats display labels via `formatKeyCode(code)`), live Mouse/Trackpad cheat-sheet, and `↺ DEFAULT KEYS`.
* **Per-Tick Sampling:** Call `controls.sample()` once per physics tick and read `const inp = controls.get(pIdx)` (`inp.move`, `inp.aim`, `inp.aimActive`, `inp.actions`, `inp.pressed`).

---

### 4.17 `mdc-core-ai.js` (`MDCCore.AI`)

| Component | API | Details |
|---|---|---|
| **Difficulty Profiles** | `AI.DIFFICULTIES.{ rookie, veteran, apex }` | Frozen tuning: `speedScale`, `reactionSec`, `leadAccuracy`, `dodgeRadius`, `fireInterval`, `jitterRad`. |
| **Reynolds Steering (Zero-Alloc)** | `AI.Steering.{ seek, flee, arrive, pursue, evade, orbit, wander, avoidBounds, accumulateSeparation, leadIntercept, blendForce, integrateVelocity }` | All functions write into caller-supplied `outForce` / `outPoint` without heap allocations. |
| **Finite State Machine** | `AI.createFSM({ initial, minHoldSec, states })` | Deterministic transitions with `minHoldSec` hysteresis anti-oscillation (`transition(name, ctx, force?)`, `update(dt, ctx)`, `reset()`). |
| **Utility Brain** | `AI.createUtilityBrain([{ id, hysteresis, score(ctx) }])` | Allocation-free utility selector with sticky hysteresis bonus. |

---

### 4.18 `mdc-core-lands.js` (`MDCCore.Lands`) — Procedural Lands, Surface Zones & Biome Physics (`v2.1.1`)

Config-driven procedural biome engine (`C_e = 0`, zero `shadowBlur`). Eliminates per-game scenery, surface physics, monster palette, and weather boilerplate.

* **`Lands.CONFIGS` / `Lands.MOVEMENT_PROFILES` / `Lands.WEATHER_MODS` / `Lands.PROP_TYPES` / `Lands.get(id)` / `Lands.define(id, cfg)` / `Lands.clearCaches()`:** Canonical 10-land biome catalog (`vehicle`, `propType`, `road`, `roadEdge`, `kerbA/B`, `floorTileA/B`, `grip`, `drag`, `speedMult`, `offSlow`, `monsterTheme` with 5 biome-native enemy/boss palettes).
* **`Lands.synthesize(seed, overrides?)`:** Procedurally generates a complete new biome config (harmonious HSL palette, prop archetype, vehicle class, physics, and monster theme) from a single seed.
* **`Lands.create({ land, weatherMode, onWeatherChange })`:** Returns a live land instance with:
  * `populateProps(worldSize, { seed, bounds, count, entityScale, excludeFn })` — scatters off-obstacle land-native props.
  * `update(dt, viewSize)` — steps dynamic weather shifts, rain, snow, and lightning flashes.
  * `renderArenaFloor(ctx, rect, tileSize, title?, sub?)` — draws biome-themed tiled arena floor + centre medallion.
  * `renderProps(ctx, time, scale)` — renders 10 procedural prop archetypes (pine forests, volcano magma vents, desert mesas/cacti, faceted icebergs, sea reefs, cyber/space pylons, celestial shrines, toxic spore pods, storm rods).
  * `populateZones(worldSize, { seed, count, entityScale, excludeFn })` — scatters biome-specific surface patches (Water/Swamp bogs, Hot/Cool pulsing Volcano lava slabs, Glacier ice sheets, Desert quicksand, Space gravity wells, Cyber boost pads).
  * `renderZones(ctx, time, scale)` — renders animated surface patches beneath entities.
  * `sampleSurface(x, y, locomotion?, out?)` & `stepMovement(ent, inputX, inputY, baseSpeed, dt, bounds?, onHazard?)` — zero-alloc locomotion-aware physics (`'walk'`, `'hover'`, `'swim'`, `'fly'`, `'wheels'`) that automatically slows walkers in water/swamp/quicksand, adds zero-G drift in Space & ice slide in Glacier, cycles Volcano lava between hot hazard and cooled safe crust, and applies Storm Peaks crosswind gusts.
  * `renderWeather(ctx, viewSize, lightSources?, viewport?)` — draws night headlight cones, rain streaks, snow flurries, and lightning.

---

### 4.19 `mdc-core-weapons.js` (`MDCCore.Weapons`) — Composable Weapons & Projectile Movement Library (`v2.1.1`)

Config-driven procedural weapon & projectile engine (`C_e = 0`, zero `shadowBlur`).

* **`Weapons.MOVERS` & `Weapons.registerMover(id, stepFn)`:** Stateless composable projectile trajectory library: `'linear'`, `'accelerate'` (torpedo ramp), `'homing'`, `'sine'` (weaving helix), `'spiral'` (vortex), `'boomerang'`, `'ricochet'` (wall bank-shots), `'arc'` (lobbed ballistic mortar with elevation `z` & ground shadow), and `'mine'`.
* **`Weapons.PRESETS` / `Weapons.get(id)` / `Weapons.define(id, cfg)` / `Weapons.synthesize(seed, overrides?)`:** 18 auto-configured Lv.1–3 weapons (`gun`, `gatling`, `spread`, `flak`, `flame`, `laser`, `plasma`, `grenade`, `missile`, `tesla`, `glaive`, `mine`, `ricochet`, `mortar`, `cluster`, `sineWave`, `torpedo`, `spiralOrb`) with composable payloads (`pierce`, `splashR`, `splitInto`/`splitCount` cluster sub-munitions, `chain` lightning).
* **`Weapons.renderBarrel(ctx, weaponId, muzzleTimer?, scale?)`:** Draws the active weapon's colour-coded barrel & muzzle glow on any player/turret.
* **`Weapons.createArsenal({ maxProjectiles })`:**
  * `fire(weaponId, level, origin, dirAngle, owner, opts)` — fires Lv.1–3 bolts, piercing lances, expanding flames, splash orbs, homing missiles, returning boomerang glaives, proximity mines, or instant multi-jump chain lightning (`returns fireCooldownSec`).
  * `update(dt, bounds, targets, { canHit, onHit, onExplode })` — simulates all projectiles, homing turns, boomerang return, AoE splash, and collisions in one call.
  * `render(ctx, scale?, quality?)`, `clear()`.

---

### 4.20 `mdc-core-horde.js` (`MDCCore.Horde`) — Horde Director, Crowd Separation & Loot Scaler (`v2.1.1`)

Zero-dependency (`C_e = 0`) wave & swarm engine for enemy-heavy arcade games.

* **`Horde.pickWeighted(table, round, rng)`:** Weighted enemy roster selector supporting `minRound` gating.
* **`Horde.create(opts)` → `HordeDirector`:**
  * `startWave({ round, hordeMult, bossMode, baseCount, diffScale, spawnPoints, roster })` — configures standard waves (`1×`–`16×`) or Boss minion mode.
  * `update(dt, activeEnemiesCount, bossAlive?)` — paces multi-door burst spawns up to `maxConcurrent`, decays combo timers, and triggers `onClear`.
  * `registerKill(count?)` → returns live score multiplier (`1..5×`) and updates `fireRateBonus`.
  * `shouldDrop(baseChance, currentDrops, maxDrops)` — horde-normalized crate/prize drop probability.
  * `indexEntities(entities, grid)` & `computeSeparation(entities, idx, grid, sepScale?, outVec?)` — O(N) crowd separation via any injected `CSRGrid`.

---

### Standard Settings One-Call Helpers (`Settings.createStandard` & `Settings.bindStandard` — `v2.1.1`)
* `Settings.createStandard({ storageKey, defaultPreset, presetOverrides, matchFields, worldFields, ... })` builds and mounts the complete 3-zone standard settings UI (6 Setup Presets, Desktop+Tablet Controls & Keybinder, `1×–34×` Arena Size, 10 Lands, Audio/Haptics/Screen Shake) so no game ever misses standard options.
* `Settings.bindStandard(settings, { controls, loop, audio, beautify, lands, view, banner, onWorldChange })` wires all 12 standard subscriptions, keybinder mounting, and `#btn-mute` / `#btn-shake` rim buttons in one call.
* `Vector.drawProceduralMonster(ctx, spec, x, y, ang, time, scale, state?)` renders 5 articulated procedural monster/boss archetypes (`crawler`, `spikyOrb`, `wraith`, `juggernaut`, `bossMech`) themed to any `Lands.monsterTheme`.

---

### 4.21 `mdc-core-3d.js` (`MDCCore.ThreeD`) — Shared Three.js 3D Stage, Procedural Bakers & Instanced FX (`v2.3.4`)

Zero-cross-dependency (`C_e = 0`) Three.js r128 stage, multi-CDN fallback loader, procedural texture/environment bakers, and instanced 3D VFX powering `SWIV 3D` and 3D remasters (module key: `'3d'`).

* **`ThreeD.loadThree(urls?)` → `Promise<THREE>`:** Multi-CDN fallback loader (`cdnjs`, `jsdelivr`, `unpkg` for Three.js `r128`); resolves immediately if `window.THREE` is already present.
* **Procedural Texture & Environment Bakers:**
  * `bakeGlowTex(innerCol?, midCol?, size?)` & `makeGlowSprite(tex, scale, colorHex, opacity)` — additive radial-gradient billboard sprites without expensive post-processing passes.
  * `bakeTerrainDetailTex(repeatX?, repeatY?)`, `bakeCausticTex(repeatX?, repeatY?)`, `bakeCloudTex()`, `bakeSkyDomeTex(palOrTop, midHex?, horHex?)` (accepts either `{ skyTop, skyMid, skyHor }` or 3 hex strings), `bakeEnvMap(renderer, stops?)` — zero-external-asset procedural textures for terrain, water caustics, clouds, sky domes, and PMREM metallic reflections.
  * `setGroupFlash(group, active, flashHex=0xffffff)` — non-destructive hit-flash tint across hierarchical 3D meshes.
* **`ThreeD.createStage(canvasOrSel, opts?)` → `Stage3D`** (also accepts single-object `createStage({ canvas, ... })`): Manages `WebGLRenderer`, `Scene`, `PerspectiveCamera`, 3-point lighting, PMREM `envMap`, DPR capping, WebGL context-loss recovery, `resize(w?, h?, dpr?)`, `projectToScreen(wx, wy, wz, out)`, `screenToWorldXZ(clientX, clientY, outVec, planeY?)`, `render()`, and `destroy()`.
* **`ThreeD.createFX(scene, ringGeo?)`:** Zero-GC pooled (`MAX_POOL = 96`) 3D `spawnShockwave(wx, wy, wz, colHex, maxR, lifeSec)`, `spawnBeam(x1, y1, z1, x2, y2, z2, colHex, lifeSec, jagged?)` (reusable `Float32Array(21)` buffer + `setDrawRange`), `update(dt, px?, pz?, wrapDeltaFn?)`, `clear()`, and `destroy()` (safe against `lifeSec <= 0`).
* **`ThreeD.createParticleField(scene, maxCount=512, radiusOrGeo=0.52)`:** Single-draw-call `THREE.InstancedMesh` particle field accepting either a numeric octahedron radius or a custom `THREE.BufferGeometry` (`set(i, x, y, z, sc, colHex, rx?, ry?)`, `setRGB(...)`, `commit(count)`, `destroy()`).

---

### 4.22 `mdc-core-collision.js` (`MDCCore.Collision`) — Unified 2D & 3D Zero-Allocation Collision Engine (`v2.3.4`)

Zero-dependency (`C_e = 0`), zero-allocation narrowphase & managed SoA collider worlds for both 2D tabletop arenas (`Mythos Flow`) and 3D terrain/obstacle games (`SWIV 3D`) (module key: `'collision'`).

* **Pre-Allocated Contact Scratch Structs:** `Collision.createContact2D()` (`{ hit, nx, ny, depth, t, tag, id, userData }`) and `Collision.createContact3D()` (`{ hit, nx, ny, nz, depth, t, tag, id, userData }`). Remember to pass separate `out` scratch objects if comparing two queries simultaneously.
* **`Collision.D2` (2D Narrowphase & MTV Push-Out):**
  * `aabbOverlap(...)`, `aabbResolve(..., out)`
  * `circleCircle(ax, ay, ar, bx, by, br, out)`, `circleAABB(cx, cy, r, minX, minY, maxX, maxY, out)`
  * `segmentCircle(x1, y1, x2, y2, cx, cy, r, out)`, `segmentAABB(x1, y1, x2, y2, minX, minY, maxX, maxY, out)` (swept slab raycasts)
* **`Collision.D3` (3D Narrowphase & MTV Push-Out):**
  * `aabbOverlap(...)`, `sphereSphere(...)`, `sphereAABB(...)`
  * `cylinderAABB(cx, y0, y1, cz, r, minX, minY, minZ, maxX, maxY, maxZ, out)` — altitude-aware XZ cylinder vs 3D obstacle push-out for ground vehicles, low-flying helicopters, and towers.
  * `segmentAABB(x1, y1, z1, x2, y2, z2, minX, minY, minZ, maxX, maxY, maxZ, out)` — 3D laser/projectile occlusion.
* **Managed SoA Worlds with Bitmask Layer Filtering:**
  * `Collision.createWorld2D(maxBoxes?)` — `addBox(x0, y0, x1, y1, layerMask?, tag?, userData?)`, iterative multi-contact `resolveCircle(pos, r, layerMask?, outContact?)`, `testCircle(...)`, `raycast(...)`, `clear()`.
  * `Collision.createWorld3D(maxBoxes?)` — `addBox(x0, y0, z0, x1, y1, z1, layerMask?, tag?, userData?)`, `addCenteredBox(cx, yBase, cz, halfW, height, halfD, layerMask?, tag?, userData?)`, `resolveCylinderXZ(pos, yMin, yMax, radius, layerMask?, outContact?)`, `testSphere(...)`, `raycast(...)`, `clear()`.

---

## 5. CSS Cascade Layers & Token Contract (`mdc-core.css`)

`mdc-core.css` declares 7 deterministic CSS cascade layers so game-specific `<style>` overrides always win cleanly without `!important`:

```css
@layer reset, tokens, shell, hud, controls, overlays, fx;
```

### Design Tokens (`:root`)
* **Surfaces & Text:** `--mdc-core-bg` (`#05070e`), `--mdc-core-panel`, `--mdc-core-border`, `--mdc-core-text`, `--mdc-core-muted`.
* **Player Seat Colours:** `--mdc-core-p1` (`#00f0ff`), `--mdc-core-p2` (`#ff2e93`), `--mdc-core-p3` (`#39ff14`), `--mdc-core-p4` (`#ffb800`) + matching `*-glow` tokens.
* **Accents & Typography:** `--mdc-core-gold`, `--mdc-core-emerald`, `--mdc-core-violet`, `--mdc-core-crimson`, `--mdc-core-sans`, `--mdc-core-mono`, `--mdc-core-deck-h`.

### Key Shared Components
* **Seated HUDs:** `.mdc-core-seat-hud` paired with `.mdc-hud-p1`..`.mdc-hud-p4` (auto-adapts to 4 corners when `body.mdc-quad-mode` is active).
* **Rim Controls:** `.mdc-core-rim` + `.mdc-core-rim-btn` (supports `.off` dimmed state for `#btn-shake` / `#btn-mute`).
* **Dual Boss HP Bars:** `.mdc-core-boss-bar`, `.mdc-core-boss-lbl`, `.mdc-core-boss-track`, `.mdc-core-boss-fill` (mirrored top/bottom via `#boss-bar-p1` / `#boss-bar-p2`).
* **Overlays & Settings Card:** `.mdc-core-overlay`, `.mdc-core-card` (`width: min(740px, 96vw)`), `.mdc-core-card-head`, `.mdc-core-settings-scroll`, `.mdc-core-card-actions`, `.mdc-core-btn-primary`, `.mdc-core-btn-sec`.
* **FX:** `#crt-overlay.mdc-core-crt` (toggle `.off`).

---

## 6. Migrating Legacy Single-File HTML Games & Game Portfolio

Upgrading a monolithic game in `static/games/` onto MDC Core v2.3.4 requires **zero engine changes** and typically cuts **36%–65% of file size**:

1. **Swap Head Loader:** Replace inline reset/HUD/overlay CSS with `MDC_CORE_BOOT` (`localBase: '../arcade/engine/'`, `version: '2.3.4'`) and `mdc-core-loader.js?v=2.3.4` with GitHub Pages `onerror` fallback.
2. **Replace Manual Boilerplate:**
   - Custom `ResizeObserver` + DPR math → `Viewport.create('#gameCanvas')` (or `ThreeD.createStage(...)` for 3D)
   - Custom `requestAnimationFrame` + shake → `Loop.create({ fixedHz: 60 })` + `loop.setShakeEnabled(...)`
   - Custom Web Audio oscillator boilerplate → `Audio.create()`
   - Custom multi-touch / joystick / keyboard handlers → `Controls.create(...)` + `controls.mountKeyBinder(settings.getSlots('keybinds'))`
   - Custom settings DOM & `localStorage` → `Settings.createStandard(...)` + `Settings.bindStandard(...)`
   - Custom particle/ring/popup/weapon/collision boilerplate → `Particles`, `Weapons`, `Lands`, `Horde`, `Collision`
3. **Preserve Unique Gameplay & Art:** Keep procedural generators, vehicle/beast rigs, weapon tables, and boss mechanics inside the game's `<script>` block, removing only duplicated engine scaffolding.
4. **Update Hugo Launcher Badge:** Add `"badge" "MDC CORE"` to the game's entry in `layouts/partials/games-launcher.html`.

### Active Game & Retro Portfolio (`static/games/`)

| Title | Path | Engine Stack | Genre & Key Features |
|---|---|---|---|
| **Astro Clash** | `static/games/astro_clash.html` | MDC Core 2D | 1–4P space shooter, MK1–MK7 starfighters, 26 powerups, 10 bosses |
| **Mythos Flow 3D** | `static/games/mythos_flow.html` | MDC Core + `ThreeD`/`Collision` | 1–4P sculpted 3D open-world apex beast arena, 8 mythic species, MK-I→MK-V prey evolution, 8 3D realms |
| **Dirt Drift** | `static/games/dirt_drift.html` | MDC Core + `Lands`/`Weapons` | 1–4P combat drift racer, 5 vehicle classes, 10 lands, up to 12 AI rivals |
| **Dragon Duel** | `static/games/dragon_duel.html` | MDC Core + `Lands`/`Weapons` | 1–4P articulated wyrm aerial/arena combat & fireball breath |
| **Fleet Armada** | `static/games/fleet_armada.html` | MDC Core + `Lands`/`Weapons` | 1–4P blind fog-of-war naval artillery, Turn-Based or Fire-at-Will, UFOs & Krakens |
| **Smash TV** | `static/games/smash_tv.html` | MDC Core + `Horde`/`Weapons` | 1–4P twin-stick arena carnage, 10 upgradeable Lv.1–3 weapons, biome bosses |
| **Street Brawl: IK** | `static/games/street_fighter.html` | MDC Core + `ThreeD`/`Controls` | 1–2P 3D articulated fighting arena, side-by-side 2P controls (`noRotateP2`), 4-button fighter pods & gamepads |
| **Tank Clash** | `static/games/tank_clash.html` | MDC Core + `Lands`/`Weapons` | 1–4P armored ricochet & destructible terrain tank warfare |
| **Hyperbump** | `static/games/hyper_bump.html` | MDC Core + `Lands` | 1–4P high-impulse physics bumper arena & hazard knockouts |
| **Labyrinth Clash** | `static/games/labyrinth_clash.html` | MDC Core + `Lands`/`Weapons` | 1–4P 16-bit Gauntlet-style dungeon crawler, classes, spawners & loot |
| **Bomberman** | `static/games/bomberman.html` | MDC Core + `Lands` | 1–4P grid blast duel, chain reactions, powerups & roaming monsters |
| **Crossfire** | `static/games/crossfire.html` | MDC Core + `Lands`/`Weapons` | 1–4P 4-edge quad crossfire defense & projectile deflection |
| **Bamboozle** | `static/games/bamboozle.html` | MDC Core | 1–4P high-speed code-breaking vault duel |
| **Bambuzle (Pod Clash)** | `static/games/bambuzle.html` | MDC Core + `Lands` | 1–4P tabletop pod puzzle/reflex duel |
| **Beanies (Beanris)** | `static/games/beanies.html` | MDC Core | 1–4P falling-bean chain-combo puzzle duel & garbage attacks |
| **Othello Panic** | `static/games/othello_panic.html` | MDC Core + `Lands` | 1–4P real-time / blitz disc-flipping tactical board panic |
| **Chinese Checkers** | `static/games/chinese_checkers.html` | MDC Core + `Lands` | 1–6 corner Star Clash blitz marble-hopping tactics |
| **SWIV 3D (Retro)** | `static/games/retro/swiv.html` | MDC Core + `ThreeD`/`Collision` | Gunship & Jeep 3D vertical-scrolling remaster with procedural terrain & bosses |
| **Zarch (Retro)** | `static/games/retro/zarch.html` | MDC Core + `ThreeD` | Acorn Archimedes Lander/Zarch 3D terrain hover-jet & virus infection remaster |
| **Conqueror (Retro)** | `static/games/retro/conqueror.html` | Standalone Three.js | Archimedes 3D multi-view tactical tank command remaster |
| **Lemmings (Retro)** | `static/games/retro/lemmings.html` | Standalone HD Canvas | Pixel-mask destructible-terrain puzzle recreation (1991 tribute) |

---

## 7. Troubleshooting & Failure Modes

| Symptom | Root Cause | Resolution |
|---|---|---|
| **16 local 404s in DevTools after fallback** | Older loader (< v2.1.1) ignored remote loader origin | Upgrade to `mdc-core-loader.js` v2.1.1 (`skipLocal` auto-detects remote fallback). |
| **Safari / iOS stalls on blank screen** | Re-using an errored `<link>` tag prevents `onload` | Fixed in v2.1.1 (mounts fresh `<link>` + 6 s timeout guard). |
| **`ReferenceError: Cannot access 'loop' before initialization`** | Calling `syncShakeBtn` or `onResize` referencing `const loop` before `Loop.create()` | Declare `const loop = Loop.create(...)` before calling `loop.setShakeEnabled(...)` or referencing `loop` inside eager helpers. |
| **Settings buttons overflow panel border** | CSS Grid `1fr` expands to `min-content` on long labels | Ensure `mdc-core.css` v1.9.3+ is loaded (`min(740px, 96vw)` card + `minmax(0, 1fr)` tracks). |
| **Hugo launcher cards lose gradient (`ZgotmplZ`)** | Go `html/template` blocks `{{ .col }}` inside `style="..."` | Use semantic CSS theme classes (`.theme-sky`, `.theme-crimson`, etc.) as in `games-launcher.html` v2.1.1. |
| **Right-click opens browser menu during play** | Context menu not suppressed on desktop canvas | Handled automatically by `mdc-core-controls.js` v2.1.1 whenever `active && pointerMode !== 'off'`. |
| **Collision misses at high arena scale (`17×`/`34×`)** | `CSRGrid` `cellSize` smaller than `2 * maxEntityRadius` | Call `grid.resize(view.world, arena.gridCellSize)` using `Settings.getArenaMetrics(...)`. |

---

## 8. Verification, Preflight Checklist & Changelog

### Preflight Checklist (Before Shipping Any Game)
- [ ] `localBase` matches file depth (`../arcade/engine/` for `static/games/`, `../../arcade/engine/` for `static/games/retro/`).
- [ ] Zero `ctx.shadowBlur` and zero `innerHTML` calls in game script.
- [ ] `controls.mountKeyBinder(settings.getSlots('keybinds'))` and `Settings.Presets.pointerMode()` wired for desktop/laptop users.
- [ ] `#btn-shake` rim button + `Settings.Presets.screenShake()` wired to `loop.setShakeEnabled()`.
- [ ] Tested on `static/arcade/tests/mdc-core-bench.html` — all **32 unit tests** (including Section 5 regression gates) pass in reverse module load order (`C_e = 0`).

### Release History Summary
* **v2.3.5:** Full P0–P3 Core & Portfolio Hardening (`T01`–`T18`):
  * **3D GPU & Memory Hygiene:** `ThreeD.disposeObject3D(root, sharedSet)` + `isSharedGeo` guard in `createParticleField().destroy()`, pooled VFX & safe GPU disposal across all 5 Three.js games (`street_fighter.html`, `mythos_flow.html`, `retro/swiv.html`, `retro/zarch.html`, `retro/conqueror.html`), true LRU `_glowCache` with canvas backing-store zeroing in `Lands` & `Weapons`, and WebGL context-loss recovery in `conqueror.html`.
  * **Hot-Path Performance:** Zero-allocation scalar slab `Collision.D3.segmentAABB`, optional zero-GC `CSRGrid` broadphase (`cb.grid` / `cb.gridTargets` / `cb.extraTargets`) in `Weapons.Arsenal.update()` (wired in `smash_tv.html`), eliminated `getBoundingClientRect()` on `pointermove` across `Controls` and 7 games, eliminated per-frame Canvas gradients across `Lands` and 7 games, O(1) `M.swapPop` across all hot loops, and `PROP_RENDERERS` frozen dispatch map in `Lands`.
  * **Stability & Contracts:** `JuiceDirector.setIntensity` finite guard + resolved `store.resolve('juice')` & `AbortController` teardown in `Settings.bindStandard()`; `Loop.destroy()`, `UI.createOverlays().destroy()`, `UI.createDualBanner().destroy()`, `DirtyHUD.setProgress(scaleX)` + disconnected-node eviction; `Types` `eps` tolerance + dual-signature `Rect.setFromCenter`/`setFromCentre` + optional `GameEvent` ctor args; `Viewport` RAF resize coalescing, `visualViewport` preference, `followCamera` world-bounds sync & `getColourLUT`; `Audio` `maxVoices` polyphony cap (default `40`) & deterministic `.onended` disconnect; deterministic `mulberry32` `rng` in `Lands` & `Weapons`; `mdc-core.css` `@layer controls` cascade fix; centralized **`👥 2P · NO AI`** button (`Settings.applyTwoPlayerNoAI()` / `isTwoPlayerNoAI()`), fast-tap latching, and delegated `games-launcher.html` error/focus hygiene.
  * **Parity & Regression Gates:** Unified `v2.3.5` across `mdc-core-ns.js`, `mdc-core-loader.js`, `arcade/index.html`, all active games/demos, and **32 unit tests** in `mdc-core-bench.html`.
* **v2.3.4:** Unified version parity (`2.3.4`) across `mdc-core-ns.js`, `mdc-core-loader.js`, `mdc-core.css`, `arcade/index.html`, `mdc-core-bench.html`, and API docs; added evergreen `maxSemver` resolution, incremental `load()`, and stylesheet timeout cleanup (`link.remove()`) to `mdc-core-loader.js`; added `World2D.testCircle()` to `mdc-core-collision.js`; made `ThreeD.createStage`, `bakeSkyDomeTex`, `setGroupFlash`, and `createParticleField` accept both signature styles and guarded `createFX` against `lifeSec <= 0`; expanded `mdc-core-bench.html` to all **21 modules** (**29 unit tests** + 6 benchmarks); synced `retro/zarch.html` onto `MDCCore.ThreeD`.
* **v2.3.1:** Unified all **21 core modules** (`ns`, `types`, `math`, `pool`, `spatial`, `particles`, `events`, `loop`, `viewport`, `audio`, `settings`, `ui`, `vector`, `beautify`, `controls`, `ai`, `collision`, `horde`, `lands`, `weapons`, `3d`) in `mdc-core-loader.js` (`?v=2.3.1`), restored `CustomEvent('mdc-core-ready', { detail: status })`, added **Mythos Flow** (`mythos_flow.html`), fixed `standalone-fallback-template.html` attract/bot input scope bug and `mdc-core-bench.html` scratch-buffer assertion, and updated the full game & retro portfolio documentation.
* **v2.2.0–v2.3.0:** Added `mdc-core-3d.js` (`MDCCore.ThreeD` — Three.js r128 stage, procedural sky/terrain/caustic/glow bakers, instanced 3D particles & shockwaves) and `mdc-core-collision.js` (`MDCCore.Collision` — zero-alloc 2D & 3D narrowphase + bitmask SoA collider worlds), plus `SWIV 3D`, `Zarch`, and full 16-game MDC Core portfolio migration.
* **v2.1.1:** Added `mdc-core-lands.js`, `mdc-core-weapons.js`, `mdc-core-horde.js`, `Settings.createStandard` / `bindStandard`, Desktop Mouse/Trackpad modes (`POINTER_MODES`), interactive 1–4P Keyboard Key Remapper (`mountKeyBinder`), Hugo `games-launcher.html` `ZgotmplZ` & scroll fixes, and 24 unit tests.
* **v1.9.4:** Restored & expanded `astro_clash.html` (26 powerups including `TURBO`, `OVR`, `MAG`, `1UP`, `MK1`–`MK7` hulls) and added the `MDC Core Lab` tab to `games-launcher.html`.
* **v1.9.3:** Added `loop.setShakeEnabled()`, `maxShake` cap, `Settings.Presets.screenShake()`, `#btn-shake` rim toggle, and widened overflow-free `.mdc-core-card` (`min(740px, 96vw)` + `minmax(0, 1fr)`).
* **v1.9.0–v1.9.2:** Standardised 3-zone Settings (6 Setup Presets, Controls & Players, Collapsible Customisations), 10 animated lands, 3-button touch pods, `.mdc-core-boss-bar`, and `static/games/` repo alignment.
* **v1.6.0–v1.8.0:** Added `mdc-core-ai.js` (Reynolds steering, FSM, Utility AI), `1×`–`34×` Galactic arena scaling, `Fat Fingers` mode, and `10-Land Mythos Creatures` showcase.
* **v1.2.0–v1.5.0:** Core `C_e = 0` split (16 modules), `SpineRig`, 2-Bone IK, `BoltPool`, `CSRGrid`, `WeakMap` `DirtyHUD`, and `mdc-core-loader.js`.

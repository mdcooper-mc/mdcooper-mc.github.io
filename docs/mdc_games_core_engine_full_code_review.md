# MDC Games & Core Engine — Full Performance & Consistency Code Review

- **Target Bundle:** `all_games_bundle.md` (52 files · 60,134 lines · 3.12 MB)
- **Scope:** 21 Core Engine Modules ($C_e = 0$), Loader, Shared CSS, API Reference, Verification Bench, Arcade Hub, Hugo Launcher, 4 Engine Demos, and 21 Playable Titles (17 Modern + 4 Retro)
- **Review Baseline:** V8 Engine Mechanics & Memory Governance, Critical Rendering Path & Compositor Invariants, WebGL/Three.js GPU Resource Governance, Web Audio Real-Time DSP, Data-Oriented Design (SoA/Pool), Cyclomatic/Cognitive Complexity Governance, and Neo-Arcade / Tabletop Build Standards

---

## Executive Scorecard & Telemetry Summary

The **MDC Core** engine exhibits unusually strong foundational engineering: strict zero-coupling ($C_e = 0$) across all 21 modules, **zero `ctx.shadowBlur` calls** across all 60,134 lines of code, flat CSR spatial broadphase indexing, SoA typed-array particle pools with 4× unrolled loop fission, WeakMap-keyed dirty HUD tracking, and CSS Cascade Layers.

However, fine-grained static and mechanistic inspection across all 52 files exposes **18 concrete defects and optimisation gaps** spanning GPU VRAM leaks in Three.js titles, hidden hot-loop heap allocations inside "zero-allocation" engine primitives, a broken self-test suite caused by version drift, per-frame gradient allocations, forced synchronous layout thrashing on touch/pointer movement, `NaN` runtime corruption in `Settings.bindStandard`, and legacy standalone divergence.

| Severity | Count | Primary Failure Domains |
| --- | --- | --- |
| **P0 — Critical** | 4 | Un-disposed Three.js GPU VRAM leaks (`street_fighter`, `conqueror`, `swiv`, `mythos_flow`, `zarch`); `mdc-core-bench.html` failing version assertions; `Settings.bindStandard` `'auto'` → `NaN` juice corruption; `street_fighter.html` projectile splice index bug |
| **P1 — High** | 6 | `Collision.D3.segmentAABB` 4-array allocation per raycast; `Controls` D-Pad + 8 games `getBoundingClientRect()` layout thrashing on `pointermove`; per-frame `create*Gradient` in 9 files; $O(N)$ `.splice()` in 8 hot game loops; $O(N \times M)$ projectile collision in `Weapons`; missing `Loop.destroy()` & `Types` API/doc contract drift |
| **P2 — Medium** | 5 | Duplicate off-heap canvas `_glowCache` leaks (`lands`, `weapons`); `DirtyHUD` `idToEl` strong-ref leak + layout-triggering `style.width`; `Viewport.followCamera` stale `world` dims + uncoalesced resize; Web Audio per-cue node GC churn; `conqueror` & `lemmings` `innerHTML` + `delete hudCache[k]` V8 dictionary-mode deopt |
| **P3 — Low / Governance** | 3 | Cross-repo version drift (`1.6.0`–`2.3.5`); pervasive `Math.random()` violating seeded `mulberry32` determinism; God functions (up to 5,426 lines), 4-overlay ID drift, `en-GB`/`en-US` API naming drift, and `games-launcher.html` CSP/ES5 hygiene |

---

## 1. Core Engine Deep-Dive Audit (21 Modules + Loader + CSS + Docs + Bench)

| Module / Asset | Lines | Verified Defect / Bottleneck | Engine / Runtime Impact |
| --- | --- | --- | --- |
| `mdc-core-collision.js` | 463 | **L250 (`D3.segmentAABB`):** allocates `const axes = [[x1, dx, minX, maxX, 0], [y1, ...], [z1, ...]]` (4 JS Arrays per call) | Violates zero-alloc invariant; triggers V8 Cheney semi-space nursery churn during `World3D.raycast()` across up to 1,024 AABBs |
| `mdc-core-settings.js` | 1,133 | **L1109 (`bindStandard`):** passes raw `'auto'` string to `beautify.setIntensity(v)` instead of `store.resolve('juice')`; **L1073, L1090:** `#btn-mute` & `#btn-shake` listeners omitted from returned teardown `unsubs` | Resetting `juice` to `AUTO` sets `JuiceDirector.intensity = 'auto'` → `Math.round(8 * 'auto') === NaN` (disables sparks/shake); hot re-binds stack duplicate click handlers |
| `mdc-core-controls.js` | 1,466 | **L347 (`createDPadWidget`):** calls `pad.getBoundingClientRect()` inside `updateFromClient()` on every `pointermove`; **L402:** reads `btnDef.color` while `SEAT_PALETTE` uses `.colour` | Forces synchronous Blink layout flush on every 60/120 Hz touch move frame (unlike `createStickWidget` L294 which caches rect on `pointerdown`) |
| `mdc-core-lands.js` | 892 | **L809 (`renderWeather` night):** allocates `lightCtx.createRadialGradient(...)` per light source per frame; **L55–65 & L890 (`_glowCache`):** FIFO eviction without `evicted.width = evicted.height = 0`; **L890:** `clearCaches()` leaks off-heap canvas GPU buffers; **L584–840:** 5 `Math.random()` calls | Per-frame Skia gradient object churn + off-heap GPU backing store retention on Safari/Blink |
| `mdc-core-weapons.js` | 872 | **L703–735 (`update`):** brute-force $O(P \times T)$ projectile-vs-target nested loop with no injected `CSRGrid` broadphase; **L41–56 & L869 (`_glowCache`):** duplicate 48-entry FIFO cache with no canvas zeroing on eviction/clear; **L595, L833:** `Math.random()` in fire/arc jitter | Quadratic collision cost under 16× `Horde` waves (up to $320 \times 220 = 70,400$ checks/tick) |
| `mdc-core-viewport.js` | 338 | **L154–164 (`followCamera`):** updates `camera.zoom` & `vp.worldScale` without updating `world.width` / `world.height`; **L97–98 (`_readBounds`):** `Math.max(visualViewport, innerWidth)` ignores shrunk mobile visual viewports; **L249–256:** uncoalesced synchronous `resize()` on `ResizeObserver` + `window.resize` + `visualViewport.resize` | Stale world bounds during chase-zoom; iOS Safari keyboard/bar clipping; repeated canvas reallocation + backdrop re-bakes per drag-resize frame |
| `mdc-core-ui.js` | 182 | **L12–25 (`createDirtyHUD`):** `idToEl = new Map()` strongly retains DOM nodes despite `WeakMap` state cache; **L54, L85 (`setWidth`):** mutates layout-triggering `el.style.width`; **L104 (`createOverlays`):** lacks `.destroy()` | Detached DOM memory retention on dynamic HUD rebuilds; Blink Layout + Paint per HP bar change instead of GPU compositor `scaleX()` |
| `mdc-core-loop.js` | 193 | Missing `.destroy()` alias/method despite `mdc-core-api-reference.md` §3 Invariant #8 & §4.9 documenting `loop.destroy()`; `stepShake()` calls `Math.pow(0.008, dt)` per frame | API contract failure for generic teardown pipelines (`subsystems.forEach(s => s.destroy())`) |
| `mdc-core-types.js` | 160 | **L29 (`Vec2.equals`)** & **L43 (`Dimensions.equals`)**: exact `===` (no `eps = 1e-5` as documented); **L59 (`Rect.setFromCenter`):** takes `(center, size)` vs documented `(cx, cy, w, h)`; **L101 (`GameEvent`):** ignores `(pos, vel, val, col, flags)` constructor args | Contract drift between implementation and `mdc-core-api-reference.md` §4.3 causes silent runtime bugs for new games |
| `mdc-core-audio.js` | 436 | **L230–270:** allocates `OscillatorNode`, `GainNode`, `BiquadFilterNode`, `StereoPannerNode` per cue/tracker tick without `.onended` disconnection or active-voice polyphony cap; **L142, L147:** uses `Math.random()` | Web Audio node graph bloat under rapid fire/50 Hz tracker playback; Safari audio-thread GC stalls |
| `mdc-core-beautify.js` | 1,149 | **L216–395 (`bake`)** & **L460–615 (`renderBackground`):** 11-branch `if/else if` chains (Cognitive Complexity > 30); **L721:** `setIntensity()` lacks `Number.isFinite` guard (accepts `'auto'` → `NaN`) | Violates Open-Closed Principle; hard to extend without editing monolithic render switch |
| `mdc-core-3d.js` | 526 | **L221–222:** uses manual `addEventListener`/`removeEventListener` instead of `AbortController`; **L469 (`createParticleField`):** `destroy()` disposes `mesh.geometry` even when caller passed a **shared** `BufferGeometry` via `radiusOrGeo` | Calling `particleField.destroy()` corrupts any other mesh sharing the passed geometry |
| `mdc-core-ns.js` & `mdc-core-loader.js` | 30 / 269 | `mdc-core-ns.js:9` exports `VERSION = '2.3.4'` while `mdc-core-loader.js:35` exports `DEFAULT_VERSION = '2.3.5'` | Version split breaks strict parity checks |
| `mdc-core.css` | 1,384 | **L224 (`.mdc-core-boss-fill`):** `transition: width 0.08s linear` animates layout property; **L1278–1370:** v2.3.5 fighter pod rules placed inside `@layer fx` instead of `@layer controls`; header says `v2.3.4` | Forces main-thread layout/paint during boss HP drain; breaks layer semantics |
| `mdc-core-bench.html` | 691 | **L61:** asserts `C.VERSION === '2.1.1'`; **L506–507:** asserts `C.VERSION === '2.3.4'` and `MDCCoreLoader.VERSION === '2.3.4'` (actual loader is `'2.3.5'`) | **Test suite self-fails immediately** (2 guaranteed assertion failures) |

---

## 2. Portfolio-Wide Game, Demo & Shell Forensic Matrix (27 HTML Files)

| File | Lines | Core | Boot Ver | `splice` | Per-Frame `Gradient` | `THREE` New Geo/Mat / `dispose` | Layout Reads (`gBCR`) | `Math.rand` / PRNG | `innerHTML` / `delete` | Standard Wiring / Overlays |
| --- | ---: | :---: | :---: | ---: | ---: | :---: | ---: | :---: | :---: | --- |
| `static/games/mythos_flow.html` | 5,999 | Yes | `2.3.4` | **9** | 0 | **281G / 59M / 1D** | 0 | 1 / Yes | 0 / 0 | `bindStandard(controls)` · 5 overlays · 5,426L boot fn |
| `static/games/retro/swiv.html` | 4,977 | Partial | `2.3.4` | **15** | 0 | **196G / 58M / 1D** | **2** | 7 / Yes | 0 / 0 | Missing `createStandard`, `Controls`, `keybinds`, `#btn-shake`, `#crt` |
| `static/games/retro/conqueror.html` | 4,430 | **No** | — | **7** | **1** (L3972) | **71G / 48M / 1D** | **5** | 1 / No | **2 / 1** | Standalone; no `webglcontextlost`; 44 listeners / no AC |
| `static/games/retro/lemmings.html` | 3,531 | **No** | — | 0 | **3** (L2562+) | N/A | **5** | 2 / No | **4 / 1** | Standalone; custom rAF/Audio/HUD; 42 listeners / no AC |
| `static/games/retro/zarch.html` | 3,348 | Yes | `2.3.4` | **2** | 0 | **134G / 70M / 2D** | **1** | **36** / Yes | 0 / 0 | `bindStandard` (no `controls`); custom joystick `gBCR` |
| `static/games/astro_clash.html` | 3,293 | Yes | `2.3.3` | **6** | 0 | N/A | 0 | 0 / Yes | 0 / 0 | Manual wiring (not `bindStandard`); `#gameover-overlay` |
| `static/games/street_fighter.html` | 3,273 | Yes | `2.3.4` | **6** | 0* | **110G / 46M / 4D** | 0 | 9 / Yes | 0 / 0 | **VRAM leak** in VFX spawns (L1032+); **splice bug** L2976 |
| `static/games/labyrinth_clash.html` | 1,761 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | 11 / No | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/crossfire.html` | 1,428 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | **20** / No | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/fleet_armada.html` | 1,304 | Yes | `2.3.3` | **2** | 0 | N/A | 0 | 11 / No | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/bambuzle.html` | 1,301 | Yes | `2.3.3` | **3** | **2** (L1093+) | N/A | **3** | 13 / No | 0 / 0 | No `Controls`; per-pod radial gradients; `#result-overlay` |
| `static/games/hyper_bump.html` | 1,003 | Yes | `2.3.3` | 0 | **1** (L854) | N/A | **2** | **19** / No | 0 / 0 | No `Controls`; `gBCR` on `pointermove` (L972); no `#legend` |
| `static/games/dragon_duel.html` | 909 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | **20** / No | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/smash_tv.html` | 860 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | **21** / No | 0 / 0 | `bindStandard(controls)` · `#gameover-overlay`, no `#legend` |
| `static/games/bomberman.html` | 859 | Yes | `2.3.3` | 0 | 0* | N/A | 0 | 8 / No | 0 / 0 | `bindStandard(controls)` · 2 uncleared `setTimeout`s |
| `static/games/chinese_checkers.html` | 843 | Yes | `2.3.3` | 0 | **1** (L573) | N/A | **1** | 7 / No | 0 / 0 | No `Controls`; per-frame board radial gradient |
| `static/games/bamboozle.html` | 810 | Yes | `2.3.3` | 1 | **1** (L567) | N/A | **1** | 15 / No | 0 / 0 | No `Controls`; per-frame card linear gradient |
| `static/games/tank_clash.html` | 768 | Yes | `2.3.3` | 0 | 0* | N/A | 0 | 9 / No | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/dirt_drift.html` | 760 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | 7 / Yes | 0 / 0 | `bindStandard(controls)` · missing `#legend-overlay` |
| `static/games/beanies.html` | 746 | Yes | `2.3.3` | 0 | 0* | N/A | **3** | 11 / No | 0 / 0 | No `Controls`; 3 `gBCR` reads in pointer handlers |
| `static/games/othello_panic.html` | 720 | Yes | `2.3.3` | 1 | **1** (L532) | N/A | **1** | 11 / No | 0 / 0 | No `Controls`; per-frame board linear gradient |
| `static/arcade/games/*` (4 demos) | 369–1,674 | Yes | `2.3.3` | 0 | 0 | N/A | 0 | 0 / Yes | 0 / 0 | Version `2.3.3`; manual settings (not `createStandard`) |
| `static/arcade/index.html` | 234 | Yes | `2.3.4` | 0 | 0 | N/A | 0 | 0 / No | 0 / 0 | Displays stale `v2.3.1` & fallback `2.1.1`; links `?v=2.3.4` |
| `layouts/partials/games-launcher.html` | 474 | N/A | `2.3.5` | 0 | 0 | N/A | 0 | 0 / No | 0 / 0 | ES5 `var` (7×); inline `onerror=` CSP risk; no modal focus trap |

*\*Gradients in `street_fighter`, `bomberman`, `beanies`, `tank_clash` are baked at boot into offscreen sprites (good pattern).*

---

## 3. Deep-Dive Technical Analysis

### 3.1 V8 Engine Mechanics, Hidden Classes, ICs & Generational GC
1. **Hidden-Class Destruction (`delete` Operator):** `conqueror.html:4131` and `lemmings.html:3283` clear their HUD caches via `for (const k in hudCache) delete hudCache[k];`. In V8, `delete` mutates an object's hidden class (`Map`) into slow `NameDictionary` hash-table mode, permanently disabling monomorphic Inline Caches (ICs) and causing TurboFan speculative bailouts.
2. **Nursery Scavenge Churn Inside "Zero-Allocation" Hot Paths:**
   - `mdc-core-collision.js:250` (`D3.segmentAABB`) allocates four fresh JS Arrays (`axes` plus 3 tuples) on every 3D raycast. Inside `World3D.raycast()` scanning $N$ AABBs per frame, this allocates $4N$ nursery objects per raycast, saturating New Space and triggering Cheney semi-space scavenges inside the $8.33\text{ ms}$ / $16.67\text{ ms}$ frame budget.
   - Across 8 games (`swiv`, `mythos_flow`, `conqueror`, `astro_clash`, `street_fighter`, `bambuzle`, `fleet_armada`, `zarch`), `.splice(i, 1)` is executed inside active entity/projectile loops (49 total occurrences), forcing $O(N)$ element shifts and write-barrier overhead instead of $O(1)$ `MDCCore.Math.swapPop()`.
3. **Deterministic PRNG Violation:** While the Neo-Arcade standard mandates seeded 32-bit `mulberry32` inside simulation loops, 17 games and 4 core modules call `Math.random()` directly (235+ call sites across games, led by `zarch.html` at 36, `smash_tv.html` at 21, `crossfire.html` & `dragon_duel.html` at 20 each).

### 3.2 Critical Rendering Path, Layout Thrashing & Compositor Governance
1. **Forced Synchronous Reflow (`getBoundingClientRect` on `pointermove`):**
   - `mdc-core-controls.js:347` (`createDPadWidget`) queries `pad.getBoundingClientRect()` on every single `pointermove` event while sliding a thumb across the D-pad, whereas `createStickWidget` (`L294`) caches `cx, cy, maxR` once on `pointerdown`.
   - `hyper_bump.html:972` invokes `view.canvas.getBoundingClientRect()` inside `window.addEventListener('pointermove', ...)`. Seven other games (`bambuzle`, `beanies`, `bamboozle`, `chinese_checkers`, `othello_panic`, `swiv`, `conqueror`, `lemmings`) also call `getBoundingClientRect()` inside pointer handlers instead of reading cached `view.offset` via `view.clientToScreen(pt, scratch)`. Interleaving DOM writes (HUD updates, button `.lit`/`.pressed` classes) with geometric reads forces synchronous Blink layout flushes.
2. **Layout-Triggering HUD Animations:** `mdc-core-ui.js:54, 85` (`DirtyHUD.setWidth`) sets `el.style.width = p + '%'` and `mdc-core.css:224` sets `transition: width 0.08s linear` on `.mdc-core-boss-fill`. Mutating `width` triggers Layout + Paint on the main thread; switching to `transform: scaleX(ratio)` with `transform-origin: left center` keeps boss and HP bars 100% on the GPU compositor thread at $O(1)$ main-thread cost.
3. **Uncoalesced Multi-Source Resize Storms:** `mdc-core-viewport.js:249–256` binds `vp.resize(false)` directly to `window.resize`, `visualViewport.resize`, and `ResizeObserver` without `requestAnimationFrame` coalescing. Drag-resizing a desktop browser window fires multiple synchronous canvas buffer reallocations and triggers every subscriber's offscreen terrain/backdrop re-bake per frame.

### 3.3 GPU / WebGL / Three.js VRAM Lifecycle & Draw-Call Budgets
1. **Un-Disposed GPU Geometries & Materials (Catastrophic Long-Session VRAM Leak):**
   - Unlike V8 heap objects, Three.js `BufferGeometry`, `Material`, and `CanvasTexture` instances hold unmanaged WebGL VBOs, shader uniforms, and GPU textures that are **not** reclaimed by `scene.remove(mesh)`.
   - `street_fighter.html:1032–1084` creates 2–3 brand-new `TorusGeometry`/`CylinderGeometry`/`RingGeometry`/`CircleGeometry` and 2–3 `MeshBasicMaterial` objects on **every single slash arc, sky pillar, and ground crater**, removing them at `L1444–1460` without `.dispose()`.
   - `conqueror.html:2354–2853, 3397` creates fresh `MeshBasicMaterial` (and `CircleGeometry` for napalm pools, `BufferGeometry` for tracers) per shell/explosion/pool with only 1 `.dispose()` in 4,430 lines — and has **no `webglcontextlost` recovery handler**.
   - `swiv.html:3139–3189` allocates fresh geometries/materials per spawned barrel, turret, hazard, drone, and pickup (`196` geometries, `58` materials, 1 `.dispose()`), and `mythos_flow.html` (`281` geometries, `59` materials, 1 `.dispose()`) + `zarch.html` (`134` geometries, `70` materials, 2 `.dispose()`) remove dynamic meshes without geometry/material pooling or `InstancedMesh` batching.
2. **Draw-Call Saturation:** Only `swiv.html` uses `THREE.InstancedMesh` (`1` site); `mythos_flow.html`, `zarch.html`, `street_fighter.html`, and `conqueror.html` use **0 `InstancedMesh` calls** for repeated world props, projectiles, pickups, craters, and foliage, exhausting CPU ANGLE validation budgets on mobile GPUs.
3. **Shared Geometry Disposal Hazard in `mdc-core-3d.js:469–498`:** `createParticleField(scene, maxCount, radiusOrGeo)` disposes `mesh.geometry` unconditionally in `destroy()` even when the caller injected a shared `THREE.BufferGeometry` (whereas `createFX` at `L342` properly tracks `ownRingGeo`).

### 3.4 Canvas 2D State Batching, Gradient Baking & Spatial Broadphase
1. **Per-Frame `CanvasGradient` Allocations:** Creating `createLinearGradient` / `createRadialGradient` inside 60/120 Hz render loops allocates native C++ Skia shader objects every frame. Confirmed live hot-loop sites:
   - `mdc-core-lands.js:809` (per light source per frame in Night mode)
   - `bambuzle.html:1093, 1110` (2 radial gradients **per pod** per frame)
   - `bamboozle.html:567` (per player card per frame)
   - `hyper_bump.html:854` (per alive player side per frame)
   - `chinese_checkers.html:573`, `othello_panic.html:532`, `conqueror.html:3972` (static board/scope vignette recreated every frame)
   - `lemmings.html:2562, 2571, 2790` (sky, aurora, and per-trapdoor beams recreated every frame)
2. **Triplicated `_glowCache` with Off-Heap Surface Leaks:** `mdc-core-vector.js` implements a 64-entry true LRU with `evicted.width = 0; evicted.height = 0;`, while `mdc-core-lands.js:53–65` and `mdc-core-weapons.js:41–56` implement 48-entry FIFO maps that neither promote hits nor zero evicted canvas dimensions (leaving off-heap Skia GPU surfaces pinned until GC).
3. **Quadratic Collision in `mdc-core-weapons.js:703–735`:** `createArsenal().update()` iterates every projectile against every live target ($O(P \cdot T)$) without accepting an optional `CSRGrid` broadphase.

### 3.5 Web Audio Graph Lifecycle & Real-Time Hygiene
- `mdc-core-audio.js:230–270` spawns fresh `OscillatorNode`, `GainNode`, `BiquadFilterNode`, and `StereoPannerNode` graphs on every SFX cue and 50 Hz tracker note without attaching `onended` disconnection or enforcing a global active-voice cap. Under dense combat + music playback, Safari/iPadOS audio graph GC lag can cause transient audio dropouts; adding deterministic `onended` disconnects and a voice ceiling eliminates graph buildup.

### 3.6 Structural Complexity, SOLID Governance & Consistency Standards
1. **God-Function / Cognitive Complexity Violations:** Single boot functions exceed 1,600–5,400 lines (`mythos_flow.html`: 5,426 lines; `swiv.html`: 3,939; `astro_clash.html`: 3,047; `zarch.html`: 2,950; `street_fighter.html`: 2,763; `labyrinth_clash.html`: 1,642), and `conqueror.html:update50Hz` is 579 lines. Inside core modules, `mdc-core-beautify.js` (`bake`, `renderBackground`) and `mdc-core-lands.js` (`renderProps`, `renderZones`) rely on 10–11 branch `if/else if` chains rather than open-closed strategy dispatch tables.
2. **Lifecycle & Listener Leaks:** **0 of 21 games** use `AbortController` for their custom `addEventListener` bindings (`conqueror.html`: 44 listeners, `lemmings.html`: 42, `zarch.html`: 35, `bambuzle.html`: 22, `swiv.html`: 20, `fleet_armada.html`: 20).
3. **Broken Self-Tests & Version Fragmentation:** `mdc-core-bench.html` simultaneously asserts `VERSION === '2.1.1'` (L61) and `VERSION === '2.3.4'` (L506–507) while `mdc-core-loader.js` ships `2.3.5`.
4. **Standards Drift Across Titles:** `conqueror.html` and `lemmings.html` remain unmigrated (only 6 `innerHTML` calls in the entire codebase); `swiv.html` lacks `Settings.createStandard`/`Controls`/`keybinds`/`#btn-shake`; 8 games lack `#legend-overlay`; 3 different overlay IDs are used for end-of-match (`#victory-overlay`, `#gameover-overlay`, `#result-overlay`); public core APIs mix UK/US spelling (`getColorLUT` vs `colour`, `setFromCenter` vs `centred`, `btnDef.color` vs `SEAT_PALETTE.colour`, `normalizeStyle` vs `normalise`).

---

## 4. Prioritized Task Backlog — Issues, Root Causes & Code Resolutions

### Task T01 [P0 — Critical]: Fix Three.js GPU VRAM Leaks & Pool Dynamic Meshes in All 3D Games
- **Targets:** `static/games/street_fighter.html` (`L1032–1084`, `L1442–1460`), `static/games/retro/conqueror.html` (`L2354–2853`, `L3268–3491`), `static/games/retro/swiv.html` (`L3139–3189`, `L4146`, `L4189`), `static/games/mythos_flow.html` (`L1510–1513`, `L4763–5020`), `static/games/retro/zarch.html` (`L1298–1358`), `static/arcade/engine/core/mdc-core-3d.js` (`L469–505`).
- **Issue:** Removing transient meshes with `scene.remove(mesh)` without `.geometry.dispose()` / `.material.dispose()` (or reusing pooled unit-scale geometries + shared materials) leaks unmanaged WebGL VBOs and shader resources every combat exchange. In `mdc-core-3d.js`, `createParticleField().destroy()` disposes caller-owned shared geometries.
- **Resolution:**
  1. Pre-allocate unit-radius shared geometries once at boot and pool transient VFX groups (`visible = false` on return) instead of calling `new THREE.*Geometry` / `new THREE.*Material` in spawn functions.
  2. Add a recursive `ThreeD.disposeObject3D(obj, sharedSet)` utility to `mdc-core-3d.js` for level/realm teardowns.
  3. Guard `ownGeo` in `ThreeD.createParticleField` identically to `ownRingGeo` in `createFX`.

```javascript
// 1. static/arcade/engine/core/mdc-core-3d.js — Guard shared geometry ownership & add disposal helper
function createParticleField(scene, maxCount, radiusOrGeo) {
  const THREE = global.THREE;
  const cap = maxCount || 512;
  const isSharedGeo = Boolean(radiusOrGeo && typeof radiusOrGeo === 'object' && radiusOrGeo.isBufferGeometry);
  const geo = isSharedGeo
    ? radiusOrGeo
    : new THREE.OctahedronGeometry((typeof radiusOrGeo === 'number' && radiusOrGeo > 0) ? radiusOrGeo : 0.52, 0);
  // ... existing InstancedMesh setup ...
  return {
    mesh, capacity: cap, /* set, setRGB, commit ... */
    destroy() {
      scene.remove(mesh);
      if (!isSharedGeo && geo && geo.dispose) geo.dispose();
      if (mesh.material && mesh.material.dispose) mesh.material.dispose();
    }
  };
}

function disposeObject3D(root, sharedSet) {
  if (!root) return;
  root.traverse((node) => {
    if (node.geometry && (!sharedSet || !sharedSet.has(node.geometry))) {
      node.geometry.dispose();
    }
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (m && (!sharedSet || !sharedSet.has(m))) m.dispose();
      }
    }
  });
}

// 2. static/games/street_fighter.html — Zero-Allocation Pooled SlashArc VFX (replaces L1032–1048)
const SLASH_UNIT_GEO_OUTER = new THREE.TorusGeometry(1.0, 0.14, 6, 22, Math.PI * 0.95);
const SLASH_UNIT_GEO_INNER = new THREE.TorusGeometry(0.85, 0.07, 6, 18, Math.PI * 0.85);
const _slashPool = [];

function acquireSlashArc() {
  if (_slashPool.length > 0) return _slashPool.pop();
  const g = new THREE.Group();
  const mat1 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false });
  const mat2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false });
  g.add(new THREE.Mesh(SLASH_UNIT_GEO_OUTER, mat1));
  g.add(new THREE.Mesh(SLASH_UNIT_GEO_INNER, mat2));
  Stage3D.scene.add(g);
  return { mesh: g, mat1, mat2, baseRadius: 1, life: 0, maxLife: 0.24, facing: 1 };
}

function releaseSlashArc(sa) {
  sa.mesh.visible = false;
  if (_slashPool.length < 32) _slashPool.push(sa);
  else {
    Stage3D.scene.remove(sa.mesh);
    sa.mat1.dispose();
    sa.mat2.dispose();
  }
}

function spawnSlashArc3D(x, y, facing, radius, colHex, tiltZ, rotY) {
  if (slashArcs.length >= 30) {
    releaseSlashArc(slashArcs[0]);
    MDCCore.Math.swapPop(slashArcs, 0);
  }
  const sa = acquireSlashArc();
  sa.mat1.color.setHex(colHex);
  sa.mat1.opacity = 0.92;
  sa.mat2.opacity = 0.96;
  sa.baseRadius = radius || 1.8;
  sa.life = 0.24;
  sa.maxLife = 0.24;
  sa.facing = facing;
  sa.mesh.position.set(x, y, 0.40);
  sa.mesh.rotation.set(0, rotY || (facing > 0 ? 0 : Math.PI), tiltZ || -0.35);
  sa.mesh.scale.setScalar(sa.baseRadius);
  sa.mesh.visible = true;
  slashArcs.push(sa);
}
```

- **Verification:** Run 5 minutes of continuous attract/combat in Chrome DevTools → `renderer.info.memory.geometries` and `renderer.info.memory.textures` must remain strictly constant ($\Delta = 0$) after initial warm-up.

---

### Task T02 [P0 — Critical]: Fix `Settings.bindStandard` `NaN` Juice Bug & Uncleaned Listeners
- **Target:** `static/arcade/engine/core/mdc-core-settings.js` (`L1038–1116`) & `static/arcade/engine/core/mdc-core-beautify.js` (`L630`).
- **Issue:** `store.subscribe('juice', (v) => beautify.setIntensity(v))` passes `'auto'` raw instead of `store.resolve('juice')`, corrupting `JuiceDirector.intensity` to `'auto'` → `NaN` spark/shake calculations. Additionally, `#btn-mute` (`L1073`) and `#btn-shake` (`L1090`) listeners are never removed when the returned cleanup function runs.
- **Resolution:**

```javascript
// static/arcade/engine/core/mdc-core-settings.js (inside bindStandard)
const bindAc = typeof AbortController !== 'undefined' ? new AbortController() : null;
const btnOpts = bindAc ? { signal: bindAc.signal } : undefined;

if (muteBtn) muteBtn.addEventListener('click', () => store.toggle('audio'), btnOpts);
// ...
if (shakeBtn) shakeBtn.addEventListener('click', () => store.toggle('screenShake'), btnOpts);
// ...
if (beautify) {
  beautify.setCRT(store.get('crt'));
  beautify.setIntensity(store.resolve('juice'));
  unsubs.push(store.subscribe('crt', (on) => beautify.setCRT(on)));
  unsubs.push(store.subscribe('juice', () => beautify.setIntensity(store.resolve('juice'))));
}
return () => {
  if (bindAc) bindAc.abort();
  for (let i = 0; i < unsubs.length; i++) unsubs[i]();
};

// static/arcade/engine/core/mdc-core-beautify.js (JuiceDirector.setIntensity)
setIntensity(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  this.intensity = n < 0 ? 0 : n > 2 ? 2 : n;
}
```

---

### Task T03 [P0 — Critical]: Repair Broken Version Parity & Failing Self-Tests in `mdc-core-bench.html`
- **Targets:** `static/arcade/engine/core/mdc-core-ns.js:9`, `static/arcade/engine/mdc-core-loader.js:35`, `static/arcade/engine/mdc-core.css:2`, `static/arcade/tests/mdc-core-bench.html:60–61, 505–507`, `static/arcade/index.html:13–228`, `static/arcade/docs/mdc-core-api-reference.md`, and all 23 game/demo HTML boot blocks.
- **Issue:** `mdc-core-bench.html` asserts `C.VERSION === '2.1.1'` on line 61 and `C.VERSION === '2.3.4'` + `MDCCoreLoader.VERSION === '2.3.4'` on lines 506–507, while `mdc-core-loader.js` ships `'2.3.5'` and `mdc-core-ns.js` ships `'2.3.4'`. Meanwhile 20 HTML files still request `?v=2.3.3`.
- **Resolution:**
  1. Standardise every version string across the repository to `'2.3.5'` (`mdc-core-ns.js`, `mdc-core-loader.js`, `mdc-core.css`, `arcade/index.html`, `mdc-core-api-reference.md`, all 21 games + 4 demos).
  2. Replace brittle hardcoded version assertions in `mdc-core-bench.html` with a single canonical `MDCCoreLoader.VERSION` parity invariant:

```javascript
// static/arcade/tests/mdc-core-bench.html
test('Reverse-order load via MDCCoreLoader proves C_e = 0 & exact NS/Loader version parity', () => {
  assert(window.MDCCoreLoader && typeof window.MDCCoreLoader.VERSION === 'string', 'Missing loader VERSION');
  assert(C.VERSION === window.MDCCoreLoader.VERSION, `NS (${C.VERSION}) !== Loader (${window.MDCCoreLoader.VERSION})`);
  assert(Object.keys(window.MDCCoreLoader.MODULE_FILES).length === 21, 'Expected 21 core modules');
});
```

---

### Task T04 [P0 — Critical]: Fix Projectile Clash Loop Index Corruption in `street_fighter.html`
- **Target:** `static/games/street_fighter.html:2968–2980`.
- **Issue:** Inside the outer reverse loop (`for (let i = projectiles.length - 1; i >= 0; i--)`), splicing another projectile at index `j` unconditionally runs `i--`. If `j > i`, decrementing `i` skips the projectile at `i - 1` (or causes `i` to go negative before checking `pr`).
- **Resolution:** Only decrement `i` when `j < i`, or mark projectiles `.dead = true` during collision checks and compact in a single $O(1)$ `swapPop` pass after the collision phase:

```javascript
// Safe index adjustment (or deferred dead-flag compaction)
if (o.hitsLeft <= 0) {
  releaseProjectileMesh(o);
  projectiles.splice(j, 1);
  if (j < i) i--;
}
```

---

### Task T05 [P1 — High]: Eliminate Per-Raycast Array Allocations in `Collision.D3.segmentAABB`
- **Target:** `static/arcade/engine/core/mdc-core-collision.js:246–275`.
- **Issue:** `const axes = [[x1, dx, minX, maxX, 0], [y1, dy, minY, maxY, 1], [z1, dz, minZ, maxZ, 2]]` allocates 4 heap arrays on every 3D raycast, defeating the zero-allocation collision architecture.
- **Resolution:** Unroll the 3 axis slab tests into pure stack/register scalars (matching `D2.segmentAABB`):

```javascript
// static/arcade/engine/core/mdc-core-collision.js — Zero-Allocation D3.segmentAABB
segmentAABB(x1, y1, z1, x2, y2, z2, minX, minY, minZ, maxX, maxY, maxZ, out) {
  const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  let tMin = 0, tMax = 1, nx = 0, ny = 0, nz = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) { if (out) out.hit = false; return false; }
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x1) * inv, t2 = (maxX - x1) * inv, s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tMin) { tMin = t1; nx = s; ny = 0; nz = 0; }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) { if (out) out.hit = false; return false; }
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (y1 < minY || y1 > maxY) { if (out) out.hit = false; return false; }
  } else {
    const inv = 1 / dy;
    let t1 = (minY - y1) * inv, t2 = (maxY - y1) * inv, s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tMin) { tMin = t1; nx = 0; ny = s; nz = 0; }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) { if (out) out.hit = false; return false; }
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) { if (out) out.hit = false; return false; }
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z1) * inv, t2 = (maxZ - z1) * inv, s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tMin) { tMin = t1; nx = 0; ny = 0; nz = s; }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) { if (out) out.hit = false; return false; }
  }

  if (out) { out.hit = true; out.t = tMin; out.nx = nx; out.ny = ny; out.nz = nz; out.depth = 0; }
  return true;
}
```

---

### Task T06 [P1 — High]: Eliminate Forced Synchronous Reflow (`getBoundingClientRect`) in Touch/Pointer Move Loops
- **Targets:** `static/arcade/engine/core/mdc-core-controls.js:347` (`createDPadWidget`), `static/games/hyper_bump.html:953, 972`, `static/games/bambuzle.html:1192, 1222, 1232`, `static/games/beanies.html:667, 696, 701`, `static/games/bamboozle.html:716`, `static/games/chinese_checkers.html:706`, `static/games/othello_panic.html:668`, `static/games/retro/swiv.html:2747, 2757`, `static/games/retro/zarch.html:2285`.
- **Issue:** Calling `getBoundingClientRect()` inside `pointermove` immediately after DOM class/transform writes causes forced synchronous layout flushes on every touch frame.
- **Resolution:**
  1. In `mdc-core-controls.js` (`createDPadWidget`), measure and cache `ox, oy` once inside `pointerdown` (identical to `createStickWidget`).
  2. In all MDC Core canvas games (`hyper_bump`, `bambuzle`, `beanies`, `bamboozle`, `chinese_checkers`, `othello_panic`), replace `view.canvas.getBoundingClientRect()` with the pre-cached zero-alloc `view.clientToScreen(ptScratch, ptScratch)` / `view.offset.x` & `view.offset.y`.

```javascript
// 1. static/arcade/engine/core/mdc-core-controls.js — Cache D-Pad geometry on pointerdown
let ptrId = null, ox = 0, oy = 0;

function updateFromClient(cx, cy) {
  let dx = cx - ox, dy = cy - oy;
  if (rot180) { dx = -dx; dy = -dy; }
  // ... exact same octant math, ZERO layout reads during pointermove!
}

pad.addEventListener('pointerdown', (e) => {
  if (ptrId !== null) return;
  e.preventDefault(); e.stopPropagation();
  ptrId = e.pointerId;
  if (pad.setPointerCapture) { try { pad.setPointerCapture(ptrId); } catch (_) {} }
  const r = pad.getBoundingClientRect();
  ox = r.left + r.width * 0.5;
  oy = r.top + r.height * 0.5;
  pad.classList.add('active');
  updateFromClient(e.clientX, e.clientY);
}, lOpts);

// 2. static/games/hyper_bump.html (L972) — Use cached view.offset (Zero reflow)
window.addEventListener('pointermove', (e) => {
  const p = G.ptrs.get(e.pointerId);
  if (!p) return;
  p.x = e.clientX - view.offset.x;
  p.y = e.clientY - view.offset.y;
}, { passive: true });
```

---

### Task T07 [P1 — High]: Eliminate Per-Frame `createLinearGradient` / `createRadialGradient` Allocations (9 Files)
- **Targets:** `static/arcade/engine/core/mdc-core-lands.js:809`, `static/games/bambuzle.html:1093, 1110`, `static/games/bamboozle.html:567`, `static/games/hyper_bump.html:854`, `static/games/chinese_checkers.html:573`, `static/games/othello_panic.html:532`, `static/games/retro/lemmings.html:2562, 2571, 2790`, `static/games/retro/conqueror.html:3972`.
- **Issue:** Constructing `CanvasGradient` instances inside 60/120 Hz render loops allocates native C++ Skia shader objects per frame (and per entity in `mdc-core-lands.js`, `bambuzle.html`, `hyper_bump.html`, `bamboozle.html`, `lemmings.html`).
- **Resolution:** Pre-bake static gradients onto offscreen canvases (or cache them on resize/theme change) and blit via a single `ctx.drawImage()`:

```javascript
// static/arcade/engine/core/mdc-core-lands.js — Pre-baked headlight cone sprite (replaces L809)
let _headlightSprite = null;
function getHeadlightSprite() {
  if (_headlightSprite) return _headlightSprite;
  const cv = document.createElement('canvas');
  cv.width = 192; cv.height = 144;
  const c = cv.getContext('2d');
  c.translate(8, 72);
  const g = c.createRadialGradient(12, 0, 4, 80, 0, 130);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(8, -10); c.lineTo(175, -68); c.lineTo(175, 68); c.lineTo(8, 10);
  c.closePath();
  c.fill();
  _headlightSprite = cv;
  return cv;
}
// Inside renderWeather() night loop:
const cone = getHeadlightSprite();
// ... after lightCtx.translate + lightCtx.rotate:
lightCtx.drawImage(cone, -8, -72);
```

Apply the same caching pattern to `bambuzle.html` (pre-bake 2 pod sprites: normal + flash, plus 1 hub sprite), `bamboozle.html` (cache card gradient keyed by `c.h`), `chinese_checkers.html` & `othello_panic.html` (cache board gradient on `resize()`), `hyper_bump.html` (cache per-side gradient on `Arena.rebuild()`), `lemmings.html` (bake parallax sky + beam sprite on theme/resize), and `conqueror.html` (bake sniper vignette onto a 256×256 offscreen canvas once).

---

### Task T08 [P1 — High]: Replace Hot-Loop `.splice()` with $O(1)$ `Math.swapPop` Across 8 Games
- **Targets:** `swiv.html` (15 sites), `mythos_flow.html` (9), `conqueror.html` (7), `astro_clash.html` (6), `street_fighter.html` (6), `bambuzle.html` (3), `fleet_armada.html` (2), `zarch.html` (2).
- **Issue:** Unordered entity, bullet, asteroid, alien, pickup, and debris arrays use `arr.splice(i, 1)`, paying $O(N)$ element shifts on every removal.
- **Resolution:** In reverse-iterated unordered entity loops, replace `arr.splice(i, 1)` with `M.swapPop(arr, i)` (already provided by `mdc-core-math.js`). Note: when iterating in reverse (`for (let i = arr.length - 1; i >= 0; i--)`), swapping the last element into `i` means the swapped element was already processed on an earlier iteration, so **no re-check of `i` is needed**.

```javascript
// BEFORE (O(N) shift):
if (eaten) { World3D.scene.remove(pr.mesh); preyList.splice(i, 1); continue; }

// AFTER (O(1) swap-pop + pooled hide):
if (eaten) { releasePreyMesh(pr); M.swapPop(preyList, i); continue; }
```

---

### Task T09 [P1 — High]: Add Optional Spatial Broadphase (`CSRGrid`) to `MDCCore.Weapons`
- **Target:** `static/arcade/engine/core/mdc-core-weapons.js:655–735`.
- **Issue:** `createArsenal().update(dt, bounds, targets, cb)` executes an $O(P \times T)$ nested loop across all projectiles and live targets. In `smash_tv.html` or 16× `Horde` mode (220 enemies × 320 projectiles), this produces up to 70,400 distance tests per tick.
- **Resolution:** Preserve $C_e = 0$ via Dependency Injection: accept an optional `cb.grid` (any object implementing `.query(pt, visitor)`) and hoist a zero-allocation visitor callback (matching `mdc-core-horde.js:180–196`):

```javascript
// Inside createArsenal() — hoisted scratch state for zero-GC grid broadphase
let _qProj = null, _qTargets = null, _qCb = null, _qRemoved = false;
function _visitWeaponTarget(tid) {
  const t = _qTargets[tid];
  if (!t || t.dead) return;
  if (_qCb.canHit && !_qCb.canHit(_qProj, t)) return;
  const dx = _qProj.x - t.x, dy = _qProj.y - t.y;
  const rSum = _qProj.r + (t.r || t.radius || 14);
  if (dx * dx + dy * dy > rSum * rSum) return;
  if (_qProj.hitSet) {
    if (_qProj.hitSet.has(t)) return;
    _qProj.hitSet.add(t);
  }
  if (_qProj.splashR > 0) {
    detonateSplash(_qProj, _qTargets, _qCb);
    _qRemoved = true;
    return false; // stop querying
  }
  if (_qCb.onHit) _qCb.onHit(_qProj, t);
  if (!_qProj.pierce) { _qRemoved = true; return false; }
}
// In update(): if (cb.grid) { _qProj = p; _qTargets = targets; _qCb = cb; _qRemoved = false; cb.grid.query(p, _visitWeaponTarget); remove = _qRemoved; }
```

---

### Task T10 [P1 — High]: Reconcile Core Engine API Contracts (`Loop.destroy`, `Types`, `UI`, Docs)
- **Targets:** `mdc-core-loop.js`, `mdc-core-types.js`, `mdc-core-ui.js`, `static/arcade/docs/mdc-core-api-reference.md`.
- **Issues:**
  1. `mdc-core-loop.js` lacks `destroy()` despite documentation in §3 & §4.9.
  2. `mdc-core-types.js`: `Vec2.equals(other, eps)` and `Dimensions.equals(other, eps)` ignore tolerance; `Rect.setFromCenter` only accepts `(center, size)` (not `(cx, cy, w, h)`); `GameEvent` constructor ignores optional args.
  3. `mdc-core-ui.js`: `createOverlays` lacks `destroy()`; `createDualBanner.destroy()` leaves banners visible.
- **Resolution:**

```javascript
// 1. mdc-core-loop.js — add deterministic destroy()
destroy() {
  state.stop();
  state.shakeMag = 0;
  shakeOffset.x = 0;
  shakeOffset.y = 0;
}

// 2. mdc-core-types.js — support documented signatures without breaking existing callers
equals(other, eps = 1e-5) {
  return Math.abs(this.x - other.x) <= eps && Math.abs(this.y - other.y) <= eps;
}
// Rect.setFromCenter: support both (centerObj, sizeObj) AND (cx, cy, w, h)
setFromCenter(a, b, c, d) {
  if (typeof a === 'number') {
    this.x = a - c * 0.5; this.y = b - d * 0.5; this.width = c; this.height = d;
  } else {
    this.x = a.x - b.width * 0.5; this.y = a.y - b.height * 0.5; this.width = b.width; this.height = b.height;
  }
  return this;
}
// GameEvent constructor: accept optional fields cleanly
constructor(type = 0, pos = null, vel = null, val = 1, col = 0, flags = 0) {
  this.type = type | 0;
  this.position = pos ? new Vec2(pos.x, pos.y) : new Vec2(0, 0);
  this.velocity = vel ? new Vec2(vel.x, vel.y) : new Vec2(0, 0);
  this.value = val;
  this.colour = col;
  this.flags = flags;
}
```

---

### Task T11 [P2 — Medium]: Fix `DirtyHUD` Detached DOM Leak & Migrate Progress Bars to Compositor `scaleX`
- **Targets:** `static/arcade/engine/core/mdc-core-ui.js:11–102` and `static/arcade/engine/mdc-core.css:218–228`.
- **Issue:** `idToEl = new Map()` holds strong references to detached DOM nodes; `setWidth()` mutates `el.style.width` and `.mdc-core-boss-fill` animates `width` (forcing Blink Layout + Paint instead of GPU compositor updates).
- **Resolution:**

```javascript
// mdc-core-ui.js — Evict disconnected nodes & add GPU-composited setProgress()
const resolveEl = (idOrEl) => {
  if (!idOrEl) return null;
  if (typeof idOrEl !== 'string') return idOrEl;
  let el = idToEl.get(idOrEl);
  if (el && !el.isConnected) { idToEl.delete(idOrEl); el = null; }
  if (!el) {
    el = document.getElementById(idOrEl);
    if (el) idToEl.set(idOrEl, el);
  }
  return el;
};

// In DirtyHUD API: prefer transform: scaleX(...) for 120 Hz zero-reflow bars
setProgress(idOrEl, ratio01) {
  const el = resolveEl(idOrEl);
  if (!el) return;
  const q = Math.round((ratio01 < 0 ? 0 : ratio01 > 1 ? 1 : ratio01) * 200) / 200; // 0.5% step quantisation
  const st = getState(el);
  if (st.progress === q) return;
  st.progress = q;
  queue.push(4, el, `scaleX(${q})`, null); // op 4 in flush(): el.style.transform = queue[i + 2];
}
```

```css
/* mdc-core.css — GPU Compositor-only boss bar fill (zero reflow) */
.mdc-core-boss-fill {
  height: 100%;
  width: 100%;
  transform-origin: left center;
  background: linear-gradient(90deg, #ff2a55, #f59e0b, #facc15);
  border-radius: 99px;
  transition: transform 0.08s linear;
}
```

---

### Task T12 [P2 — Medium]: Fix `Viewport.followCamera`, iOS `visualViewport` Sizing & rAF-Coalesced Resizes
- **Target:** `static/arcade/engine/core/mdc-core-viewport.js:88–165, 249–260`.
- **Issue:**
  1. `followCamera` mutates `camera.zoom` without recalculating `world.width`/`world.height`.
  2. `_readBounds` uses `Math.max(visualViewport.width, innerWidth)` instead of preferring `visualViewport` when active (causing bottom touch pods to clip beneath iOS Safari toolbars).
  3. Multiple resize observers fire `vp.resize()` synchronously multiple times per frame.
- **Resolution:**

```javascript
// 1. Coalesce burst resize events onto a single animation frame
let _resizePending = false;
const scheduleResize = () => {
  if (_resizePending) return;
  _resizePending = true;
  vp._raf = requestAnimationFrame(() => {
    _resizePending = false;
    vp.resize(false);
  });
};

// 2. Respect shrunk mobile visualViewport in _readBounds()
const vv = window.visualViewport;
outSize.width  = Math.max((vv && vv.width > 0 ? vv.width : window.innerWidth) || 0, 320) | 0;
outSize.height = Math.max((vv && vv.height > 0 ? vv.height : window.innerHeight) || 0, 480) | 0;

// 3. Keep world dimensions synced inside followCamera()
if (Number.isFinite(zoom) && zoom > 0) {
  camera.zoom += (Math.max(0.25, zoom) - camera.zoom) * k;
  vp.worldScale = camera.zoom;
  world.width  = Math.round(view.width  * camera.zoom);
  world.height = Math.round(view.height * camera.zoom);
}
```

---

### Task T13 [P2 — Medium]: Fix Off-Heap Canvas Cache Eviction Leaks in `Lands` & `Weapons`
- **Targets:** `static/arcade/engine/core/mdc-core-lands.js:53–65, 890` and `static/arcade/engine/core/mdc-core-weapons.js:41–56, 869`.
- **Issue:** Both modules duplicate `_glowCache` using FIFO eviction (missing LRU touch promotion) and fail to set `canvas.width = 0; canvas.height = 0` on eviction or `clearCaches()`, retaining off-heap Skia GPU surfaces.
- **Resolution:** Upgrade both caches to true LRU with deterministic GPU surface release (matching `mdc-core-vector.js:79–83`):

```javascript
function getGlow(hex) {
  let cv = _glowCache.get(hex);
  if (cv) {
    _glowCache.delete(hex);
    _glowCache.set(hex, cv); // LRU promotion
    return cv;
  }
  if (_glowCache.size >= 48) {
    const oldestKey = _glowCache.keys().next().value;
    const evicted = _glowCache.get(oldestKey);
    _glowCache.delete(oldestKey);
    if (evicted) { evicted.width = 0; evicted.height = 0; }
  }
  // ... create 48x48 glow canvas ...
}

function clearCaches() {
  _glowCache.forEach((cv) => { cv.width = 0; cv.height = 0; });
  _glowCache.clear();
}
```

---

### Task T14 [P2 — Medium]: Add Deterministic Web Audio Node Teardown & Polyphony Voice Cap
- **Target:** `static/arcade/engine/core/mdc-core-audio.js:212–270`.
- **Issue:** Every cue/tracker note constructs 3–4 Web Audio nodes without `.onended` disconnect or an active-voice ceiling.
- **Resolution:** Track `activeVoices` (cap at e.g. `40` concurrent voices, dropping lowest-priority cues when saturated) and disconnect nodes deterministically on `onended`:

```javascript
let activeVoices = 0;
const MAX_VOICES = o.maxVoices || 40;

// Inside _playToneOnBus / _playNoiseOnBus:
if (activeVoices >= MAX_VOICES) return;
activeVoices++;
const panNode = (api.ctx.createStereoPanner && pan) ? api.ctx.createStereoPanner() : null;
if (panNode) {
  panNode.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), t0);
  g.connect(panNode);
  panNode.connect(bus);
} else {
  g.connect(bus);
}
o.onended = () => {
  activeVoices = Math.max(0, activeVoices - 1);
  try { o.disconnect(); g.disconnect(); if (panNode) panNode.disconnect(); } catch (_) {}
};
```

---

### Task T15 [P2 — Medium]: Eliminate `innerHTML`, `delete` Deopts & Migrate `conqueror.html`, `lemmings.html`, and `swiv.html` onto Full MDC Core Standards
- **Targets:** `static/games/retro/conqueror.html:4131, 4176, 4184`, `static/games/retro/lemmings.html:3283, 3312, 3318, 3342`, `static/games/retro/swiv.html`.
- **Issues:**
  1. `conqueror.html` (2×) and `lemmings.html` (4×) contain the only `innerHTML` mutations in the entire codebase (Invariant #3).
  2. Both run `for (const k in hudCache) delete hudCache[k];`, forcing V8 dictionary-mode deoptimisation.
  3. `conqueror.html` lacks a `webglcontextlost` / `webglcontextrestored` handler.
  4. `swiv.html` loads `MDCCore` but skips `Settings.createStandard`/`bindStandard`, `Controls.create`, `mountKeyBinder`, `#btn-shake`, and `#crt-overlay`.
- **Resolution:**
  1. Replace `innerHTML` card builders with `document.createElement` + `textContent` + `DocumentFragment`.
  2. Replace `hudCache = {}` + `delete` with `MDCCore.UI.createDirtyHUD()` (or `new Map()` with `.clear()`).
  3. Migrate `conqueror.html` onto `MDCCore.ThreeD.createStage` (automatic `webglcontextlost` + DPR cap + lights) and `MDCCore.Loop`/`Audio`/`Settings`.
  4. Wire `Settings.createStandard` + `Settings.bindStandard` + `Controls.create` into `swiv.html` (cutting ~600 lines of duplicated custom input/UI boilerplate).

```javascript
// Replace innerHTML in conqueror.html:4176–4184 (zero XSS, single reflow via DocumentFragment)
const frag = document.createDocumentFragment();
for (let i = 0; i < TANKS.length; i++) {
  const t = TANKS[i];
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'tank-card';
  const nameEl = document.createElement('div');
  nameEl.className = 't-name';
  nameEl.textContent = t.name;
  const subEl = document.createElement('div');
  subEl.className = 't-sub';
  subEl.textContent = `PEN ${t.pen}mm • ARM ${t.front}`;
  card.append(nameEl, subEl);
  frag.appendChild(card);
}
grid.replaceChildren(frag);
```

---

### Task T16 [P3 — Medium/Low]: Enforce Deterministic Seeded PRNG (`mulberry32`) Across Simulation Loops
- **Targets:** 17 games with `Math.random()` (`zarch`: 36, `smash_tv`: 21, `crossfire`: 20, `dragon_duel`: 20, `hyper_bump`: 19, `bamboozle`: 15, `bambuzle`: 13, `beanies`: 11, `fleet_armada`: 11, `labyrinth_clash`: 11, `othello_panic`: 11, `street_fighter`: 9, `tank_clash`: 9, `bomberman`: 8, `dirt_drift`: 7, `swiv`: 7, `chinese_checkers`: 7) plus `mdc-core-lands.js` and `mdc-core-weapons.js`.
- **Issue:** Raw `Math.random()` breaks deterministic replays, reproducible wave/level seeds, and automated soak testing.
- **Resolution:** Instantiate `const rng = MDCCore.Math.mulberry32(seed)` per match/wave and pass `rng` into `Particles.burst(origin, spec, rng)`, `Weapons.createArsenal({ rng })`, and `Horde.create({ rng })`. Reserve `Math.random()` strictly for non-gameplay cosmetic entropy or seed generation.

---

### Task T17 [P3 — Low]: Refactor Monolithic Conditionals, God Functions & Unify Overlays / Keyboard Bindings
- **Targets:** `mdc-core-beautify.js` (`bake`, `renderBackground`), `mdc-core-lands.js` (`renderProps`, `renderZones`), 6 board games (`bamboozle`, `bambuzle`, `beanies`, `chinese_checkers`, `hyper_bump`, `othello_panic`), and 8 games missing `#legend-overlay`.
- **Issues:**
  1. `Beautify` and `Lands` embed 10–11 biome branches inside single functions (high Cognitive Complexity; violates Open-Closed Principle).
  2. End-of-match overlay IDs diverge across `#victory-overlay` (14 games), `#gameover-overlay` (4 games), and `#result-overlay` (`bambuzle`), while 8 games lack `#legend-overlay`.
  3. 0 of 21 games pass an `AbortController` signal to their own event listeners.
  4. Core modules mix UK/US spellings (`getColorLUT` vs `colour`, `btnDef.color` vs `colour`, `normalizeStyle` vs `normalise`).
- **Resolution:**
  1. Convert `Beautify` and `Lands` biome `if/else if` chains into frozen dispatch maps (`const PATTERN_RENDERERS = Object.freeze({ 'ocean-waves': renderOceanWaves, ... })`) so `registerPreset()` / `Lands.define()` can plug in custom renderers cleanly.
  2. Standardise on the 4-Overlay Contract (`#start-overlay`, `#pause-overlay`, `#victory-overlay`, `#legend-overlay`) across all 21 titles.
  3. In `mdc-core-controls.js:402`, accept `const btnCol = btnDef.colour || btnDef.color || colour;` and export non-breaking British English aliases (`Viewport.getColourLUT = getColorLUT`, `Rect.prototype.setFromCentre = Rect.prototype.setFromCenter`).
  4. Add a shared game-level `const gameAc = new AbortController()` in every game's `boot()` and bind all canvas/window listeners with `{ signal: gameAc.signal }`.

---

### Task T18 [P3 — Low]: Harden `layouts/partials/games-launcher.html` & `static/arcade/index.html`
- **Targets:** `layouts/partials/games-launcher.html` (475 lines) and `static/arcade/index.html` (235 lines).
- **Issues:**
  1. `games-launcher.html` uses ES5 `var` (7×), an inline `onerror="..."` handler on line 352 (blocked under strict Content-Security-Policy), and lacks keyboard focus management (focus is not moved into the modal on open or restored to `#gamesLauncherBtn` on close).
  2. `static/arcade/index.html` displays stale `API REFERENCE v2.3.1` (L80), falls back to `'2.1.1'` / `'2.3.1'` (L226–228), and appends `?v=2.3.4` while `games-launcher.html` appends `?v=2.3.5`.
- **Resolution:**

```javascript
// layouts/partials/games-launcher.html — CSP-safe image fallback + focus restoration + const/let
(() => {
  'use strict';
  const btn = document.getElementById('gamesLauncherBtn');
  const backdrop = document.getElementById('gamesModalBackdrop');
  const closeBtn = document.getElementById('gamesModalClose');
  if (!btn || !backdrop || !closeBtn) return;

  // Replace inline onerror="..." attribute with delegated capture error listener
  backdrop.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.classList.contains('game-card-img')) return;
    const fallback = img.nextElementSibling;
    if (fallback && fallback.classList.contains('game-card-art-banner')) {
      img.style.display = 'none';
      fallback.style.display = 'flex';
    }
  }, true);

  const openModal = () => {
    backdrop.classList.add('is-open');
    closeBtn.focus();
  };
  const closeModal = () => {
    backdrop.classList.remove('is-open');
    btn.focus();
  };
  // ... existing click / Escape / tab handlers using const/let ...
})();
```

---

## 5. Automated CI & Bench Fitness Functions (Preventing Regressions)

Extend `static/arcade/tests/mdc-core-bench.html` with these 6 deterministic regression gates:

1. **Version & Module Parity Gate:** Assert `MDCCore.VERSION === MDCCoreLoader.VERSION` and all 21 keys in `MODULE_FILES` register non-null namespaces in reverse load order ($C_e = 0$).
2. **Zero-Allocation Raycast Gate:** Execute 10,000 calls to `Collision.D3.segmentAABB` and assert elapsed time and `World3D.raycast` parity against exact analytical slab hits (verifies T05).
3. **`Settings.bindStandard` Reset-to-AUTO Gate:** Call `store.set('juice', 1.5)` → `store.resetCustomisations()` and assert `Number.isFinite(beautify.juice.intensity)` (prevents T02 `'auto'` → `NaN` regression).
4. **Teardown Contract Gate:** Assert `typeof inst.destroy === 'function'` across `Loop`, `Viewport`, `Audio`, `Settings`, `Controls`, `UI.createDirtyHUD`, `UI.createOverlays`, `UI.createDualBanner`, `Beautify`, `Lands`, `Events`, and `ThreeD.createStage` / `createFX` / `createParticleField` (verifies T10).
5. **Static Pre-Commit Regex Gate (Zero-Dependency CLI):** Fail commits if any file under `static/` introduces `.shadowBlur` (non-comment), `.innerHTML` / `insertAdjacentHTML`, `delete ` on cache objects, `getBoundingClientRect` inside `pointermove`, or mismatched `?v=` query strings.
6. **Three.js VRAM Leak Soak Gate (Headless Playwright):** Run 60 seconds of automated combat in `street_fighter.html`, `swiv.html`, `mythos_flow.html`, `zarch.html`, and `conqueror.html`, asserting `renderer.info.memory.geometries` and `renderer.info.memory.textures` grow by $\le 0$ between $t = 15\text{ s}$ and $t = 60\text{ s}$ (verifies T01).
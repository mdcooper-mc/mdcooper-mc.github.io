# MDC Core — Portable High-Performance Arcade Engine & Games Portfolio (v2.3.5)

Zero-dependency (`C_e = 0`), Hugo-independent static HTML5 2D Canvas & Three.js 3D game engine designed to resolve seamlessly both **locally** (via `hugo server`, Python HTTP server, or standalone `file://`) and **online** at `https://mdcooper-mc.github.io/arcade/`.

## Quick Start
1. Run `hugo server -D` from the repository root (note: `hugo-coder` requires **Dart Sass** on `PATH`, e.g. `winget install Sass.DartSass`) or serve `static/` with any static HTTP server.
2. Open:
   - **Main Site & Games Modal:** `http://localhost:1313/` (click the floating **Games** controller button)
   - **MDC Core Arcade Hub:** `http://localhost:1313/arcade/`
   - **Verification & TFBO Benchmarks (24 Tests):** `http://localhost:1313/arcade/tests/mdc-core-bench.html`
   - **10-Land Mythos Creatures Showcase:** `http://localhost:1313/arcade/games/vector-beautify-demo.html`
   - **API Reference:** `http://localhost:1313/arcade/docs/mdc-core-api-reference.md`
3. Live GitHub Pages endpoints:
   - `https://mdcooper-mc.github.io/arcade/`
   - `https://mdcooper-mc.github.io/arcade/tests/mdc-core-bench.html`
   - `https://mdcooper-mc.github.io/arcade/docs/mdc-core-api-reference.md`

---

## Engine Architecture (All 21 Core Modules + Loader & CSS)

All 21 modules in `static/arcade/engine/core/` attach cleanly to `window.MDCCore` with **zero cross-module load-order coupling (`C_e = 0`)**, verified by reverse-order loading in `mdc-core-bench.html`:

| Key | Script | Namespace | Responsibility |
|---|---|---|---|
| *(loader)* | `mdc-core-loader.js` | `window.MDCCoreLoader` | Local-first + GitHub Pages fallback loader (`?v=2.3.1`) & `mdc-core-ready` event |
| *(styles)* | `mdc-core.css` | `@layer reset..fx` | 7-layer CSS cascade tokens, 1–4P seated HUDs, touch pods, 3-zone settings cards |
| `ns` | `core/mdc-core-ns.js` | `window.MDCCore` | Canonical `PLAYERS[0..3]` tabletop identities, palette & `EventTypes` |
| `types` | `core/mdc-core-types.js` | `MDCCore.Types` | Pre-allocated `Vec2`, `Point`, `Circle`, `Rect`, `GameEvent`, `SparkSpec`, `RingSpec` |
| `math` | `core/mdc-core-math.js` | `MDCCore.Math` | `fastSin`/`fastCos` LUTs, `mulberry32` PRNG, `lerpAngle`, `applyBounds` (`wrap`/`contain`/`bounce`) |
| `pool` | `core/mdc-core-pool.js` | `MDCCore.Pool` | O(1) swap-pop `SparseSet` & pre-warmed object pools |
| `spatial` | `core/mdc-core-spatial.js` | `MDCCore.Spatial` | Zero-alloc Counting-Sort CSR Uniform Spatial Grid (`CSRGrid`) |
| `particles` | `core/mdc-core-particles.js` | `MDCCore.Particles` | SoA `SparkPool`, `RingPool`, `BoltPool`, `TrailRibbon`, and floating combat text |
| `events` | `core/mdc-core-events.js` | `MDCCore.Events` | Synchronous zero-alloc pub/sub event bus |
| `loop` | `core/mdc-core-loop.js` | `MDCCore.Loop` | Fixed-timestep 60 Hz accumulator loop, hit-stop freeze frames & capped screen shake |
| `viewport` | `core/mdc-core-viewport.js` | `MDCCore.Viewport` | HiDPI canvas sizing, decoupled `1×`–`34×` world scaling & `ResizeObserver` |
| `audio` | `core/mdc-core-audio.js` | `MDCCore.Audio` | 48 kHz procedural Web Audio synth, pentatonic/arcade music voices, stereo pan & haptics |
| `settings` | `core/mdc-core-settings.js` | `MDCCore.Settings` | 3-zone Setup Presets (`Basic`..`Ludicrous`), `createStandard` & `bindStandard` |
| `ui` | `core/mdc-core-ui.js` | `MDCCore.UI` | `WeakMap`-backed zero-churn `DirtyHUD`, dual mirrored banners & modal overlays |
| `vector` | `core/mdc-core-vector.js` | `MDCCore.Vector` | Layered neon strokes (zero `shadowBlur`), `SpineRig`, 2-Bone IK & `drawProceduralMonster` |
| `beautify` | `core/mdc-core-beautify.js` | `MDCCore.Beautify` | 10 pre-baked + live-animated worlds, `JuiceDirector` & boundary frames |
| `controls` | `core/mdc-core-controls.js` | `MDCCore.Controls` | 1–4P touch pods (`arcade-deck`, `finger-tow`, `twin-stick`, `tactical-direct`), `Fat Fingers`, desktop mouse/trackpad modes, interactive key remapper & `Turns` |
| `ai` | `core/mdc-core-ai.js` | `MDCCore.AI` | Zero-alloc Reynolds steering, quadratic `leadIntercept`, hysteresis FSM & Utility AI |
| `lands` | `core/mdc-core-lands.js` | `MDCCore.Lands` | Biome surface physics (`walk`/`hover`/`fly`/`swim`), hazards, weather & monster themes |
| `weapons` | `core/mdc-core-weapons.js` | `MDCCore.Weapons` | Composable Lv.1–3 procedural weapon definitions, movers & pooled `Arsenal` |
| `horde` | `core/mdc-core-horde.js` | `MDCCore.Horde` | Multi-door wave director, `1×`–`16×` horde scaling, combo multiplier & crowd separation |
| `3d` | `core/mdc-core-3d.js` | `MDCCore.ThreeD` | Shared Three.js r128 stage, CDN fallback, procedural sky/terrain/caustic/glow bakers, instanced 3D particles & shockwaves |
| `collision` | `core/mdc-core-collision.js` | `MDCCore.Collision` | Unified 2D & 3D zero-alloc narrowphase (`D2`, `D3`) & bitmask SoA collider worlds (`createWorld2D`, `createWorld3D`) |

---

## Games Portfolio (`static/games/`)

### Main Tabletop & Desktop Neo-Arcade Games (17 Titles — All Powered by MDC Core)
- **Astro Clash** (`static/games/astro_clash.html`) — 1–4P Co-op & Duel space shooter with `MK1`–`MK7` evolving starfighters, 26 powerups (`TURBO`, `OVR`, `MAG`, `1UP`, `HYPER` tether), and 10 squad-scaling bosses.
- **Mythos Flow 3D** (`static/games/mythos_flow.html`) — 1–4P sculpted 3D open-world Apex Beast Arena (`MDCCore.ThreeD` + `MDCCore.Collision`) with hills, valleys, lakes, forests, and ancient ruins across 8 toroidal 3D realms; hunt living prey to evolve `MK-I` → `MK-V` mid-battle, flank-bite rivals, and unleash 8 randomised attacks + 8 species-unique world powers (**Solar Panther**, **Plumed Raptor**, **Obsidian Dragon**, **Nine-Tailed Kitsune**, **Azure Long**, **Crowned Phoenix**, **Quetzalcoatl**, **Astral Kraken**).
- **Dirt Drift** (`static/games/dirt_drift.html`) — 1–4P procedural combat racer across 10 animated lands with 5 vehicle classes, `1×`–`34×` circuits, dynamic weather, weapons, and up to 12 AI rivals.
- **Dragon Duel (Wyrm Clash)** (`static/games/dragon_duel.html`) — 1–4P articulated dragon arena duel with custom fireball breath, hunger/frenzy mechanics, and biome hazards.
- **Fleet Armada** (`static/games/fleet_armada.html`) — 1–4P blind fog-of-war naval artillery combat supporting both Turn-Based hot-streak play and real-time Fire-at-Will, plus Alien UFOs & Kraken bosses.
- **Smash TV** (`static/games/smash_tv.html`) — 1–4P twin-stick arena carnage with biome-reactive procedural monsters & bosses, 10 upgradeable Lv.1–3 weapons, and `1×`–`4×` hordes.
- **Street Brawl: IK** (`static/games/street_fighter.html`) — 1–2P 3D articulated fighting arena (`MDCCore.ThreeD` + `MDCCore.Controls`) with side-by-side 2P fighter pods (`noRotateP2`), 4-button arcade deck, and W3C gamepad support.
- **Tank Clash** (`static/games/tank_clash.html`) — 1–4P armored tank warfare with ricochet ballistics, destructible cover, and biome surface physics.
- **Hyperbump** (`static/games/hyper_bump.html`) — 1–4P high-impulse bumper physics arena with ring-out knockouts and hazard zones.
- **Labyrinth Clash** (`static/games/labyrinth_clash.html`) — 1–4P 16-bit Gauntlet-inspired dungeon crawler with hero classes, monster spawners, keys, and treasure.
- **Bomberman (Bomber Clash)** (`static/games/bomberman.html`) — 1–4P grid blast duel with chain-detonating bombs, blast-radius/speed pickups, and roaming monsters.
- **Crossfire** (`static/games/crossfire.html`) — 1–4P four-edge quad crossfire arena with directional shields and projectile deflection.
- **Bamboozle** (`static/games/bamboozle.html`) — 1–4P high-speed cyber-vault code-breaking mastermind duel.
- **Bambuzle (Pod Clash)** (`static/games/bambuzle.html`) — 1–4P fast-reflex tabletop pod puzzle clash.
- **Beanies (Beanris)** (`static/games/beanies.html`) — 1–4P falling-bean chain-combo puzzle duel with garbage-drop counterattacks.
- **Othello Panic** (`static/games/othello_panic.html`) — 1–4P blitz disc-flipping tactical board panic.
- **Chinese Checkers (Star Clash)** (`static/games/chinese_checkers.html`) — Multi-corner blitz marble-hopping tactical board game.

### Retro 3D & HD Remasters (`static/games/retro/`)
- **SWIV 3D** (`static/games/retro/swiv.html`) — Gunship & Jeep 3D vertical-scrolling remaster (`v2.4.2`) powered by `MDCCore.ThreeD` & `MDCCore.Collision`.
- **Zarch** (`static/games/retro/zarch.html`) — Acorn Archimedes Lander/Zarch 3D procedural terrain hover-jet & virus defence remaster on `MDC Core` + Three.js.
- **Conqueror** (`static/games/retro/conqueror.html`) — Acorn Archimedes 3D multi-view tactical tank command remaster.
- **Lemmings** (`static/games/retro/lemmings.html`) — 1991 pixel-mask destructible-terrain HD puzzle tribute.

### MDC Core Lab (`static/arcade/`)
- **MDC Arcade Hub** (`static/arcade/index.html`) — Portable engine launcher & live `LOCAL`/`REMOTE` telemetry.
- **10-Land Mythos Creatures** (`static/arcade/games/vector-beautify-demo.html`) — 10 biome-native articulated creatures including the 28-segment Smaug Wyrm.
- **AI Tactics Arena** (`static/arcade/games/ai-arena-demo.html`) — Reynolds steering, quadratic lead-aim, FSM brains & live AI debug vectors.
- **1–4P Controls Arena** (`static/arcade/games/standalone-fallback-template.html`) — Copy-anywhere starter shell demonstrating all 4 control schemes & `1×`–`34×` scaling.
- **Tactical Blast Sandbox** (`static/arcade/games/starter-demo.html`) — Turn-based vs free-fire `CSRGrid` sandbox.
- **Engine Tests & TFBO Bench** (`static/arcade/tests/mdc-core-bench.html`) — 24 automated unit & invariant tests in reverse module load order + hot-loop microbenchmarks.

---

## Release Highlights

### What's New in v2.3.5
- **Centralized `👥 2P · NO AI` Quick Mode (`mdc-core-settings.js` + `mdc-core.css`):** One-click `applyTwoPlayerNoAI()` button automatically mounted in `CONTROLS & PLAYERS` for every 2P+ game (sets 2 human players and 0 AI bots in Start or Pause).
- **2P & Button Reliability Overhaul (`mdc-core-controls.js`, `mdc-core-settings.js`, `mdc-core.css`):** Added zero-GC fast-tap latching, `lostpointercapture` cleanup, full-player `anyVirtualActive` mouse-suppression (fixing Twin-Stick right-stick & 2P pod clicks), `.mdc-seat-bl`/`.mdc-seat-br` side-by-side 2P fighter pods, resolved-value `bindStandard()` syncing, and live mid-match 1P↔2P / No-AI roster syncing across `street_fighter.html`, `tank_clash.html`, `smash_tv.html`, `mythos_flow.html`, and `static/arcade/games/*`.
- **Core Hot-Path Performance (`v2.3.3`):** 39.8× faster `Lands.sampleSurface`, 4.37× faster zero-pool-churn `Weapons.Arsenal`, pooled zero-WebGL-churn `ThreeD.createFX`, zero-closure `Horde.computeSeparation`, and parallel `async` `mdc-core-loader.js`.

### What's New in v2.3.1
- **Complete 21-Module `mdc-core-loader.js` (`?v=2.3.1`):** Registered all 21 modular core scripts (`collision`, `horde`, `lands`, `weapons`, `3d`, plus the original 16 modules), restored `CustomEvent('mdc-core-ready', { detail: status })`, and bumped loader cache-busters across all 25 active HTML entrypoints so new browser tabs never serve stale cached loaders.
- **New Game — `Mythos Flow // Apex Arena` (`static/games/mythos_flow.html`):** 8 articulated mythic beasts, 8 toroidal realms with signature hazards (Torii portals, lightning pylons, magma plumes, abyssal vortexes), `MK-I` → `MK-V` ecological prey evolution, and 48 kHz procedural pentatonic Web Audio.
- **MDC Core Lab Fixes:** Resolved `ReferenceError: inp is not defined` during attract/bot frames in `standalone-fallback-template.html` and isolated zero-alloc `sampleSurface` scratch outputs in `mdc-core-bench.html` (all 24 unit tests passing).
- **Documentation & Hub Sync:** Documented `MDCCore.ThreeD` (`mdc-core-3d.js`) and `MDCCore.Collision` (`mdc-core-collision.js`) in `mdc-core-api-reference.md`, expanded `static/arcade/index.html`, and updated `layouts/partials/games-launcher.html`.

### What's New in v2.1.1 – v2.3.0
- **3D & Unified Collision Modules:** Added `mdc-core-3d.js` (`MDCCore.ThreeD`) for Three.js r128 stages, procedural texture/sky bakers, and instanced 3D particles/shockwaves, plus `mdc-core-collision.js` (`MDCCore.Collision`) for zero-allocation 2D/3D narrowphase and bitmask SoA collider worlds.
- **Composable Gameplay Engines (`Lands`, `Weapons`, `Horde`) & One-Call Standard Settings:** Added `mdc-core-lands.js`, `mdc-core-weapons.js`, `mdc-core-horde.js`, and `Settings.createStandard` / `Settings.bindStandard`, enabling full migration of the 16-game 2D portfolio plus `SWIV 3D` and `Zarch` onto MDC Core (24 unit tests in `mdc-core-bench.html`).
- **Desktop Mouse/Trackpad Modes & Interactive 1–4P Key Remapper:** Added `POINTER_MODES` (`AUTO`, `MOUSE AIM`, `TRACKPAD GLIDE`, `DRAG STEER`, `KEYS ONLY`) and `controls.mountKeyBinder()`.

### Earlier Milestones (v1.2.0 – v1.9.5)
- **v1.9.3–v1.9.5:** Screen-shake toggle (`#btn-shake`), `MK1`–`MK7` Astro Clash hull evolutions & 26 powerups, Hugo `MDC Core Lab` launcher tab, and overflow-free `min(740px, 96vw)` settings cards.
- **v1.6.0–v1.9.2:** `MDCCore.AI` (Reynolds steering, FSM, Utility AI), 10 animated lands, 3-zone Setup Presets (`Basic`..`Ludicrous`), `1×`–`34×` Galactic arena scaling, and `Fat Fingers` (`2×` spacing) ergonomics.
- **v1.2.0–v1.5.0:** Zero-dependency `C_e = 0` module architecture, `SpineRig` & 2-Bone IK vector renderer, `CSRGrid`, `BoltPool`, and `WeakMap` `DirtyHUD`.

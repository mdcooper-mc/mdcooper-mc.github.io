# MDC Core — Portable High-Performance Arcade Engine (v1.9.5)

Zero-dependency, Hugo-independent static game engine core designed to resolve seamlessly both **locally** (via Hugo server, Python HTTP server, or standalone file) and **online** at `https://mdcooper-mc.github.io/arcade/`.

## Quick Start
1. Unzip into your Hugo repository root (`static/arcade/` publishes straight to `https://mdcooper-mc.github.io/arcade/`).
2. Run `hugo server -D` (or `python3 -m http.server 8000` inside `static/arcade/`) and open:
   - Hub: `http://localhost:1313/arcade/`
   - Tests & Benchmarks: `http://localhost:1313/arcade/tests/mdc-core-bench.html`
   - Vector & Beautify Showcase: `http://localhost:1313/arcade/games/vector-beautify-demo.html`
3. After pushing to GitHub Pages, verify live at:
   - `https://mdcooper-mc.github.io/arcade/`
   - `https://mdcooper-mc.github.io/arcade/tests/mdc-core-bench.html`
   - `https://mdcooper-mc.github.io/arcade/docs/mdc-core-api-reference.md`

## Included Documentation
- `docs/mdc-core-api-reference.md` (and published copy at `static/arcade/docs/mdc-core-api-reference.md`) — Full Agent & LLM API reference covering all 14 core modules, `mdc-core-loader.js`, `mdc-core.css`, and performance invariants.

## What's New in v1.9.5
- **Local-First + GitHub Pages Fallback Loader (`static/arcade/engine/mdc-core-loader.js`):** Automatically tries `../engine/` locally and falls back to `https://mdcooper-mc.github.io/arcade/engine/` if a standalone game file is opened outside the repository.
- **Portable Arcade Launcher Hub (`static/arcade/index.html`):** Links all demos, template, test suite, and API docs with live engine resolution status (`LOCAL` vs `REMOTE`).
- **Copy-Anywhere Starter Template (`static/arcade/games/standalone-fallback-template.html`):** Ready-to-clone game shell using `MDCCoreLoader`.
- **Published API Reference:** Included in both `docs/` and `static/arcade/docs/` so other agents or developers can reference it locally or online.

## Patch Notes — v1.9.5
- **Fixed `Viewport.create()` TDZ ReferenceError:** Initial synchronous sizing inside `Viewport.create()` now populates `vp.view`/`vp.world` immediately without invoking `onResize` before `create()` returns, and adds `vp.onResize(fn)` for clean post-init subscription. Updated `vector-beautify-demo.html`, `starter-demo.html`, and `standalone-fallback-template.html`.
- **Fixed Cached-Script Boot Race in `mdc-core-loader.js`:** `finalizeReady()` now waits for `DOMContentLoaded` when `document.readyState === 'loading'` so inline body scripts never miss `mdc-core-ready`.
- **Added Regression Test:** `static/arcade/tests/mdc-core-bench.html` now includes a dedicated TDZ & `vp.onResize()` regression test (9 unit tests total).

## What's New in v1.9.5
- **New `static/arcade/engine/core/mdc-core-controls.js` (`MDCCore.Controls`):** Centralised 1–4P tabletop controller engine supporting 4 hot-swappable strategies (`arcade-deck`, `finger-tow`, `twin-stick`, `tactical-direct`), 180° rotated top-seat knob inversion, optional Touch UI (`ON` / `AUTO` / `OFF`), fat-finger spacing (`COMPACT` / `WIDE` / `X-WIDE`), collision-free 1–4P keyboard + Gamepad parity, and `Controls.createTurns()` for turn-based vs. simultaneous play.
- **Full 1–4P Interactive Examples:** All three example games (`standalone-fallback-template.html`, `vector-beautify-demo.html`, and `starter-demo.html`) now actively spawn 1–4 colour-coded players, render their tabletop HUDs & control pods, and let you switch player count and control schemes live from Start and Pause menus.
- **Expanded Verification Suite:** `mdc-core-bench.html` now runs **11 unit tests** (including 1–4P pod creation, `mdc-quad-mode`, strategy hot-swapping, and `Turns` streak/gating invariants).

## What's New in v1.9.5
- **First-Class `FAT FINGERS` Ergonomics Mode:** Added `Settings.Presets.fatFingers()` in `mdc-core-settings.js`, `controls.setFatFingers(bool)` in `mdc-core-controls.js`, and dedicated `.mdc-fat-fingers` CSS rules in `mdc-core.css` that more than double separation between sticks and action buttons (`gap: 64px` / `34px` button cluster gap + diagonal thumb-arc lift on secondary buttons + bigger `62px` buttons / `106px` sticks + elevated twin-stick auxiliary buttons + `44px` rim buttons). Enabled live across all 3 interactive examples.
- **Ultra-Elaborate Mythos Creature Performance Showcase (`vector-beautify-demo.html`):** Upgraded to 4 richly articulated mythic species (**Obsidian Dragon** with multi-ribbed polygonal wings, 4 IK claws, spear tail & orbiting pearl; **9-Tailed Astral Kitsune** with 90-node physics tails & 5 spirit orbs; **Crowned Solar Phoenix** with 36 batched curved feathers, 7 ocelli plumes & 12-ray sun halo; **Astral Kraken** with 96-node undulating tentacles & suction-cup dots), plus an **AI Swarm Stress Test** up to **12 simultaneous creatures (~1,000+ animated bones)** with zero `shadowBlur`, zero `hexToRgba`, and live FPS/ms/Bones telemetry.

## What's New in v1.9.5
- **New `static/arcade/engine/core/mdc-core-ai.js` (`MDCCore.AI`) & Dedicated AI Example (`static/arcade/games/ai-arena-demo.html`):** Zero-allocation Reynolds steering (`seek`, `flee`, `arrive`, `pursue`, `evade`, `orbit`, `wander`, `avoidBounds`, `accumulateSeparation`), exact quadratic `leadIntercept`, hysteresis-protected `createFSM`, `createUtilityBrain`, and 3 difficulty tiers (`ROOKIE`, `VETERAN`, `APEX`). The new AI Arena lets you spectate `0P` AI-vs-AI battles or jump in (`1P`/`2P`) with a live visual AI Thinking Overlay (FSM state labels, velocity vectors & lead-aim reticles).
- **Doubled Lands to 10 Distinct Animated Worlds (`mdc-core-beautify.js`):** Expanded from 5 presets to **10 signature lands** (`Beautify.LAND_LIST`), each with pre-baked terrain AND live animated representative features: **Ocean** (rolling wave crests & sea-foam), **Volcano** (flowing molten lava rivers, bubbling vents & rising embers), **Forest** (swaying sunbeams, falling leaves & fireflies), **Glacier** (Aurora Borealis ribbons & driving snow), **Desert** (sand streaks, heat haze & dust devils), **Storm** (wind-slashed rain & procedural forked lightning), **Space** (parallax nebula stars & shooting meteors), **Sanctum** (harmonic ripples & spirit petals), **Cyber** (scrolling synthwave horizon), and **Swamp** (rising & popping toxic gas bubbles). All 10 lands are live-selectable in `ai-arena-demo.html`, `vector-beautify-demo.html`, and `standalone-fallback-template.html`.
- **Expanded Verification Suite (`mdc-core-bench.html`):** Now loads all **16 core modules in reverse order**, runs **13 unit tests** (including AI steering, lead-intercept accuracy, FSM/Utility hysteresis, and baking/rendering all 10 lands), plus an AI microbenchmark.

## What's New in v1.9.5
- **Standardised 3-Zone Settings Page (`mdc-core-settings.js` + `mdc-core.css`):**
  1. **Setup Presets (Top, 3×2 Tile Grid + Live Summary Chips):** `BASIC` (0 bots), `ADVANCED` (4 bots), `HULK` (6 bots), `TITAN` (8 bots), `UNIVERSE` (10 bots), and `LUDICROUS` (12 bots).
  2. **Controls & Players (Always Visible, Outside Customisations):** Players, Control Scheme, Touch Pods (`AUTO` default), Pod Spacing (`AUTO` default), and Fat Fingers (`2×` gap) remain independently editable and are never overwritten when switching Setup Presets.
  3. **Collapsible Grouped Customisations (Collapsed by Default):** Logically grouped into **Match & AI**, **World & Visuals** (4-column Land grid), and **Audio & Feedback**, with an override counter badge (`ALL AUTO` / `N CUSTOM`) and a one-tap `Reset Customisations to AUTO` button.
- **Consistent 0–12 Bots & `AUTO` Defaults Across Every Example:** All 4 games (`ai-arena-demo.html`, `vector-beautify-demo.html`, `standalone-fallback-template.html`, `starter-demo.html`) now scale cleanly up to **12 bots**, default customisations to `AUTO`, and use the pinned header/scroll/actions overlay card so the Launch/Resume button never scrolls off-screen.
- **14 Unit Tests (`mdc-core-bench.html`):** Added regression test verifying all 6 Setup Presets, `AUTO` resolution, override badge tracking, Controls isolation, and collapsed-by-default Customisations.

## Patch Notes — v1.9.5
- **Fixed Settings Scroll & Accordion Clipping (`mdc-core.css` + `mdc-core-settings.js`):** Switched `.mdc-core-settings-scroll` from flex-column to block flow (preventing flex children from shrinking instead of scrolling), removed `overflow: hidden` from `.mdc-core-accordion`, enabled `touch-action: pan-y` on all nested settings controls for smooth iOS/Android touch scrolling, added a visible slim scrollbar, and auto-scrolled the `CUSTOMISATIONS` drawer cleanly into view when expanded.

## What's New in v1.9.5
- **Two New Colossal Arena Sizes (`OMEGA 17×` & `GALACTIC 34×`):** Extended the canonical arena scale ladder in `mdc-core-settings.js` by doubling `LUDICROUS` (`8.5×`) twice: `LARGE (1×)` → `MASSIVE (1.75×)` → `TITAN (2.75×)` → `RIDICULOUS (4.25×)` → `LUDICROUS (8.5×)` → **`OMEGA (17×)`** → **`GALACTIC (34×)`** (289× and 1,156× the playable area of `1×`).
- **Live Decoupled World Scaling Across All 4 Examples:** Added `Settings.getArenaMetrics(key, baseCellSize)` (`entityScale`, `speedScale`, proportional `CSRGrid` `gridCellSize`, and `showLocator >= 2.2×`), scaled `Controls.renderOverlay()` and `JuiceDirector` FX cleanly with `worldScale`, and wired `ARENA SIZE (1× TO 34×)` + crisp screen-space player locator halos across `ai-arena-demo.html`, `vector-beautify-demo.html`, `standalone-fallback-template.html`, and `starter-demo.html`.
- **15 Unit Tests (`mdc-core-bench.html`):** Added regression test verifying the exact 2×/4× doubling invariants (`8.5× → 17× → 34×`), `getArenaMetrics()`, and preset resolution.

## What's New in v1.9.5
- **10 Distinct Area-Native Mythos Creatures + Full-Fledged Smaug Wyrm (`vector-beautify-demo.html`):** Every one of the 10 animated lands now has its own unique native guardian (automatically paired when `P1 CREATURE` is `AUTO`):
  - **VOLCANO → Smaug Wyrm:** 28-segment sinuous armored spine, 3-row overlapping metallic diamond scales with molten ember seams, massive 5-fingered bat wings (2-bone IK + thumb claw + veined membranes), 4 clawed IK legs, jagged dorsal spines, barbed spade tail, ringed horns, snapping fanged jaws, and roaring fire-breath cone.
  - **OCEAN → Abyssal Kraken** (96-node suction-cup tentacles), **FOREST → Sylvan Stagwyrm** (branching crystal antlers & vine tails), **GLACIER → Frost Leviathan** (faceted diamond ice-prism wings), **DESERT → Dune Scorpion** (6 IK arachnid legs, 2 IK snapping pincers & glowing venom stinger), **STORM → Storm Phoenix** (36 curved feathers & wingtip lightning arcs), **SPACE → Cosmic Voidray** (translucent manta bell, 3 ringed planets & constellation filaments), **SANCTUM → 9-Tailed Kitsune** (90-node flame tails & 5 spirit beads), **CYBER → Mecha Mantis** (wireframe exo-chassis, twin IK holographic scythes & 6 mech legs), **SWAMP → Venom Hydra** (3 independently weaving articulated serpent necks & snapping heads).
- **Area Edge Wrapping Setting (`edgeWrap`: `AUTO / WRAP AROUND / CONTAIN WALLS`):** Added `Math.applyBounds(pt, vel, bounds, mode, radius, restitution)` (`'wrap'`, `'contain'`, `'bounce'`), `Settings.Presets.edgeWrap()`, and `Beautify.renderBoundary()` (solid glowing containment rim + corner brackets in `CONTAIN` mode vs subtle dashed portal frame in `WRAP` mode) wired cleanly across all 4 example games.
- **16 Unit Tests (`mdc-core-bench.html`):** Added regression test covering `Math.applyBounds` (`wrap`/`contain`/`bounce`) and `Settings.Presets.edgeWrap()` resolution.

## What's New in v1.9.5 — Astro Clash // Overdrive Migration
- **Migrated `static/arcade/games/astro-clash.html` onto MDC Core:** Full zero-`shadowBlur`, zero-`hexToRgba` upgrade featuring:
  - **Improved Ship Shapes & Flight Dynamics (`MK1`–`MK5`):** Real-time 3D turn-banking roll foreshortening, variable-geometry sweeping wings (`MK3 Valkyrie` / `MK5 Dreadnought`), dual wrap-safe wingtip contrail ribbons, recoil impulses, muzzle flashes, and multi-plume vector afterburners.
  - **6 Brand-New Weapons (+ Classic Arsenal & 7 Missile Mods):** **Plasma Mortar** (`PLASMA`), **Flak Shredder** (`FLAK` — intercepts enemy bullets), **Boomerang Glaive** (`GLAIVE`), **Split-Prism Lance** (`PRISM`), **Proximity Gravity Mines** (`MINE`), and **Co-op Hyper Resonance Link** (`HYPER` — slicing energy tether between allied ships).
  - **10 Distinct Boss Classes + Shared Squad Power Scaling:** Added **Aegis Bastion** (4 rotating physical shield plates), **Prism Archon** (telegraphed sweeping death lasers), **Chrono Serpent** (14-segment `SpineRig` boss), and **Apex Overlord** (3-phase citadel flagship). Boss HP, adaptive armor DR (bypassed by `DRILL`/`OMEGA`/`PRISM`), Phase-2 enrage, and Point-Defense anti-missile pulses scale dynamically to the team's combined hulls, orbs, and weapons (`THREAT I–V`).
- **3-Button Touch Support in `mdc-core-controls.js`:** Upgraded `FINGER_TOW` and `TWIN_STICK` pods to mount full action-button clusters (`FIRE`, `MSL`, `BST`) alongside reusable `.mdc-core-boss-bar` HUD styles in `mdc-core.css`.

## Patch Notes — v1.9.5 (Repository Layout Alignment)
- **Aligned `astro_clash.html` with `static/games/`:** Renamed and moved to `static/games/astro_clash.html` (matching existing `astro_clash.html_f77c3591.jpg` thumbnail and live `/games/astro_clash.html` URL) with `localBase: '../arcade/engine/'` and remote fallback `https://mdcooper-mc.github.io/arcade/engine/`.
- **Updated Hub & Docs:** `static/arcade/index.html` now links directly to `../games/astro_clash.html`, and `mdc-core-api-reference.md` documents the exact `localBase` paths for `static/games/` (`../arcade/engine/`) and `static/games/retro/` (`../../arcade/engine/`).

## Patch Notes — v1.9.5
- **Screen Shake Toggle & Calibrated Intensity (`mdc-core-loop.js`, `mdc-core-settings.js`, `mdc-core-beautify.js`):** Added `loop.setShakeEnabled(bool)`, a `maxShake` cap (`9px` default) with snappier decay, calibrated `JuiceDirector` explosion shake multipliers, `Settings.Presets.screenShake()`, and a one-tap **`〰` Screen Shake rim button** (synced bidirectionally with Settings & persisted) across all 5 games.
- **Wider, Overflow-Free Settings Panels (`mdc-core.css`):** Expanded `.mdc-core-card` from `540px` to `min(740px, 96vw)` and fixed CSS Grid track overflow (`minmax(0, 1fr)` + `min-width: 0` + responsive breakpoints + `auto-fit` toggle rows) so every preset tile, segmented button, and label fits cleanly inside its panel on every viewport width.
- **17 Unit Tests (`mdc-core-bench.html`):** Added regression test for `loop.setShakeEnabled()`, `maxShake` clamping, and `Settings.Presets.screenShake()`.

## Patch Notes — v1.9.5 (Astro Clash Full Arsenal Restoration & Hugo Games Launcher)
- **Restored & Expanded Astro Clash Powerups & Evolutions (`static/games/astro_clash.html`):**
  - Restored **`1UP`** (Extra Life / Shield bonus), **`NOVA`** enemy-bullet-to-crystal conversion, live **`💨RDY` Boost Cooldown** badge, and compact **Active Powerups** strip in every player's HUD pill.
  - Added dedicated Speed Boost & Utility powerups: **`TURBO`** (permanent `+15%` thrust & `-20%` Phase Boost cooldown per level up to LV.3), **`OVR`** (9s Hyper Overdrive Frenzy: `+35%` speed, `1.5×` fire rate, `0.45s` instant Phase Boosts & golden aura), and **`MAG`** (Tractor Magnet auto-pulling crystals & upgrade pods).
  - Expanded Ship Evolutions from MK1–MK5 to **MK1–MK7** (adding **MK6 `SOLARION`** with swept tri-blades & auto-regenerating shield, and **MK7 `APEX TITAN`** with triple plasma nacelles & dual auto-shields), boosted `SHIP+` drop weight (`w: 18`), added Wave-1 guaranteed `SHIP+` & `TURBO` starter pods, and added automatic score-milestone `SHIP+` drops every 2,500 pts.
- **Updated Hugo Games Launcher (`layouts/partials/games-launcher.html`):** Added a 3rd **MDC Core Lab** tab linking straight to the Arcade Hub, 10-Land Mythos Creatures, AI Tactics Arena, 1–4P Controls Arena, Tactical Sandbox, and Engine Bench Suite, plus an `MDC CORE` badge on upgraded titles like Astro Clash.

## What's New in v1.9.5 — Desktop Mouse/Trackpad Modes, Interactive Key Remapper & Loader Hardening
- **Desktop Mouse & Trackpad Modes (`mdc-core-controls.js` + `mdc-core-settings.js`):** Added `Settings.Presets.pointerMode()` (`AUTO`, `MOUSE AIM`, `TRACKPAD GLIDE`, `DRAG STEER`, `KEYS ONLY`) with full Left-Click / Right-Click (2-Finger Tap) / Middle-Click action mapping, canvas `contextmenu` suppression while playing, and crisp cursor reticle/glide overlays.
- **Interactive 1–4P Keyboard Key Remapper (`controls.mountKeyBinder()`):** Added a collapsible **`⌨️ KEYBOARD, MOUSE & TRACKPAD KEYS`** panel directly inside **CONTROLS & PLAYERS** across all 5 games—click any keycap and press a key to rebind (automatically deduplicating conflicts and persisting to `localStorage`), with game-specific button names (`FIRE`/`MSL`/`BST`, `BLAST`/`SURGE`) and a live Mouse & Trackpad cheat-sheet.
- **Hardened `mdc-core-loader.js` & Fixed `layouts/partials/games-launcher.html`:** Eliminated 16-request local 404 storms on remote fallback, canonicalised URL comparisons via `new URL()`, replaced failed `<link>` nodes cleanly with a 6s timeout, fixed Hugo's `ZgotmplZ` inline-style escaping on the `MDC Core Lab` launcher cards, and fixed modal scrolling.
- **18 Unit Tests (`mdc-core-bench.html`):** Added regression test covering `pointerMode`, `formatKeyCode`, `setKeyBinding`, `resetKeyMaps`, and `mountKeyBinder` UI rendering.

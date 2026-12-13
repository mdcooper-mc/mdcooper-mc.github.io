# Generic Game Design & Style Specification (v1.0.0)

**Purpose:** A reusable, genre-agnostic design brief to supply to AI coding agents alongside a specific game outline. It defines the expected standards for graphics quality, gameplay pacing, arena scales, weapon variety, power-up ecosystems, secondary support drones, puzzles, and shared-tablet local multiplayer ergonomics.

---

## 1. Visual Craft, Graphics Quality & Audio-Visual Juice

Every game must feel like a polished, self-contained modern arcade production rather than a prototype. Generic geometric placeholders (plain circles or flat untextured rectangles standing in for characters, vehicles, or terrain) are unacceptable.

### 1.1 Visual Direction & Craft Tiers
* **Obsidian Neon-Arcade (2D Vector / Effects):** Deep dark backgrounds (`#05070e`–`#0a0d16`), frosted dark-titanium panels, high-contrast glowing edges, velocity-reactive ribbon trails, radial shockwaves, and optional toggleable CRT scanlines.
* **Anatomical 16-Bit Pixel Art (Top-Down Action / Dungeon / Retro):** Pre-baked pixel sprites with clear silhouette anatomy—helmets, armour plating, arms, distinct held weapons, shields, and 2-frame striding legs—plus hit-flash white frames and crisp directional mirroring.
* **Textured 2.5D Industrial & Procedural Terrain:** Multi-stage cracking brick/concrete cover, bevelled flagstones, animated water/lava/ice shelves, procedural noise-generated coastlines, and persistent offscreen decal layers (tyre skids, tank treads, scorch marks, blast craters, and charred wrecks).
* **High-Contrast Metallic 3D (When 3D Is Used):** Reflective chrome/titanium hulls, environment-mapped water, illuminated landing/objective beacons, ground contact shadows, and dynamic volumetric fog.

### 1.2 Canonical Player Identity Palette
Assign unmistakable, high-contrast team colours across 1–4 players:
* **P1:** Electric Cyan (`#00f0ff`)
* **P2:** Hot Rose (`#ff2e93`)
* **P3:** Acid Lime (`#39ff14`)
* **P4:** Solar Amber (`#ffb800` / `#facc15`)
* **Semantic Accents:** Gold (`#facc15`) for loot, objectives, and combos; Crimson (`#ff2a55`) for boss alerts and lethal hazards; Emerald (`#34d399`) for shields and healing.

### 1.3 Sustained 60 FPS Rendering & Readability
* Pre-bake static terrain, backdrops, and sprite atlases onto offscreen canvases.
* Use zero-allocation Struct-of-Arrays (SoA) or capped object pools for particles and projectiles.
* Cap `devicePixelRatio` at `2.0`, cull offscreen entities on large maps, and dirty-check DOM HUD elements so text and bars mutate only when values change.
* Maintain minimum screen-space visibility for player craft, HUD badges, and pickups even on huge maps via subtle locator halos, overhead player tags, and offscreen edge compasses/beacons.

### 1.4 Procedural Audio & Tactile Feedback
* Synthesise all sound effects natively via Web Audio (layered oscillators, filtered noise bursts, per-cue rate limiting, and optional compression/reverb)—zero external audio files.
* Pair audio with vibration haptics (`navigator.vibrate`), directional screen shake, brief hit-stop freezes (`25–55 ms`) on heavy impacts, and floating damage/callout popups.

---

## 2. Core Gameplay Loop, Pacing, Bosses & Arena Scales

Gameplay should fuse classic arcade clarity with escalating, chaotic depth where the battlefield stays alive and interactive from start to finish.

### 2.1 Pacing & Zero Dead Time
* Favour simultaneous real-time action. Whenever a genre traditionally uses turns, include an explicit toggle between **Turn-Based** and **Real-Time / Fire-At-Will / Blitz** pacing.
* Eliminate frustrating downtime: use short respawn timers (`1.8–2.2 s`) with visible warp-in beams and brief spawn invulnerability shields (`2.0–2.6 s`), or co-op crawl-and-revive mechanics where standing near a downed teammate restores them.
* Enforce solid physical fidelity: entities must collide cleanly rather than clipping through one another, projectiles must respect obstacle/over-obstacle rules, and grid games must include corner-aligning turn assist so players never snag on edges.

### 2.2 Arena Scales & Spatial Architecture
* Never squish gameplay into a cramped box; size the playable world to fit the viewport aspect ratio cleanly and decouple world space from screen space where appropriate.
* Offer 3–5 escalating, named arena scale presets reaching deliberately expansive upper tiers (e.g., `LARGE` → `MASSIVE` → `TITAN` → `RIDICULOUS` → `LUDICROUS` / `OMEGA`), scaling enemy density, wave counts, cruise speeds, and environmental features proportionally.
* Embrace **toroidal wrap-around edges** (flying or driving off one edge seamlessly emerges on the opposite side) alongside **drifting or fixed paired Warp Portals** and **gravitational wells** where fitting the genre.
* For zoomed cameras in 2–4P games, dynamically compute the bounding box of all active players (with generous world and controller-pod margins) so no player is ever pushed off-screen, paired with a live minimap and a one-tap Full-Map / Zoom toggle.
* Use seeded procedural generation for maps, circuits, islands, and rotating visual biomes (3–6 distinct themes per game) plus optional dynamic weather shifts (Clear, Rain, Ice/Blizzard, Night with headlight cones).

### 2.3 Escalating Bosses, Third-Party Threats & Frenzy Events
* Introduce bosses early and frequently (including multi-boss waves and an optional Boss Rush toggle), giving each boss archetype a distinct silhouette, scale, and behaviour: articulated whipping tentacles, destructible weapon hardpoints, multi-phase attack patterns, and live minion/escort-spawning brood carriers.
* Populate arenas with reactive third-party hazards and targets: roaming raiders/UFOs, loot-stealing thieves, explosive chain-detonating barrels/enemies that scatter damaging shrapnel, and cooperative heavy enemies (e.g., 2P+ Team Golems that reward synchronised hits while remaining beatable solo).
* Build periodic **Chaos / Frenzy Events** triggered by meters, combos, streaks, or final-lap/low-clock thresholds (e.g., multi-ball mayhem, meteor storms, 3–5 second shared-glass tap frenzies, high-value golden targets, or leader-bounty Kingslayer rewards).

---

## 3. Weapon Variety, Power-Up Ecosystems, Support Drones & Puzzles

Progression and tactical variety are central pillars. Every weapon, upgrade, companion, and environmental interaction should change *how* the player plays rather than merely nudging a numeric stat.

| System Category | Target Breadth | Mandatory Design Characteristics |
| :--- | :--- | :--- |
| **Primary & Heavy Weapons** | 6–12 distinct, non-duplicated types | Distinct delivery and physics per weapon: rapid/spread cannons, across-screen piercing rail lasers, chain-lightning/Tesla arcs, high-arc over-obstacle mortars, line carpet-bombing airstrikes, terrain-obliterating tactical nukes, wall-bouncing orbs, melee parry arcs, and area-denial napalm/cryo/EMP strikes. |
| **Power-Ups & Enhancements** | 7–11 distinct pickups + stacked tiers | Multi-layered progression: levellable weapons (e.g., Lv.1–Lv.3/5), physical craft/hull evolution tiers (MK-I through MK-IV/V), secondary modifier stacks (cluster, drill-pierce, singularity vortex, micro-swarm, salvo count), active escape bursts (Phase Boost / Dash), shields/over-armour, and fun timed transformations (Rainbow invincibility, heavy Titan/Giant bulk, Turbo). |
| **Secondary Support Drones & Emplacements** | Up to 2–4 active allies per player | Autonomous helpers that scale player presence: physically tethered trailing orbs firing 360° independently, roaming mini-hunters that collect loot and harass rivals, flanking AI escort units, and build-over-time defensive turrets placed directly onto map terrain. |
| **Puzzles, Objectives & Physical Tricks** | 2–5 interactive layers per map | Co-op pressure plates (with solo-friendly latch timers), rotatable mirror light beams, memory colour-rune sequences, destructible doors/chests/crystals, multi-touch hold/trace locks, paired teleporters, centre glass clash orbs, and rub-to-wipe screen curses (cobwebs, mud splats, glitter). |

### Balance & Clarity Guardrails
* **Zero Weapon Duplication:** Never ship two weapons or power-ups that do the same thing under different names; give every slot a clear visual signature (projectile trail, icon, cooldown bar, and audio cue).
* **Controlled Drop Economy:** Keep power-ups frequent enough to feel generous and build-defining, but cap active drops on screen so the playfield stays readable and earned upgrades feel meaningful.
* **Fair, Localised Status Penalties:** Crowd-control effects such as EMP locks, freeze, or control-reverse must apply strictly to the struck unit on a short, visible countdown timer (always leaving basic movement or standard primary guns usable) rather than locking out an entire team or stalling play.

---

## 4. Shared-Tablet Multiplayer Ergonomics, Controls & Menu Standards

Every game must work effortlessly as a **1–4 player face-to-face tablet experience** and as a **local desktop keyboard/mouse game** from a single zero-dependency HTML file.

### 4.1 Tabletop Multi-Side Orientation
* Position player HUDs and control pods on each player's physical edge or corner so nobody ever rotates the tablet: **2P** uses bottom (upright) and top (rotated 180°); **3P–4P** uses four corners (P1 Bottom-Left upright, P2 Top-Right 180°, P3 Top-Left 180°, P4 Bottom-Right upright) or compact four-edge decks.
* Mirror global status banners and boss bars to both upright and 180°-rotated positions, and invert visual thumbstick knob translation inside 180°-rotated pods so knobs always track the user's finger 1:1.

### 4.2 Fat-Finger Ergonomics & Minimal Chrome
* Keep HUD strips ultra-compact (`22–40 px` tall) with `pointer-events: none` on structural wrappers so the playfield maximises screen space.
* Give all interactive buttons generous tap targets (`36–56 px`) and generous spacing (`24–36 px` between thumbsticks and action buttons) so players can steer and trigger abilities simultaneously without accidental presses.
* Track pointers independently by `pointerId` with `setPointerCapture` where needed, clear all input states cleanly on `pointerup`, `pointercancel`, and `window.blur`, and prevent browser scroll/zoom (`touch-action: none` on the canvas, `touch-action: pan-y` inside scrollable menus).

### 4.3 Mechanics-Matched Input Schemes + Full Keyboard Parity
* Select the touch control scheme that natively fits the game: dual corner/floating twin-sticks for shooters and tanks, rail-assisted stick or 4-way D-pad toggle for grid games, finger-tow dragging for racers and dungeon crawlers, direct 1:1 finger-bashing for paddle/pinball arenas, or tap-and-drag targeting for tactical/board hybrids.
* Provide collision-free desktop bindings for up to 4 players (P1 `WASD` + `Space`/`E`, P2 `Arrows` + `Enter`/`RShift`, P3 `IJKL` + `U`/`O`, P4 `TFGH`/`Numpad` + `R`/`Y`), letting P1 use both `WASD` and `Arrows` in 1P mode.

### 4.4 Solo-Safe AI & Synchronised Translucent Menus
* Include toggleable **AI Fill / AI Companions / AI Rivals** so 1–3 players can still enjoy full 4-slot chaos, while ensuring every puzzle and boss mechanic remains 100% completable solo when AI is turned off.
* Run a live animated attract/demo match behind a translucent glassmorphic Start overlay, mirror key session toggles (player count, AI fill, arena scale, pacing, biome/theme, fog/CRT, audio/haptics) symmetrically into the Pause menu, and display a ranked 1–4P stat podium with an instant rematch button at match end.
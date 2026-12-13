# Volume 3: Universal Archimedes Game Deconstruction Framework

This volume is the third of four engineering specifications for rebuilding Acorn Archimedes (ARM2/ARM3, RISC OS) games into modern HTML5/JavaScript web applications. Rather than treating every game as a one-off mystery, this framework provides a **universal, repeatable deconstruction methodology** that works on *any* Archimedes title—while prioritizing your six core games (**Zarch**, **Conqueror**, **Terramex**, **SWIV**, **Lemmings**, and **TwinWorld**) as the canonical engine archetypes.

---

## 1. Engine Archetype Classification

Every Archimedes commercial game falls into one of six primary engine archetypes (or a hybrid of two). Identifying the archetype immediately tells you what data structures, rendering loops, and physics routines to hunt for in the disassembly.

| Archetype | Core Rendering Pattern | Primary Data Structures to Locate | Priority Reference Game(s) |
| :--- | :--- | :--- | :--- |
| **A. 3D Heightfield & Polygon** | Direct screen-RAM polygon rasterizer + painter's algorithm / Z-sort in Mode 9/13 | Heightmap generator/table, 3D vertex/face arrays, fixed-point sin/cos & rotation matrices, particle arrays | **Zarch**, **Conqueror** |
| **B. 2D Scrolling Action / Shmup** | Direct screen-RAM tile blitter + unrolled `LDMIA`/`STMIA` sprite blitters | Scroll offset/camera vars, tilemap grids, sprite pointer lookup tables, wave/formation spawn scripts | **SWIV** |
| **C. 2D Tile-Based Platformer** | Tilemap background + masked foreground sprites + per-tile collision | Tile attribute table (solid/hazard/ladder), level room/map arrays, player gravity/jump velocity curve | **TwinWorld** |
| **D. 2D Flip-Screen Adventure** | Full-screen room redraw on boundary crossing + object/puzzle flags | Room connectivity graph (N/S/E/W), room object lists, global puzzle/inventory bitfields | **Terramex** |
| **E. Pixel-Mask Simulation** | Destructible terrain bitmap + high-count entity state machine | Collision/steel pixel mask buffer, compact entity pool (e.g., 100× structs), action/job state jump table | **Lemmings** |
| **F. WIMP / Desktop Strategy** | `Wimp_Poll` event loop + `OS_SpriteOp` / `Font_Paint` | Window/icon templates, turn-based state arrays, mouse-click region handlers | *(Future WIMP titles)* |

---

## 2. Universal 5-Stage Deconstruction Protocol

Once you have a clean, unpacked binary and disassembly from **Volume 1**, apply these five stages in order to *any* game.

### Stage 1: Anchor the Main Loop & Entry Points
Do not read ARM assembly top-to-bottom. Anchor yourself using known OS/hardware landmarks from **Volume 2**:
1. **Find VSync (`OS_Byte 19`):** Search the disassembly for `MOV R0, #19` followed by `SWI &06` (or `SWI &20006`). The loop containing this call is the **50Hz Master Frame Loop**.
2. **Find Bank Swapping (`OS_Byte 112` / `113`):** Right next to VSync, you will usually see `EOR bank, bank, #3` toggling between screen banks 1 and 2. This marks the exact boundary between **Render** and **Update**.
3. **Find Input Polling:** Search for `OS_Byte 121` (`&79`), `OS_Byte 129` (`&81`), or `OS_Mouse` (`SWI &1C`). Trace where the returned bitmasks are stored—those memory addresses are your **Input State**.
4. **Map the Top-Level State Machine:** Look for a `ADD PC, PC, R0, LSL #2` jump table inside the master loop. It almost always dispatches between `TITLE_SCREEN`, `ATTRACT_MODE`, `PLAYING`, `LEVEL_COMPLETE`, and `GAME_OVER`.

### Stage 2: Map the `R12` Workspace & Global State
Fast ARM2/ARM3 games avoid slow PC-relative loads by dedicating a base register (usually `R12`, sometimes `R11`) to a contiguous **Workspace Block**:
1. Locate where `R12` is initialized at startup (e.g., `ADR R12, workspace` or `LDR R12, =addr`).
2. List every `[R12, #offset]` read/write inside the 50Hz update loop.
3. Cross-reference with runtime behaviour in Arculator/RPCEmu (e.g., watch which offset decrements when you lose a life, increments when you score, or changes when you press Left/Right).
4. Document each offset as a named property in your JS `GameState` object.

### Stage 3: Isolate the Entity Pool & AI State Machines
Games with multiple enemies, bullets, or units store them in a fixed-size **Entity Table** (array of structs):
1. Look for a loop iterating backwards or forwards by a fixed stride (e.g., `SUB R9, R9, #32` or `ADD R9, R9, #20`, just like the `tablepointer` loop in classic ARM sprite engines).
2. The stride tells you the exact **struct size in bytes**.
3. Inspect the `LDMIA (ptr), {R0-R5}` at the top of the entity update routine—those registers are typically `x, y, vx, vy, state/type, spritePtr`.
4. Locate the entity type/state jump table (`ADD PC, PC, R_type, LSL #2`) to document every enemy behaviour or unit job (e.g., Lemmings' 8 skills, SWIV's enemy formations, Conqueror's tank AI).

### Stage 4: Reverse-Engineer Custom Binary Assets
Commercial Archimedes games rarely use `OS_SpriteOp` in-game. Instead, they use custom raw data files (`&FFD`) or embedded tables:
1. **Custom Sprites / Tiles:** Find the `LDMIA (src)!, {R0-R3}` / `STMIA (dst)!, {R0-R3}` blit loop. The inner loop width (in bytes) and outer loop height (in scanlines) reveal the exact sprite dimensions and whether a transparency mask or colour-0 check is used.
2. **Level Maps & Screens:** Trace where `OS_File` (`SWI &08`) loads level files (`LemLevels/`, `Maps/`, `Levels/`, `FILES1/`). Inspect the loader loop to see if it reads raw tile IDs, RLE-compressed runs (`count, value`), or bit-packed terrain objects.
3. **3D Meshes & Terrain:** Look for tables of signed 16-bit or 32-bit `(X, Y, Z)` triples followed by polygon index lists and face colours. Look for a 256-entry or 1024-entry **Sine/Cosine Lookup Table** (values oscillating between `-16384..+16384` or `-32768..+32767`).
4. **Audio & Music:** Trace calls to `Sound_Control` (`&40142`) or custom module SWIs (e.g., `MusicModule2` in SWIV). Record the sample pointers, lengths, and pitch/period tables.

### Stage 5: Extract Exact Physics & Tuning Constants
Never "eyeball" retro game feel if you have the binary:
1. Identify the **fixed-point shift** (e.g., positions stored in 24.8 or 16.16 fixed-point, shifted right by `ASR #8` or `ASR #16` before plotting).
2. Extract the exact integer constants for:
   * Gravity acceleration per 50Hz tick
   * Thrust / jump impulse / terminal velocity
   * Drag / friction (often implemented as `SUB vel, vel, vel, ASR #4`)
   * Hitbox dimensions and collision offsets
   * Score values, timers, and wave spawn intervals

---

## 3. Priority 6 Games: Deconstruction Quick-Reference Matrix

Use this matrix to prioritize your six target games. Each row maps the game's known archive structure directly onto the universal framework above.

| Priority Game | Archetype | Key Files / Modules to Target First | Primary Deconstruction Focus |
| :--- | :--- | :--- | :--- |
| **1. Zarch** | A (3D Heightfield) | `!Run`, `MakeZarch` (`&8000` patch), `!Sprites` | Mode 9/13 3D heightfield equation, lander polar mouse-tilt thrust physics, polygon mesh tables, terrain-scorch & particle rules |
| **2. Conqueror** | A (3D Tactical) | `!conqueror`, `ConqProgs/` | 3D terrain projection, tank movement & turret aiming math, multi-tank tactical map & AI command state machine |
| **3. SWIV** | B (2D Shmup) | `LOADER` (`&70000`), `paccode` (RAM-dump!), `MemMod`, `MUSMOD2`, `FILES1/`, `FILES2/` | Unpack `paccode` via Volume 1 RAM dump; decode vertical tilemap, 2P Jeep/Heli split logic, enemy wave tables, `MusicModule2` tracks |
| **4. Lemmings** | E (Pixel-Mask) | `MemMod`, `LRestMouse`, `LemGrafix/`, `LemLevels/` | Decode level object/terrain layouts, steel vs. destructible pixel-mask collision, 100-lemming state machine & frame-exact fall height |
| **5. TwinWorld** | C (2D Platformer) | `!Run`, `Levels/`, `Maps/`, `Screens/`, `Sets/`, `Sprites/`, `Tunes/` | Decode `Sets/` tile graphics & `Maps/`/`LevelA` layouts, player jump/gravity/bubble-weapon physics, `Tunes/` audio format |
| **6. Terramex** | D (Flip-Screen) | `!Run`, `TerraCode`, `!Sprites` | Room-by-room screen layout tables, item/puzzle flag bitfields, character animation strips, hazard collision triggers |

---

## 4. Reusable Game Deconstruction Dossier Template

Copy this template into a new file (`dossier_<gamename>.md`) whenever you begin reverse-engineering any Archimedes game—whether from the Priority 6 list or a future addition.

```markdown
# Deconstruction Dossier: <Game Name>

## 1. Metadata & Classification
- **Archetype:** [A / B / C / D / E / F]
- **Video Mode:** [e.g., Mode 13 (320×256, 256 colours)]
- **Base Load Address:** [e.g., &8000]
- **Packed/Crunched:** [Yes (RAM-dumped at &xxxx) / No]
- **Relocatable Modules:** [e.g., TequeMemory, MusicModule2, None]
- **Target Port Strategy:** [Option A: 1:1 Faithful / Option B: Clean-Room Neo-Arcade Remake]

## 2. File Tree & Asset Map
| File | Role | Format / Compression | Decoder Script |
| :--- | :--- | :--- | :--- |
| `...` | ... | ... | `...` |

## 3. Memory Map & Key Addresses
- **Main 50Hz Loop (`OS_Byte 19`):** `&________`
- **State Machine Jump Table:** `&________`
- **`R12` Workspace Base:** `&________`
- **Entity Pool Base & Stride:** `&________` (Stride: `___` bytes, Max: `___`)

## 4. Workspace & Entity Structs
- `workspace + &00`: ...
- `entity + &00`: ...

## 5. Extracted Physics & Tuning Constants (50Hz PAL)
- **Fixed-Point Format:** [e.g., 24.8]
- **Gravity / Thrust / Speed:** ...
- **Hitboxes & Collision Rules:** ...
- **Scoring & Timers:** ...

## 6. Audio & Input Mapping
- **SFX / Music:** [Acorn Log PCM / Tracker / Web Audio Synth]
- **Original Controls -> Modern Controls:** [Keyboard / Mouse / Touch]
```
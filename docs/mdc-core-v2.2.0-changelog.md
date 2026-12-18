# MDC Core v2.2.0 — 3D Engine & Studio Audio Update

Drop-in update for `static/arcade/engine/` plus refactored `static/games/zarch.html` (`v2.16.0`) and `static/games/swiv.html` (`v2.2.0`).

## New & Updated Core Files

### 1. `static/arcade/engine/core/mdc-core-3d.js` (`window.MDCCore.ThreeD`)
Zero-cross-dependency Three.js 3D module shared by Zarch, SWIV 3D, and future 3D/2.5D Archimedes ports:
- `loadThree(urls?) -> Promise<THREE>` — deduplicated multi-CDN Three.js r128 loader (`cdnjs` -> `jsDelivr` -> `unpkg`).
- `createStage(canvasOrSel, opts)` — WebGLRenderer (`ACESFilmicToneMapping`, `DPR <= 2.0`, `powerPreference: 'high-performance'`, context-loss guards), `Scene`, `PerspectiveCamera`, 3-point lighting rig, PMREM metallic `envMap`, pre-baked glow textures (`tex: { cyan, rose, gold, red, green, purple }`), shared `geo`, `resize(w, h, dpr)`, `projectToScreen(wx, wy, wz, out)`, `screenToWorldXZ(cx, cy, out, planeY=0)`, `render()`, `destroy()`.
- `bakeGlowTex`, `makeGlowSprite` (enforces `AdditiveBlending` & `depthWrite: false`), `bakeTerrainDetailTex`, `bakeCausticTex`, `bakeCloudTex`, `bakeSkyDomeTex`, `bakeEnvMap`, `setGroupFlash(group, on)`.
- `createFX(scene, ringGeo?)` — managed 3D shockwave rings & solid/jagged 3D beams (`spawnShockwave`, `spawnBeam`, `update`, `clear`, `destroy`).
- `createParticleField(scene, maxCount, radius)` — `THREE.InstancedMesh` 3D particle manager (`set`, `setRGB`, `commit`, `destroy`).

### 2. `static/arcade/engine/core/mdc-core-audio.js` (`window.MDCCore.Audio`)
100% backwards-compatible with v1.x/v2.1.1 plus studio music & Archimedes audio utilities:
- Static helpers: `ACORN_LOG_LUT` (256-entry Acorn 8-bit log PCM curve), `midiToFreq(midi)`, `createPinkNoiseBuffer(ctx, seconds)`, `createSaturationCurve(drive)`.
- Separate `musicBus` + optional `ConvolverNode` reverb send (`reverb: true`): `setMusicEnabled(on)`, `setMusicVolume(v)`, `musicTone(...)`, `musicNoise(...)`, `getContext()`, `getSfxBus()`, `getMusicBus()`, `getLogNoiseBuffer()`.
- `createTracker({ bass, lead, bossLead, chords })` — 50 Hz PAL synthwave pattern step clock (`tick50Hz(playing, boss, fast)`).

### 3. `static/arcade/engine/mdc-core-loader.js`
- Registers `'3d': 'core/mdc-core-3d.js'` alongside all 16 existing core modules (`version: '2.2.0'`), maintaining local-first + `https://mdcooper-mc.github.io/arcade/engine/` fallback loading.

## Refactored Games Included
- `static/games/zarch.html` (`v2.16.0`): Now uses `MDCCore.ThreeD` (`loadThree`, `createStage`, `createFX`, `createParticleField`, texture bakers) and `MDCCore.Audio` (`createPinkNoiseBuffer`, `createSaturationCurve`).
- `static/games/swiv.html` (`v2.2.0`): Now runs on MDC Core (`mdc-core.css`, `ns`, `types`, `math`, `loop`, `audio`, `ui`, `3d`) with `MDCCore.ThreeD`, `MDCCore.Audio` + `createTracker`, `MDCCore.Loop`, `MDCCore.Math`, and `MDCCore.UI`.

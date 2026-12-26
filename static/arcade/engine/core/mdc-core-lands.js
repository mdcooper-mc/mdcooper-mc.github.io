/**
 * MDC Core — Procedural Land, Biome, Scenery Props & Weather Generator (v2.1.0)
 * Zero cross-dependencies (C_e = 0). Uses structural Dimensions ({ width, height }) & Point ({ x, y }).
 *
 * Config-driven procedural world layer so games get rich land-native props, surface physics,
 * monster/arena palettes, and dynamic weather (rain, blizzard, lightning, night headlights,
 * embers, spores) with ~3 lines of game code.
 *
 * Exports on window.MDCCore.Lands:
 *   - Lands.CONFIGS           Canonical 10-land biome definitions (physics, road, propType, monsterTheme, weather)
 *   - Lands.WEATHER_MODS      Grip & drag modifiers for 'dry' | 'rain' | 'blizzard' | 'night'
 *   - Lands.define(id, cfg)   Register or override any procedural land biome at runtime
 *   - Lands.synthesize(seed, overrides) Generate a brand-new procedural biome config from a numeric seed
 *   - Lands.get(id)           Retrieve resolved land config
 *   - Lands.create(opts)      Create a live land instance with populateProps(), setLand(), setWeather(),
 *                             update(dt), renderProps(ctx, time, scale), renderWeather(ctx, viewSize, lights, vp)
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const TWO_PI = Math.PI * 2;

  function mulberry32(seed) {
    let s = (seed >>> 0) || 0x2026C0DE;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c * 0.5;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toH = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toH(r)}${toH(g)}${toH(b)}`;
  }

  // Flyweight LRU cached glow sprite (zero ctx.shadowBlur!, zero GPU canvas leaks)
  const _glowCache = new Map();
  function getGlow(hex) {
    let cv = _glowCache.get(hex);
    if (cv) {
      _glowCache.delete(hex);
      _glowCache.set(hex, cv);
      return cv;
    }
    if (_glowCache.size >= 48) {
      const oldKey = _glowCache.keys().next().value;
      const oldCv = _glowCache.get(oldKey);
      if (oldCv) { oldCv.width = 0; oldCv.height = 0; }
      _glowCache.delete(oldKey);
    }
    cv = document.createElement('canvas');
    cv.width = 48; cv.height = 48;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(24, 24, 2, 24, 24, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, hex);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 48, 48);
    _glowCache.set(hex, cv);
    return cv;
  }

  function blitGlow(ctx, x, y, r, hex, alpha) {
    const sp = getGlow(hex);
    const prevA = ctx.globalAlpha, prevC = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prevA;
    ctx.globalCompositeOperation = prevC;
  }

  function drawRR(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r || 0, w * 0.5, h * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  
  // Per-Biome Movement Dynamics & Surface Zone Profiles (v2.1.0)
  // Locomotion tags supported on entities: 'walk' (default), 'hover', 'swim', 'fly', 'wheels'
  const MOVEMENT_PROFILES = Object.freeze({
    'ocean-tactical':  Object.freeze({ kind: 'water',   accel: 12.0, friction: 9.0,  walkMult: 0.86, drift: 0.16, zoneType: 'water',   zoneWalkMult: 0.56, label: 'TIDAL POOLS · WALKERS SLOWED' }),
    'toxic-swamp':     Object.freeze({ kind: 'swamp',   accel: 11.0, friction: 10.5, walkMult: 0.84, drift: 0.08, zoneType: 'bog',     zoneWalkMult: 0.50, label: 'TOXIC BOGS · HEAVY VISCOUS DRAG' }),
    'obsidian-neon':   Object.freeze({ kind: 'space',   accel: 4.4,  friction: 1.5,  walkMult: 1.06, drift: 0.88, zoneType: 'gravwell',zoneWalkMult: 1.18, label: 'ZERO-G DRIFT · INERTIAL THRUST' }),
    'retro-16bit':     Object.freeze({ kind: 'cyber',   accel: 14.0, friction: 10.5, walkMult: 1.04, drift: 0.22, zoneType: 'boost',   zoneWalkMult: 1.28, label: 'SYNTH GRID · TURBO PADS' }),
    'volcano-caldera': Object.freeze({ kind: 'volcano', accel: 13.0, friction: 10.0, walkMult: 0.98, drift: 0.12, zoneType: 'lava',    zoneWalkMult: 0.58, label: 'MAGMA SLABS · HOT SLOWS / COOL SAFE', hazardDps: 0.55 }),
    'frozen-glacier':  Object.freeze({ kind: 'ice',     accel: 4.8,  friction: 2.1,  walkMult: 1.05, drift: 0.82, zoneType: 'icesheet',zoneWalkMult: 1.15, label: 'GLACIER ICE · LOW-FRICTION SLIDE' }),
    'desert-dunes':    Object.freeze({ kind: 'desert',  accel: 12.0, friction: 10.0, walkMult: 0.96, drift: 0.14, zoneType: 'quicksand',zoneWalkMult: 0.54, label: 'QUICKSAND TRAPS · BOGS WALKERS' }),
    'storm-peaks':     Object.freeze({ kind: 'storm',   accel: 12.5, friction: 9.2,  walkMult: 1.00, drift: 0.24, zoneType: 'wind',    zoneWalkMult: 1.00, label: 'STORM GUSTS · CROSSWIND PUSH', windStrength: 95 }),
    'emerald-forest':  Object.freeze({ kind: 'forest',  accel: 14.5, friction: 11.5, walkMult: 1.00, drift: 0.08, zoneType: 'moss',    zoneWalkMult: 0.78, label: 'TIMBER FLOOR · CRISP FOOTING' }),
    'mythic-ink':      Object.freeze({ kind: 'sanctum', accel: 9.0,  friction: 5.5,  walkMult: 1.06, drift: 0.45, zoneType: 'sanctum', zoneWalkMult: 1.24, label: 'CELESTIAL FLOW · GLIDE RINGS' })
  });

  const WEATHER_MODS = Object.freeze({
    dry:      Object.freeze({ id: 'dry',      name: 'CLEAR', gripMult: 1.00, dragAdd:  0.000 }),
    rain:     Object.freeze({ id: 'rain',     name: 'RAIN',  gripMult: 0.86, dragAdd: -0.002 }),
    blizzard: Object.freeze({ id: 'blizzard', name: 'ICE',   gripMult: 0.64, dragAdd:  0.005 }),
    night:    Object.freeze({ id: 'night',    name: 'NIGHT', gripMult: 0.96, dragAdd:  0.000 })
  });

  // Canonical 10-Land Declarative Config Catalog
  const CONFIGS = {
    'ocean-tactical': {
      id: 'ocean-tactical', name: 'HYDRO WATERWAY', arenaTitle: 'ABYSSAL DOCK',
      vehicle: 'boat', propType: 'reef',
      road: 'rgba(11,105,152,0.54)', roadEdge: '#38bdf8', groove: 'rgba(186,230,253,0.22)',
      kerbA: '#ef4444', kerbB: '#ffffff', floorTileA: 'rgba(8,47,73,0.44)', floorTileB: 'rgba(12,74,110,0.34)',
      accent: '#38bdf8', secondary: '#0ea5e9', roostCol: '#bae6fd', splatCol: 'rgba(14,116,144,0.88)',
      grip: 0.66, drag: 0.988, speedMult: 1.05, offSlow: 0.74,
      spaceStyle: false, waterStyle: true, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'REEF STALKER',  archetype: 'crawler',   body: '#0284c7', trim: '#7dd3fc', eye: '#facc15', limbs: 6 },
        shrapnel: { name: 'SEA MINE ORB',  archetype: 'spikyOrb',  body: '#1e3a5f', trim: '#38bdf8', eye: '#ff2a55', spikes: 10 },
        bomber:   { name: 'DEPTH BOMBER',  archetype: 'wraith',    body: '#0369a1', trim: '#facc15', eye: '#ff2e93', limbs: 4 },
        tank:     { name: 'KRAB TITAN',    archetype: 'juggernaut',body: '#0f172a', trim: '#38bdf8', eye: '#ff2a55', claws: true },
        boss:     { name: 'ABYSSAL MECH',  archetype: 'bossMech',  body: '#0c4a6e', trim: '#38bdf8', core: '#ff2a55' }
      }
    },
    'volcano-caldera': {
      id: 'volcano-caldera', name: 'MAGMA CALDERA', arenaTitle: 'MAGMA FOUNDRY',
      vehicle: 'buggy', propType: 'volcano',
      road: 'rgba(40,22,20,0.88)', roadEdge: '#ff6b1a', groove: 'rgba(255,120,40,0.24)',
      kerbA: '#ff4500', kerbB: '#facc15', floorTileA: 'rgba(46,16,12,0.48)', floorTileB: 'rgba(30,10,8,0.42)',
      accent: '#ff6b1a', secondary: '#facc15', roostCol: '#fb923c', splatCol: 'rgba(124,45,18,0.92)',
      grip: 0.84, drag: 0.984, speedMult: 1.04, offSlow: 0.56,
      spaceStyle: false, waterStyle: false, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'MAGMA IMP',     archetype: 'crawler',   body: '#dc2626', trim: '#facc15', eye: '#fef08a', limbs: 4 },
        shrapnel: { name: 'CINDER CORE',   archetype: 'spikyOrb',  body: '#451a03', trim: '#ff6b1a', eye: '#fef08a', spikes: 12 },
        bomber:   { name: 'LAVA PYRO',     archetype: 'wraith',    body: '#9a3412', trim: '#fb923c', eye: '#ffffff', limbs: 4 },
        tank:     { name: 'OBSIDIAN BRUTE',archetype: 'juggernaut',body: '#1c1917', trim: '#ff4500', eye: '#facc15', claws: true },
        boss:     { name: 'MAGMA MUTOID',  archetype: 'bossMech',  body: '#450a0a', trim: '#ff6b1a', core: '#facc15' }
      }
    },
    'emerald-forest': {
      id: 'emerald-forest', name: 'TIMBER RALLY', arenaTitle: 'VERDANT ARENA',
      vehicle: 'bike', propType: 'forest',
      road: 'rgba(128,78,42,0.88)', roadEdge: '#4ade80', groove: 'rgba(46,24,10,0.28)',
      kerbA: '#ea580c', kerbB: '#fef3c7', floorTileA: 'rgba(14,48,28,0.42)', floorTileB: 'rgba(10,36,20,0.36)',
      accent: '#34d399', secondary: '#a3e635', roostCol: '#d97706', splatCol: 'rgba(74,42,18,0.94)',
      grip: 0.82, drag: 0.983, speedMult: 1.05, offSlow: 0.62,
      spaceStyle: false, waterStyle: false, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'THORN GOBLIN',  archetype: 'crawler',   body: '#15803d', trim: '#86efac', eye: '#ff2a55', limbs: 4 },
        shrapnel: { name: 'BURR POD',      archetype: 'spikyOrb',  body: '#14532d', trim: '#a3e635', eye: '#facc15', spikes: 10 },
        bomber:   { name: 'SPORE DRUID',   archetype: 'wraith',    body: '#3f6212', trim: '#bef264', eye: '#facc15', limbs: 6 },
        tank:     { name: 'BARK GOLEM',    archetype: 'juggernaut',body: '#422006', trim: '#4ade80', eye: '#facc15', claws: true },
        boss:     { name: 'TIMBER TITAN',  archetype: 'bossMech',  body: '#14532d', trim: '#a3e635', core: '#facc15' }
      }
    },
    'frozen-glacier': {
      id: 'frozen-glacier', name: 'GLACIER ICE GP', arenaTitle: 'CRYO VAULT',
      vehicle: 'f1', propType: 'glacier',
      road: 'rgba(176,220,244,0.72)', roadEdge: '#67e8f9', groove: 'rgba(255,255,255,0.34)',
      kerbA: '#0284c7', kerbB: '#f8fafc', floorTileA: 'rgba(15,44,74,0.44)', floorTileB: 'rgba(22,60,96,0.36)',
      accent: '#67e8f9', secondary: '#e0f2fe', roostCol: '#e0f2fe', splatCol: 'rgba(125,211,252,0.88)',
      grip: 0.68, drag: 0.990, speedMult: 1.12, offSlow: 0.64,
      spaceStyle: false, waterStyle: false, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'FROST CRAWLER', archetype: 'crawler',   body: '#0284c7', trim: '#e0f2fe', eye: '#38bdf8', limbs: 6 },
        shrapnel: { name: 'SHARD CRYSTAL', archetype: 'spikyOrb',  body: '#0c4a6e', trim: '#67e8f9', eye: '#ffffff', spikes: 8 },
        bomber:   { name: 'CRYO WRAITH',   archetype: 'wraith',    body: '#1d4ed8', trim: '#93c5fd', eye: '#ffffff', limbs: 4 },
        tank:     { name: 'YETI CRUSHER',  archetype: 'juggernaut',body: '#334155', trim: '#bae6fd', eye: '#38bdf8', claws: true },
        boss:     { name: 'GLACIAL MUTOID',archetype: 'bossMech',  body: '#1e3a8a', trim: '#67e8f9', core: '#e0f2fe' }
      }
    },
    'desert-dunes': {
      id: 'desert-dunes', name: 'DAKAR CANYON', arenaTitle: 'SUNSCORCH PIT',
      vehicle: 'buggy', propType: 'desert',
      road: 'rgba(166,108,56,0.86)', roadEdge: '#fbbf24', groove: 'rgba(72,38,14,0.24)',
      kerbA: '#d97706', kerbB: '#fffbeb', floorTileA: 'rgba(64,38,14,0.46)', floorTileB: 'rgba(48,28,10,0.40)',
      accent: '#f59e0b', secondary: '#fde047', roostCol: '#fcd34d', splatCol: 'rgba(146,64,14,0.92)',
      grip: 0.85, drag: 0.984, speedMult: 1.02, offSlow: 0.60,
      spaceStyle: false, waterStyle: false, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'DUNE SCORPION', archetype: 'crawler',   body: '#b45309', trim: '#fde047', eye: '#ff2a55', limbs: 6 },
        shrapnel: { name: 'SUN SCARAB',    archetype: 'spikyOrb',  body: '#78350f', trim: '#fbbf24', eye: '#ffffff', spikes: 10 },
        bomber:   { name: 'SAND RAIDER',   archetype: 'wraith',    body: '#92400e', trim: '#fb923c', eye: '#fef08a', limbs: 4 },
        tank:     { name: 'SANDSTONE MECH',archetype: 'juggernaut',body: '#451a03', trim: '#f59e0b', eye: '#ff2a55', claws: true },
        boss:     { name: 'PHARAOH MUTOID',archetype: 'bossMech',  body: '#78350f', trim: '#facc15', core: '#ff2a55' }
      }
    },
    'storm-peaks': {
      id: 'storm-peaks', name: 'THUNDER RIDGE', arenaTitle: 'TESLA SUMMIT',
      vehicle: 'f1', propType: 'storm',
      road: 'rgba(34,40,56,0.92)', roadEdge: '#93c5fd', groove: 'rgba(147,197,253,0.18)',
      kerbA: '#e11d48', kerbB: '#f8fafc', floorTileA: 'rgba(26,34,54,0.48)', floorTileB: 'rgba(18,24,42,0.42)',
      accent: '#60a5fa', secondary: '#facc15', roostCol: '#93c5fd', splatCol: 'rgba(51,65,85,0.90)',
      grip: 0.92, drag: 0.986, speedMult: 1.14, offSlow: 0.56,
      spaceStyle: false, waterStyle: false, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'SPARK HOUND',   archetype: 'crawler',   body: '#2563eb', trim: '#93c5fd', eye: '#facc15', limbs: 4 },
        shrapnel: { name: 'ARC CAPACITOR', archetype: 'spikyOrb',  body: '#1e293b', trim: '#60a5fa', eye: '#facc15', spikes: 12 },
        bomber:   { name: 'TEMPEST MAGE',  archetype: 'wraith',    body: '#312e81', trim: '#facc15', eye: '#ffffff', limbs: 4 },
        tank:     { name: 'THUNDER HULK',  archetype: 'juggernaut',body: '#0f172a', trim: '#60a5fa', eye: '#facc15', claws: true },
        boss:     { name: 'STORM OVERLORD',archetype: 'bossMech',  body: '#1e3a8a', trim: '#facc15', core: '#60a5fa' }
      }
    },
    'obsidian-neon': {
      id: 'obsidian-neon', name: 'WIPEOUT 2059', arenaTitle: 'NEON COLISEUM',
      vehicle: 'wipeout', propType: 'space',
      road: 'rgba(18,22,48,0.82)', roadEdge: '#00f0ff', groove: 'rgba(0,240,255,0.26)',
      kerbA: '#00f0ff', kerbB: '#ff2e93', floorTileA: 'rgba(14,20,42,0.46)', floorTileB: 'rgba(10,14,32,0.38)',
      accent: '#00f0ff', secondary: '#ff2e93', roostCol: '#67e8f9', splatCol: 'rgba(168,85,247,0.88)',
      grip: 0.78, drag: 0.991, speedMult: 1.18, offSlow: 0.66,
      spaceStyle: true, waterStyle: false, alwaysBoost: true,
      monsterTheme: {
        grunt:    { name: 'VOID DRONE',    archetype: 'crawler',   body: '#312e81', trim: '#00f0ff', eye: '#ff2e93', limbs: 4 },
        shrapnel: { name: 'PLASMA PRISM',  archetype: 'spikyOrb',  body: '#1e1b4b', trim: '#c084fc', eye: '#00f0ff', spikes: 10 },
        bomber:   { name: 'PULSE PHANTOM', archetype: 'wraith',    body: '#581c87', trim: '#ff2e93', eye: '#00f0ff', limbs: 4 },
        tank:     { name: 'DREADNOUGHT',   archetype: 'juggernaut',body: '#0f172a', trim: '#00f0ff', eye: '#ff2e93', claws: true },
        boss:     { name: 'APEX MUTOID',   archetype: 'bossMech',  body: '#1e1b4b', trim: '#00f0ff', core: '#ff2e93' }
      }
    },
    'mythic-ink': {
      id: 'mythic-ink', name: 'CELESTIAL RING', arenaTitle: 'SANCTUM RING',
      vehicle: 'wipeout', propType: 'sanctum',
      road: 'rgba(26,32,58,0.82)', roadEdge: '#facc15', groove: 'rgba(250,204,21,0.24)',
      kerbA: '#facc15', kerbB: '#c084fc', floorTileA: 'rgba(22,26,48,0.44)', floorTileB: 'rgba(16,18,36,0.38)',
      accent: '#facc15', secondary: '#c084fc', roostCol: '#fde047', splatCol: 'rgba(126,34,206,0.88)',
      grip: 0.80, drag: 0.990, speedMult: 1.15, offSlow: 0.68,
      spaceStyle: true, waterStyle: false, alwaysBoost: true,
      monsterTheme: {
        grunt:    { name: 'INK ONI',       archetype: 'crawler',   body: '#4c1d95', trim: '#facc15', eye: '#ff2e93', limbs: 4 },
        shrapnel: { name: 'RUNE ORB',      archetype: 'spikyOrb',  body: '#1e1b4b', trim: '#facc15', eye: '#c084fc', spikes: 8 },
        bomber:   { name: 'LANTERN SPIRIT',archetype: 'wraith',    body: '#701a75', trim: '#fde047', eye: '#ffffff', limbs: 6 },
        tank:     { name: 'SHRINE WARDEN', archetype: 'juggernaut',body: '#1f2937', trim: '#facc15', eye: '#c084fc', claws: true },
        boss:     { name: 'CELESTIAL SHOGUN', archetype: 'bossMech', body: '#3b0764', trim: '#facc15', core: '#ff2e93' }
      }
    },
    'retro-16bit': {
      id: 'retro-16bit', name: 'OUTRUN SYNTH', arenaTitle: 'STUDIO 1999',
      vehicle: 'f1', propType: 'cyber',
      road: 'rgba(28,16,54,0.88)', roadEdge: '#ff2e93', groove: 'rgba(0,240,255,0.34)',
      kerbA: '#ff2e93', kerbB: '#00f0ff', floorTileA: 'rgba(44,48,64,0.52)', floorTileB: 'rgba(34,38,52,0.48)',
      accent: '#ffcc00', secondary: '#ff2e93', roostCol: '#ff2e93', splatCol: 'rgba(219,39,119,0.88)',
      grip: 0.93, drag: 0.988, speedMult: 1.16, offSlow: 0.62,
      spaceStyle: true, waterStyle: false, alwaysBoost: true,
      monsterTheme: {
        grunt:    { name: 'STUDIO GRUNT',  archetype: 'crawler',   body: '#22c55e', trim: '#facc15', eye: '#ff2233', limbs: 4 },
        shrapnel: { name: 'SHRAPNEL BOT',  archetype: 'spikyOrb',  body: '#475569', trim: '#cbd5e1', eye: '#ff2233', spikes: 10 },
        bomber:   { name: 'ORB BOMBER',    archetype: 'wraith',    body: '#7e22ce', trim: '#facc15', eye: '#ff2233', limbs: 4 },
        tank:     { name: 'ARMOR TANK',    archetype: 'juggernaut',body: '#334155', trim: '#ff2e93', eye: '#facc15', claws: true },
        boss:     { name: 'MUTOID MAN',    archetype: 'bossMech',  body: '#334155', trim: '#facc15', core: '#ff2233' }
      }
    },
    'toxic-swamp': {
      id: 'toxic-swamp', name: 'BLIGHT BAYOU', arenaTitle: 'ACID MIRE',
      vehicle: 'boat', propType: 'swamp',
      road: 'rgba(34,76,42,0.74)', roadEdge: '#a3e635', groove: 'rgba(163,230,53,0.22)',
      kerbA: '#84cc16', kerbB: '#14532d', floorTileA: 'rgba(18,40,16,0.48)', floorTileB: 'rgba(12,28,12,0.40)',
      accent: '#a3e635', secondary: '#22c55e', roostCol: '#bef264', splatCol: 'rgba(77,124,15,0.92)',
      grip: 0.72, drag: 0.985, speedMult: 1.03, offSlow: 0.68,
      spaceStyle: false, waterStyle: true, alwaysBoost: false,
      monsterTheme: {
        grunt:    { name: 'ACID LEAPER',   archetype: 'crawler',   body: '#4d7c0f', trim: '#bef264', eye: '#facc15', limbs: 6 },
        shrapnel: { name: 'BLIGHT PUFFER', archetype: 'spikyOrb',  body: '#14532d', trim: '#a3e635', eye: '#ff2a55', spikes: 10 },
        bomber:   { name: 'MIASMA WITCH',  archetype: 'wraith',    body: '#365314', trim: '#84cc16', eye: '#fef08a', limbs: 4 },
        tank:     { name: 'BOG BEHEMOTH',  archetype: 'juggernaut',body: '#1a2e05', trim: '#a3e635', eye: '#ff2a55', claws: true },
        boss:     { name: 'HYDRA MUTOID',  archetype: 'bossMech',  body: '#14532d', trim: '#a3e635', core: '#facc15' }
      }
    }
  };

  const PROP_TYPES = Object.freeze(['forest', 'volcano', 'desert', 'glacier', 'reef', 'space', 'sanctum', 'cyber', 'swamp', 'storm']);
  const VEHICLES   = Object.freeze(['f1', 'buggy', 'bike', 'boat', 'wipeout']);

  function define(id, cfg) {
    CONFIGS[id] = Object.assign({}, CONFIGS['obsidian-neon'], cfg, { id });
    return CONFIGS[id];
  }

  function get(id) {
    return CONFIGS[id] || CONFIGS['obsidian-neon'];
  }

  // Procedurally synthesize a complete land biome config from a single numeric seed!
  function synthesize(seed, overrides = {}) {
    const rnd = mulberry32(seed || 0x5EED1234);
    const hue = Math.floor(rnd() * 360);
    const accent = hslHex(hue, 0.92, 0.58);
    const secondary = hslHex(hue + 145, 0.88, 0.56);
    const bodyCol = hslHex(hue + 20, 0.72, 0.36);
    const darkCol = hslHex(hue, 0.45, 0.16);
    const propType = PROP_TYPES[(rnd() * PROP_TYPES.length) | 0];
    const vehicle = VEHICLES[(rnd() * VEHICLES.length) | 0];
    const spaceStyle = propType === 'space' || propType === 'cyber' || propType === 'sanctum';
    const waterStyle = propType === 'reef' || propType === 'swamp';
    const id = overrides.id || `proc-${(seed >>> 0).toString(16).slice(0, 4)}`;

    return Object.assign({
      id,
      name: `SECTOR ${id.toUpperCase()}`,
      arenaTitle: `ZONE ${id.toUpperCase()}`,
      vehicle, propType,
      road: `rgba(22, 28, 46, ${spaceStyle ? 0.84 : 0.88})`,
      roadEdge: accent,
      groove: 'rgba(255,255,255,0.20)',
      kerbA: accent, kerbB: secondary,
      floorTileA: 'rgba(18,24,42,0.46)', floorTileB: 'rgba(12,18,34,0.40)',
      accent, secondary, roostCol: accent, splatCol: 'rgba(60,40,30,0.9)',
      grip: 0.74 + rnd() * 0.20, drag: 0.984 + rnd() * 0.007,
      speedMult: 1.0 + rnd() * 0.18, offSlow: 0.58 + rnd() * 0.16,
      spaceStyle, waterStyle, alwaysBoost: spaceStyle,
      monsterTheme: {
        grunt:    { name: 'SECTOR STALKER', archetype: 'crawler',    body: bodyCol, trim: accent,    eye: secondary, limbs: 4 + ((rnd() * 3) | 0) * 2 },
        shrapnel: { name: 'CORE SPLITTER',  archetype: 'spikyOrb',   body: darkCol, trim: accent,    eye: '#ffffff', spikes: 8 + ((rnd() * 3) | 0) * 2 },
        bomber:   { name: 'RIFT BOMBER',    archetype: 'wraith',     body: bodyCol, trim: secondary, eye: accent,    limbs: 4 },
        tank:     { name: 'IRON TITAN',     archetype: 'juggernaut', body: darkCol, trim: accent,    eye: secondary, claws: true },
        boss:     { name: 'APEX GUARDIAN',  archetype: 'bossMech',   body: darkCol, trim: accent,    core: secondary }
      }
    }, overrides);
  }

  /* --------------------------------------------------------------------------
     PROCEDURAL PROP & WEATHER ENGINE INSTANCE: Lands.create(opts)
     -------------------------------------------------------------------------- */
  function createLand(opts = {}) {
    let config = typeof opts.land === 'object' && opts.land ? opts.land : get(opts.land || 'obsidian-neon');
    let weatherMode = opts.weatherMode || 'dry'; // 'dynamic' | 'dry' | 'rain' | 'blizzard' | 'night'
    let weather = weatherMode === 'dynamic' ? 'dry' : weatherMode;
    let weatherTimer = opts.weatherShiftSec || 22;
    let lightningAlpha = 0;
    const rng = typeof opts.rng === 'function' ? opts.rng : mulberry32(opts.seed || 0x20260401);
    const onWeatherChange = opts.onWeatherChange || null;

    let props = [];
    let zones = []; // Surface terrain patches: [{ x, y, rx, ry, rot, phase, type, hot }]
    let elapsed = 0;
    let windAngle = 0.4;
    let windForceX = 0, windForceY = 0;
    const rainDrops = [];
    const snowFlakes = [];
    let lightCanvas = null;
    let lightCtx = null;
    const ptScratch = { x: 0, y: 0 };
    const _surfScratch = { speedMult: 1, accel: 13, friction: 10, inZone: false, zoneType: null, hot: false, hazard: false, windX: 0, windY: 0 };

    function getMoveProfile() {
      return MOVEMENT_PROFILES[config.id] || MOVEMENT_PROFILES['emerald-forest'];
    }

    function populateZones(worldSize, zOpts = {}) {
      const mp = getMoveProfile();
      const rnd = mulberry32(zOpts.seed || 0x7E22A11);
      const count = zOpts.count !== undefined ? zOpts.count : 5;
      const es = zOpts.entityScale || 1;
      const margin = zOpts.margin !== undefined ? zOpts.margin : 72 * es;
      const W = worldSize.width || 640, H = worldSize.height || 480;
      const excludeFn = zOpts.excludeFn || null;
      zones = [];
      for (let tries = 0; tries < count * 8 && zones.length < count; tries++) {
        const rx = (34 + rnd() * 34) * es;
        const ry = rx * (0.66 + rnd() * 0.42);
        const x = margin + rnd() * Math.max(40, W - margin * 2);
        const y = margin + rnd() * Math.max(40, H - margin * 2);
        if (excludeFn && excludeFn(x, y, rx)) continue;
        // Avoid heavy overlap between zones
        let clash = false;
        for (let k = 0; k < zones.length; k++) {
          if (Math.hypot(x - zones[k].x, y - zones[k].y) < (rx + zones[k].rx) * 0.85) { clash = true; break; }
        }
        if (clash) continue;
        const rot = rnd() * TWO_PI;
        const maxR = rx > ry ? rx : ry;
        zones.push({
          x, y, rx, ry, rot,
          cosN: Math.cos(-rot),
          sinN: Math.sin(-rot),
          invRx2: 1 / (rx * rx),
          invRy2: 1 / (ry * ry),
          maxR2: maxR * maxR,
          phase: rnd() * TWO_PI,
          type: mp.zoneType,
          hot: true
        });
      }
      return zones;
    }

    function sampleSurface(x, y, locomotion = 'walk', out = _surfScratch) {
      const mp = getMoveProfile();
      const isWalker = locomotion === 'walk';
      const isHoverOrFly = locomotion === 'hover' || locomotion === 'fly';
      const isSwimmer = locomotion === 'swim';

      out.speedMult = isWalker ? mp.walkMult : 1.0;
      out.accel = mp.accel;
      out.friction = mp.friction;
      out.inZone = false;
      out.zoneType = null;
      out.hot = false;
      out.hazard = false;
      out.windX = isHoverOrFly ? windForceX * 0.45 : windForceX;
      out.windY = isHoverOrFly ? windForceY * 0.45 : windForceY;

      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const dx = x - z.x, dy = y - z.y;
        if (z.maxR2 === undefined) {
          const mr = z.rx > z.ry ? z.rx : z.ry;
          z.cosN = Math.cos(-(z.rot || 0));
          z.sinN = Math.sin(-(z.rot || 0));
          z.invRx2 = 1 / (z.rx * z.rx);
          z.invRy2 = 1 / (z.ry * z.ry);
          z.maxR2 = mr * mr;
          z._prevRot = z.rot;
        } else if (z._prevRot !== undefined && z._prevRot !== z.rot) {
          z.cosN = Math.cos(-(z.rot || 0));
          z.sinN = Math.sin(-(z.rot || 0));
          z._prevRot = z.rot;
        }
        if (dx * dx + dy * dy > z.maxR2) continue;
        const lx = dx * z.cosN - dy * z.sinN;
        const ly = dx * z.sinN + dy * z.cosN;
        if ((lx * lx) * z.invRx2 + (ly * ly) * z.invRy2 <= 1.0) {
          out.inZone = true;
          out.zoneType = z.type;
          if (z.type === 'lava') {
            out.hot = z.hot;
            if (z.hot && !isHoverOrFly) {
              out.speedMult *= mp.zoneWalkMult;
              out.hazard = true;
            } else {
              // Cooled basalt crust = crisp safe sprint footing!
              out.speedMult *= 1.06;
            }
          } else if (z.type === 'water' || z.type === 'bog') {
            if (isWalker) {
              out.speedMult *= mp.zoneWalkMult;
              out.friction = 14.0;
            } else if (isSwimmer) {
              out.speedMult *= 1.24;
            }
          } else if (z.type === 'quicksand') {
            if (isWalker) { out.speedMult *= mp.zoneWalkMult; out.friction = 15.0; }
          } else if (z.type === 'icesheet') {
            if (!isHoverOrFly) { out.accel = 2.8; out.friction = 0.85; out.speedMult *= mp.zoneWalkMult; }
          } else if (z.type === 'boost' || z.type === 'sanctum' || z.type === 'gravwell') {
            out.speedMult *= mp.zoneWalkMult;
            if (z.type === 'gravwell') { out.accel = 3.2; out.friction = 0.9; }
          } else if (z.type === 'moss') {
            if (isWalker) out.speedMult *= mp.zoneWalkMult;
          }
          break;
        }
      }
      return out;
    }

    // Unified Zero-Alloc Locomotion-Aware Movement Stepper!
    // Automatically gives Water/Swamp drag, Space zero-G drift, Ice slide, Volcano hot/cool lava, Storm wind!
    function stepMovement(ent, inputX, inputY, baseSpeed, dt, bounds = null, onHazard = null) {
      if (ent.vx === undefined) ent.vx = 0;
      if (ent.vy === undefined) ent.vy = 0;
      const loco = ent.locomotion || 'walk';
      const surf = sampleSurface(ent.x, ent.y, loco, _surfScratch);

      const inLen = Math.hypot(inputX, inputY);
      const nx = inLen > 0.001 ? inputX / Math.max(1, inLen) : 0;
      const ny = inLen > 0.001 ? inputY / Math.max(1, inLen) : 0;
      const targetSpd = baseSpeed * surf.speedMult;

      if (inLen > 0.05) {
        const blend = 1 - Math.exp(-surf.accel * dt);
        ent.vx += (nx * targetSpd - ent.vx) * blend;
        ent.vy += (ny * targetSpd - ent.vy) * blend;
      } else {
        const damp = Math.exp(-surf.friction * dt);
        ent.vx *= damp;
        ent.vy *= damp;
        if (Math.abs(ent.vx) < 0.5) ent.vx = 0;
        if (Math.abs(ent.vy) < 0.5) ent.vy = 0;
      }

      // Apply Storm Peaks crosswind push
      if (surf.windX !== 0 || surf.windY !== 0) {
        ent.vx += surf.windX * dt;
        ent.vy += surf.windY * dt;
      }

      // Cap velocity cleanly
      const maxSpd = targetSpd * 1.32;
      const curSpd = Math.hypot(ent.vx, ent.vy);
      if (curSpd > maxSpd && curSpd > 0.001) {
        ent.vx = (ent.vx / curSpd) * maxSpd;
        ent.vy = (ent.vy / curSpd) * maxSpd;
      }

      ent.x += ent.vx * dt;
      ent.y += ent.vy * dt;

      if (bounds) {
        const r = ent.r || ent.radius || 14;
        const bx = bounds.x || 0, by = bounds.y || 0;
        const bw = bounds.width || bounds.w || 640, bh = bounds.height || bounds.h || 480;
        if (ent.x < bx + r) { ent.x = bx + r; ent.vx = Math.abs(ent.vx) * 0.3; }
        if (ent.x > bx + bw - r) { ent.x = bx + bw - r; ent.vx = -Math.abs(ent.vx) * 0.3; }
        if (ent.y < by + r) { ent.y = by + r; ent.vy = Math.abs(ent.vy) * 0.3; }
        if (ent.y > by + bh - r) { ent.y = by + bh - r; ent.vy = -Math.abs(ent.vy) * 0.3; }
      }

      if (surf.hazard && onHazard && !ent.lavaImmune) {
        ent._hazT = (ent._hazT || 0) + dt;
        if (ent._hazT >= 0.85) {
          ent._hazT = 0;
          onHazard(ent, surf.zoneType);
        }
      } else if (ent._hazT) {
        ent._hazT = Math.max(0, ent._hazT - dt * 2);
      }

      return surf;
    }

    // Renders biome-specific surface patches (Water pools, Swamp bogs, Hot/Cool pulsing Lava, Ice sheets, Gravity wells, Boost pads!)
    function renderZones(ctx, time, scale = 1) {
      if (zones.length === 0) return;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.rotate(z.rot);

        if (z.type === 'water' || z.type === 'bog') {
          const isBog = z.type === 'bog';
          ctx.fillStyle = isBog ? 'rgba(54, 98, 22, 0.56)' : 'rgba(14, 116, 174, 0.54)';
          ctx.strokeStyle = isBog ? 'rgba(163, 230, 53, 0.65)' : 'rgba(125, 211, 252, 0.65)';
          ctx.lineWidth = 2.0 * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
          // Animated ripples / bubbling bog rings
          const rip = 0.45 + ((time * 0.45 + z.phase) % 0.50);
          ctx.globalAlpha = (1 - rip) * 0.85;
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx * rip, z.ry * rip, 0, 0, TWO_PI); ctx.stroke();
        } else if (z.type === 'lava') {
          // Pulses between HOT molten orange (dangerous + slows) & COOL darkened basalt crust (safe!)
          const pulse = 0.5 + 0.5 * Math.sin(time * 0.85 + z.phase);
          if (z.hot) {
            blitGlow(ctx, 0, 0, z.rx * 1.25, '#ff4500', 0.34 + pulse * 0.22);
            ctx.fillStyle = 'rgba(234, 88, 12, 0.62)';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2.4 * scale;
            ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
            ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
            ctx.beginPath(); ctx.ellipse(0, 0, z.rx * 0.55, z.ry * 0.55, 0, 0, TWO_PI); ctx.fill();
          } else {
            ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
            ctx.strokeStyle = 'rgba(255, 107, 26, 0.42)';
            ctx.lineWidth = 1.6 * scale;
            ctx.setLineDash([6 * scale, 5 * scale]);
            ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (z.type === 'icesheet') {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)';
          ctx.lineWidth = 1.8 * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.moveTo(-z.rx * 0.45, -z.ry * 0.2); ctx.lineTo(z.rx * 0.35, z.ry * 0.25); ctx.stroke();
        } else if (z.type === 'quicksand') {
          ctx.fillStyle = 'rgba(146, 64, 14, 0.52)';
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
          ctx.lineWidth = 1.8 * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
          ctx.beginPath(); ctx.arc(0, 0, z.ry * (0.55 - ((time * 0.3 + z.phase) % 0.45)), 0, TWO_PI); ctx.stroke();
        } else if (z.type === 'gravwell' || z.type === 'sanctum' || z.type === 'boost') {
          const col = z.type === 'boost' ? '#ff2e93' : (z.type === 'sanctum' ? '#facc15' : '#00f0ff');
          blitGlow(ctx, 0, 0, z.rx * 1.15, col, 0.24);
          ctx.strokeStyle = col; ctx.globalAlpha = 0.58; ctx.lineWidth = 2 * scale;
          ctx.setLineDash([8 * scale, 6 * scale]);
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, time * 0.4, 0, TWO_PI); ctx.stroke();
          ctx.setLineDash([]);
        } else if (z.type === 'moss') {
          ctx.fillStyle = 'rgba(22, 101, 52, 0.42)';
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
          ctx.lineWidth = 1.4 * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, z.rx, z.ry, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
    }

    function ensureWeatherArrays(w, h) {
      if (rainDrops.length === 0) {
        for (let i = 0; i < 70; i++) {
          rainDrops.push({ x: rng() * w, y: rng() * h, len: 12 + rng() * 14 });
          snowFlakes.push({ x: rng() * w, y: rng() * h, r: 1.5 + rng() * 2.5, ph: rng() * TWO_PI });
        }
      }
    }

    function ensureLightBuf(w, h) {
      const iw = Math.max(1, w | 0), ih = Math.max(1, h | 0);
      if (!lightCanvas) {
        lightCanvas = document.createElement('canvas');
        lightCtx = lightCanvas.getContext('2d');
      }
      if (lightCanvas.width !== iw || lightCanvas.height !== ih) {
        lightCanvas.width = iw;
        lightCanvas.height = ih;
      }
    }

    function populateProps(worldSize, pOpts = {}) {
      const rnd = mulberry32(pOpts.seed || 0x1A2B3C4D);
      const count = pOpts.count !== undefined ? pOpts.count : 28;
      const margin = pOpts.margin !== undefined ? pOpts.margin : 28;
      const scale = pOpts.entityScale || 1;
      const excludeFn = pOpts.excludeFn || null;
      const W = worldSize.width || 640, H = worldSize.height || 480;
      const minX = pOpts.bounds ? pOpts.bounds.x : margin;
      const minY = pOpts.bounds ? pOpts.bounds.y : margin;
      const spanW = pOpts.bounds ? pOpts.bounds.w : Math.max(60, W - margin * 2);
      const spanH = pOpts.bounds ? pOpts.bounds.h : Math.max(60, H - margin * 2);

      props = [];
      for (let tries = 0; tries < count * 8 && props.length < count; tries++) {
        const x = minX + rnd() * spanW;
        const y = minY + rnd() * spanH;
        const r = ((pOpts.minRadius || 10) + rnd() * (pOpts.radiusRange || 14)) * scale;
        if (excludeFn && excludeFn(x, y, r)) continue;
        props.push({ x, y, r, rot: rnd() * TWO_PI, phase: rnd() * TWO_PI, variant: (rnd() * 3) | 0 });
      }
      return props;
    }

    function update(dt, viewSize) {
      elapsed += dt;
      if (lightningAlpha > 0) lightningAlpha = Math.max(0, lightningAlpha - dt * 2.5);

      // Update thermal hot/cool lava cycles (~7.4s period) & Storm Peaks periodic wind gusts
      const mp = getMoveProfile();
      for (let i = 0; i < zones.length; i++) {
        if (zones[i].type === 'lava') {
          zones[i].hot = Math.sin(elapsed * 0.85 + zones[i].phase) > -0.15;
        }
      }
      if (mp.windStrength) {
        windAngle += dt * 0.28;
        const gust = Math.max(0, Math.sin(elapsed * 0.95));
        const mag = mp.windStrength * gust;
        windForceX = Math.cos(windAngle) * mag;
        windForceY = Math.sin(windAngle) * mag;
      } else {
        windForceX = 0; windForceY = 0;
      }

      if (weatherMode === 'dynamic' && !config.spaceStyle) {
        weatherTimer -= dt;
        if (weatherTimer <= 0) {
          weatherTimer = opts.weatherShiftSec || 22;
          const ord = ['dry', 'rain', 'blizzard', 'night'];
          weather = ord[(ord.indexOf(weather) + 1) % ord.length];
          if (onWeatherChange) onWeatherChange(weather, WEATHER_MODS[weather]);
        }
      }

      const w = (viewSize && viewSize.width) || 640;
      const h = (viewSize && viewSize.height) || 480;
      ensureWeatherArrays(w, h);

      if (weather === 'rain' && !config.spaceStyle) {
        if (rng() < 0.004) lightningAlpha = 0.55;
        for (let i = 0; i < rainDrops.length; i++) {
          const rd = rainDrops[i];
          rd.x -= 120 * dt; rd.y += 460 * dt;
          if (rd.y > h) { rd.y = -20; rd.x = rng() * (w + 100); }
        }
      } else if (weather === 'blizzard' && !config.spaceStyle) {
        for (let i = 0; i < snowFlakes.length; i++) {
          const sf = snowFlakes[i];
          sf.ph += dt * 3; sf.x += Math.sin(sf.ph) * 45 * dt - 35 * dt; sf.y += 95 * dt;
          if (sf.y > h) { sf.y = -10; sf.x = rng() * w; }
        }
      }
    }

    // Procedural Arena Floor Tiling (used by indoor/coliseum games like Smash TV / Tank Clash)
    function renderArenaFloor(ctx, rect, tileSize = 36, emblemTitle = null, emblemSub = null) {
      const x0 = rect.x, y0 = rect.y, w = rect.width, h = rect.height;
      const a = config.floorTileA, b = config.floorTileB;
      for (let y = y0; y < y0 + h; y += tileSize) {
        const row = ((y - y0) / tileSize) | 0;
        const th = Math.min(tileSize, y0 + h - y);
        for (let x = x0; x < x0 + w; x += tileSize) {
          const col = ((x - x0) / tileSize) | 0;
          const tw = Math.min(tileSize, x0 + w - x);
          ctx.fillStyle = ((row + col) & 1) === 0 ? a : b;
          ctx.fillRect(x, y, tw, th);
        }
      }
      ctx.strokeStyle = config.accent;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
      ctx.globalAlpha = 1;

      if (emblemTitle) {
        const cx = x0 + w * 0.5, cy = y0 + h * 0.5;
        ctx.save();
        ctx.strokeStyle = config.accent;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(cx, cy, 56, 0, TWO_PI); ctx.stroke();
        ctx.fillStyle = config.accent;
        ctx.font = 'bold 11.5px ui-monospace, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(emblemTitle, cx, cy - (emblemSub ? 7 : 0));
        if (emblemSub) ctx.fillText(emblemSub, cx, cy + 8);
        ctx.restore();
      }
    }

    // Procedural 10-Archetype Scenic Props Renderer (Zero ctx.shadowBlur!)
    const PROP_RENDERERS = Object.freeze({
      forest(ctx, p, r, time, scale) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.arc(3 * scale, 4 * scale, r, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = '#064e3b'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(-r * 0.14, -r * 0.14, r * 0.72, 0, TWO_PI); ctx.fill();
        ctx.fillStyle = '#4ade80'; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(-r * 0.24, -r * 0.24, r * 0.36, 0, TWO_PI); ctx.fill();
      },
      volcano(ctx, p, r, time, scale) {
        ctx.fillStyle = '#1c1917'; ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = p.rot + (k * TWO_PI) / 6, rr = r * ((k & 1) ? 0.78 : 1.0);
          if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        if (p.variant === 0) blitGlow(ctx, 0, 0, r * (1.2 + Math.sin(time * 4 + p.phase) * 0.2), '#ff4500', 0.55);
      },
      desert(ctx, p, r, time, scale) {
        if (p.variant === 0) {
          ctx.fillStyle = '#15803d'; ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.2 * scale;
          ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, TWO_PI); ctx.arc(-r * 0.45, -r * 0.15, r * 0.28, 0, TWO_PI); ctx.arc(r * 0.42, r * 0.12, r * 0.26, 0, TWO_PI); ctx.fill(); ctx.stroke();
        } else {
          ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.4 * scale;
          drawRR(ctx, -r * 0.85, -r * 0.6, r * 1.7, r * 1.2, r * 0.35); ctx.fill(); ctx.stroke();
        }
      },
      glacier(ctx, p, r, time, scale) {
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(186,230,253,0.40)'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.5 * scale;
        ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(0, -r * 0.85); ctx.lineTo(-r, -r * 0.2); ctx.lineTo(-r * 0.3, r * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      },
      reef(ctx, p, r, time, scale) {
        const pulse = 1 + Math.sin(time * 2.5 + p.phase) * 0.12;
        ctx.strokeStyle = 'rgba(186,230,253,0.34)'; ctx.lineWidth = 1.5 * scale;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.22 * pulse, 0, TWO_PI); ctx.stroke();
        ctx.fillStyle = '#0f2942'; ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TWO_PI); ctx.fill();
      },
      space(ctx, p, r, time, scale) {
        blitGlow(ctx, 0, 0, r * 1.4, '#00f0ff', 0.42);
        ctx.rotate(time * 0.6 + p.rot);
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 1.6 * scale;
        ctx.strokeRect(-r * 0.5, -r * 0.5, r, r);
      },
      cyber(ctx, p, r, time, scale) {
        blitGlow(ctx, 0, 0, r * 1.4, '#ff2e93', 0.42);
        ctx.rotate(time * 0.6 + p.rot);
        ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 1.6 * scale;
        ctx.strokeRect(-r * 0.5, -r * 0.5, r, r);
      },
      sanctum(ctx, p, r, time, scale) {
        blitGlow(ctx, 0, 0, r * 1.3, '#facc15', 0.48);
        ctx.fillStyle = '#1e1b4b'; ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.6 * scale;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TWO_PI); ctx.fill(); ctx.stroke();
      },
      swamp(ctx, p, r, time, scale) {
        const pulse = 0.85 + Math.sin(time * 3.5 + p.phase) * 0.15;
        blitGlow(ctx, 0, 0, r * 1.3 * pulse, '#84cc16', 0.45);
        ctx.fillStyle = '#14532d'; ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 1.5 * scale;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, TWO_PI); ctx.fill(); ctx.stroke();
      },
      default(ctx, p, r, time, scale) {
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.6 * scale;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TWO_PI); ctx.fill(); ctx.stroke();
        if (Math.floor(time * 6 + p.phase) % 5 === 0) blitGlow(ctx, 0, 0, r * 1.5, '#60a5fa', 0.55);
      }
    });

    function renderProps(ctx, time, scale = 1) {
      const fn = PROP_RENDERERS[config.propType || 'space'] || PROP_RENDERERS.default;
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        fn(ctx, p, p.r, time, scale);
        ctx.restore();
      }
    }

    // Screen-Space Procedural Weather Overlay (Night Headlights, Rain, Snow, Lightning)
    function renderWeather(ctx, viewSize, lightSources = null, viewport = null) {
      if (config.spaceStyle) return;
      const w = viewSize.width, h = viewSize.height;

      if (weather === 'night') {
        ensureLightBuf(w, h);
        if (!lightCanvas._coneSprite) {
          const cs = document.createElement('canvas');
          cs.width = 180; cs.height = 140;
          const cg = cs.getContext('2d');
          const g = cg.createRadialGradient(12, 70, 4, 80, 70, 130);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          cg.fillStyle = g;
          cg.beginPath();
          cg.moveTo(8, 60); cg.lineTo(175, 2); cg.lineTo(175, 138); cg.lineTo(8, 80);
          cg.closePath(); cg.fill();
          lightCanvas._coneSprite = cs;
        }
        const coneSprite = lightCanvas._coneSprite;
        lightCtx.globalCompositeOperation = 'source-over';
        lightCtx.fillStyle = 'rgba(4, 7, 16, 0.78)';
        lightCtx.fillRect(0, 0, w, h);
        lightCtx.globalCompositeOperation = 'destination-out';
        if (lightSources) {
          for (let i = 0; i < lightSources.length; i++) {
            const src = lightSources[i];
            if (!src || src.disabled) continue;
            if (viewport && viewport.worldToScreen) viewport.worldToScreen(src, ptScratch);
            else { ptScratch.x = src.x; ptScratch.y = src.y; }
            lightCtx.save();
            lightCtx.translate(ptScratch.x, ptScratch.y);
            lightCtx.rotate(src.ang || 0);
            lightCtx.drawImage(coneSprite, 0, -70);
            lightCtx.restore();
          }
        }
        ctx.drawImage(lightCanvas, 0, 0);
      }

      if (weather === 'rain') {
        ctx.strokeStyle = 'rgba(186,230,253,0.42)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < rainDrops.length; i++) {
          const rd = rainDrops[i];
          ctx.moveTo(rd.x, rd.y); ctx.lineTo(rd.x - 4, rd.y + rd.len);
        }
        ctx.stroke();
      } else if (weather === 'blizzard') {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (let i = 0; i < snowFlakes.length; i++) {
          const sf = snowFlakes[i];
          ctx.beginPath(); ctx.arc(sf.x, sf.y, sf.r, 0, TWO_PI); ctx.fill();
        }
      }

      if (lightningAlpha > 0) {
        ctx.fillStyle = `rgba(255,255,255,${lightningAlpha})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    return {
      get config() { return config; },
      get props() { return props; },
      get zones() { return zones; },
      get movementProfile() { return getMoveProfile(); },
      get weather() { return weather; },
      get weatherMod() { return WEATHER_MODS[weather] || WEATHER_MODS.dry; },
      get weatherMode() { return weatherMode; },
      get monsterTheme() { return config.monsterTheme; },

      setLand(landOrId) {
        config = typeof landOrId === 'object' && landOrId ? landOrId : get(landOrId);
        const mp = getMoveProfile();
        for (let i = 0; i < zones.length; i++) zones[i].type = mp.zoneType;
        return config;
      },
      setWeatherMode(mode) {
        weatherMode = mode || 'dry';
        weather = weatherMode === 'dynamic' ? 'dry' : weatherMode;
        weatherTimer = opts.weatherShiftSec || 22;
      },
      populateProps,
      populateZones,
      sampleSurface,
      stepMovement,
      update,
      renderArenaFloor,
      renderZones,
      renderProps,
      renderWeather,
      destroy() {
        props = [];
        if (lightCanvas) {
          if (lightCanvas._coneSprite) { lightCanvas._coneSprite.width = 0; lightCanvas._coneSprite.height = 0; lightCanvas._coneSprite = null; }
          lightCanvas.width = 0; lightCanvas.height = 0; lightCanvas = null; lightCtx = null;
        }
      }
    };
  }

  NS.Lands = Object.freeze({
    CONFIGS,
    MOVEMENT_PROFILES,
    WEATHER_MODS,
    PROP_TYPES,
    define,
    get,
    synthesize,
    create: createLand,
    clearCaches: () => {
      for (const cv of _glowCache.values()) { if (cv) { cv.width = 0; cv.height = 0; } }
      _glowCache.clear();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

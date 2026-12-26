/**
 * MDC Core — Standardised Settings, Setup Presets & Collapsible Customisations (v2.3.4)
 * Zero cross-dependencies (C_e = 0). Strategy + Observer + Dependency Inversion.
 *
 * Standardised Page Architecture rendered by mountScope():
 *   1. TOP BAR (Always Visible): 6-Tier Setup Presets (BASIC, ADVANCED, HULK, TITAN, UNIVERSE, LUDICROUS)
 *      + live resolved summary strip. Selecting a preset applies its defaults to all AUTO customisations.
 *   2. CONTROLS & PLAYERS (Always Visible, Outside Customisations): Players, Control Scheme,
 *      Touch Pods, Pod Spacing & Fat Fingers — never overwritten by Setup Presets.
 *   3. CUSTOMISATIONS (Collapsed by Default, Expandable): Logically grouped sub-cards
 *      (Match & AI, World & Visuals, Audio & Feedback) with live override badge & Reset-to-AUTO button.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  /* --------------------------------------------------------------------------
     1. STORAGE ADAPTERS (DEPENDENCY INVERSION)
     -------------------------------------------------------------------------- */
  function createLocalStorageAdapter(key) {
    const k = `mdc_core_${key}`;
    return {
      load() { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (_) { return null; } },
      save(obj) { try { localStorage.setItem(k, JSON.stringify(obj)); } catch (_) {} }
    };
  }

  const MemoryStorageAdapter = Object.freeze({ load: () => null, save: () => {} });

  /* --------------------------------------------------------------------------
     1B. CANONICAL ARENA SIZE LADDER (LARGE 1x -> LUDICROUS 8.5x -> OMEGA 17x -> GALACTIC 34x)
         Doubles the previous biggest tier (LUDICROUS 8.5x) twice: OMEGA (17x) & GALACTIC (34x).
     -------------------------------------------------------------------------- */
  const ARENA_SIZES = Object.freeze({
    large:      Object.freeze({ id: 'large',      label: 'LARGE',      short: '1×',    scale: 1.0  }),
    massive:    Object.freeze({ id: 'massive',    label: 'MASSIVE',    short: '1.75×', scale: 1.75 }),
    titan:      Object.freeze({ id: 'titan',      label: 'TITAN',      short: '2.75×', scale: 2.75 }),
    ridiculous: Object.freeze({ id: 'ridiculous', label: 'RIDICULOUS', short: '4.25×', scale: 4.25 }),
    ludicrous:  Object.freeze({ id: 'ludicrous',  label: 'LUDICROUS',  short: '8.5×',  scale: 8.5  }),
    omega:      Object.freeze({ id: 'omega',      label: 'OMEGA',      short: '17×',   scale: 17.0 }),
    galactic:   Object.freeze({ id: 'galactic',   label: 'GALACTIC',   short: '34×',   scale: 34.0 })
  });

  const ARENA_SIZE_ORDER = Object.freeze([
    'large', 'massive', 'titan', 'ridiculous', 'ludicrous', 'omega', 'galactic'
  ]);

  function getArenaScale(sizeKeyOrNum) {
    if (typeof sizeKeyOrNum === 'number' && Number.isFinite(sizeKeyOrNum) && sizeKeyOrNum > 0) {
      return sizeKeyOrNum;
    }
    const entry = ARENA_SIZES[String(sizeKeyOrNum || 'large').toLowerCase()];
    return entry ? entry.scale : 1.0;
  }

  function getArenaMetrics(sizeKeyOrNum, baseCellSize = 64) {
    const scale = getArenaScale(sizeKeyOrNum);
    return {
      scale,
      entityScale:  Math.pow(scale, 0.72), // Readable entities even at 17x and 34x
      speedScale:   Math.pow(scale, 0.65), // Sub-linear cruise speed scaling
      gridCellSize: Math.max(baseCellSize, Math.round(baseCellSize * scale)),
      showLocator:  scale >= 2.2
    };
  }

  /* --------------------------------------------------------------------------
     2. 6 CANONICAL SETUP PRESETS (BASIC -> LUDICROUS, SCALING 0 -> 12 BOTS & 1x -> 34x)
     -------------------------------------------------------------------------- */
  const SETUP_PRESETS = Object.freeze({
    basic: Object.freeze({
      id: 'basic', label: 'BASIC', badge: '0 BOTS · 1×', accent: '#38bdf8',
      values: Object.freeze({
        bots: 0, difficulty: 'rookie', speed: 1.0, juice: 0.5,
        arenaSize: 'large', worldScale: 1.0, land: 'ocean-tactical', edgeWrap: 'wrap', spacing: 'wide'
      })
    }),
    advanced: Object.freeze({
      id: 'advanced', label: 'ADVANCED', badge: '4 BOTS · 1.75×', accent: '#00f0ff',
      values: Object.freeze({
        bots: 4, difficulty: 'veteran', speed: 1.0, juice: 1.0,
        arenaSize: 'massive', worldScale: 1.75, land: 'emerald-forest', edgeWrap: 'wrap', spacing: 'wide'
      })
    }),
    hulk: Object.freeze({
      id: 'hulk', label: 'HULK', badge: '6 BOTS · 2.75×', accent: '#39ff14',
      values: Object.freeze({
        bots: 6, difficulty: 'veteran', speed: 1.2, juice: 1.0,
        arenaSize: 'titan', worldScale: 2.75, land: 'toxic-swamp', edgeWrap: 'contain', spacing: 'wide'
      })
    }),
    titan: Object.freeze({
      id: 'titan', label: 'TITAN', badge: '8 BOTS · 4.25×', accent: '#facc15',
      values: Object.freeze({
        bots: 8, difficulty: 'apex', speed: 1.3, juice: 1.4,
        arenaSize: 'ridiculous', worldScale: 4.25, land: 'volcano-caldera', edgeWrap: 'wrap', spacing: 'wide'
      })
    }),
    universe: Object.freeze({
      id: 'universe', label: 'UNIVERSE', badge: '10 BOTS · 17×', accent: '#c084fc',
      values: Object.freeze({
        bots: 10, difficulty: 'apex', speed: 1.45, juice: 1.4,
        arenaSize: 'omega', worldScale: 17.0, land: 'obsidian-neon', edgeWrap: 'wrap', spacing: 'extra-wide'
      })
    }),
    ludicrous: Object.freeze({
      id: 'ludicrous', label: 'LUDICROUS', badge: '12 BOTS · 34×', accent: '#ff2e93',
      values: Object.freeze({
        bots: 12, difficulty: 'apex', speed: 1.6, juice: 1.4,
        arenaSize: 'galactic', worldScale: 34.0, land: 'storm-peaks', edgeWrap: 'wrap', spacing: 'extra-wide'
      })
    })
  });

  const SETUP_PRESET_ORDER = Object.freeze(['basic', 'advanced', 'hulk', 'titan', 'universe', 'ludicrous']);

  /* --------------------------------------------------------------------------
     3. OPEN/CLOSED WIDGET STRATEGY REGISTRY (O(1) MAP SYNC, ZERO LOOPS)
     -------------------------------------------------------------------------- */
  const WidgetStrategies = {
    seg(def, onSelect, signal) {
      const wrap = document.createElement('div');
      wrap.className = 'mdc-core-seg' + (def.gridCols ? ` mdc-seg-grid mdc-cols-${def.gridCols}` : '');
      const btnMap = new Map();
      const lOpts = signal ? { signal } : undefined;
      let activeBtn = null;

      const opts = Array.isArray(def.options) ? def.options : [];
      for (let i = 0; i < opts.length; i++) {
        const item = opts[i];
        const val = Array.isArray(item) ? item[0] : (item && typeof item === 'object' ? (item.value !== undefined ? item.value : item.id) : item);
        const txt = Array.isArray(item) ? item[1] : (item && typeof item === 'object' ? (item.label !== undefined ? item.label : (item.name !== undefined ? item.name : String(val))) : String(item));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = txt;
        if (val === 'auto') btn.classList.add('is-auto-opt');
        btn.addEventListener('click', () => onSelect(val), lOpts);
        btnMap.set(String(val), btn);
        wrap.appendChild(btn);
      }

      return {
        el: wrap,
        sync(val) {
          const next = btnMap.get(String(val)) || null;
          if (activeBtn === next) return;
          if (activeBtn) activeBtn.classList.remove('active');
          if (next) next.classList.add('active');
          activeBtn = next;
        }
      };
    },

    tog(def, onSelect, signal) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mdc-core-tog';
      let current = false;
      btn.addEventListener('click', () => onSelect(!current), signal ? { signal } : undefined);
      return {
        el: btn,
        sync(val) {
          current = Boolean(val);
          btn.classList.toggle('on', current);
          btn.textContent = `${def.label}: ${current ? 'ON' : 'OFF'}`;
        }
      };
    },

    range(def, onSelect, signal) {
      const row = document.createElement('div');
      row.className = 'mdc-core-range-row';
      const inp = document.createElement('input');
      inp.type = 'range'; inp.min = def.min; inp.max = def.max; inp.step = def.step || 0.05;
      const valEl = document.createElement('span');
      valEl.className = 'mdc-core-range-val';
      inp.addEventListener('input', () => onSelect(Number(inp.value)), signal ? { signal } : undefined);
      row.appendChild(inp); row.appendChild(valEl);
      return {
        el: row,
        sync(val) {
          inp.value = val;
          valEl.textContent = def.fmt ? def.fmt(val) : String(val);
        }
      };
    }
  };

  /* --------------------------------------------------------------------------
     4. STANDARDISED FIELD PRESETS (CONSISTENT 0..12 BOTS & AUTO DEFAULTS)
     -------------------------------------------------------------------------- */
  const Presets = Object.freeze({
    // Controls & Players Section (always visible OUTSIDE Customisations)
    players: (o = {}) => {
      const min = o.min !== undefined ? o.min : 1;
      const max = o.max || 4;
      const options = o.options || [];
      if (options.length === 0) {
        for (let p = min; p <= max; p++) {
          options.push([p, p === 0 ? '0P WATCH' : `${p}P`]);
        }
      }
      return {
        key: o.key || 'players', type: 'seg', label: o.label || 'PLAYERS',
        options, default: o.default !== undefined ? o.default : (min === 0 ? 1 : 2),
        section: 'controls', group: 'Controls & Players',
        scopes: o.scopes || ['start', 'pause']
      };
    },

    controls: (o = {}) => ({
      key: 'controlStyle', type: 'seg', label: o.label || 'CONTROL SCHEME',
      options: o.options || [
        ['auto', 'AUTO'], ['arcade-deck', 'STICK'], ['finger-tow', 'TOW'],
        ['twin-stick', 'TWIN'], ['tactical-direct', 'TACTICAL']
      ],
      default: o.default || 'auto',
      autoValue: o.autoValue || 'arcade-deck',
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    pointerMode: (o = {}) => ({
      key: 'pointerMode', type: 'seg', label: o.label || 'MOUSE & TRACKPAD (DESKTOP)',
      options: o.options || [
        ['auto', 'AUTO'],
        ['mouse-aim', 'MOUSE AIM'],
        ['cursor-follow', 'TRACKPAD GLIDE'],
        ['drag-steer', 'DRAG STEER'],
        ['off', 'KEYS ONLY']
      ],
      gridCols: o.gridCols || 5,
      default: o.default || 'auto',
      autoValue: o.autoValue || 'auto',
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    keybinds: (o = {}) => ({
      key: o.key || 'keybinds',
      type: 'slot',
      label: o.label || '⌨️ KEYBOARD, MOUSE & TRACKPAD KEYS',
      badge: o.badge || 'CONFIGURE',
      collapsible: o.collapsible !== false,
      default: null,
      persist: false,
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    touchUI: (o = {}) => ({
      key: 'touchUI', type: 'seg', label: o.label || 'TOUCH PODS',
      options: [['auto', 'AUTO'], ['on', 'ON'], ['off', 'OFF']],
      default: o.default || 'auto',
      autoValue: o.autoValue || 'auto',
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    spacing: (o = {}) => ({
      key: 'spacing', type: 'seg', label: o.label || 'POD SPACING',
      options: [['auto', 'AUTO'], ['compact', 'COMPACT'], ['wide', 'WIDE'], ['extra-wide', 'X-WIDE']],
      default: o.default || 'auto',
      autoValue: o.autoValue || 'wide',
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    fatFingers: (o = {}) => ({
      key: 'fatFingers', type: 'tog', label: o.label || 'FAT FINGERS (2× GAP)',
      default: !!o.default,
      section: 'controls', group: 'Controls & Players',
      scopes: o.scopes || ['start', 'pause']
    }),

    // Customisations — Match & AI Group (all screens go up to 12 bots, AUTO default)
    bots: (o = {}) => ({
      key: o.key || 'bots', type: 'seg', label: o.label || 'AI BOTS (UP TO 12)',
      options: o.options || [['auto', 'AUTO'], [0, '0'], [4, '4'], [8, '8'], [12, '12']],
      default: o.default !== undefined ? o.default : 'auto',
      autoValue: o.autoValue !== undefined ? o.autoValue : 4,
      section: 'custom', group: 'Match & AI',
      scopes: o.scopes || ['start', 'pause']
    }),

    difficulty: (o = {}) => ({
      key: 'difficulty', type: 'seg', label: o.label || 'AI DIFFICULTY',
      options: o.options || [['auto', 'AUTO'], ['rookie', 'ROOKIE'], ['veteran', 'VETERAN'], ['apex', 'APEX']],
      default: o.default || 'auto',
      autoValue: o.autoValue || 'veteran',
      section: 'custom', group: 'Match & AI',
      scopes: o.scopes || ['start', 'pause']
    }),

    speed: (o = {}) => ({
      key: 'speed', type: 'seg', label: o.label || 'GAME SPEED',
      options: o.options || [['auto', 'AUTO'], [1.0, '1×'], [1.3, '1.3×'], [1.6, '1.6×']],
      default: o.default !== undefined ? o.default : 'auto',
      autoValue: o.autoValue !== undefined ? o.autoValue : 1.0,
      section: 'custom', group: 'Match & AI',
      scopes: o.scopes || ['start', 'pause']
    }),

    // Backwards-compatible aliases
    aiFill: (o = {}) => ({
      key: 'aiFill', type: 'tog', label: o.label || 'AI FILL',
      default: o.default !== false,
      section: 'custom', group: 'Match & AI',
      scopes: o.scopes || ['start', 'pause']
    }),

    arenaSize: (o = {}) => ({
      key: 'arenaSize', type: 'seg', label: o.label || 'ARENA SIZE (1× TO 34×)',
      options: o.options || [
        ['auto', 'AUTO'],
        ['large', 'LARGE 1×'],
        ['massive', 'MASSIVE 1.8×'],
        ['titan', 'TITAN 2.8×'],
        ['ridiculous', 'RIDIC 4.3×'],
        ['ludicrous', 'LUDIC 8.5×'],
        ['omega', 'OMEGA 17×'],
        ['galactic', 'GALACTIC 34×']
      ],
      gridCols: o.gridCols || 4,
      default: o.default || 'auto',
      autoValue: o.autoValue || 'massive',
      section: 'custom', group: 'World & Visuals',
      scopes: o.scopes || ['start', 'pause']
    }),
    edgeWrap: (o = {}) => ({
      key: 'edgeWrap', type: 'seg', label: o.label || 'AREA EDGES',
      options: o.options || [['auto', 'AUTO'], ['wrap', 'WRAP AROUND'], ['contain', 'CONTAIN WALLS']],
      default: o.default || 'auto',
      autoValue: o.autoValue || 'wrap',
      section: 'custom', group: 'World & Visuals',
      scopes: o.scopes || ['start', 'pause']
    }),

    // Customisations — World & Visuals Group
    land: (o = {}) => {
      const list = o.lands || [
        ['ocean-tactical', 'OCEAN'], ['volcano-caldera', 'VOLCANO'],
        ['emerald-forest', 'FOREST'], ['frozen-glacier', 'GLACIER'],
        ['desert-dunes', 'DESERT'], ['storm-peaks', 'STORM'],
        ['obsidian-neon', 'SPACE'], ['mythic-ink', 'SANCTUM'],
        ['retro-16bit', 'CYBER'], ['toxic-swamp', 'SWAMP']
      ];
      return {
        key: o.key || 'land', type: 'seg', label: o.label || 'LAND / BIOME (10 WORLDS)',
        options: [['auto', 'AUTO']].concat(list),
        gridCols: o.gridCols || 4,
        default: o.default || 'auto',
        autoValue: o.autoValue || 'ocean-tactical',
        section: 'custom', group: 'World & Visuals',
        scopes: o.scopes || ['start', 'pause']
      };
    },

    juice: (o = {}) => ({
      key: 'juice', type: 'seg', label: o.label || 'JUICE & FX INTENSITY',
      options: o.options || [['auto', 'AUTO'], [0, 'OFF'], [0.5, 'LOW'], [1.0, 'FULL'], [1.4, 'MAX']],
      default: o.default !== undefined ? o.default : 'auto',
      autoValue: o.autoValue !== undefined ? o.autoValue : 1.0,
      section: 'custom', group: 'World & Visuals',
      scopes: o.scopes || ['start', 'pause']
    }),

    crt: (o = {}) => ({
      key: 'crt', type: 'tog', label: o.label || 'CRT SCANLINES',
      default: !!o.default,
      section: 'custom', group: 'World & Visuals',
      scopes: o.scopes || ['start', 'pause']
    }),

    // Customisations — Audio & Feedback Group
    audio: (o = {}) => ({
      key: 'audio', type: 'tog', label: o.label || 'AUDIO SFX',
      default: o.default !== false,
      section: 'custom', group: 'Audio & Feedback',
      scopes: o.scopes || ['start', 'pause']
    }),

    haptics: (o = {}) => ({
      key: 'haptics', type: 'tog', label: o.label || 'HAPTICS',
      default: o.default !== false,
      section: 'custom', group: 'Audio & Feedback',
      scopes: o.scopes || ['start', 'pause']
    }),

    screenShake: (o = {}) => ({
      key: 'screenShake', type: 'tog', label: o.label || 'SCREEN SHAKE',
      default: o.default !== false,
      section: o.section || 'custom', group: o.group || 'Audio & Feedback',
      scopes: o.scopes || ['start', 'pause']
    })
  });

  /* --------------------------------------------------------------------------
     5. SAFE COERCION (PRESERVES MIXED 'auto' + NUMERIC OPTIONS)
     -------------------------------------------------------------------------- */
  function coerceValue(def, rawVal) {
    if (def.type === 'seg' && Array.isArray(def.options)) {
      for (let i = 0; i < def.options.length; i++) {
        const item = def.options[i];
        const optVal = Array.isArray(item) ? item[0] : (item && typeof item === 'object' ? (item.value !== undefined ? item.value : item.id) : item);
        if (optVal === rawVal || String(optVal) === String(rawVal)) return optVal;
      }
      return def.default;
    }
    if (typeof def.default === 'number') {
      const n = Number(rawVal);
      if (!Number.isFinite(n)) return def.default;
      if (def.type === 'range') {
        const lo = Number.isFinite(def.min) ? def.min : -Infinity;
        const hi = Number.isFinite(def.max) ? def.max : Infinity;
        return n < lo ? lo : n > hi ? hi : n;
      }
      return n;
    }
    if (typeof def.default === 'boolean') return Boolean(rawVal);
    return rawVal;
  }

  /* --------------------------------------------------------------------------
     6. SETTINGS INSTANCE FACTORY
     -------------------------------------------------------------------------- */
  function createSettings(opts = {}) {
    const storage = opts.storage || (opts.storageKey ? createLocalStorageAdapter(opts.storageKey) : MemoryStorageAdapter);
    const schema = opts.schema || [];
    const usePresets = opts.presets !== undefined ? !!opts.presets : false;
    const defaultPreset = (opts.defaultPreset && SETUP_PRESETS[opts.defaultPreset]) ? opts.defaultPreset : 'advanced';

    // Merge optional per-game preset value overrides cleanly
    const presetOverrides = opts.presetOverrides || null;
    const activePresets = {};
    for (let i = 0; i < SETUP_PRESET_ORDER.length; i++) {
      const pid = SETUP_PRESET_ORDER[i];
      const base = SETUP_PRESETS[pid];
      const ov = presetOverrides && presetOverrides[pid];
      activePresets[pid] = ov
        ? { id: base.id, label: ov.label || base.label, badge: ov.badge || base.badge, accent: ov.accent || base.accent, values: Object.assign({}, base.values, ov.values || ov) }
        : base;
    }

    const defs = new Map();
    const values = {};
    const bindings = new Map();
    const slots = new Map();
    const observers = new Map();
    const anyObservers = opts.onChange ? [opts.onChange] : [];
    const presetBindings = [];    // Sync top 6-tile preset pickers across scopes
    const summaryBindings = [];   // Sync resolved preset summary strips across scopes
    const badgeBindings = [];     // Sync customisations override count badge
    const twoPBindings = [];      // Sync centralized 2P · NO AI quick-mode button across scopes

    function isTwoPlayerNoAI() {
      if (!defs.has('players') || Number(values.players) !== 2) return false;
      if (defs.has('bots') && Number(resolveKey('bots')) !== 0) return false;
      if (defs.has('aiFill') && values.aiFill) return false;
      return true;
    }
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;

    const saved = storage.load();
    if (usePresets) {
      const savedPreset = saved && saved.setupPreset;
      values.setupPreset = (savedPreset && activePresets[savedPreset]) ? savedPreset : defaultPreset;
    }

    for (let i = 0; i < schema.length; i++) {
      const def = schema[i];
      defs.set(def.key, def);
      bindings.set(def.key, []);
      values[def.key] = (saved && saved[def.key] !== undefined && def.persist !== false)
        ? coerceValue(def, saved[def.key])
        : def.default;
    }

    function getActivePresetObj() {
      return activePresets[values.setupPreset || defaultPreset] || activePresets.advanced;
    }

    function resolveKey(key) {
      const def = defs.get(key);
      const raw = values[key];
      if (raw !== 'auto') return raw;
      const preset = getActivePresetObj();
      if (usePresets && preset && preset.values && preset.values[key] !== undefined) {
        return preset.values[key];
      }
      if (def && def.autoValue !== undefined) return def.autoValue;
      return raw;
    }

    function countCustomOverrides() {
      let n = 0;
      for (let i = 0; i < schema.length; i++) {
        const def = schema[i];
        if ((def.section || 'custom') !== 'custom') continue;
        if (def.default === 'auto' && values[def.key] !== 'auto') n++;
        else if (def.default !== 'auto' && values[def.key] !== def.default) n++;
      }
      return n;
    }

    function formatSummaryChips() {
      const chips = [];
      if (defs.has('arenaSize')) {
        const aKey = String(resolveKey('arenaSize'));
        const aObj = ARENA_SIZES[aKey];
        chips.push(aObj ? `ARENA ${aObj.label} ${aObj.short}` : `ARENA ${aKey.toUpperCase()}`);
      }
      if (defs.has('bots')) chips.push(`BOTS ${resolveKey('bots')}`);
      if (defs.has('difficulty')) chips.push(`AI ${String(resolveKey('difficulty')).toUpperCase()}`);
      if (defs.has('speed')) chips.push(`${Number(resolveKey('speed')).toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}× SPD`);
      if (defs.has('juice')) {
        const j = Number(resolveKey('juice'));
        chips.push(`FX ${j === 0 ? 'OFF' : j < 0.8 ? 'LOW' : j <= 1.05 ? 'FULL' : 'MAX'}`);
      }
      if (defs.has('edgeWrap')) {
        chips.push(resolveKey('edgeWrap') === 'contain' ? 'EDGE CONTAIN' : 'EDGE WRAP');
      }
      if (defs.has('land')) {
        const lVal = String(resolveKey('land'));
        const def = defs.get('land');
        let lbl = lVal.toUpperCase();
        if (def && Array.isArray(def.options)) {
          for (let i = 0; i < def.options.length; i++) {
            const item = def.options[i];
            const ov = Array.isArray(item) ? item[0] : (item && typeof item === 'object' ? (item.value !== undefined ? item.value : item.id) : item);
            const ot = Array.isArray(item) ? item[1] : (item && typeof item === 'object' ? (item.label !== undefined ? item.label : (item.name !== undefined ? item.name : String(ov))) : String(item));
            if (String(ov) === lVal) { lbl = ot; break; }
          }
        }
        chips.push(`LAND ${lbl}`);
      }
      return chips;
    }

    function syncChrome() {
      const pid = values.setupPreset;
      for (let i = 0; i < presetBindings.length; i++) presetBindings[i].sync(pid);

      const chips = formatSummaryChips();
      const preset = getActivePresetObj();
      for (let i = 0; i < summaryBindings.length; i++) summaryBindings[i](preset, chips);

      const ovCount = countCustomOverrides();
      for (let i = 0; i < badgeBindings.length; i++) badgeBindings[i](ovCount);

      const twoPActive = isTwoPlayerNoAI();
      for (let i = 0; i < twoPBindings.length; i++) twoPBindings[i](twoPActive);
    }

    function notifyKey(key, resolvedVal) {
      const obs = observers.get(key);
      if (obs) {
        for (let i = 0; i < obs.length; i++) obs[i](resolvedVal, values[key], values);
      }
      for (let i = 0; i < anyObservers.length; i++) {
        anyObservers[i](key, resolvedVal, values);
      }
    }

    const api = {
      values,
      get: (key) => values[key],
      resolve: resolveKey,
      getSlots: (key) => slots.get(key) || [],
      getPreset: () => getActivePresetObj(),

      set(key, rawVal, silent = false) {
        if (key === 'setupPreset' && usePresets) {
          api.applyPreset(rawVal, silent);
          return;
        }
        const def = defs.get(key);
        if (!def) return;
        const val = coerceValue(def, rawVal);
        if (values[key] === val) return;
        const prevResolved = resolveKey(key);
        values[key] = val;
        storage.save(values);

        const list = bindings.get(key);
        for (let i = 0; i < list.length; i++) list[i].sync(val);
        syncChrome();

        const nextResolved = resolveKey(key);
        if (!silent && (nextResolved !== prevResolved || val !== prevResolved)) {
          notifyKey(key, nextResolved);
        }
      },

      toggle: (key) => api.set(key, !values[key]),

      // Applies one of the 6 Setup Presets cleanly without touching Controls & Players
      applyPreset(presetId, silent = false) {
        if (!usePresets || !activePresets[presetId]) return;
        const prevResolved = {};
        for (let i = 0; i < schema.length; i++) {
          const k = schema[i].key;
          prevResolved[k] = resolveKey(k);
        }

        values.setupPreset = presetId;
        // Reset custom-section AUTO fields back to 'auto' so the chosen preset takes full effect
        for (let i = 0; i < schema.length; i++) {
          const def = schema[i];
          if ((def.section || 'custom') !== 'custom') continue;
          if (def.default === 'auto' && values[def.key] !== 'auto') {
            values[def.key] = 'auto';
            const list = bindings.get(def.key);
            for (let b = 0; b < list.length; b++) list[b].sync('auto');
          }
        }
        storage.save(values);
        syncChrome();

        if (silent) return;
        notifyKey('setupPreset', presetId);
        for (let i = 0; i < schema.length; i++) {
          const k = schema[i].key;
          const nextRes = resolveKey(k);
          if (nextRes !== prevResolved[k]) notifyKey(k, nextRes);
        }
      },

      applyTwoPlayerNoAI(silent = false) {
        if (defs.has('players')) api.set('players', 2, silent);
        if (defs.has('bots')) api.set('bots', 0, silent);
        if (defs.has('aiFill')) api.set('aiFill', false, silent);
      },

      isTwoPlayerNoAI,

      resetCustomisations(silent = false) {
        for (let i = 0; i < schema.length; i++) {
          const def = schema[i];
          if ((def.section || 'custom') !== 'custom') continue;
          api.set(def.key, def.default, silent);
        }
      },

      reset(silent = false) {
        if (usePresets) values.setupPreset = defaultPreset;
        for (let i = 0; i < schema.length; i++) {
          api.set(schema[i].key, schema[i].default, silent);
        }
        syncChrome();
      },

      subscribe(key, fn) {
        let arr = observers.get(key);
        if (!arr) { arr = []; observers.set(key, arr); }
        arr.push(fn);
        return () => { const i = arr.indexOf(fn); if (i !== -1) arr.splice(i, 1); };
      },

      // Mount a single grouped list of field definitions into a parent element
      _mountFieldList(parent, fieldDefs, sig) {
        let togRow = null;
        for (let i = 0; i < fieldDefs.length; i++) {
          const def = fieldDefs[i];
          if (def.type === 'slot') {
            togRow = null;
            const slotHost = document.createElement('div');
            slotHost.className = 'mdc-core-slot-host';
            let arr = slots.get(def.key);
            if (!arr) { arr = []; slots.set(def.key, arr); }
            arr.push(slotHost);

            if (def.collapsible) {
              const subAcc = document.createElement('div');
              subAcc.className = 'mdc-core-sub-acc';
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'mdc-core-sub-acc-btn';
              btn.setAttribute('aria-expanded', 'false');

              const tl = document.createElement('span');
              tl.textContent = def.label || 'CONFIGURE';
              const tr = document.createElement('span');
              tr.className = 'mdc-acc-meta';
              const bg = document.createElement('span');
              bg.className = 'mdc-acc-badge';
              bg.textContent = def.badge || 'EDIT';
              const ch = document.createElement('span');
              ch.className = 'mdc-acc-chev';
              ch.textContent = '▾';
              tr.appendChild(bg); tr.appendChild(ch);
              btn.appendChild(tl); btn.appendChild(tr);

              const body = document.createElement('div');
              body.className = 'mdc-core-sub-acc-body collapsed';
              body.appendChild(slotHost);

              btn.addEventListener('click', () => {
                const open = body.classList.toggle('collapsed') === false;
                btn.setAttribute('aria-expanded', String(open));
                subAcc.classList.toggle('open', open);
                if (open && typeof requestAnimationFrame === 'function') {
                  requestAnimationFrame(() => {
                    if (typeof subAcc.scrollIntoView === 'function') {
                      subAcc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                  });
                }
              }, sig ? { signal: sig } : undefined);

              subAcc.appendChild(btn);
              subAcc.appendChild(body);
              parent.appendChild(subAcc);
            } else {
              parent.appendChild(slotHost);
            }
            continue;
          }
          const strat = WidgetStrategies[def.type];
          if (!strat) continue;

          const widget = strat(def, (v) => api.set(def.key, v), sig);
          widget.sync(values[def.key]);
          bindings.get(def.key).push(widget);

          if (def.type === 'tog') {
            if (!togRow) {
              togRow = document.createElement('div');
              togRow.className = 'mdc-core-tog-row';
              parent.appendChild(togRow);
            }
            togRow.appendChild(widget.el);
          } else {
            togRow = null;
            const fieldWrap = document.createElement('div');
            fieldWrap.className = 'mdc-core-field';
            if (def.label) {
              const lbl = document.createElement('div');
              lbl.className = 'mdc-core-opt-lbl';
              lbl.textContent = def.label;
              fieldWrap.appendChild(lbl);
            }
            fieldWrap.appendChild(widget.el);
            parent.appendChild(fieldWrap);
          }
        }
      },

      mountScope(containerEl, scope) {
        const host = typeof containerEl === 'string' ? document.querySelector(containerEl) : containerEl;
        if (!host) return;
        const frag = document.createDocumentFragment();
        const sig = ac ? ac.signal : undefined;
        const lOpts = sig ? { signal: sig } : undefined;

        // Partition fields for this scope into Controls (always visible) vs Customisations (collapsible)
        const controlDefs = [];
        const customGroups = new Map();
        const plainDefs = [];

        for (let i = 0; i < schema.length; i++) {
          const def = schema[i];
          if (def.scopes && !def.scopes.includes(scope)) continue;
          if (!usePresets && !def.section) {
            plainDefs.push(def);
          } else if (def.section === 'controls') {
            controlDefs.push(def);
          } else {
            const gName = def.group || 'General';
            let arr = customGroups.get(gName);
            if (!arr) { arr = []; customGroups.set(gName, arr); }
            arr.push(def);
          }
        }

        // Backwards-compatible flat mount if presets are disabled and no sections specified
        if (!usePresets && controlDefs.length === 0 && customGroups.size === 0) {
          api._mountFieldList(frag, plainDefs, sig);
          host.appendChild(frag);
          return;
        }

        // 1. TOP SETUP PRESETS BAR (6-Tier Grid + Live Resolved Summary Strip)
        if (usePresets) {
          const presetSec = document.createElement('div');
          presetSec.className = 'mdc-core-section mdc-sec-presets';

          const head = document.createElement('div');
          head.className = 'mdc-core-sec-head';
          head.textContent = 'SETUP PRESET';
          presetSec.appendChild(head);

          const grid = document.createElement('div');
          grid.className = 'mdc-core-preset-grid';
          const tileMap = new Map();
          let activeTile = null;

          for (let i = 0; i < SETUP_PRESET_ORDER.length; i++) {
            const p = activePresets[SETUP_PRESET_ORDER[i]];
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'mdc-core-preset-tile';
            tile.style.setProperty('--preset-col', p.accent);

            const tName = document.createElement('span');
            tName.className = 'mdc-preset-name';
            tName.textContent = p.label;

            const tSub = document.createElement('span');
            tSub.className = 'mdc-preset-sub';
            tSub.textContent = p.badge;

            tile.appendChild(tName);
            tile.appendChild(tSub);
            tile.addEventListener('click', () => api.applyPreset(p.id), lOpts);
            tileMap.set(p.id, tile);
            grid.appendChild(tile);
          }

          presetBindings.push({
            sync(pid) {
              const next = tileMap.get(pid) || null;
              if (activeTile === next) return;
              if (activeTile) activeTile.classList.remove('active');
              if (next) next.classList.add('active');
              activeTile = next;
            }
          });
          presetSec.appendChild(grid);

          const summary = document.createElement('div');
          summary.className = 'mdc-core-preset-summary';
          summaryBindings.push((preset, chips) => {
            summary.style.setProperty('--preset-col', preset.accent);
            summary.textContent = '';
            for (let i = 0; i < chips.length; i++) {
              const chip = document.createElement('span');
              chip.className = 'mdc-summary-chip';
              chip.textContent = chips[i];
              summary.appendChild(chip);
            }
          });
          presetSec.appendChild(summary);
          frag.appendChild(presetSec);
        }

        // 2. CONTROLS & PLAYERS SECTION (Always Visible, Outside Customisations)
        if (controlDefs.length > 0) {
          const ctrlSec = document.createElement('div');
          ctrlSec.className = 'mdc-core-section mdc-sec-controls';

          const head = document.createElement('div');
          head.className = 'mdc-core-sec-head';
          const hTitle = document.createElement('span');
          hTitle.textContent = 'CONTROLS & PLAYERS';
          const hRight = document.createElement('span');
          hRight.className = 'mdc-sec-head-right';

          const pDef = defs.get('players');
          const supports2P = pDef && Array.isArray(pDef.options) && pDef.options.some((o) => Number(Array.isArray(o) ? o[0] : o) >= 2);
          if (supports2P) {
            const btn2P = document.createElement('button');
            btn2P.type = 'button';
            btn2P.className = 'mdc-quick-2p-btn';
            btn2P.textContent = '👥 2P · NO AI';
            btn2P.title = 'Quick Mode: 2 Human Players, 0 AI Bots';
            btn2P.addEventListener('click', () => api.applyTwoPlayerNoAI(), lOpts);
            twoPBindings.push((on) => btn2P.classList.toggle('active', !!on));
            hRight.appendChild(btn2P);
          }

          const hDev = document.createElement('span');
          hDev.className = 'mdc-dev-pill';
          const isCoarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
          hDev.textContent = isCoarse ? 'TABLET / TOUCH' : 'DESKTOP · MOUSE & KEYS';
          hRight.appendChild(hDev);
          head.appendChild(hTitle);
          head.appendChild(hRight);
          ctrlSec.appendChild(head);

          api._mountFieldList(ctrlSec, controlDefs, sig);
          frag.appendChild(ctrlSec);
        }

        // 3. COLLAPSIBLE CUSTOMISATIONS ACCORDION (Logically Grouped, Collapsed by Default)
        if (customGroups.size > 0) {
          const acc = document.createElement('div');
          acc.className = 'mdc-core-accordion';

          const trigger = document.createElement('button');
          trigger.type = 'button';
          trigger.className = 'mdc-core-acc-btn';
          trigger.setAttribute('aria-expanded', 'false');

          const left = document.createElement('span');
          left.className = 'mdc-acc-title';
          left.textContent = 'CUSTOMISATIONS';

          const right = document.createElement('span');
          right.className = 'mdc-acc-meta';

          const badge = document.createElement('span');
          badge.className = 'mdc-acc-badge';
          badge.textContent = 'ALL AUTO';
          badgeBindings.push((count) => {
            badge.textContent = count === 0 ? 'ALL AUTO' : `${count} CUSTOM`;
            badge.classList.toggle('modified', count > 0);
          });

          const chev = document.createElement('span');
          chev.className = 'mdc-acc-chev';
          chev.textContent = '▾';

          right.appendChild(badge);
          right.appendChild(chev);
          trigger.appendChild(left);
          trigger.appendChild(right);

          const body = document.createElement('div');
          body.className = 'mdc-core-acc-body collapsed';

          trigger.addEventListener('click', () => {
            const isOpen = body.classList.toggle('collapsed') === false;
            trigger.setAttribute('aria-expanded', String(isOpen));
            acc.classList.toggle('open', isOpen);
            if (isOpen && typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(() => {
                if (typeof acc.scrollIntoView === 'function') {
                  acc.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              });
            }
          }, lOpts);

          customGroups.forEach((groupDefs, groupTitle) => {
            const grp = document.createElement('div');
            grp.className = 'mdc-core-group';
            const gHead = document.createElement('div');
            gHead.className = 'mdc-core-group-head';
            gHead.textContent = groupTitle.toUpperCase();
            grp.appendChild(gHead);
            api._mountFieldList(grp, groupDefs, sig);
            body.appendChild(grp);
          });

          const resetBtn = document.createElement('button');
          resetBtn.type = 'button';
          resetBtn.className = 'mdc-core-btn-reset';
          resetBtn.textContent = '↺ RESET CUSTOMISATIONS TO AUTO';
          resetBtn.addEventListener('click', () => api.resetCustomisations(), lOpts);
          body.appendChild(resetBtn);

          acc.appendChild(trigger);
          acc.appendChild(body);
          frag.appendChild(acc);
        }

        host.appendChild(frag);
        syncChrome();
      },

      destroy() {
        if (ac) ac.abort();
        bindings.forEach((arr) => { arr.length = 0; });
        slots.clear();
        presetBindings.length = 0;
        summaryBindings.length = 0;
        badgeBindings.length = 0;
        observers.clear();
        anyObservers.length = 0;
      }
    };

    return api;
  }


  // Default 10-land selector list (kept C_e = 0 without importing Beautify)
  const DEFAULT_LANDS = Object.freeze([
    ['ocean-tactical', 'OCEAN'], ['volcano-caldera', 'VOLCANO'], ['emerald-forest', 'FOREST'],
    ['frozen-glacier', 'GLACIER'], ['desert-dunes', 'DESERT'], ['storm-peaks', 'STORM'],
    ['obsidian-neon', 'SPACE'], ['mythic-ink', 'SANCTUM'], ['retro-16bit', 'CYBER'], ['toxic-swamp', 'SWAMP']
  ]);

  /* --------------------------------------------------------------------------
     STANDARDISED ONE-CALL SETTINGS FACTORY & AUTO-WIRING HELPER (v2.0.0)
     Eliminates settings drift across all games: every game automatically gets
     the 6 Setup Presets, full Desktop+Tablet Controls, 1x-34x Arena Size,
     10 Lands, Juice, CRT, Audio, Haptics & Screen Shake!
     -------------------------------------------------------------------------- */
  function createStandard(opts = {}) {
    const extraMatch = opts.matchFields || [];
    const extraWorld = opts.worldFields || [];
    const schema = [
      // Zone 2: Controls & Players (always visible)
      Presets.players(opts.players || { min: 1, max: 4, default: 2 }),
      Presets.controls(opts.controls || { autoValue: 'arcade-deck' }),
      Presets.pointerMode(opts.pointerMode || { default: 'auto' }),
      Presets.touchUI(opts.touchUI || { default: 'auto' }),
      Presets.spacing(opts.spacing || { default: 'auto' }),
      Presets.fatFingers(opts.fatFingers || { default: false }),
      Presets.keybinds(opts.keybinds || {}),

      // Zone 3: Match & AI
      ...(opts.includeBots !== false ? [Presets.bots(opts.bots || { default: 'auto' })] : []),
      Presets.difficulty(opts.difficulty || { default: 'auto' }),
      Presets.speed(opts.speed || { default: 'auto' }),
      ...extraMatch,

      // Zone 3: World & Visuals
      Presets.arenaSize(opts.arenaSize || { default: 'auto' }),
      ...(opts.includeEdgeWrap ? [Presets.edgeWrap(opts.edgeWrap || { default: 'auto' })] : []),
      Presets.land(Object.assign({ lands: DEFAULT_LANDS, default: 'auto' }, opts.land || {})),
      ...extraWorld,
      Presets.juice(opts.juice || { default: 'auto' }),
      Presets.crt(opts.crt || { default: false }),

      // Zone 3: Audio & Feedback
      Presets.audio(opts.audio || { default: true }),
      Presets.haptics(opts.haptics || { default: true }),
      Presets.screenShake(opts.screenShake || { default: true })
    ];

    const store = createSettings({
      storageKey: opts.storageKey || 'mdc_core_game_v2',
      storage: opts.storage,
      presets: opts.presets !== false,
      defaultPreset: opts.defaultPreset || 'advanced',
      presetOverrides: opts.presetOverrides || null,
      schema
    });

    if (opts.startMount !== false) store.mountScope(opts.startMount || '#start-settings', 'start');
    if (opts.pauseMount !== false) store.mountScope(opts.pauseMount || '#pause-settings', 'pause');
    return store;
  }

  function bindStandard(store, deps = {}) {
    const { controls, loop, audio, beautify, lands, view, banner, onWorldChange } = deps;
    const unsubs = [];
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const btnOpts = ac ? { signal: ac.signal } : undefined;

    if (controls) {
      if (controls.mountKeyBinder) controls.mountKeyBinder(store.getSlots('keybinds'));
      const syncCtrl = () => {
        if (controls.setPlayers && store.get('players') != null) controls.setPlayers(store.get('players'));
        if (controls.setStyle) controls.setStyle(store.resolve('controlStyle'));
        if (controls.setPointerMode) controls.setPointerMode(store.resolve('pointerMode'));
        if (controls.setTouchUI) controls.setTouchUI(store.resolve('touchUI'));
        if (controls.setSpacing) controls.setSpacing(store.resolve('spacing'));
        if (controls.setFatFingers) controls.setFatFingers(store.get('fatFingers'));
      };
      syncCtrl();
      unsubs.push(store.subscribe('players', (n) => controls.setPlayers && controls.setPlayers(n)));
      unsubs.push(store.subscribe('controlStyle', () => controls.setStyle(store.resolve('controlStyle'))));
      unsubs.push(store.subscribe('pointerMode', () => controls.setPointerMode(store.resolve('pointerMode'))));
      unsubs.push(store.subscribe('touchUI', () => controls.setTouchUI(store.resolve('touchUI'))));
      unsubs.push(store.subscribe('spacing', () => controls.setSpacing(store.resolve('spacing'))));
      unsubs.push(store.subscribe('fatFingers', (v) => controls.setFatFingers(v)));
      unsubs.push(store.subscribe('setupPreset', syncCtrl));
    }

    if (audio) {
      audio.setEnabled(store.get('audio'));
      audio.setHaptics(store.get('haptics'));
      const muteBtn = document.getElementById(deps.muteBtnId || 'btn-mute');
      const syncMute = (on) => {
        audio.setEnabled(on);
        if (muteBtn) muteBtn.textContent = on ? '🔊' : '🔇';
      };
      syncMute(store.get('audio'));
      unsubs.push(store.subscribe('audio', syncMute));
      unsubs.push(store.subscribe('haptics', (on) => audio.setHaptics(on)));
      if (muteBtn) muteBtn.addEventListener('click', () => store.toggle('audio'), btnOpts);
    }

    if (loop) {
      const shakeBtn = document.getElementById(deps.shakeBtnId || 'btn-shake');
      const syncShake = (on) => {
        if (loop.setShakeEnabled) loop.setShakeEnabled(on);
        if (shakeBtn) {
          shakeBtn.classList.toggle('off', !on);
          shakeBtn.title = on ? 'Screen Shake: ON' : 'Screen Shake: OFF';
        }
      };
      syncShake(store.get('screenShake'));
      unsubs.push(store.subscribe('screenShake', (on) => {
        syncShake(on);
        if (banner) banner.show(`SCREEN SHAKE: ${on ? 'ON' : 'OFF'}`, on ? '#00f0ff' : '#94a3b8', 1100, store.get('players') >= 2);
      }));
      if (shakeBtn) shakeBtn.addEventListener('click', () => store.toggle('screenShake'), btnOpts);
    }

    const syncWorld = () => {
      const landId = store.resolve('land');
      const arenaM = getArenaMetrics(store.resolve('arenaSize'), deps.baseCellSize || 96);
      if (view) view.setWorldScale(arenaM.scale);
      if (beautify) {
        beautify.setPreset(landId, view ? view.view : null);
        beautify.setIntensity(store.resolve('juice'));
        beautify.setCRT(store.get('crt'));
      }
      if (lands) lands.setLand(landId);
      if (onWorldChange) onWorldChange(arenaM, landId);
    };

    if (beautify) {
      beautify.setCRT(store.get('crt'));
      beautify.setIntensity(store.resolve('juice'));
      unsubs.push(store.subscribe('crt', (on) => beautify.setCRT(on)));
      unsubs.push(store.subscribe('juice', () => beautify.setIntensity(store.resolve('juice'))));
    }
    unsubs.push(store.subscribe('setupPreset', syncWorld));
    unsubs.push(store.subscribe('arenaSize', syncWorld));
    unsubs.push(store.subscribe('land', syncWorld));

    return () => {
      if (ac) ac.abort();
      for (let i = 0; i < unsubs.length; i++) unsubs[i]();
    };
  }

  NS.Settings = Object.freeze({
    ARENA_SIZES,
    ARENA_SIZE_ORDER,
    getArenaScale,
    getArenaMetrics,
    SETUP_PRESETS,
    SETUP_PRESET_ORDER,
    Presets,
    MemoryStorageAdapter,
    registerWidget: (type, factoryFn) => { WidgetStrategies[type] = factoryFn; },
    create: createSettings,
    createStandard,
    bindStandard
  });
})(typeof window !== 'undefined' ? window : globalThis);

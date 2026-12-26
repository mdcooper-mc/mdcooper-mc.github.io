/**
 * MDC Core — Centralised 1–4P Tabletop & Desktop Controller Engine (v2.1.1)
 * Zero cross-dependencies (C_e = 0). Uses AbortController teardown & zero hot-loop allocations.
 *
 * Touch Strategies (hot-swappable at runtime):
 *   - 'arcade-deck'     — Corner/edge virtual thumbstick + action buttons (180° knob inversion)
 *   - 'finger-tow'      — Drag in territory/near craft with elastic tow-beam + deadzone
 *   - 'twin-stick'      — Independent Left Move Stick + Right Aim/Fire Stick + auxiliary buttons
 *   - 'tactical-direct' — Direct canvas tap/drag targeting with reticle + Turn/Seat routing
 *
 * Desktop Mouse & Trackpad Modes (Controls.POINTER_MODES):
 *   - 'auto'            — Resolves to 'cursor-follow' in finger-tow, 'mouse-aim' otherwise
 *   - 'mouse-aim'       — Move mouse/trackpad to aim P1; L-Click=Act1, R-Click/2-Finger=Act2, Mid=Act3
 *   - 'cursor-follow'   — Glide mouse/trackpad to steer P1 smoothly without holding click + click actions
 *   - 'drag-steer'      — Click-and-drag on canvas to tow-steer P1 + R-Click/Mid-Click actions
 *   - 'off'             — Keyboard & Gamepad only
 *
 * Configurable Keyboard Input Map:
 *   - Persists custom 1–4P key bindings in localStorage (mdc_core_keybinds_v1)
 *   - Interactive UI via controls.mountKeyBinder(hostOrList) showing game-specific button names
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  const SEAT_PALETTE = Object.freeze([
    { id: 0, tag: 'P1', colour: '#00f0ff', rot180: false },
    { id: 1, tag: 'P2', colour: '#ff2e93', rot180: true  },
    { id: 2, tag: 'P3', colour: '#39ff14', rot180: true  },
    { id: 3, tag: 'P4', colour: '#ffb800', rot180: false }
  ]);

  const STYLES = Object.freeze({
    ARCADE_DECK:     'arcade-deck',
    FINGER_TOW:      'finger-tow',
    TWIN_STICK:      'twin-stick',
    TACTICAL_DIRECT: 'tactical-direct'
  });

  const POINTER_MODES = Object.freeze({
    AUTO:          'auto',
    MOUSE_AIM:     'mouse-aim',
    CURSOR_FOLLOW: 'cursor-follow',
    DRAG_STEER:    'drag-steer',
    OFF:           'off'
  });

  // W3C Standard Gamepad button mappings (0=South/A/Cross, 1=East/B/Circle, 2=West/X/Square, 3=North/Y/Tri, 4=LB, 5=RB, 6=LT, 7=RT)
  const GAMEPAD_LAYOUTS = Object.freeze({
    fighter:  Object.freeze({ act1: [2], act2: [0], act3: [1, 4, 6], act4: [3, 5, 7] }),
    standard: Object.freeze({ act1: [0, 7], act2: [1, 5], act3: [2, 6], act4: [3, 4] }),
    nintendo: Object.freeze({ act1: [1, 7], act2: [0, 5], act3: [3, 6], act4: [2, 4] }),
    triggers: Object.freeze({ act1: [4, 2, 0], act2: [5, 1], act3: [6], act4: [7, 3] })
  });

  const PREVENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash']);
  const VALID_STYLES = new Set(Object.values(STYLES));
  function normalizeStyle(s) { return VALID_STYLES.has(s) ? s : STYLES.ARCADE_DECK; }

  // Canonical collision-free 1–4P Desktop Keyboard Bindings (no overlapping keys!)
  const DEFAULT_KEY_MAPS = Object.freeze([
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], act1: ['Space', 'KeyE'], act2: ['ShiftLeft'], act3: ['KeyC', 'KeyQ'], act4: ['KeyX', 'KeyZ'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], act1: ['Enter', 'ShiftRight'], act2: ['Slash', 'Backslash'], act3: ['Period'], act4: ['Comma'] },
    { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], act1: ['KeyU'], act2: ['KeyO'], act3: ['KeyP'], act4: ['Semicolon', 'BracketLeft'] },
    { up: ['KeyT', 'Numpad8'], down: ['KeyG', 'Numpad5'], left: ['KeyF', 'Numpad4'], right: ['KeyH', 'Numpad6'], act1: ['KeyR', 'Numpad0'], act2: ['KeyY', 'NumpadAdd'], act3: ['KeyV'], act4: ['KeyB', 'NumpadDecimal'] }
  ]);

  const BIND_SLOTS = Object.freeze(['up', 'down', 'left', 'right', 'act1', 'act2', 'act3', 'act4']);

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function cloneKeyMaps(src) {
    const out = [];
    for (let p = 0; p < 4; p++) {
      const m = (src && src[p]) || DEFAULT_KEY_MAPS[p];
      const copy = {};
      for (let i = 0; i < BIND_SLOTS.length; i++) {
        const k = BIND_SLOTS[i];
        copy[k] = Array.isArray(m[k]) ? m[k].slice() : DEFAULT_KEY_MAPS[p][k].slice();
      }
      out.push(copy);
    }
    return out;
  }

  function loadKeyMaps(storageKey = 'mdc_core_keybinds_v1') {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return cloneKeyMaps(DEFAULT_KEY_MAPS);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length !== 4) return cloneKeyMaps(DEFAULT_KEY_MAPS);
      return cloneKeyMaps(parsed);
    } catch (_) {
      return cloneKeyMaps(DEFAULT_KEY_MAPS);
    }
  }

  function saveKeyMaps(maps, storageKey = 'mdc_core_keybinds_v1') {
    try { localStorage.setItem(storageKey, JSON.stringify(maps)); } catch (_) {}
  }

  // Human-readable keycap labels for KeyboardEvent.code
  const KEY_LABELS = Object.freeze({
    Space: 'SPACE',
    Enter: 'ENTER',
    NumpadEnter: 'NUM ↵',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    AltRight: 'R-ALT',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Slash: '/',
    Backslash: '\\',
    Period: '.',
    Comma: ',',
    Semicolon: ';',
    Quote: "'",
    BracketLeft: '[',
    BracketRight: ']',
    Minus: '-',
    Equal: '=',
    Backquote: '`',
    Tab: 'TAB',
    Backspace: 'BKSP',
    NumpadAdd: 'NUM +',
    NumpadSubtract: 'NUM -',
    NumpadMultiply: 'NUM *',
    NumpadDivide: 'NUM /',
    NumpadDecimal: 'NUM .'
  });

  function formatKeyCode(code) {
    if (!code) return '—';
    if (KEY_LABELS[code]) return KEY_LABELS[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
    return code.toUpperCase();
  }

  /* --------------------------------------------------------------------------
     1. TURN & HYBRID PACING MANAGER (Turn-Based <-> Simultaneous / Frenzy)
     -------------------------------------------------------------------------- */
  function createTurns(opts = {}) {
    let players = clamp((opts.players | 0) || 2, 1, 4);
    let mode = opts.mode || 'turn';
    let current = 0;
    let streak = 0;
    let turnAge = 0;
    const streakCap = opts.streakCap || 3;
    const watchdogSec = opts.watchdogSec || 0;
    const onTurnChange = opts.onTurnChange || null;
    const onWatchdog = opts.onWatchdog || null;

    const api = {
      get players() { return players; },
      get mode() { return mode; },
      get currentPlayer() { return current; },
      get streak() { return streak; },
      get turnAge() { return turnAge; },

      setPlayers(n) {
        players = clamp((n | 0) || 1, 1, 4);
        if (current >= players) current = 0;
        streak = 0; turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
      },
      setMode(nextMode) {
        if (mode === nextMode) return;
        mode = nextMode; streak = 0; turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
      },
      canAct(pIdx) {
        if (pIdx < 0 || pIdx >= players) return false;
        if (mode === 'simultaneous' || mode === 'frenzy') return true;
        return pIdx === current;
      },
      commitAction(pIdx, keepTurn = false) {
        if (!api.canAct(pIdx)) return false;
        turnAge = 0;
        if (mode !== 'turn') return true;
        if (keepTurn && streak + 1 < streakCap) { streak++; return true; }
        api.nextTurn();
        return true;
      },
      nextTurn() {
        current = (current + 1) % players;
        streak = 0; turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
        return current;
      },
      setCurrent(pIdx) {
        current = clamp(pIdx | 0, 0, players - 1);
        streak = 0; turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
      },
      update(dt) {
        if (mode !== 'turn' || watchdogSec <= 0) return;
        turnAge += dt;
        if (turnAge >= watchdogSec) {
          if (onWatchdog) onWatchdog(current);
          else api.nextTurn();
        }
      },
      reset() {
        current = 0; streak = 0; turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
      }
    };
    return api;
  }

  /* --------------------------------------------------------------------------
     2. PLAYER SEAT LAYOUT CLASS RESOLVER (1P / 2P / 3P / 4P)
     -------------------------------------------------------------------------- */
  function seatClassFor(pIdx, totalPlayers) {
    if (totalPlayers <= 1) return 'mdc-seat-solo';
    if (totalPlayers === 2) return pIdx === 0 ? 'mdc-seat-duo-p1' : 'mdc-seat-duo-p2 mdc-rot180';
    if (pIdx === 0) return 'mdc-seat-quad-p1';
    if (pIdx === 1) return 'mdc-seat-quad-p2 mdc-rot180';
    if (pIdx === 2) return 'mdc-seat-quad-p3 mdc-rot180';
    return 'mdc-seat-quad-p4';
  }

  function resolveQuadrantOwner(screenX, screenY, viewW, viewH, totalPlayers) {
    if (totalPlayers <= 1) return 0;
    const isTop = screenY < viewH * 0.5;
    if (totalPlayers === 2) return isTop ? 1 : 0;
    const isLeft = screenX < viewW * 0.5;
    if (!isTop && isLeft) return 0;
    if (isTop && !isLeft) return 1;
    if (isTop && isLeft) return 2;
    return totalPlayers >= 4 ? 3 : 0;
  }

  /* --------------------------------------------------------------------------
     3. VIRTUAL THUMBSTICK & ACTION BUTTON WIDGETS (180° INVERTED, 0 ALLOC)
     -------------------------------------------------------------------------- */
  function createStickWidget(label, colour, rot180, signal, outAxis) {
    const base = document.createElement('div');
    base.className = 'mdc-core-stick-base';
    base.style.borderColor = colour;

    const lbl = document.createElement('span');
    lbl.className = 'mdc-core-stick-lbl';
    lbl.textContent = label;

    const knob = document.createElement('div');
    knob.className = 'mdc-core-stick-knob';
    knob.style.background = colour;
    knob.style.boxShadow = `0 0 12px ${colour}`;

    base.appendChild(lbl);
    base.appendChild(knob);

    let activePid = -1;
    let cx = 0, cy = 0, maxR = 26;
    const lOpts = signal ? { signal } : undefined;

    function resetKnob() {
      activePid = -1;
      outAxis.x = 0; outAxis.y = 0; outAxis.active = false;
      base.classList.remove('active');
      knob.style.transform = 'translate3d(-50%, -50%, 0)';
    }

    function updateFromClient(clientX, clientY) {
      const dx = clientX - cx, dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = dist > maxR ? maxR : dist;
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : 0;
      const mag = clamped / maxR;

      outAxis.x = mag > 0.1 ? nx * mag : 0;
      outAxis.y = mag > 0.1 ? ny * mag : 0;
      outAxis.active = mag > 0.14;

      const vx = (rot180 ? -nx : nx) * clamped;
      const vy = (rot180 ? -ny : ny) * clamped;
      knob.style.transform = `translate3d(calc(-50% + ${vx.toFixed(1)}px), calc(-50% + ${vy.toFixed(1)}px), 0)`;
    }

    base.addEventListener('pointerdown', (e) => {
      if (activePid !== -1) return;
      e.preventDefault(); e.stopPropagation();
      activePid = e.pointerId;
      try { base.setPointerCapture(e.pointerId); } catch (_) {}
      const rect = base.getBoundingClientRect();
      cx = rect.left + rect.width * 0.5;
      cy = rect.top + rect.height * 0.5;
      maxR = Math.max(18, rect.width * 0.36);
      base.classList.add('active');
      updateFromClient(e.clientX, e.clientY);
    }, lOpts);

    base.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePid) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    }, lOpts);

    const onEnd = (e) => { if (e.pointerId !== activePid) return; e.preventDefault(); resetKnob(); };
    base.addEventListener('pointerup', onEnd, lOpts);
    base.addEventListener('pointercancel', onEnd, lOpts);
    base.addEventListener('lostpointercapture', onEnd, lOpts);

    return { el: base, reset: resetKnob };
  }

  // Tactile 8-Way Virtual D-Pad Widget (supports smooth finger-sliding across cardinal & diagonal directions!)
  function createDPadWidget(colour, rot180, signal, outRef) {
    const pad = document.createElement('div');
    pad.className = 'mdc-core-dpad';
    pad.style.setProperty('--seat-col', colour);

    const arms = {};
    const dirs = [['up', '▲'], ['down', '▼'], ['left', '◀'], ['right', '▶']];
    for (let i = 0; i < dirs.length; i++) {
      const [dName, sym] = dirs[i];
      const el = document.createElement('span');
      el.className = `mdc-dpad-arm mdc-dpad-${dName}`;
      el.textContent = sym;
      pad.appendChild(el);
      arms[dName] = el;
    }
    const center = document.createElement('span');
    center.className = 'mdc-dpad-center';
    pad.appendChild(center);

    let ptrId = null;
    let ox = 0, oy = 0;
    const lOpts = signal ? { signal } : undefined;

    function syncVisual(x, y) {
      arms.left.classList.toggle('lit', x < -0.25);
      arms.right.classList.toggle('lit', x > 0.25);
      arms.up.classList.toggle('lit', y < -0.25);
      arms.down.classList.toggle('lit', y > 0.25);
    }

    function updateFromClient(cx, cy) {
      let dx = cx - ox, dy = cy - oy;
      if (rot180) { dx = -dx; dy = -dy; }
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        outRef.x = 0; outRef.y = 0; outRef.active = true;
        syncVisual(0, 0);
        return;
      }
      const ang = Math.atan2(dy, dx);
      const oct = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
      const sx = Math.abs(Math.cos(oct)) > 0.35 ? Math.sign(Math.cos(oct)) : 0;
      const sy = Math.abs(Math.sin(oct)) > 0.35 ? Math.sign(Math.sin(oct)) : 0;
      const len = Math.hypot(sx, sy) || 1;
      outRef.x = sx / len;
      outRef.y = sy / len;
      outRef.active = true;
      syncVisual(sx, sy);
    }

    function reset() {
      ptrId = null;
      outRef.x = 0; outRef.y = 0; outRef.active = false;
      syncVisual(0, 0);
      pad.classList.remove('active');
    }

    pad.addEventListener('pointerdown', (e) => {
      if (ptrId !== null) return;
      e.preventDefault(); e.stopPropagation();
      ptrId = e.pointerId;
      const r = pad.getBoundingClientRect();
      ox = r.left + r.width * 0.5;
      oy = r.top + r.height * 0.5;
      if (pad.setPointerCapture) { try { pad.setPointerCapture(ptrId); } catch (_) {} }
      pad.classList.add('active');
      updateFromClient(e.clientX, e.clientY);
    }, lOpts);

    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== ptrId) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    }, lOpts);

    const end = (e) => { if (e.pointerId === ptrId) reset(); };
    pad.addEventListener('pointerup', end, lOpts);
    pad.addEventListener('pointercancel', end, lOpts);
    pad.addEventListener('lostpointercapture', end, lOpts);

    return { el: pad, reset };
  }

  function createActionButton(btnDef, colour, signal, touchBitState) {
    const btnCol = btnDef.colour || btnDef.color || colour;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mdc-core-act-btn';
    btn.dataset.actBit = String(btnDef.bit || 1);
    btn.style.setProperty('--seat-col', btnCol);
    btn.style.borderColor = btnCol;
    btn.style.color = btnCol;
    btn.textContent = btnDef.label || 'ACT';

    const bit = btnDef.bit || 1;
    let activePid = -1;
    const lOpts = signal ? { signal } : undefined;

    function release() {
      activePid = -1;
      touchBitState.mask &= ~bit;
      btn.classList.remove('pressed');
    }

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      activePid = e.pointerId;
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      touchBitState.mask |= bit;
      touchBitState.latched |= bit;
      btn.classList.add('pressed');
    }, lOpts);

    const onEnd = (e) => { if (e.pointerId !== activePid) return; e.preventDefault(); release(); };
    btn.addEventListener('pointerup', onEnd, lOpts);
    btn.addEventListener('pointercancel', onEnd, lOpts);
    btn.addEventListener('lostpointercapture', onEnd, lOpts);

    return { el: btn, reset: release };
  }

  /* --------------------------------------------------------------------------
     4. MAIN CONTROLLER FACTORY: MDCCore.Controls.create(opts)
     -------------------------------------------------------------------------- */
  function createControls(opts = {}) {
    const canvas = opts.canvas
      ? (typeof opts.canvas === 'string' ? document.querySelector(opts.canvas) : opts.canvas)
      : (opts.viewport ? opts.viewport.canvas : document.getElementById('gameCanvas'));
    const viewport = opts.viewport || null;
    const hostEl = opts.container
      ? (typeof opts.container === 'string' ? document.querySelector(opts.container) : opts.container)
      : document.body;

    const buttonsDef = opts.buttons || [
      { bit: 1, label: 'FIRE' },
      { bit: 2, label: 'DASH' }
    ];
    const keyStorageKey = opts.keyStorageKey || 'mdc_core_keybinds_v1';
    let keyMaps = loadKeyMaps(keyStorageKey);

    let players = clamp((opts.players | 0) || 1, 1, 4);
    let style = normalizeStyle(opts.style);
    let pointerMode = opts.pointerMode || POINTER_MODES.AUTO;
    let touchUI = opts.touchUI || 'auto';
    let padType = opts.padType || 'stick';
    let gamepadLayout = opts.gamepadLayout || 'standard';
    let gamepadDeadzone = opts.gamepadDeadzone != null ? opts.gamepadDeadzone : 0.18;
    let gamepadSwap = !!opts.gamepadSwap;
    let gamepadRumble = opts.gamepadRumble !== false;
    const noRotateP2 = !!opts.noRotateP2;
    const onPause = opts.onPause || null;
    let prevStartPressed = false;
    let spacing = opts.spacing || 'wide';
    let fatFingers = !!opts.fatFingers;
    let active = opts.active !== false;
    let turns = opts.turns || null;
    const getEntityPos = opts.getEntityPos || null;
    const deadzoneRadius = opts.deadzoneRadius !== undefined ? opts.deadzoneRadius : 14;
    const onTap = opts.onTap || null;
    const onDragRelease = opts.onDragRelease || null;

    let detectedTouch = typeof window !== 'undefined' && (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      ((navigator.maxTouchPoints > 0) && !(window.matchMedia && window.matchMedia('(pointer: fine)').matches))
    );

    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const sig = ac ? ac.signal : undefined;
    let podAc = null;
    let binderAc = null;

    // Pre-allocated zero-GC per-player snapshots (0..3)
    const states = Array.from({ length: 4 }, (_, id) => ({
      id,
      move: { x: 0, y: 0 },
      aim: { x: 0, y: 0 },
      aimActive: false,
      target: { x: 0, y: 0 },
      dragStart: { x: 0, y: 0 },
      hasTarget: false,
      actions: 0,
      pressed: 0,
      _prevActions: 0
    }));

    const touchMove = Array.from({ length: 4 }, () => ({ x: 0, y: 0, active: false }));
    const touchAim  = Array.from({ length: 4 }, () => ({ x: 0, y: 0, active: false }));
    const touchBtns = Array.from({ length: 4 }, () => ({ mask: 0, latched: 0 }));

    const directPtr = Array.from({ length: 4 }, () => ({
      pid: -1, startX: 0, startY: 0, worldX: 0, worldY: 0, screenX: 0, screenY: 0, active: false
    }));

    // Unified Desktop Mouse & Trackpad State (supports multi-button clicks + hover glide!)
    const mouseState = {
      x: 0, y: 0,
      buttons: 0,      // Bitmask from PointerEvent.buttons (1=Left, 2=Right, 4=Middle)
      hovering: false, // True whenever mouse/trackpad cursor is over canvas
      active: false,   // True once cursor has moved/clicked on canvas
      dragStartX: 0, dragStartY: 0
    };
    const ptScratch = { x: 0, y: 0 };
    const heldKeys = new Set();
    const latchedKeys = new Set();

    // Key-capture state for live remapping UI
    let captureTarget = null; // { pIdx, slotKey, onDone }
    const binderSyncFns = [];

    const layer = document.createElement('div');
    layer.className = 'mdc-core-ctrl-layer';
    hostEl.appendChild(layer);

    const resetters = [];

    function getEffectivePointerMode() {
      if (style === STYLES.TACTICAL_DIRECT) return POINTER_MODES.DRAG_STEER;
      if (pointerMode !== POINTER_MODES.AUTO) return pointerMode;
      if (style === STYLES.FINGER_TOW) return POINTER_MODES.CURSOR_FOLLOW;
      return POINTER_MODES.MOUSE_AIM;
    }

    function shouldShowTouchPods() {
      if (!active) return false;
      if (touchUI === 'off') return false;
      if (touchUI === 'on') return true;
      return detectedTouch;
    }

    function applyVisibility() {
      const visible = shouldShowTouchPods();
      layer.classList.toggle('hidden', !visible);
      layer.classList.remove('mdc-space-compact', 'mdc-space-wide', 'mdc-space-extra-wide');
      layer.classList.add(`mdc-space-${spacing}`);
      layer.classList.toggle('mdc-fat-fingers', fatFingers);
      if (typeof document !== 'undefined' && document.body) {
        const isQuad = players >= 3;
        document.body.classList.toggle('quad-mode', isQuad);
        document.body.classList.toggle('mdc-quad-mode', isQuad);
        document.body.classList.toggle('mdc-fat-fingers', fatFingers);
        document.body.classList.toggle('mdc-touch-visible', visible);
        document.body.classList.toggle('mdc-touch-top-pods', visible && players >= 2 && !noRotateP2);
      }
      syncAllBinders();
    }

    function rebuildPods() {
      if (podAc) { podAc.abort(); podAc = null; }
      resetAllTouch();
      resetters.length = 0;
      layer.textContent = '';

      podAc = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const pSig = podAc ? podAc.signal : undefined;
      const frag = document.createDocumentFragment();

      for (let p = 0; p < players; p++) {
        const pal = SEAT_PALETTE[p];
        const rot180 = !noRotateP2 && players >= 2 && pal.rot180;
        const pod = document.createElement('div');
        const seatCls = (noRotateP2 && players === 2)
          ? (p === 0 ? 'mdc-seat-bl' : 'mdc-seat-br')
          : seatClassFor(p, players);
        pod.className = `mdc-core-pod ${seatCls} mdc-style-${style}` + (noRotateP2 ? ' mdc-fighter-pod' : '');
        pod.dataset.seatIdx = String(p);
        pod.style.setProperty('--seat-col', pal.colour);

        const tag = document.createElement('span');
        tag.className = 'mdc-core-pod-tag';
        tag.style.background = pal.colour;
        tag.textContent = pal.tag;

        if (style === STYLES.ARCADE_DECK) {
          const stick = padType === 'dpad' ? createDPadWidget(pal.colour, rot180, pSig, touchMove[p]) : createStickWidget('MOVE', pal.colour, rot180, pSig, touchMove[p]);
          resetters.push(stick.reset);

          const acts = document.createElement('div');
          acts.className = 'mdc-core-act-cluster' + (buttonsDef.length >= 4 ? ' mdc-cluster-4' : '');
          for (let b = 0; b < buttonsDef.length; b++) {
            const ab = createActionButton(buttonsDef[b], pal.colour, pSig, touchBtns[p]);
            resetters.push(ab.reset);
            acts.appendChild(ab.el);
          }
          pod.appendChild(stick.el); pod.appendChild(tag); pod.appendChild(acts);
        } else if (style === STYLES.TWIN_STICK) {
          const leftStick = createStickWidget('MOVE', pal.colour, rot180, pSig, touchMove[p]);
          const rightStick = createStickWidget('AIM', pal.colour, rot180, pSig, touchAim[p]);
          resetters.push(leftStick.reset, rightStick.reset);

          pod.appendChild(leftStick.el);
          if (buttonsDef.length > 1) {
            const auxCluster = document.createElement('div');
            auxCluster.className = 'mdc-core-act-cluster';
            for (let b = 1; b < buttonsDef.length; b++) {
              const aux = createActionButton(buttonsDef[b], pal.colour, pSig, touchBtns[p]);
              resetters.push(aux.reset);
              auxCluster.appendChild(aux.el);
            }
            pod.appendChild(auxCluster);
          } else {
            pod.appendChild(tag);
          }
          pod.appendChild(rightStick.el);
        } else if (style === STYLES.FINGER_TOW) {
          const hint = document.createElement('span');
          hint.className = 'mdc-core-pod-hint';
          hint.textContent = 'DRAG ARENA TO TOW';
          const acts = document.createElement('div');
          acts.className = 'mdc-core-act-cluster' + (buttonsDef.length >= 4 ? ' mdc-cluster-4' : '');
          for (let b = 0; b < buttonsDef.length; b++) {
            const ab = createActionButton(buttonsDef[b], pal.colour, pSig, touchBtns[p]);
            resetters.push(ab.reset);
            acts.appendChild(ab.el);
          }
          pod.appendChild(tag); pod.appendChild(hint); pod.appendChild(acts);
        } else if (style === STYLES.TACTICAL_DIRECT) {
          const hint = document.createElement('span');
          hint.className = 'mdc-core-pod-hint';
          hint.dataset.tacticalHint = String(p);
          hint.textContent = turns && turns.mode === 'turn'
            ? (turns.currentPlayer === p ? 'YOUR TURN · TAP/DRAG' : 'WAIT FOR TURN')
            : 'TAP OR DRAG TARGET';
          const ab = createActionButton(buttonsDef[0], pal.colour, pSig, touchBtns[p]);
          resetters.push(ab.reset);
          pod.appendChild(tag); pod.appendChild(hint); pod.appendChild(ab.el);
        }

        frag.appendChild(pod);
      }

      layer.appendChild(frag);
      applyVisibility();
    }

    function syncTacticalHints() {
      if (style !== STYLES.TACTICAL_DIRECT) return;
      const hints = layer.querySelectorAll('[data-tactical-hint]');
      for (let i = 0; i < hints.length; i++) {
        const p = Number(hints[i].dataset.tacticalHint);
        const isMyTurn = !turns || turns.canAct(p);
        hints[i].textContent = turns && turns.mode === 'turn'
          ? (isMyTurn ? 'YOUR TURN · TAP/DRAG' : 'STANDBY')
          : 'FREE FIRE · TAP/DRAG';
        const pod = hints[i].parentElement;
        if (pod) pod.classList.toggle('turn-active', isMyTurn);
      }
    }

    function resetAllTouch() {
      for (let i = 0; i < resetters.length; i++) resetters[i]();
      for (let p = 0; p < 4; p++) {
        touchMove[p].x = 0; touchMove[p].y = 0; touchMove[p].active = false;
        touchAim[p].x = 0;  touchAim[p].y = 0;  touchAim[p].active = false;
        touchBtns[p].mask = 0; touchBtns[p].latched = 0;
        directPtr[p].pid = -1; directPtr[p].active = false;
      }
      mouseState.buttons = 0;
    }

    function resetAll() {
      heldKeys.clear();
      latchedKeys.clear();
      resetAllTouch();
    }

    function toWorld(clientX, clientY, outPt) {
      if (viewport && typeof viewport.clientToWorld === 'function') {
        outPt.x = clientX; outPt.y = clientY;
        return viewport.clientToWorld(outPt, outPt);
      }
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        outPt.x = clientX - rect.left; outPt.y = clientY - rect.top;
        return outPt;
      }
      outPt.x = clientX; outPt.y = clientY;
      return outPt;
    }

    function pickDirectOwner(clientX, clientY, worldPt) {
      if (style === STYLES.TACTICAL_DIRECT && turns && turns.mode === 'turn') {
        return clamp(turns.currentPlayer, 0, players - 1);
      }
      if ((style === STYLES.FINGER_TOW || getEffectivePointerMode() === POINTER_MODES.DRAG_STEER) && getEntityPos && players > 1) {
        let bestP = -1, bestD2 = Infinity;
        for (let p = 0; p < players; p++) {
          if (directPtr[p].active) continue;
          const ep = getEntityPos(p);
          if (!ep) continue;
          const dx = worldPt.x - ep.x, dy = worldPt.y - ep.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; bestP = p; }
        }
        const grabR = 260 * (viewport ? viewport.worldScale : 1);
        if (bestP !== -1 && bestD2 < grabR * grabR) return bestP;
      }
      const vw = viewport ? viewport.view.width : window.innerWidth;
      const vh = viewport ? viewport.view.height : window.innerHeight;
      const sx = viewport ? clientX - viewport.offset.x : clientX;
      const sy = viewport ? clientY - viewport.offset.y : clientY;
      return resolveQuadrantOwner(sx, sy, vw, vh, players);
    }

    /* ------------------------------------------------------------------------
       5. KEYBOARD BINDING MUTATORS & SYNC
       ------------------------------------------------------------------------ */
    function setKeyBinding(pIdx, slotKey, code) {
      const p = clamp(pIdx | 0, 0, 3);
      if (BIND_SLOTS.indexOf(slotKey) === -1 || !code) return false;

      // Remove code from any other slot to prevent accidental cross-player collisions
      for (let pi = 0; pi < 4; pi++) {
        for (let si = 0; si < BIND_SLOTS.length; si++) {
          const sk = BIND_SLOTS[si];
          if (pi === p && sk === slotKey) continue;
          const arr = keyMaps[pi][sk];
          const idx = arr.indexOf(code);
          if (idx !== -1 && arr.length > 1) arr.splice(idx, 1);
          else if (idx !== -1) arr[0] = '';
        }
      }
      keyMaps[p][slotKey] = [code];
      saveKeyMaps(keyMaps, keyStorageKey);
      syncAllBinders();
      return true;
    }

    function resetKeyMaps() {
      keyMaps = cloneKeyMaps(DEFAULT_KEY_MAPS);
      saveKeyMaps(keyMaps, keyStorageKey);
      syncAllBinders();
    }

    function syncAllBinders() {
      for (let i = 0; i < binderSyncFns.length; i++) binderSyncFns[i]();
    }

    /* ------------------------------------------------------------------------
       6. GLOBAL KEYBOARD + MOUSE / TRACKPAD + TOUCH LISTENERS
       ------------------------------------------------------------------------ */
    const keyOpts = sig ? { passive: false, signal: sig } : { passive: false };
    const stdOpts = sig ? { signal: sig } : undefined;

    window.addEventListener('keydown', (e) => {
      // Capture mode for interactive key remapping UI
      if (captureTarget) {
        e.preventDefault();
        e.stopPropagation();
        const target = captureTarget;
        captureTarget = null;
        if (e.code !== 'Escape') {
          setKeyBinding(target.pIdx, target.slotKey, e.code);
        } else {
          syncAllBinders();
        }
        if (target.onDone) target.onDone(e.code);
        return;
      }

      if (active && (PREVENT_KEYS.has(e.code) || e.code === 'Enter')) e.preventDefault();
      else if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      if (!e.repeat) latchedKeys.add(e.code);
      heldKeys.add(e.code);
    }, keyOpts);

    window.addEventListener('keyup', (e) => {
      heldKeys.delete(e.code);
    }, stdOpts);

    window.addEventListener('blur', resetAll, stdOpts);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) resetAll();
    }, stdOpts);

    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !detectedTouch) {
        detectedTouch = true;
        applyVisibility();
      }
    }, sig ? { capture: true, passive: true, signal: sig } : { capture: true, passive: true });
    const clearMouseBtns = (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') mouseState.buttons = e.buttons || 0; };
    window.addEventListener('pointerup', clearMouseBtns, stdOpts);
    window.addEventListener('pointercancel', clearMouseBtns, stdOpts);

    if (canvas) {
      // Suppress browser right-click context menu on canvas so Right-Click / 2-Finger Tap fires Action 2!
      canvas.addEventListener('contextmenu', (e) => {
        if (active && getEffectivePointerMode() !== POINTER_MODES.OFF) {
          e.preventDefault();
        }
      }, stdOpts);

      canvas.addEventListener('pointerdown', (e) => {
        if (!active) return;
        toWorld(e.clientX, e.clientY, ptScratch);

        const isDesktopPtr = e.pointerType === 'mouse' || e.pointerType === 'pen';
        const pMode = getEffectivePointerMode();

        if (isDesktopPtr && pMode !== POINTER_MODES.OFF && style !== STYLES.TACTICAL_DIRECT) {
          mouseState.x = ptScratch.x;
          mouseState.y = ptScratch.y;
          mouseState.buttons = e.buttons || (e.button === 0 ? 1 : e.button === 2 ? 2 : e.button === 1 ? 4 : 0);
          mouseState.hovering = true;
          mouseState.active = true;
          mouseState.dragStartX = ptScratch.x;
          mouseState.dragStartY = ptScratch.y;
          if (e.button === 1) e.preventDefault(); // Prevent middle-click autoscroll
          if (pMode !== POINTER_MODES.DRAG_STEER) return;
        }

        if (style !== STYLES.FINGER_TOW && style !== STYLES.TACTICAL_DIRECT && !(isDesktopPtr && pMode === POINTER_MODES.DRAG_STEER)) {
          return;
        }
        const p = isDesktopPtr ? 0 : pickDirectOwner(e.clientX, e.clientY, ptScratch);
        if (p < 0 || p >= players) return;
        if (style === STYLES.TACTICAL_DIRECT && turns && !turns.canAct(p)) return;

        const slot = directPtr[p];
        if (slot.active && slot.pid !== e.pointerId) return;
        slot.pid = e.pointerId;
        slot.active = true;
        slot.startX = ptScratch.x; slot.startY = ptScratch.y;
        slot.worldX = ptScratch.x; slot.worldY = ptScratch.y;
        slot.screenX = e.clientX;  slot.screenY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }, stdOpts);

      canvas.addEventListener('pointermove', (e) => {
        if (!active) return;
        const isDesktopPtr = e.pointerType === 'mouse' || e.pointerType === 'pen';
        const pMode = getEffectivePointerMode();

        if (isDesktopPtr && pMode !== POINTER_MODES.OFF) {
          toWorld(e.clientX, e.clientY, ptScratch);
          mouseState.x = ptScratch.x;
          mouseState.y = ptScratch.y;
          mouseState.buttons = e.buttons;
          mouseState.hovering = true;
          mouseState.active = true;
        }

        for (let p = 0; p < players; p++) {
          const slot = directPtr[p];
          if (slot.active && slot.pid === e.pointerId) {
            toWorld(e.clientX, e.clientY, ptScratch);
            slot.worldX = ptScratch.x; slot.worldY = ptScratch.y;
            slot.screenX = e.clientX;  slot.screenY = e.clientY;
            break;
          }
        }
      }, stdOpts);

      canvas.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
          mouseState.hovering = false;
          mouseState.buttons = 0;
        }
      }, stdOpts);

      const endCanvasPtr = (e) => {
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
          mouseState.buttons = e.buttons || 0;
        }
        for (let p = 0; p < players; p++) {
          const slot = directPtr[p];
          if (slot.active && slot.pid === e.pointerId) {
            toWorld(e.clientX, e.clientY, ptScratch);
            slot.worldX = ptScratch.x; slot.worldY = ptScratch.y;
            if (style === STYLES.TACTICAL_DIRECT && active) {
              const dist = Math.hypot(slot.worldX - slot.startX, slot.worldY - slot.startY);
              const tapThresh = 14 * (viewport ? viewport.worldScale : 1);
              if (dist < tapThresh && onTap) {
                onTap(p, { x: slot.worldX, y: slot.worldY });
              } else if (onDragRelease) {
                onDragRelease(p, { x: slot.startX, y: slot.startY }, { x: slot.worldX, y: slot.worldY });
              } else if (onTap) {
                onTap(p, { x: slot.worldX, y: slot.worldY });
              }
              syncTacticalHints();
            }
            slot.active = false;
            slot.pid = -1;
            break;
          }
        }
      };

      canvas.addEventListener('pointerup', endCanvasPtr, stdOpts);
      canvas.addEventListener('pointercancel', endCanvasPtr, stdOpts);
    }

    function anyKey(list) {
      if (!list) return false;
      for (let i = 0; i < list.length; i++) {
        if (list[i] && heldKeys.has(list[i])) return true;
      }
      return false;
    }

    function anyLatchedKey(list) {
      if (!list || latchedKeys.size === 0) return false;
      for (let i = 0; i < list.length; i++) {
        if (list[i] && latchedKeys.has(list[i])) return true;
      }
      return false;
    }

    /* ------------------------------------------------------------------------
       7. PER-TICK ZERO-ALLOCATION INPUT SAMPLER
       ------------------------------------------------------------------------ */
    function sample() {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads
        ? navigator.getGamepads()
        : null;
      const pMode = getEffectivePointerMode();

      let anyVirtualActive = false;
      for (let q = 0; q < players; q++) {
        if (touchMove[q].active || touchAim[q].active || touchBtns[q].mask !== 0 || touchBtns[q].latched !== 0) {
          anyVirtualActive = true;
          break;
        }
      }

      for (let p = 0; p < players; p++) {
        const st = states[p];
        const km = keyMaps[p];

        let mx = touchMove[p].x;
        let my = touchMove[p].y;
        let ax = touchAim[p].x;
        let ay = touchAim[p].y;
        let aimAct = touchAim[p].active;
        const tLatched = touchBtns[p].latched; touchBtns[p].latched = 0;
        let heldActs = touchBtns[p].mask;
        let latchedEdge = tLatched;

        // 1. Configurable Keyboard Merge (P1 also accepts Arrows in 1P if Arrows not custom-bound)
        let kx = (anyKey(km.right) ? 1 : 0) - (anyKey(km.left) ? 1 : 0);
        let ky = (anyKey(km.down) ? 1 : 0)  - (anyKey(km.up) ? 1 : 0);
        if (p === 0 && players === 1 && kx === 0 && ky === 0) {
          kx = (heldKeys.has('ArrowRight') ? 1 : 0) - (heldKeys.has('ArrowLeft') ? 1 : 0);
          ky = (heldKeys.has('ArrowDown') ? 1 : 0)  - (heldKeys.has('ArrowUp') ? 1 : 0);
        }
        if (kx !== 0 || ky !== 0) {
          const kLen = Math.hypot(kx, ky);
          mx = kx / kLen;
          my = ky / kLen;
        }
        if (anyKey(km.act1)) heldActs |= 1;
        if (anyKey(km.act2)) heldActs |= 2;
        if (anyKey(km.act3)) heldActs |= 4;
        if (anyKey(km.act4)) heldActs |= 8;
        if (anyLatchedKey(km.act1)) latchedEdge |= 1;
        if (anyLatchedKey(km.act2)) latchedEdge |= 2;
        if (anyLatchedKey(km.act3)) latchedEdge |= 4;
        if (anyLatchedKey(km.act4)) latchedEdge |= 8;

        // 2. Full W3C Gamepad API Merge (Analog Stick + D-Pad + Selectable Fight/Standard/Nintendo/Triggers Layouts!)
        let gp = null;
        if (pads) {
          let found = 0;
          const targetSlot = (gamepadSwap && players >= 2) ? (p === 0 ? 1 : (p === 1 ? 0 : p)) : p;
          for (let gi = 0; gi < pads.length; gi++) {
            if (pads[gi] && pads[gi].connected) {
              if (found === targetSlot) { gp = pads[gi]; break; }
              found++;
            }
          }
        }
        if (gp && gp.connected) {
          const dz = gamepadDeadzone;
          let gx = Math.abs(gp.axes[0] || 0) > dz ? gp.axes[0] : 0;
          let gy = Math.abs(gp.axes[1] || 0) > dz ? gp.axes[1] : 0;
          const btns = gp.buttons || [];
          const dUp = btns[12] && btns[12].pressed;
          const dDn = btns[13] && btns[13].pressed;
          const dLt = btns[14] && btns[14].pressed;
          const dRt = btns[15] && btns[15].pressed;
          if (dUp || dDn || dLt || dRt) {
            gx = (dRt ? 1 : 0) - (dLt ? 1 : 0);
            gy = (dDn ? 1 : 0) - (dUp ? 1 : 0);
            const dLen = Math.hypot(gx, gy) || 1;
            gx /= dLen; gy /= dLen;
          }
          if (gx !== 0 || gy !== 0) { mx = gx; my = gy; }

          const rx = Math.abs(gp.axes[2] || 0) > dz ? gp.axes[2] : 0;
          const ry = Math.abs(gp.axes[3] || 0) > dz ? gp.axes[3] : 0;
          if (rx !== 0 || ry !== 0) { ax = rx; ay = ry; aimAct = true; }

          const lay = GAMEPAD_LAYOUTS[gamepadLayout] || GAMEPAD_LAYOUTS.standard;
          const btnDown = (idx) => !!(btns[idx] && (btns[idx].pressed || btns[idx].value > 0.35));
          for (let bi = 0; bi < lay.act1.length; bi++) if (btnDown(lay.act1[bi])) heldActs |= 1;
          for (let bi = 0; bi < lay.act2.length; bi++) if (btnDown(lay.act2[bi])) heldActs |= 2;
          for (let bi = 0; bi < lay.act3.length; bi++) if (btnDown(lay.act3[bi])) heldActs |= 4;
          for (let bi = 0; bi < lay.act4.length; bi++) if (btnDown(lay.act4[bi])) heldActs |= 8;

          if (p === 0 && onPause) {
            const stBtn = btnDown(9);
            if (stBtn && !prevStartPressed) onPause();
            prevStartPressed = stBtn;
          }
        }

        // 3. Twin-Stick right stick auto-fires Action 1
        if (style === STYLES.TWIN_STICK && aimAct) heldActs |= 1;

        // 4. Desktop Mouse & Trackpad Integration (P1)
        st.hasTarget = false;
        if (p === 0 && !anyVirtualActive && mouseState.active && pMode !== POINTER_MODES.OFF && style !== STYLES.TACTICAL_DIRECT) {
          // Mouse buttons map consistently across all desktop pointer modes:
          // Left-Click (1) -> Act1 (unless drag-steer is dragging), Right-Click/2-Finger (2) -> Act2, Mid-Click (4) -> Act3
          if (pMode !== POINTER_MODES.DRAG_STEER && (mouseState.buttons & 1)) heldActs |= 1;
          if (mouseState.buttons & 2) heldActs |= 2;
          if (mouseState.buttons & 4) heldActs |= (buttonsDef.length >= 3 ? 4 : 2);

          if (getEntityPos) {
            const ep = getEntityPos(0);
            if (ep) {
              const dx = mouseState.x - ep.x, dy = mouseState.y - ep.y;
              const dist = Math.hypot(dx, dy);
              const ws = viewport ? viewport.worldScale : 1;
              const dz = deadzoneRadius * ws;

              if (pMode === POINTER_MODES.MOUSE_AIM && !aimAct && dist > 4) {
                ax = dx / dist;
                ay = dy / dist;
                aimAct = true;
                st.hasTarget = true;
                st.target.x = mouseState.x;
                st.target.y = mouseState.y;
              } else if (pMode === POINTER_MODES.CURSOR_FOLLOW && mouseState.hovering && kx === 0 && ky === 0) {
                st.hasTarget = true;
                st.target.x = mouseState.x;
                st.target.y = mouseState.y;
                if (dist > dz) {
                  const throttle = clamp((dist - dz) / (95 * ws), 0.22, 1.0);
                  mx = (dx / dist) * throttle;
                  my = (dy / dist) * throttle;
                  ax = dx / dist;
                  ay = dy / dist;
                  aimAct = true;
                }
              }
            }
          }
        }

        // 5. Finger-Tow, Drag-Steer & Tactical-Direct active pointer slot
        const dp = directPtr[p];
        if (dp.active) {
          st.hasTarget = true;
          st.target.x = dp.worldX; st.target.y = dp.worldY;
          st.dragStart.x = dp.startX; st.dragStart.y = dp.startY;

          if ((style === STYLES.FINGER_TOW || pMode === POINTER_MODES.DRAG_STEER) && getEntityPos) {
            const ep = getEntityPos(p);
            if (ep) {
              const dx = dp.worldX - ep.x, dy = dp.worldY - ep.y;
              const dist = Math.hypot(dx, dy);
              const ws = viewport ? viewport.worldScale : 1;
              const dz = deadzoneRadius * ws;
              if (dist > dz) {
                const throttle = clamp((dist - dz) / (90 * ws), 0.25, 1.0);
                mx = (dx / dist) * throttle;
                my = (dy / dist) * throttle;
              }
            }
          }
        }

        // 6. Commit zero-alloc snapshot & rising-edge pressed bitmask
        st.move.x = mx; st.move.y = my;
        st.aim.x = ax;  st.aim.y = ay;
        st.aimActive = aimAct;
        const acts = heldActs | latchedEdge;
        st.actions = acts;
        st.pressed = (acts & ~st._prevActions) | latchedEdge;
        st._prevActions = heldActs;
      }
      latchedKeys.clear();

      if (style === STYLES.TACTICAL_DIRECT) syncTacticalHints();
    }

    /* ------------------------------------------------------------------------
       8. CANVAS OVERLAY RENDERER (TOW BEAMS, TACTICAL RETICLES & DESKTOP CURSOR)
       ------------------------------------------------------------------------ */
    function renderOverlay(ctx) {
      if (!active) return;
      const ws = viewport ? viewport.worldScale : 1;
      const pMode = getEffectivePointerMode();

      // Desktop Mouse/Trackpad Aim Reticle or Cursor-Follow Guide
      if (mouseState.active && mouseState.hovering && pMode !== POINTER_MODES.OFF && style !== STYLES.TACTICAL_DIRECT) {
        const col = SEAT_PALETTE[0].colour;
        const rx = mouseState.x, ry = mouseState.y;
        ctx.save();
        if (pMode === POINTER_MODES.CURSOR_FOLLOW && getEntityPos) {
          const ep = getEntityPos(0);
          if (ep) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.8 * ws;
            ctx.globalAlpha = 0.48;
            ctx.setLineDash([6 * ws, 6 * ws]);
            ctx.beginPath(); ctx.moveTo(ep.x, ep.y); ctx.lineTo(rx, ry); ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6 * ws;
        ctx.globalAlpha = (mouseState.buttons & 1) ? 0.92 : 0.62;
        const r = ((mouseState.buttons & 1) ? 10 : 13) * ws;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.moveTo(rx - r * 1.45, ry); ctx.lineTo(rx - r * 0.65, ry);
        ctx.moveTo(rx + r * 0.65, ry); ctx.lineTo(rx + r * 1.45, ry);
        ctx.moveTo(rx, ry - r * 1.45); ctx.lineTo(rx, ry - r * 0.65);
        ctx.moveTo(rx, ry + r * 0.65); ctx.lineTo(rx, ry + r * 1.45);
        ctx.stroke();
        ctx.restore();
      }

      if (style === STYLES.FINGER_TOW || pMode === POINTER_MODES.DRAG_STEER) {
        ctx.save();
        for (let p = 0; p < players; p++) {
          const dp = directPtr[p];
          if (!dp.active) continue;
          const col = SEAT_PALETTE[p].colour;
          const ep = getEntityPos ? getEntityPos(p) : null;
          if (ep) {
            ctx.strokeStyle = col; ctx.lineWidth = 2.5 * ws; ctx.globalAlpha = 0.78;
            ctx.setLineDash([7 * ws, 6 * ws]);
            ctx.beginPath(); ctx.moveTo(ep.x, ep.y); ctx.lineTo(dp.worldX, dp.worldY); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.strokeStyle = col; ctx.lineWidth = 2 * ws; ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(dp.worldX, dp.worldY, 16 * ws, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(dp.worldX, dp.worldY, 3.5 * ws, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else if (style === STYLES.TACTICAL_DIRECT) {
        ctx.save();
        for (let p = 0; p < players; p++) {
          const dp = directPtr[p];
          if (!dp.active) continue;
          const col = SEAT_PALETTE[p].colour;
          ctx.strokeStyle = col; ctx.lineWidth = 2 * ws; ctx.globalAlpha = 0.85;
          ctx.setLineDash([5 * ws, 5 * ws]);
          ctx.beginPath(); ctx.moveTo(dp.startX, dp.startY); ctx.lineTo(dp.worldX, dp.worldY); ctx.stroke();
          ctx.setLineDash([]);
          const rx = dp.worldX, ry = dp.worldY;
          ctx.beginPath();
          ctx.arc(rx, ry, 18 * ws, 0, Math.PI * 2);
          ctx.moveTo(rx - 24 * ws, ry); ctx.lineTo(rx - 10 * ws, ry);
          ctx.moveTo(rx + 10 * ws, ry); ctx.lineTo(rx + 24 * ws, ry);
          ctx.moveTo(rx, ry - 24 * ws); ctx.lineTo(rx, ry - 10 * ws);
          ctx.moveTo(rx, ry + 10 * ws); ctx.lineTo(rx, ry + 24 * ws);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* ------------------------------------------------------------------------
       9. INTERACTIVE KEYBOARD, MOUSE & TRACKPAD CONFIGURATOR UI
          Mount into any container (or array of Settings slots for Start + Pause)
       ------------------------------------------------------------------------ */
    function mountKeyBinder(hostOrList) {
      if (!hostOrList) return;
      const hosts = Array.isArray(hostOrList)
        ? hostOrList
        : (typeof hostOrList === 'string' ? Array.from(document.querySelectorAll(hostOrList)) : [hostOrList]);

      if (!binderAc && typeof AbortController !== 'undefined') binderAc = new AbortController();
      const bSig = binderAc ? binderAc.signal : undefined;
      const bOpts = bSig ? { signal: bSig } : undefined;

      const actLabel = (idx, fallback) => (buttonsDef[idx] && buttonsDef[idx].label) ? buttonsDef[idx].label : fallback;

      for (let hIdx = 0; hIdx < hosts.length; hIdx++) {
        const host = hosts[hIdx];
        if (!host) continue;
        host.textContent = '';

        let selP = 0;
        const wrap = document.createElement('div');
        wrap.className = 'mdc-kb-wrap';

        // 1. Live Mouse & Trackpad Quick-Guide Box
        const mouseBox = document.createElement('div');
        mouseBox.className = 'mdc-kb-mouse-box';
        wrap.appendChild(mouseBox);

        // 2. Player Tabs (P1..P4) + Reset Keys Button
        const topRow = document.createElement('div');
        topRow.className = 'mdc-kb-top';

        const tabs = document.createElement('div');
        tabs.className = 'mdc-kb-tabs';
        const tabBtns = [];
        for (let p = 0; p < 4; p++) {
          const tb = document.createElement('button');
          tb.type = 'button';
          tb.className = 'mdc-kb-tab';
          tb.style.setProperty('--seat-col', SEAT_PALETTE[p].colour);
          tb.textContent = SEAT_PALETTE[p].tag;
          tb.addEventListener('click', () => {
            captureTarget = null;
            selP = p;
            renderPanel();
          }, bOpts);
          tabBtns.push(tb);
          tabs.appendChild(tb);
        }

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'mdc-kb-reset';
        resetBtn.textContent = '↺ DEFAULT KEYS';
        resetBtn.addEventListener('click', () => {
          captureTarget = null;
          resetKeyMaps();
        }, bOpts);

        topRow.appendChild(tabs);
        topRow.appendChild(resetBtn);
        wrap.appendChild(topRow);

        // 3. Rebindable Keycap Grid
        const gridEl = document.createElement('div');
        gridEl.className = 'mdc-kb-grid';
        wrap.appendChild(gridEl);

        const slotDefs = [
          { key: 'up',    label: 'MOVE UP' },
          { key: 'down',  label: 'MOVE DOWN' },
          { key: 'left',  label: 'MOVE LEFT' },
          { key: 'right', label: 'MOVE RIGHT' },
          { key: 'act1',  label: actLabel(0, 'ACTION 1') }
        ];
        if (buttonsDef.length >= 2) slotDefs.push({ key: 'act2', label: actLabel(1, 'ACTION 2') });
        if (buttonsDef.length >= 3) slotDefs.push({ key: 'act3', label: actLabel(2, 'ACTION 3') });
        if (buttonsDef.length >= 4) slotDefs.push({ key: 'act4', label: actLabel(3, 'ACTION 4') });

        const capButtons = new Map();
        for (let i = 0; i < slotDefs.length; i++) {
          const sd = slotDefs[i];
          const row = document.createElement('div');
          row.className = 'mdc-kb-row';

          const lbl = document.createElement('span');
          lbl.className = 'mdc-kb-lbl';
          lbl.textContent = sd.label;

          const cap = document.createElement('button');
          cap.type = 'button';
          cap.className = 'mdc-kb-cap';
          cap.addEventListener('click', () => {
            captureTarget = { pIdx: selP, slotKey: sd.key };
            syncAllBinders();
          }, bOpts);

          row.appendChild(lbl);
          row.appendChild(cap);
          gridEl.appendChild(row);
          capButtons.set(sd.key, cap);
        }

        const hintFoot = document.createElement('div');
        hintFoot.className = 'mdc-kb-foot';
        hintFoot.textContent = 'Click any keycap and press a new key to rebind (ESC to cancel). In 1P mode, Arrow keys also move P1.';
        wrap.appendChild(hintFoot);

        function renderPanel() {
          const effP = getEffectivePointerMode();
          const a1 = actLabel(0, 'FIRE');
          const a2 = buttonsDef.length >= 2 ? actLabel(1, 'ALT') : a1;
          const a3 = buttonsDef.length >= 3 ? actLabel(2, 'BOOST') : a2;

          let mouseSummary = '';
          if (effP === POINTER_MODES.OFF) {
            mouseSummary = 'MOUSE / TRACKPAD: OFF (Keyboard & Gamepad only)';
          } else if (effP === POINTER_MODES.CURSOR_FOLLOW) {
            mouseSummary = `TRACKPAD GLIDE: Move cursor to steer P1 · Left-Click/Tap: ${a1} · Right-Click/2-Finger: ${a2}` + (buttonsDef.length >= 3 ? ` · Mid-Click: ${a3}` : '');
          } else if (effP === POINTER_MODES.DRAG_STEER) {
            mouseSummary = `DRAG STEER: Hold & drag to steer/aim · Right-Click/2-Finger: ${a2}` + (buttonsDef.length >= 3 ? ` · Mid-Click: ${a3}` : '');
          } else {
            mouseSummary = `MOUSE / TRACKPAD AIM: Move cursor to aim P1 · Left-Click/Tap: ${a1} · Right-Click/2-Finger: ${a2}` + (buttonsDef.length >= 3 ? ` · Mid-Click: ${a3}` : '');
          }
          mouseBox.textContent = mouseSummary;

          for (let p = 0; p < 4; p++) {
            tabBtns[p].classList.toggle('active', p === selP);
            tabBtns[p].classList.toggle('dim', p >= players);
          }

          const km = keyMaps[selP];
          capButtons.forEach((capBtn, slotKey) => {
            const listening = !!(captureTarget && captureTarget.pIdx === selP && captureTarget.slotKey === slotKey);
            capBtn.classList.toggle('listening', listening);
            if (listening) {
              capBtn.textContent = 'PRESS KEY...';
            } else {
              const codes = km[slotKey] || [];
              capBtn.textContent = codes.length > 0 && codes[0] ? formatKeyCode(codes[0]) : 'UNBOUND';
            }
          });
        }

        binderSyncFns.push(renderPanel);
        host.appendChild(wrap);
        renderPanel();
      }
    }

    rebuildPods();

    return {
      get players() { return players; },
      get style() { return style; },
      get pointerMode() { return pointerMode; },
      get touchUI() { return touchUI; },
      get spacing() { return spacing; },
      get fatFingers() { return fatFingers; },
      get isTouchDevice() { return detectedTouch; },
      get isCapturing() { return captureTarget !== null; },
      get layer() { return layer; },

      get(pIdx) { return states[pIdx & 3]; },
      getButtons: () => buttonsDef.slice(),
      getKeyMap: (pIdx) => keyMaps[clamp(pIdx | 0, 0, 3)],
      getKeyMaps: () => cloneKeyMaps(keyMaps),
      getPointerMode: () => pointerMode,
      getEffectivePointerMode,

      setKeyBinding,
      resetKeyMaps,
      mountKeyBinder,

      setPlayers(n) {
        const next = clamp((n | 0) || 1, 1, 4);
        if (next === players) return;
        players = next;
        if (turns) turns.setPlayers(players);
        rebuildPods();
      },

      setStyle(nextStyle) {
        const norm = normalizeStyle(nextStyle);
        if (norm === style) return;
        style = norm;
        rebuildPods();
      },

      setPointerMode(nextMode) {
        pointerMode = (nextMode && Object.values(POINTER_MODES).includes(nextMode)) ? nextMode : POINTER_MODES.AUTO;
        syncAllBinders();
      },

      setTouchUI(mode) { touchUI = (mode === 'on' || mode === 'off' || mode === 'auto') ? mode : 'auto'; applyVisibility(); },
      setPadType(nextType) {
        const t = nextType === 'dpad' ? 'dpad' : 'stick';
        if (t === padType) return;
        padType = t;
        rebuildPods();
      },
      setGamepadLayout(layout) { if (GAMEPAD_LAYOUTS[layout]) gamepadLayout = layout; },
      setGamepadDeadzone(dz) { const n = Number(dz); if (Number.isFinite(n)) gamepadDeadzone = clamp(n, 0.05, 0.45); },
      setGamepadSwap(on) { gamepadSwap = !!on; },
      setGamepadRumble(on) { gamepadRumble = !!on; },
      getConnectedPads() {
        const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
        const out = [];
        if (!pads) return out;
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) out.push({ index: pads[i].index, id: pads[i].id || 'GAMEPAD', mapping: pads[i].mapping || '' });
        }
        return out;
      },
      rumble(playerIdx, durationMs, strongMag, weakMag) {
        if (!gamepadRumble || typeof navigator === 'undefined' || !navigator.getGamepads) return;
        const pads = navigator.getGamepads();
        if (!pads) return;
        let found = 0, target = (gamepadSwap && players >= 2) ? (playerIdx === 0 ? 1 : (playerIdx === 1 ? 0 : playerIdx)) : playerIdx;
        for (let i = 0; i < pads.length; i++) {
          const gp = pads[i];
          if (gp && gp.connected) {
            if (found === target) {
              const va = gp.vibrationActuator;
              if (va && typeof va.playEffect === 'function') {
                try { va.playEffect('dual-rumble', { startDelay: 0, duration: durationMs || 140, strongMagnitude: clamp(strongMag || 0.7, 0, 1), weakMagnitude: clamp(weakMag || 0.4, 0, 1) }); } catch (_) {}
              }
              return;
            }
            found++;
          }
        }
      },
      setButtonPulse(playerIdx, bit, on) {
        const btn = layer.querySelector(`.mdc-core-pod[data-seat-idx="${playerIdx}"] .mdc-core-act-btn[data-act-bit="${bit}"]`);
        if (btn) btn.classList.toggle('mdc-btn-pulse', !!on);
      },
      setSpacing(nextSpacing) { spacing = (nextSpacing === 'compact' || nextSpacing === 'wide' || nextSpacing === 'extra-wide') ? nextSpacing : 'wide'; applyVisibility(); },
      setFatFingers(on) { fatFingers = !!on; applyVisibility(); },
      setActive(on) {
        active = !!on;
        if (!active) resetAllTouch();
        else {
          if (document.activeElement && document.activeElement !== canvas && document.activeElement.blur) document.activeElement.blur();
          if (canvas && canvas.focus) try { canvas.focus({ preventScroll: true }); } catch (_) {}
        }
        applyVisibility();
      },
      setTurns(turnMgr) { turns = turnMgr || null; syncTacticalHints(); },

      sample,
      renderOverlay,
      resetAll,

      destroy() {
        captureTarget = null;
        binderSyncFns.length = 0;
        if (ac) ac.abort();
        if (podAc) podAc.abort();
        if (binderAc) binderAc.abort();
        resetAll();
        if (layer.parentNode) layer.parentNode.removeChild(layer);
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove('quad-mode', 'mdc-quad-mode', 'mdc-fat-fingers', 'mdc-touch-visible', 'mdc-touch-top-pods');
        }
      }
    };
  }

  NS.Controls = Object.freeze({
    STYLES,
    POINTER_MODES,
    SEAT_PALETTE,
    DEFAULT_KEY_MAPS,
    formatKeyCode,
    loadKeyMaps,
    saveKeyMaps,
    create: createControls,
    createTurns
  });
})(typeof window !== 'undefined' ? window : globalThis);

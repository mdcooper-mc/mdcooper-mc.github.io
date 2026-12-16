/**
 * MDC Core — Centralised 1–4P Tabletop Controller Strategies & Turn Manager (v1.8.0)
 * Zero cross-dependencies (C_e = 0). Uses AbortController teardown & zero hot-loop allocations.
 *
 * Supported Controller Strategies (hot-swappable at runtime):
 *   1. 'arcade-deck'     — Corner/edge virtual thumbstick + 1–3 action buttons (180° knob inversion)
 *   2. 'finger-tow'      — Drag in territory/near craft with elastic tow-beam + deadzone + action button
 *   3. 'twin-stick'      — Independent Left Move Stick + Right Aim/Fire Stick + secondary button (+ PC mouse aim)
 *   4. 'tactical-direct' — Direct canvas tap/drag targeting with reticle/arc preview + Turn/Seat routing
 *
 * Also exports:
 *   - MDCCore.Controls.createTurns(opts)   Strict turn-gating vs simultaneous/frenzy pacing manager
 *   - MDCCore.Controls.STYLES              Canonical strategy IDs & display labels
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

  const PREVENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Collision-free 1–4P Desktop Keyboard Bindings
  const KEY_MAPS = Object.freeze([
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], act1: ['Space', 'KeyE'], act2: ['ShiftLeft', 'KeyQ'], act3: ['KeyF'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], act1: ['Enter', 'ShiftRight'], act2: ['Slash', 'Backslash'], act3: ['Period'] },
    { up: ['KeyI'], down: ['KeyK'], left: ['KeyJ'], right: ['KeyL'], act1: ['KeyU'], act2: ['KeyO'], act3: ['KeyP'] },
    { up: ['KeyT', 'Numpad8'], down: ['KeyG', 'Numpad5'], left: ['KeyF', 'Numpad4'], right: ['KeyH', 'Numpad6'], act1: ['KeyR', 'Numpad0'], act2: ['KeyY', 'NumpadAdd'], act3: ['KeyV'] }
  ]);

  /* --------------------------------------------------------------------------
     1. TURN & HYBRID PACING MANAGER (Turn-Based <-> Simultaneous / Frenzy)
     -------------------------------------------------------------------------- */
  function createTurns(opts = {}) {
    let players = clamp((opts.players | 0) || 2, 1, 4);
    let mode = opts.mode || 'turn'; // 'turn' | 'simultaneous' | 'frenzy'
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
        streak = 0;
        turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
      },

      setMode(nextMode) {
        if (mode === nextMode) return;
        mode = nextMode;
        streak = 0;
        turnAge = 0;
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
        if (keepTurn && streak + 1 < streakCap) {
          streak++;
          return true;
        }
        api.nextTurn();
        return true;
      },

      nextTurn() {
        current = (current + 1) % players;
        streak = 0;
        turnAge = 0;
        if (onTurnChange) onTurnChange(current, mode);
        return current;
      },

      setCurrent(pIdx) {
        current = clamp(pIdx | 0, 0, players - 1);
        streak = 0;
        turnAge = 0;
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
        current = 0;
        streak = 0;
        turnAge = 0;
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
    if (!isTop && isLeft) return 0;   // P1 Bottom-Left
    if (isTop && !isLeft) return 1;   // P2 Top-Right
    if (isTop && isLeft) return 2;    // P3 Top-Left
    return totalPlayers >= 4 ? 3 : 0; // P4 Bottom-Right (or P1 fallback in 3P)
  }

  /* --------------------------------------------------------------------------
     3. VIRTUAL THUMBSTICK WIDGET (POINTER-CAPTURED, 180° INVERTED, 0 ALLOC)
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
      outAxis.x = 0;
      outAxis.y = 0;
      outAxis.active = false;
      base.classList.remove('active');
      knob.style.transform = 'translate3d(-50%, -50%, 0)';
    }

    function updateFromClient(clientX, clientY) {
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = dist > maxR ? maxR : dist;
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : 0;
      const mag = clamped / maxR;

      // World-space output matches true screen movement
      outAxis.x = mag > 0.1 ? nx * mag : 0;
      outAxis.y = mag > 0.1 ? ny * mag : 0;
      outAxis.active = mag > 0.14;

      // Inside rotate(180deg) pods, negate visual offset so knob tracks thumb 1:1
      const vx = (rot180 ? -nx : nx) * clamped;
      const vy = (rot180 ? -ny : ny) * clamped;
      knob.style.transform = `translate3d(calc(-50% + ${vx.toFixed(1)}px), calc(-50% + ${vy.toFixed(1)}px), 0)`;
    }

    base.addEventListener('pointerdown', (e) => {
      if (activePid !== -1) return;
      e.preventDefault();
      e.stopPropagation();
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

    const onEnd = (e) => {
      if (e.pointerId !== activePid) return;
      e.preventDefault();
      resetKnob();
    };
    base.addEventListener('pointerup', onEnd, lOpts);
    base.addEventListener('pointercancel', onEnd, lOpts);

    return { el: base, reset: resetKnob };
  }

  function createActionButton(btnDef, colour, signal, touchBitState) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mdc-core-act-btn';
    btn.style.borderColor = colour;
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
      e.preventDefault();
      e.stopPropagation();
      activePid = e.pointerId;
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      touchBitState.mask |= bit;
      btn.classList.add('pressed');
    }, lOpts);

    const onEnd = (e) => {
      if (e.pointerId !== activePid) return;
      e.preventDefault();
      release();
    };
    btn.addEventListener('pointerup', onEnd, lOpts);
    btn.addEventListener('pointercancel', onEnd, lOpts);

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

    let players = clamp((opts.players | 0) || 1, 1, 4);
    let style = opts.style || STYLES.ARCADE_DECK;
    let touchUI = opts.touchUI || 'auto'; // 'auto' | 'on' | 'off'
    let spacing = opts.spacing || 'wide'; // 'compact' | 'wide' | 'extra-wide'
    let fatFingers = !!opts.fatFingers;
    let active = opts.active !== false;
    let turns = opts.turns || null;
    const getEntityPos = opts.getEntityPos || null;
    const deadzoneRadius = opts.deadzoneRadius !== undefined ? opts.deadzoneRadius : 14;
    const onTap = opts.onTap || null;
    const onDragRelease = opts.onDragRelease || null;

    let detectedTouch = typeof window !== 'undefined' && (
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
    );

    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const sig = ac ? ac.signal : undefined;
    let podAc = null;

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

    // Internal touch channels (pre-allocated, 0 GC)
    const touchMove = Array.from({ length: 4 }, () => ({ x: 0, y: 0, active: false }));
    const touchAim  = Array.from({ length: 4 }, () => ({ x: 0, y: 0, active: false }));
    const touchBtns = Array.from({ length: 4 }, () => ({ mask: 0 }));

    // Canvas direct-pointer slots for finger-tow & tactical-direct (0..3)
    const directPtr = Array.from({ length: 4 }, () => ({
      pid: -1,
      startX: 0, startY: 0,
      worldX: 0, worldY: 0,
      screenX: 0, screenY: 0,
      active: false
    }));

    // Desktop mouse aim state for 1P twin-stick
    const mouseState = { x: 0, y: 0, down: false, active: false };
    const ptScratch = { x: 0, y: 0 };

    // Keyboard held codes
    const heldKeys = new Set();

    // DOM Layer holding all generated touch pods
    const layer = document.createElement('div');
    layer.className = 'mdc-core-ctrl-layer';
    hostEl.appendChild(layer);

    const resetters = [];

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
      }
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
        const rot180 = players >= 2 && pal.rot180;
        const pod = document.createElement('div');
        pod.className = `mdc-core-pod ${seatClassFor(p, players)} mdc-style-${style}`;
        pod.style.setProperty('--seat-col', pal.colour);

        const tag = document.createElement('span');
        tag.className = 'mdc-core-pod-tag';
        tag.style.background = pal.colour;
        tag.textContent = pal.tag;

        if (style === STYLES.ARCADE_DECK) {
          const stick = createStickWidget('MOVE', pal.colour, rot180, pSig, touchMove[p]);
          resetters.push(stick.reset);

          const acts = document.createElement('div');
          acts.className = 'mdc-core-act-cluster';
          for (let b = 0; b < buttonsDef.length; b++) {
            const ab = createActionButton(buttonsDef[b], pal.colour, pSig, touchBtns[p]);
            resetters.push(ab.reset);
            acts.appendChild(ab.el);
          }

          pod.appendChild(stick.el);
          pod.appendChild(tag);
          pod.appendChild(acts);
        } else if (style === STYLES.TWIN_STICK) {
          const leftStick = createStickWidget('MOVE', pal.colour, rot180, pSig, touchMove[p]);
          const rightStick = createStickWidget('AIM', pal.colour, rot180, pSig, touchAim[p]);
          resetters.push(leftStick.reset, rightStick.reset);

          pod.appendChild(leftStick.el);
          if (buttonsDef.length > 1) {
            const aux = createActionButton(buttonsDef[1], pal.colour, pSig, touchBtns[p]);
            resetters.push(aux.reset);
            pod.appendChild(aux.el);
          } else {
            pod.appendChild(tag);
          }
          pod.appendChild(rightStick.el);
        } else if (style === STYLES.FINGER_TOW) {
          const hint = document.createElement('span');
          hint.className = 'mdc-core-pod-hint';
          hint.textContent = 'DRAG ARENA TO TOW';
          const ab = createActionButton(buttonsDef[0], pal.colour, pSig, touchBtns[p]);
          resetters.push(ab.reset);
          pod.appendChild(tag);
          pod.appendChild(hint);
          pod.appendChild(ab.el);
        } else if (style === STYLES.TACTICAL_DIRECT) {
          const hint = document.createElement('span');
          hint.className = 'mdc-core-pod-hint';
          hint.dataset.tacticalHint = String(p);
          hint.textContent = turns && turns.mode === 'turn'
            ? (turns.currentPlayer === p ? 'YOUR TURN · TAP/DRAG' : 'WAIT FOR TURN')
            : 'TAP OR DRAG TARGET';
          const ab = createActionButton(buttonsDef[0], pal.colour, pSig, touchBtns[p]);
          resetters.push(ab.reset);
          pod.appendChild(tag);
          pod.appendChild(hint);
          pod.appendChild(ab.el);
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
        touchBtns[p].mask = 0;
        directPtr[p].pid = -1;
        directPtr[p].active = false;
      }
      mouseState.down = false;
    }

    function resetAll() {
      heldKeys.clear();
      resetAllTouch();
    }

    // Coordinate projection helper
    function toWorld(clientX, clientY, outPt) {
      if (viewport && typeof viewport.clientToWorld === 'function') {
        outPt.x = clientX; outPt.y = clientY;
        return viewport.clientToWorld(outPt, outPt);
      }
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        outPt.x = clientX - rect.left;
        outPt.y = clientY - rect.top;
        return outPt;
      }
      outPt.x = clientX; outPt.y = clientY;
      return outPt;
    }

    function pickDirectOwner(clientX, clientY, worldPt) {
      if (style === STYLES.TACTICAL_DIRECT && turns && turns.mode === 'turn') {
        return clamp(turns.currentPlayer, 0, players - 1);
      }
      if (style === STYLES.FINGER_TOW && getEntityPos && players > 1) {
        // Prefer unoccupied player whose craft is closest to finger (within generous radius)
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

    // Global Keyboard + Safety Listeners
    const keyOpts = sig ? { passive: false, signal: sig } : { passive: false };
    const stdOpts = sig ? { signal: sig } : undefined;

    window.addEventListener('keydown', (e) => {
      if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
    }, keyOpts);

    window.addEventListener('keyup', (e) => {
      heldKeys.delete(e.code);
    }, stdOpts);

    window.addEventListener('blur', resetAll, stdOpts);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) resetAll();
    }, stdOpts);

    // Auto-reveal touch pods on first real touch contact
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !detectedTouch) {
        detectedTouch = true;
        applyVisibility();
      }
    }, sig ? { capture: true, passive: true, signal: sig } : { capture: true, passive: true });

    // Canvas Direct Pointer Handlers (for finger-tow, tactical-direct, and 1P mouse twin-stick)
    if (canvas) {
      canvas.addEventListener('pointerdown', (e) => {
        if (!active) return;
        toWorld(e.clientX, e.clientY, ptScratch);

        if (style === STYLES.TWIN_STICK && e.pointerType === 'mouse' && players === 1) {
          mouseState.x = ptScratch.x;
          mouseState.y = ptScratch.y;
          mouseState.down = true;
          mouseState.active = true;
          return;
        }

        if (style !== STYLES.FINGER_TOW && style !== STYLES.TACTICAL_DIRECT) return;
        const p = pickDirectOwner(e.clientX, e.clientY, ptScratch);
        if (p < 0 || p >= players) return;
        if (style === STYLES.TACTICAL_DIRECT && turns && !turns.canAct(p)) return;

        const slot = directPtr[p];
        if (slot.active && slot.pid !== e.pointerId) return;
        slot.pid = e.pointerId;
        slot.active = true;
        slot.startX = ptScratch.x;
        slot.startY = ptScratch.y;
        slot.worldX = ptScratch.x;
        slot.worldY = ptScratch.y;
        slot.screenX = e.clientX;
        slot.screenY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }, stdOpts);

      canvas.addEventListener('pointermove', (e) => {
        if (!active) return;
        if (style === STYLES.TWIN_STICK && e.pointerType === 'mouse' && players === 1) {
          toWorld(e.clientX, e.clientY, ptScratch);
          mouseState.x = ptScratch.x;
          mouseState.y = ptScratch.y;
          mouseState.active = true;
          return;
        }
        for (let p = 0; p < players; p++) {
          const slot = directPtr[p];
          if (slot.active && slot.pid === e.pointerId) {
            toWorld(e.clientX, e.clientY, ptScratch);
            slot.worldX = ptScratch.x;
            slot.worldY = ptScratch.y;
            slot.screenX = e.clientX;
            slot.screenY = e.clientY;
            break;
          }
        }
      }, stdOpts);

      const endCanvasPtr = (e) => {
        if (e.pointerType === 'mouse') mouseState.down = false;
        for (let p = 0; p < players; p++) {
          const slot = directPtr[p];
          if (slot.active && slot.pid === e.pointerId) {
            toWorld(e.clientX, e.clientY, ptScratch);
            slot.worldX = ptScratch.x;
            slot.worldY = ptScratch.y;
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
      for (let i = 0; i < list.length; i++) {
        if (heldKeys.has(list[i])) return true;
      }
      return false;
    }

    /* ------------------------------------------------------------------------
       5. PER-TICK ZERO-ALLOCATION INPUT SAMPLER
       ------------------------------------------------------------------------ */
    function sample() {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads
        ? navigator.getGamepads()
        : null;

      for (let p = 0; p < players; p++) {
        const st = states[p];
        const km = KEY_MAPS[p];

        let mx = touchMove[p].x;
        let my = touchMove[p].y;
        let ax = touchAim[p].x;
        let ay = touchAim[p].y;
        let aimAct = touchAim[p].active;
        let acts = touchBtns[p].mask;

        // 1. Keyboard merge (P1 also accepts Arrows in 1P mode)
        let kx = (anyKey(km.right) ? 1 : 0) - (anyKey(km.left) ? 1 : 0);
        let ky = (anyKey(km.down) ? 1 : 0)  - (anyKey(km.up) ? 1 : 0);
        if (p === 0 && players === 1) {
          kx += (heldKeys.has('ArrowRight') ? 1 : 0) - (heldKeys.has('ArrowLeft') ? 1 : 0);
          ky += (heldKeys.has('ArrowDown') ? 1 : 0)  - (heldKeys.has('ArrowUp') ? 1 : 0);
        }
        if (kx !== 0 || ky !== 0) {
          const kLen = Math.hypot(kx, ky);
          mx = kx / kLen;
          my = ky / kLen;
        }
        if (anyKey(km.act1)) acts |= 1;
        if (anyKey(km.act2)) acts |= 2;
        if (anyKey(km.act3)) acts |= 4;

        // 2. Gamepad API merge (dual sticks + face buttons)
        const gp = pads && pads[p];
        if (gp && gp.connected) {
          const lx = Math.abs(gp.axes[0] || 0) > 0.16 ? gp.axes[0] : 0;
          const ly = Math.abs(gp.axes[1] || 0) > 0.16 ? gp.axes[1] : 0;
          if (lx !== 0 || ly !== 0) { mx = lx; my = ly; }
          const rx = Math.abs(gp.axes[2] || 0) > 0.18 ? gp.axes[2] : 0;
          const ry = Math.abs(gp.axes[3] || 0) > 0.18 ? gp.axes[3] : 0;
          if (rx !== 0 || ry !== 0) { ax = rx; ay = ry; aimAct = true; }
          if (gp.buttons[0] && gp.buttons[0].pressed) acts |= 1;
          if (gp.buttons[1] && gp.buttons[1].pressed) acts |= 2;
          if (gp.buttons[2] && gp.buttons[2].pressed) acts |= 4;
          if (gp.buttons[7] && gp.buttons[7].pressed) acts |= 1;
        }

        // 3. Twin-Stick right stick auto-triggers primary fire bit + 1P PC mouse aim
        if (style === STYLES.TWIN_STICK) {
          if (aimAct) acts |= 1;
          if (p === 0 && players === 1 && mouseState.active && !aimAct && getEntityPos) {
            const ep = getEntityPos(0);
            if (ep) {
              const dx = mouseState.x - ep.x, dy = mouseState.y - ep.y;
              const d = Math.hypot(dx, dy);
              if (d > 4) { ax = dx / d; ay = dy / d; aimAct = mouseState.down; }
              if (mouseState.down) acts |= 1;
            }
          }
        }

        // 4. Finger-Tow & Tactical-Direct canvas pointer state
        const dp = directPtr[p];
        st.hasTarget = false;
        if (dp.active) {
          st.hasTarget = true;
          st.target.x = dp.worldX;
          st.target.y = dp.worldY;
          st.dragStart.x = dp.startX;
          st.dragStart.y = dp.startY;

          if (style === STYLES.FINGER_TOW && getEntityPos) {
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

        // 5. Commit flat state & edge-triggered pressed mask
        st.move.x = mx;
        st.move.y = my;
        st.aim.x = ax;
        st.aim.y = ay;
        st.aimActive = aimAct;
        st.actions = acts;
        st.pressed = acts & ~st._prevActions;
        st._prevActions = acts;
      }

      if (style === STYLES.TACTICAL_DIRECT) syncTacticalHints();
    }

    /* ------------------------------------------------------------------------
       6. OPTIONAL CANVAS OVERLAY RENDERER (TOW BEAMS & TACTICAL RETICLES)
       ------------------------------------------------------------------------ */
    function renderOverlay(ctx) {
      if (!active) return;
      const ws = viewport ? viewport.worldScale : 1;

      if (style === STYLES.FINGER_TOW) {
        ctx.save();
        for (let p = 0; p < players; p++) {
          const dp = directPtr[p];
          if (!dp.active) continue;
          const col = SEAT_PALETTE[p].colour;
          const ep = getEntityPos ? getEntityPos(p) : null;

          if (ep) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.5 * ws;
            ctx.globalAlpha = 0.78;
            ctx.setLineDash([7 * ws, 6 * ws]);
            ctx.beginPath();
            ctx.moveTo(ep.x, ep.y);
            ctx.lineTo(dp.worldX, dp.worldY);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.strokeStyle = col;
          ctx.lineWidth = 2 * ws;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(dp.worldX, dp.worldY, 16 * ws, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(dp.worldX, dp.worldY, 3.5 * ws, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (style === STYLES.TACTICAL_DIRECT) {
        ctx.save();
        for (let p = 0; p < players; p++) {
          const dp = directPtr[p];
          if (!dp.active) continue;
          const col = SEAT_PALETTE[p].colour;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2 * ws;
          ctx.globalAlpha = 0.85;
          ctx.setLineDash([5 * ws, 5 * ws]);
          ctx.beginPath();
          ctx.moveTo(dp.startX, dp.startY);
          ctx.lineTo(dp.worldX, dp.worldY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crosshair reticle at target (scaled cleanly to world space)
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

    rebuildPods();

    return {
      get players() { return players; },
      get style() { return style; },
      get touchUI() { return touchUI; },
      get spacing() { return spacing; },
      get fatFingers() { return fatFingers; },
      get layer() { return layer; },

      get(pIdx) { return states[pIdx & 3]; },

      setPlayers(n) {
        const next = clamp((n | 0) || 1, 1, 4);
        if (next === players) return;
        players = next;
        if (turns) turns.setPlayers(players);
        rebuildPods();
      },

      setStyle(nextStyle) {
        if (!nextStyle || nextStyle === style) return;
        style = nextStyle;
        rebuildPods();
      },

      setTouchUI(mode) {
        touchUI = mode || 'auto';
        applyVisibility();
      },

      setSpacing(nextSpacing) {
        spacing = nextSpacing || 'wide';
        applyVisibility();
      },

      setFatFingers(on) {
        fatFingers = !!on;
        applyVisibility();
      },

      setActive(on) {
        active = !!on;
        if (!active) resetAllTouch();
        applyVisibility();
      },

      setTurns(turnMgr) {
        turns = turnMgr || null;
        syncTacticalHints();
      },

      sample,
      renderOverlay,
      resetAll,

      destroy() {
        if (ac) ac.abort();
        if (podAc) podAc.abort();
        resetAll();
        if (layer.parentNode) layer.parentNode.removeChild(layer);
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove('quad-mode', 'mdc-quad-mode', 'mdc-fat-fingers');
        }
      }
    };
  }

  NS.Controls = Object.freeze({
    STYLES,
    SEAT_PALETTE,
    create: createControls,
    createTurns
  });
})(typeof window !== 'undefined' ? window : globalThis);

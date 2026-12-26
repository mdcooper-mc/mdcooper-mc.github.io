/**
 * MDC Core — Deterministic Game Loop, Hit-Stop, Directional Shake & O(1) LOD Governor
 * Zero cross-dependencies (C_e = 0). Uses structural Vec2 for shake Offset & Direction.
 * Includes AbortController listener lifecycle, visibility thermal-save guard, and configurable frame budget.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  function createLoop(opts = {}) {
    const onUpdate         = opts.onUpdate   || (() => {});
    const onRender         = opts.onRender   || (() => {});
    const onFlushHUD       = opts.onFlushHUD || null;
    const onFps            = opts.onFps      || null;
    const onError          = opts.onError    || ((e) => console.error('[MDCCore.Loop]', e));
    const fixedDt          = opts.fixedHz > 0 ? 1 / opts.fixedHz : 0;
    const maxDt            = opts.maxDt || 0.05;
    const maxSteps         = opts.maxSteps || 4;
    const budgetMs         = opts.budgetMs || 16.67; // 16.67 for 60Hz, 8.33 for 120Hz ProMotion
    const renderWhenPaused = opts.renderWhenPaused !== false;
    const maxShake         = opts.maxShake > 0 ? opts.maxShake : 9.0;

    const WINDOW = 30;
    const ring = new Float32Array(WINDOW);
    ring.fill(budgetMs);
    let ringIdx = 0;
    let ringSum = budgetMs * WINDOW;
    let ac = null;

    const shakeOffset = opts.shakeOffset || { x: 0, y: 0 };
    const shakeDir    = { x: 0, y: 0 };

    const state = {
      running: false, paused: false, rafId: 0,
      lastTs: 0, accum: 0, time: 0, tick: 0,
      fps: 60, avgFrameMs: budgetMs, quality: 1.0,
      hitStopT: 0, shakeMag: 0,
      shakeEnabled: opts.shakeEnabled !== false,
      shakeOffset,
      _fpsFrames: 0, _fpsAccum: 0,

      hitStop(sec) { if (sec > state.hitStopT) state.hitStopT = sec; },

      setShakeEnabled(on) {
        state.shakeEnabled = !!on;
        if (!state.shakeEnabled) {
          state.shakeMag = 0;
          shakeOffset.x = 0;
          shakeOffset.y = 0;
        }
      },

      shake(magnitude, directionVec = null) {
        if (!state.shakeEnabled) return;
        const capped = magnitude > maxShake ? maxShake : magnitude;
        if (capped > state.shakeMag) state.shakeMag = capped;
        if (directionVec) {
          const len = Math.hypot(directionVec.x, directionVec.y);
          if (len > 0.01) {
            shakeDir.x = directionVec.x / len;
            shakeDir.y = directionVec.y / len;
            return;
          }
        }
        shakeDir.x = 0;
        shakeDir.y = 0;
      },

      pause()  { state.paused = true; state.accum = 0; },
      resume() { state.paused = false; state.lastTs = performance.now(); state.accum = 0; },

      start() {
        if (state.running) return;
        state.running = true;
        state.lastTs = performance.now();
        if (typeof AbortController !== 'undefined') {
          ac = new AbortController();
          document.addEventListener('visibilitychange', onVis, { signal: ac.signal });
        } else {
          document.addEventListener('visibilitychange', onVis);
        }
        state.rafId = requestAnimationFrame(frame);
      },

      stop() {
        state.running = false;
        cancelAnimationFrame(state.rafId);
        if (ac) { ac.abort(); ac = null; }
        else document.removeEventListener('visibilitychange', onVis);
      },

      destroy() {
        state.stop();
      }
    };

    const onVis = () => {
      if (!document.hidden) {
        state.lastTs = performance.now();
        state.accum = 0;
      }
    };

    function stepShake(dt) {
      if (!state.shakeEnabled || state.shakeMag <= 0.05) {
        state.shakeMag = 0;
        shakeOffset.x = 0;
        shakeOffset.y = 0;
        return;
      }
      state.shakeMag = Math.max(0, state.shakeMag * Math.pow(0.008, dt) - dt * 16);
      const o1 = Math.sin(state.time * 58), o2 = Math.cos(state.time * 47);
      const m = state.shakeMag;
      if (shakeDir.x !== 0 || shakeDir.y !== 0) {
        shakeOffset.x = (shakeDir.x * o1 * 0.75 + o2 * 0.25) * m;
        shakeOffset.y = (shakeDir.y * o1 * 0.75 - o2 * 0.25) * m;
      } else {
        shakeOffset.x = o1 * m;
        shakeOffset.y = o2 * m;
      }
    }

    function frame(ts) {
      if (!state.running) return;
      state.rafId = requestAnimationFrame(frame);

      // Thermal & battery protection: skip simulation and rendering while tab is hidden
      if (document.hidden) {
        state.lastTs = ts;
        return;
      }

      const rawMs = ts - state.lastTs;
      state.lastTs = ts;
      const dt = rawMs > 0 ? (rawMs * 0.001 > maxDt ? maxDt : rawMs * 0.001) : (budgetMs * 0.001);

      // O(1) incremental sliding-window frame budget telemetry
      const sample = rawMs > 0 && rawMs < 100 ? rawMs : budgetMs;
      ringSum += sample - ring[ringIdx];
      ring[ringIdx] = sample;
      ringIdx = ringIdx + 1 === WINDOW ? 0 : ringIdx + 1;
      if (ringIdx === 0) {
        const avg = ringSum / WINDOW;
        state.avgFrameMs = avg;
        if (avg > budgetMs * 1.26) state.quality = 0.5;
        else if (avg > budgetMs * 1.07) state.quality = Math.min(state.quality, 0.75);
        else if (avg < budgetMs * 0.88) state.quality = 1.0;
      }

      state._fpsFrames++;
      state._fpsAccum += dt;
      if (state._fpsAccum >= 0.5) {
        state.fps = Math.round(state._fpsFrames / state._fpsAccum);
        state._fpsFrames = 0;
        state._fpsAccum = 0;
        if (onFps) onFps(state.fps, state.quality, state.avgFrameMs);
      }

      let alpha = 1.0;
      if (!state.paused) {
        state.time += dt;
        stepShake(dt);
        if (state.hitStopT > 0) {
          state.hitStopT = Math.max(0, state.hitStopT - dt);
        } else {
          try {
            if (fixedDt > 0) {
              state.accum += dt;
              let steps = 0;
              while (state.accum >= fixedDt && steps < maxSteps) {
                state.tick++;
                onUpdate(fixedDt, state);
                state.accum -= fixedDt;
                steps++;
              }
              if (steps >= maxSteps) state.accum = 0;
              alpha = state.accum / fixedDt;
            } else {
              state.tick++;
              onUpdate(dt, state);
            }
          } catch (err) { onError(err); }
        }
      }

      if (!state.paused || renderWhenPaused) {
        try { onRender(alpha, dt, state); } catch (err) { onError(err); }
      }
      if (onFlushHUD) { try { onFlushHUD(); } catch (err) { onError(err); } }
    }

    return state;
  }

  NS.Loop = Object.freeze({ create: createLoop });
})(typeof window !== 'undefined' ? window : globalThis);

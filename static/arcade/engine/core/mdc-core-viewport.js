/**
 * MDC Core — Two-Phase FastDOM Viewport, Safe Shape Helpers & Bounded 32-Step Colour LUTs
 * Zero cross-dependencies (C_e = 0). Uses Dimensions ({ width, height }), Point ({ x, y }), Rect & Circle.
 * Uses AbortController for deterministic listener disposal & bounded LRU LUT cache.
 *
 * Lifecycle Guarantee:
 *   Initial synchronous sizing inside Viewport.create() populates vp.view & vp.world immediately
 *   WITHOUT invoking onResize callbacks before create() returns (prevents JS TDZ ReferenceErrors).
 *   Subsequent resizes (window/ResizeObserver/orientation/setWorldScale/resize(true)) notify all listeners.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const MAX_LUT_CACHE = 128;
  const _lutCache = new Map();

  function getColorLUT(hex, steps = 32) {
    const key = `${hex}|${steps}`;
    let lut = _lutCache.get(key);
    if (lut) {
      _lutCache.delete(key);
      _lutCache.set(key, lut);
      return lut;
    }
    const clean = String(hex).replace('#', '');
    const full = clean.length === 3 ? clean[0]+clean[0]+clean[1]+clean[1]+clean[2]+clean[2] : clean;
    const num = parseInt(full, 16) || 0;
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    lut = new Array(steps + 1);
    for (let i = 0; i <= steps; i++) lut[i] = `rgba(${r},${g},${b},${(i / steps).toFixed(3)})`;
    if (_lutCache.size >= MAX_LUT_CACHE) {
      _lutCache.delete(_lutCache.keys().next().value);
    }
    _lutCache.set(key, lut);
    return lut;
  }

  function createViewport(canvasOrSel, opts = {}) {
    const canvas = typeof canvasOrSel === 'string' ? document.querySelector(canvasOrSel) : canvasOrSel;
    if (!canvas) throw new Error('[MDCCore.Viewport] Canvas element not found.');
    const container = opts.container
      ? (typeof opts.container === 'string' ? document.querySelector(opts.container) : opts.container)
      : null;

    const ctx = canvas.getContext('2d', {
      alpha: opts.alpha === true,
      desynchronized: opts.desynchronized !== false
    });

    const view   = opts.view   || { width: 360, height: 640 };
    const world  = opts.world  || { width: 360, height: 640 };
    const offset = opts.offset || { x: 0, y: 0 };
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const sigOpts = ac ? { signal: ac.signal } : undefined;
    const resizeListeners = [];
    if (typeof opts.onResize === 'function') resizeListeners.push(opts.onResize);

    const vp = {
      canvas, ctx, view, world, offset,
      worldScale: opts.worldScale || 1.0,
      dpr: 1, maxDpr: opts.maxDpr || 2.0,
      pixelated: !!opts.pixelated,
      _ro: null, _t: 0, _raf: 0,

      onResize(fn) {
        if (typeof fn !== 'function') return () => {};
        resizeListeners.push(fn);
        return () => {
          const idx = resizeListeners.indexOf(fn);
          if (idx !== -1) resizeListeners.splice(idx, 1);
        };
      },

      // Phase 1: Batch geometric reads
      _readBounds(outSize, outOffset) {
        const rect = (container || canvas).getBoundingClientRect();
        outOffset.x = rect.left;
        outOffset.y = rect.top;
        if (container) {
          outSize.width  = Math.max(2, rect.width | 0);
          outSize.height = Math.max(2, rect.height | 0);
          return;
        }
        outSize.width  = Math.max(window.visualViewport ? window.visualViewport.width  : 0, window.innerWidth  || 0, 320) | 0;
        outSize.height = Math.max(window.visualViewport ? window.visualViewport.height : 0, window.innerHeight || 0, 480) | 0;
      },

      // Phase 2: Mutate buffer only when dimensions change
      resize(force = false, notify = true) {
        const prevW = view.width, prevH = view.height;
        vp._readBounds(view, offset);
        if (view.width < 2 || view.height < 2) return false;

        const dpr = Math.min(window.devicePixelRatio || 1, vp.maxDpr);
        const tw = Math.max(1, (view.width * dpr) | 0);
        const th = Math.max(1, (view.height * dpr) | 0);
        if (!force && canvas.width === tw && canvas.height === th && prevW === view.width && prevH === view.height) {
          return false;
        }

        vp.dpr = dpr;
        world.width  = Math.round(view.width  * vp.worldScale);
        world.height = Math.round(view.height * vp.worldScale);
        canvas.width = tw;
        canvas.height = th;
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.imageSmoothingEnabled = !vp.pixelated;
        }
        if (notify) {
          for (let i = 0; i < resizeListeners.length; i++) {
            resizeListeners[i](vp);
          }
        }
        return true;
      },

      setWorldScale(s) { vp.worldScale = Math.max(0.25, +s || 1); vp.resize(true); },
      setMaxDpr(d)     { vp.maxDpr = Math.max(1, Math.min(2, +d || 2)); vp.resize(true); },

      clientToScreen(clientPt, outPt) {
        outPt.x = clientPt.x - offset.x;
        outPt.y = clientPt.y - offset.y;
        return outPt;
      },

      clientToWorld(clientPt, outPt) {
        outPt.x = (clientPt.x - offset.x) * vp.worldScale;
        outPt.y = (clientPt.y - offset.y) * vp.worldScale;
        return outPt;
      },

      worldToScreen(worldPt, outPt) {
        outPt.x = worldPt.x / vp.worldScale;
        outPt.y = worldPt.y / vp.worldScale;
        return outPt;
      },

      applyWorldTransform()  { const s = vp.dpr / vp.worldScale; ctx.setTransform(s, 0, 0, s, 0, 0); },
      applyScreenTransform() { ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0); },

      destroy() {
        if (ac) ac.abort();
        else {
          window.removeEventListener('resize', onRes);
          window.removeEventListener('orientationchange', onOri);
          if (window.visualViewport) window.visualViewport.removeEventListener('resize', onRes);
        }
        if (vp._ro) { vp._ro.disconnect(); vp._ro = null; }
        clearTimeout(vp._t);
        cancelAnimationFrame(vp._raf);
        resizeListeners.length = 0;
      }
    };

    const onRes = () => vp.resize(false);
    const onOri = () => { clearTimeout(vp._t); vp._t = setTimeout(() => vp.resize(true), 120); };
    window.addEventListener('resize', onRes, sigOpts);
    window.addEventListener('orientationchange', onOri, sigOpts);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onRes, sigOpts);
    if (typeof ResizeObserver !== 'undefined') {
      vp._ro = new ResizeObserver(onRes);
      vp._ro.observe(container || document.body);
    }
    // Measure & size synchronously without triggering onResize before create() returns
    vp.resize(true, false);
    vp._raf = requestAnimationFrame(onRes);
    return vp;
  }

  NS.Viewport = Object.freeze({
    create: createViewport,
    getColorLUT,
    clearCaches: () => _lutCache.clear(),
    rgbaLUT: (lut, alpha) => lut[Math.max(0, Math.min(lut.length - 1, (alpha * (lut.length - 1) + 0.5) | 0))],
    makeOffscreen(size, alpha = true) {
      const oc = document.createElement('canvas');
      oc.width = Math.max(1, size.width | 0);
      oc.height = Math.max(1, size.height | 0);
      return { canvas: oc, ctx: oc.getContext('2d', { alpha }) };
    },
    drawCircle(ctx, circle) {
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, Number.isFinite(circle.radius) && circle.radius > 0.1 ? circle.radius : 0.1, 0, Math.PI * 2);
    },
    drawRoundRect(ctx, rect, radius = 0) {
      const r = Math.max(0, Math.min(radius, rect.width * 0.5, rect.height * 0.5));
      const x = rect.x, y = rect.y, w = rect.width, h = rect.height;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

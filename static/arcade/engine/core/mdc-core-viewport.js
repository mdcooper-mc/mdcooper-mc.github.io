/**
 * MDC Core — FastDOM Viewport, DPR Guard, Rolling World Camera & Colour LUTs (v2.2.0)
 * Zero cross-dependencies (C_e = 0). 100% backwards-compatible with v2.1.x games.
 *
 * v2.2.0 Additions (Rolling Open-World Camera & Compass Signposts):
 *   - vp.camera: { active, x, y, zoom }
 *   - vp.setCamera(x, y, zoom?)         -> Enables rolling world camera centred on (x, y)
 *   - vp.followCamera(tx, ty, dt, s, z) -> Frame-rate-independent exponential chase camera
 *   - vp.clearCamera()                  -> Returns to standard bounded/wrapped worldScale mode
 *   - vp.getCameraBounds(outRect, pad)  -> Zero-GC visible world AABB for chunk streaming & culling
 *   - Viewport.drawCompass(ctx, pt, vp, opts) -> Screen-edge offscreen objective signpost
 *   - clientToWorld(), worldToScreen(), and applyWorldTransform() automatically honour vp.camera.
 *
 * Initial create() measures & sizes synchronously with notify=false (avoids JS TDZ ReferenceErrors).
 * Subsequent resizes (window/ResizeObserver/orientation/setWorldScale/resize(true)) notify all listeners.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const MAX_LUT_CACHE = 128;
  const _lutCache = new Map();
  const _compassPt = { x: 0, y: 0 };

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
    const camera = {
      active: !!opts.rollingCamera,
      x: Number.isFinite(opts.cameraX) ? opts.cameraX : 0,
      y: Number.isFinite(opts.cameraY) ? opts.cameraY : 0,
      zoom: Math.max(0.25, +opts.cameraZoom || +opts.worldScale || 1.0)
    };
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const sigOpts = ac ? { signal: ac.signal } : undefined;
    const resizeListeners = [];
    if (typeof opts.onResize === 'function') resizeListeners.push(opts.onResize);

    const vp = {
      canvas, ctx, view, world, offset, camera,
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
        const vv = window.visualViewport;
        const rawW = (vv && vv.width > 0) ? vv.width : (window.innerWidth || 0);
        const rawH = (vv && vv.height > 0) ? vv.height : (window.innerHeight || 0);
        outSize.width  = Math.max(rawW, 320) | 0;
        outSize.height = Math.max(rawH, 480) | 0;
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
        const sc = camera.active ? camera.zoom : vp.worldScale;
        world.width  = Math.round(view.width  * sc);
        world.height = Math.round(view.height * sc);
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

      setWorldScale(s) {
        vp.worldScale = Math.max(0.25, +s || 1);
        if (camera.active) camera.zoom = vp.worldScale;
        vp.resize(true);
      },

      setMaxDpr(d) { vp.maxDpr = Math.max(1, Math.min(2, +d || 2)); vp.resize(true); },

      // Rolling World Camera Controls (v2.2.0)
      setCamera(x, y, zoom) {
        camera.active = true;
        if (Number.isFinite(x)) camera.x = x;
        if (Number.isFinite(y)) camera.y = y;
        if (Number.isFinite(zoom) && zoom > 0) {
          camera.zoom = Math.max(0.25, zoom);
          vp.worldScale = camera.zoom;
          world.width  = Math.round(view.width  * camera.zoom);
          world.height = Math.round(view.height * camera.zoom);
        }
        return camera;
      },

      followCamera(targetX, targetY, dt, smooth = 8.5, zoom) {
        camera.active = true;
        const k = 1 - Math.exp(-Math.max(0.1, smooth) * Math.max(0, dt || 0));
        if (Number.isFinite(targetX)) camera.x += (targetX - camera.x) * k;
        if (Number.isFinite(targetY)) camera.y += (targetY - camera.y) * k;
        if (Number.isFinite(zoom) && zoom > 0) {
          camera.zoom += (Math.max(0.25, zoom) - camera.zoom) * k;
          vp.worldScale = camera.zoom;
          world.width  = Math.round(view.width  * camera.zoom);
          world.height = Math.round(view.height * camera.zoom);
        }
        return camera;
      },

      clearCamera() {
        camera.active = false;
        world.width  = Math.round(view.width  * vp.worldScale);
        world.height = Math.round(view.height * vp.worldScale);
      },

      getCameraBounds(outRect, pad = 0) {
        const out = outRect || { x: 0, y: 0, width: 0, height: 0 };
        if (!camera.active) {
          out.x = -pad; out.y = -pad;
          out.width = world.width + pad * 2;
          out.height = world.height + pad * 2;
          return out;
        }
        const hw = view.width * 0.5 * camera.zoom + pad;
        const hh = view.height * 0.5 * camera.zoom + pad;
        out.x = camera.x - hw;
        out.y = camera.y - hh;
        out.width = hw * 2;
        out.height = hh * 2;
        return out;
      },

      clientToScreen(clientPt, outPt) {
        outPt.x = clientPt.x - offset.x;
        outPt.y = clientPt.y - offset.y;
        return outPt;
      },

      clientToWorld(clientPt, outPt) {
        const sx = clientPt.x - offset.x;
        const sy = clientPt.y - offset.y;
        if (camera.active) {
          outPt.x = (sx - view.width * 0.5) * camera.zoom + camera.x;
          outPt.y = (sy - view.height * 0.5) * camera.zoom + camera.y;
          return outPt;
        }
        outPt.x = sx * vp.worldScale;
        outPt.y = sy * vp.worldScale;
        return outPt;
      },

      worldToScreen(worldPt, outPt) {
        if (camera.active) {
          outPt.x = (worldPt.x - camera.x) / camera.zoom + view.width * 0.5;
          outPt.y = (worldPt.y - camera.y) / camera.zoom + view.height * 0.5;
          return outPt;
        }
        outPt.x = worldPt.x / vp.worldScale;
        outPt.y = worldPt.y / vp.worldScale;
        return outPt;
      },

      applyWorldTransform() {
        if (camera.active) {
          const s = vp.dpr / camera.zoom;
          ctx.setTransform(
            s, 0, 0, s,
            view.width * 0.5 * vp.dpr - camera.x * s,
            view.height * 0.5 * vp.dpr - camera.y * s
          );
          return;
        }
        const s = vp.dpr / vp.worldScale;
        ctx.setTransform(s, 0, 0, s, 0, 0);
      },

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

    let _resPending = false;
    const onRes = () => {
      if (_resPending) return;
      _resPending = true;
      vp._raf = requestAnimationFrame(() => {
        _resPending = false;
        vp.resize(false);
      });
    };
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

  function drawCompass(ctx, targetWorldPt, vp, opts) {
    if (!ctx || !targetWorldPt || !vp) return false;
    const W = vp.view.width, H = vp.view.height;
    const margin = (opts && opts.margin) || 56;
    vp.worldToScreen(targetWorldPt, _compassPt);
    if (_compassPt.x > margin && _compassPt.x < W - margin && _compassPt.y > margin && _compassPt.y < H - margin) {
      return false;
    }
    const ox = vp.camera && vp.camera.active ? vp.camera.x : vp.world.width * 0.5;
    const oy = vp.camera && vp.camera.active ? vp.camera.y : vp.world.height * 0.5;
    const dx = targetWorldPt.x - ox, dy = targetWorldPt.y - oy;
    const ang = Math.atan2(dy, dx);
    const rx = W * 0.5 - 46, ry = H * 0.5 - 66;
    const cx = Math.max(36, Math.min(W - 54, W * 0.5 + Math.cos(ang) * rx));
    const cy = Math.max(54, Math.min(H - 54, H * 0.5 + Math.sin(ang) * ry));
    const col = (opts && opts.colour) || '#facc15';
    const metresDiv = (opts && opts.metresScale) || 14;
    const label = (opts && opts.label) || `${Math.round(Math.hypot(dx, dy) / metresDiv)}m`;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(17, -6); ctx.lineTo(17, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(9,14,28,0.92)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = 'bold 8.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
    return true;
  }

  NS.Viewport = Object.freeze({
    create: createViewport,
    getColorLUT,
    getColourLUT: getColorLUT,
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
    },
    drawCompass
  });
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * MDC Core — High-Performance Vector Graphics, SpineRig, 2-Bone IK & Opt-In WebGL2 Batch
 * Zero cross-dependencies (C_e = 0). Uses structural Point, Dimensions, Circle & Vec2 objects.
 *
 * Performance & Memory Guarantees:
 *   - Zero ctx.shadowBlur (Flyweight GlowCache sprites & 2-pass additive bloom)
 *   - Bounded LRU caches for Colour LUTs (max 128) & Glow Sprites (max 64) + clearCaches()
 *   - Pass-fused SpineRig caches segCos, segSin, outer hull & compound midphase Circle
 *   - BoltPool splits glow & core into 2 state-batched passes (eliminates 2*N composite switches)
 *     and skips redundant atan2 when curve === 0
 *   - WebGL2QuadBatch frees compiled shaders post-link and guards against context loss
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const TWO_PI = Math.PI * 2;
  const MAX_BOLT_STYLES = 16;
  const MAX_LUT_CACHE = 128;
  const MAX_GLOW_CACHE = 64;

  /* --------------------------------------------------------------------------
     1. BOUNDED LRU FLYWEIGHT COLOUR LUT & GLOW / CONTACT-SHADOW SPRITE CACHE
     -------------------------------------------------------------------------- */
  const _lutCache = new Map();
  const _glowCache = new Map();
  let _shadowSprite = null;

  function getColorLUT(hex, steps = 32) {
    const key = `${hex}|${steps}`;
    let lut = _lutCache.get(key);
    if (lut) {
      _lutCache.delete(key);
      _lutCache.set(key, lut);
      return lut;
    }
    const clean = String(hex).replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean;
    const num = parseInt(full, 16) || 0;
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    lut = new Array(steps + 1);
    for (let i = 0; i <= steps; i++) {
      lut[i] = `rgba(${r},${g},${b},${(i / steps).toFixed(3)})`;
    }
    if (_lutCache.size >= MAX_LUT_CACHE) {
      _lutCache.delete(_lutCache.keys().next().value);
    }
    _lutCache.set(key, lut);
    return lut;
  }

  function rgbaLUT(lut, alpha) {
    const maxI = lut.length - 1;
    const idx = (alpha * maxI + 0.5) | 0;
    return lut[idx < 0 ? 0 : idx > maxI ? maxI : idx];
  }

  function getGlowSprite(hex, size = 64) {
    const key = `${hex}|${size}`;
    let img = _glowCache.get(key);
    if (img) {
      _glowCache.delete(key);
      _glowCache.set(key, img);
      return img;
    }
    img = document.createElement('canvas');
    img.width = size;
    img.height = size;
    const g = img.getContext('2d');
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.24, hex);
    grad.addColorStop(0.58, rgbaLUT(getColorLUT(hex, 32), 0.28));
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    if (_glowCache.size >= MAX_GLOW_CACHE) {
      const oldestKey = _glowCache.keys().next().value;
      const evicted = _glowCache.get(oldestKey);
      if (evicted) { evicted.width = 0; evicted.height = 0; }
      _glowCache.delete(oldestKey);
    }
    _glowCache.set(key, img);
    return img;
  }

  function getContactShadowSprite() {
    if (_shadowSprite) return _shadowSprite;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const g = c.getContext('2d');
    g.save();
    g.scale(1, 0.5);
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.48)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    g.restore();
    _shadowSprite = c;
    return c;
  }

  function clearCaches() {
    _lutCache.clear();
    _glowCache.forEach((c) => { c.width = 0; c.height = 0; });
    _glowCache.clear();
    if (_shadowSprite) { _shadowSprite.width = 0; _shadowSprite.height = 0; _shadowSprite = null; }
  }

  function drawGlow(ctx, point, radius, hex, alpha = 0.85, additive = true) {
    const r = radius > 1 ? radius : 1;
    const sprite = getGlowSprite(hex, 64);
    const prevAlpha = ctx.globalAlpha;
    const prevComp = ctx.globalCompositeOperation;
    if (additive) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, point.x - r, point.y - r, r + r, r + r);
    ctx.globalAlpha = prevAlpha;
    if (additive) ctx.globalCompositeOperation = prevComp;
  }

  function drawContactShadow(ctx, point, width, height, alpha = 0.7) {
    const prev = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    ctx.drawImage(getContactShadowSprite(), point.x - width * 0.5, point.y - height * 0.5, width, height);
    ctx.globalAlpha = prev;
  }

  /* --------------------------------------------------------------------------
     2. 2-PASS LAYERED VECTOR BLOOM & MINIFICATION LOD GUARD (ZERO shadowBlur)
     -------------------------------------------------------------------------- */
  function strokeBloom(ctx, tracePathFn, outerHex, coreHex, baseWidth, quality = 1.0, outerAlpha = 0.28) {
    ctx.beginPath();
    tracePathFn(ctx);

    if (quality >= 0.7) {
      const prevComp = ctx.globalCompositeOperation;
      const prevAlpha = ctx.globalAlpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = outerAlpha;
      ctx.strokeStyle = outerHex;
      ctx.lineWidth = baseWidth * 3.1;
      ctx.stroke();
      ctx.globalCompositeOperation = prevComp;
      ctx.globalAlpha = prevAlpha;
    }

    ctx.strokeStyle = coreHex;
    ctx.lineWidth = baseWidth;
    ctx.stroke();
  }

  function shouldDetail(worldRadius, screenScale = 1.0, minPx = 5.0) {
    return worldRadius * screenScale >= minPx;
  }

  /* --------------------------------------------------------------------------
     3. ANALYTIC 2-BONE INVERSE KINEMATICS (REPRESENTATIONAL POINTS, 0 ALLOC)
     -------------------------------------------------------------------------- */
  function solveTwoBoneIK(rootPt, targetPt, len1, len2, bendDir, outIK) {
    const dx = targetPt.x - rootPt.x;
    const dy = targetPt.y - rootPt.y;
    const rawDist = Math.hypot(dx, dy) || 1e-4;
    const maxReach = Math.max(0.01, len1 + len2 - 0.35);
    const minReach = Math.max(0.01, Math.abs(len1 - len2) + 0.35);
    const dist = rawDist < minReach ? minReach : rawDist > maxReach ? maxReach : rawDist;

    const baseAng = Math.atan2(dy, dx);
    let cosAng = (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist);
    cosAng = cosAng < -1 ? -1 : cosAng > 1 ? 1 : cosAng;
    const jointAng = baseAng + Math.acos(cosAng) * bendDir;

    outIK.joint.x = rootPt.x + Math.cos(jointAng) * len1;
    outIK.joint.y = rootPt.y + Math.sin(jointAng) * len1;
    const ratio = dist / rawDist;
    outIK.end.x = rootPt.x + dx * ratio;
    outIK.end.y = rootPt.y + dy * ratio;
    return outIK;
  }

  /* --------------------------------------------------------------------------
     4. PASS-FUSED ARTICULATED SPINE RIG (SoA + CACHED COS/SIN + HULL + BOUNDS)
     -------------------------------------------------------------------------- */
  function wrapAngle(a) {
    const r = (a + Math.PI) % TWO_PI;
    return r < 0 ? r + Math.PI : r - Math.PI;
  }

  class SpineRig {
    constructor(opts = {}) {
      const count = Math.max(3, (opts.count | 0) || 16);
      this.count = count;
      this.spacing = opts.spacing || 12;
      this.torsoCount = opts.torsoCount !== undefined ? opts.torsoCount : 0;
      this.maxTorsoBend = opts.maxTorsoBend || 0.28;
      this.maxTailBend = opts.maxTailBend || 0.62;
      this.waveAmp = opts.waveAmp || 0.14;
      this.waveFreq = opts.waveFreq || 0.45;
      this.widthScale = opts.widthScale || 1.0;

      this.x      = new Float32Array(count);
      this.y      = new Float32Array(count);
      this.ang    = new Float32Array(count);
      this.cos    = new Float32Array(count);
      this.sin    = new Float32Array(count);
      this.rad    = new Float32Array(count);
      this.leftX  = new Float32Array(count);
      this.leftY  = new Float32Array(count);
      this.rightX = new Float32Array(count);
      this.rightY = new Float32Array(count);

      this.bounds = opts.bounds || { x: 0, y: 0, radius: 32 };

      const profile = typeof opts.widthProfile === 'function' ? opts.widthProfile : null;
      const baseR = opts.baseRadius || 12;
      const invLast = 1 / (count - 1);
      for (let i = 0; i < count; i++) {
        const t = i * invLast;
        this.rad[i] = profile ? profile(t, i, count) * this.widthScale : baseR * (1 - t * 0.72) * this.widthScale;
      }
    }

    reset(originPt, angle = 0) {
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const nx = -sa, ny = ca;
      const sp = this.spacing;
      for (let i = 0; i < this.count; i++) {
        const px = originPt.x - ca * sp * i;
        const py = originPt.y - sa * sp * i;
        const r = this.rad[i];
        this.x[i] = px; this.y[i] = py;
        this.ang[i] = angle; this.cos[i] = ca; this.sin[i] = sa;
        this.leftX[i] = px + nx * r;  this.leftY[i] = py + ny * r;
        this.rightX[i] = px - nx * r; this.rightY[i] = py - ny * r;
      }
      this.bounds.x = originPt.x;
      this.bounds.y = originPt.y;
      this.bounds.radius = sp * this.count * 0.55;
    }

    update(headPt, headAngle, phase = 0, scale = 1.0) {
      const n = this.count;
      const invN = 1 / n;
      const sp = this.spacing * scale;
      const sx = this.x, sy = this.y, sang = this.ang;
      const scos = this.cos, ssin = this.sin, srad = this.rad;
      const lx = this.leftX, ly = this.leftY, rx = this.rightX, ry = this.rightY;

      const hc = Math.cos(headAngle), hs = Math.sin(headAngle);
      const hr = srad[0] * scale;
      sx[0] = headPt.x; sy[0] = headPt.y;
      sang[0] = headAngle; scos[0] = hc; ssin[0] = hs;
      lx[0] = headPt.x - hs * hr; ly[0] = headPt.y + hc * hr;
      rx[0] = headPt.x + hs * hr; ry[0] = headPt.y - hc * hr;

      let minX = headPt.x - hr, maxX = headPt.x + hr;
      let minY = headPt.y - hr, maxY = headPt.y + hr;

      const torso = this.torsoCount;
      const maxTorso = this.maxTorsoBend;
      const maxTail = this.maxTailBend;
      const wAmp = this.waveAmp;
      const wFreq = this.waveFreq;

      for (let i = 1; i < n; i++) {
        const px = sx[i - 1], py = sy[i - 1], pAng = sang[i - 1];
        const rawAng = Math.atan2(py - sy[i], px - sx[i]);
        const wave = i >= torso ? Math.sin(phase - i * wFreq) * wAmp * (i * invN) : 0;
        const limit = i < torso ? maxTorso : maxTail;
        let diff = wrapAngle(rawAng - pAng + wave);
        if (diff > limit) diff = limit;
        else if (diff < -limit) diff = -limit;

        const a = pAng + diff;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nxPos = px - ca * sp;
        const nyPos = py - sa * sp;
        const r = srad[i] * scale;

        sx[i] = nxPos; sy[i] = nyPos;
        sang[i] = a; scos[i] = ca; ssin[i] = sa;

        const ox = -sa * r, oy = ca * r;
        lx[i] = nxPos + ox; ly[i] = nyPos + oy;
        rx[i] = nxPos - ox; ry[i] = nyPos - oy;

        if (nxPos - r < minX) minX = nxPos - r;
        if (nxPos + r > maxX) maxX = nxPos + r;
        if (nyPos - r < minY) minY = nyPos - r;
        if (nyPos + r > maxY) maxY = nyPos + r;
      }

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      this.bounds.x = cx;
      this.bounds.y = cy;
      this.bounds.radius = Math.hypot(maxX - cx, maxY - cy);
    }

    traceSilhouette(ctx) {
      const n = this.count;
      const lx = this.leftX, ly = this.leftY, rx = this.rightX, ry = this.rightY;
      ctx.moveTo(lx[0], ly[0]);
      for (let i = 1; i < n; i++) ctx.lineTo(lx[i], ly[i]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(rx[i], ry[i]);
      ctx.closePath();
    }

    traceSpineLine(ctx) {
      const n = this.count, sx = this.x, sy = this.y;
      ctx.moveTo(sx[0], sy[0]);
      for (let i = 1; i < n; i++) ctx.lineTo(sx[i], sy[i]);
    }

    getAnchor(segIdx, lateralRatio, outPt) {
      const i = segIdx < 0 ? 0 : segIdx >= this.count ? this.count - 1 : segIdx;
      const r = this.rad[i] * lateralRatio;
      outPt.x = this.x[i] - this.sin[i] * r;
      outPt.y = this.y[i] + this.cos[i] * r;
      return outPt;
    }
  }

  /* --------------------------------------------------------------------------
     5. WRAP-SAFE VELOCITY RIBBON TRAIL (ZERO-ALLOC RING BUFFER)
     -------------------------------------------------------------------------- */
  class RibbonTrail {
    constructor(capacity = 28) {
      this.capacity = capacity | 0;
      this.count = 0;
      this.head = 0;
      this.x = new Float32Array(this.capacity);
      this.y = new Float32Array(this.capacity);
    }

    clear() { this.count = 0; this.head = 0; }

    push(point) {
      this.x[this.head] = point.x;
      this.y[this.head] = point.y;
      this.head = (this.head + 1) % this.capacity;
      if (this.count < this.capacity) this.count++;
    }

    _trace(c, skipSq) {
      const n = this.count;
      const cap = this.capacity;
      const start = (this.head - n + cap) % cap;
      const rx = this.x, ry = this.y;
      let prevX = rx[start], prevY = ry[start];
      c.moveTo(prevX, prevY);
      for (let k = 1; k < n; k++) {
        const idx = (start + k) % cap;
        const cx = rx[idx], cy = ry[idx];
        const dx = cx - prevX, dy = cy - prevY;
        if (dx * dx + dy * dy > skipSq) c.moveTo(cx, cy);
        else c.lineTo(cx, cy);
        prevX = cx; prevY = cy;
      }
    }

    render(ctx, outerHex, coreHex, width = 3, quality = 1.0, wrapSkipDist = 260) {
      if (this.count < 2) return;
      const prevCap = ctx.lineCap;
      ctx.lineCap = 'round';
      ctx.beginPath();
      this._trace(ctx, wrapSkipDist * wrapSkipDist);

      if (quality >= 0.7) {
        const prevComp = ctx.globalCompositeOperation;
        const prevAlpha = ctx.globalAlpha;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = outerHex;
        ctx.lineWidth = width * 3.1;
        ctx.stroke();
        ctx.globalCompositeOperation = prevComp;
        ctx.globalAlpha = prevAlpha;
      }

      ctx.strokeStyle = coreHex;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.lineCap = prevCap;
    }
  }

  /* --------------------------------------------------------------------------
     6. VECTOR BOLT POOL (2-PASS COMPOSITE-BATCHED COUNTING SORT, 0 shadowBlur)
     -------------------------------------------------------------------------- */
  class BoltPool {
    constructor(capacity = 128) {
      this.capacity = capacity | 0;
      this.count = 0;
      this.x = new Float32Array(this.capacity);
      this.y = new Float32Array(this.capacity);
      this.vx = new Float32Array(this.capacity);
      this.vy = new Float32Array(this.capacity);
      this.size = new Float32Array(this.capacity);
      this.life = new Float32Array(this.capacity);
      this.invLife = new Float32Array(this.capacity);
      this.spin = new Float32Array(this.capacity);
      this.ang = new Float32Array(this.capacity);
      this.curve = new Float32Array(this.capacity);
      this.style = new Uint8Array(this.capacity); // 0=orb, 1=lance, 2=chakram, 3=shard
      this.colIdx = new Uint8Array(this.capacity);
      this.owner = new Int16Array(this.capacity);
      this.team = new Int8Array(this.capacity);

      this.palette = ['#00f0ff', '#ff2e93', '#39ff14', '#ffb800', '#facc15', '#ffffff'];
      this._colourMap = new Map();
      for (let i = 0; i < this.palette.length; i++) this._colourMap.set(this.palette[i], i);

      this._counts = new Int32Array(MAX_BOLT_STYLES);
      this._starts = new Int32Array(MAX_BOLT_STYLES);
      this._sorted = new Int32Array(this.capacity);
    }

    registerColour(hex) {
      let idx = this._colourMap.get(hex);
      if (idx !== undefined) return idx;
      if (this.palette.length >= MAX_BOLT_STYLES) return 0;
      idx = this.palette.length;
      this.palette.push(hex);
      this._colourMap.set(hex, idx);
      return idx;
    }

    clear() { this.count = 0; }

    spawn(position, velocity, opts = {}) {
      if (this.count >= this.capacity) return -1;
      const i = this.count++;
      const life = opts.life > 0.01 ? opts.life : 1.0;
      this.x[i] = position.x;
      this.y[i] = position.y;
      this.vx[i] = velocity.x;
      this.vy[i] = velocity.y;
      this.size[i] = opts.size || 8;
      this.life[i] = life;
      this.invLife[i] = 1 / life;
      this.spin[i] = opts.spin || 0;
      this.ang[i] = Math.atan2(velocity.y, velocity.x);
      this.curve[i] = opts.curve || 0;
      this.style[i] = opts.style || 0;
      const col = opts.colour !== undefined ? opts.colour : '#00f0ff';
      this.colIdx[i] = typeof col === 'number' ? col : this.registerColour(col);
      this.owner[i] = opts.owner !== undefined ? (opts.owner | 0) : -1;
      this.team[i] = opts.team !== undefined ? (opts.team | 0) : 0;
      return i;
    }

    update(dt, wrapBounds = null) {
      const n = this.count;
      if (n === 0) return;
      const x = this.x, y = this.y, vx = this.vx, vy = this.vy;
      const life = this.life, spin = this.spin, ang = this.ang, curve = this.curve;
      let anyDead = 0;

      for (let i = 0; i < n; i++) {
        const cv = curve[i];
        if (cv !== 0) {
          const ca = Math.cos(cv * dt), sa = Math.sin(cv * dt);
          const nvx = vx[i] * ca - vy[i] * sa;
          const nvy = vx[i] * sa + vy[i] * ca;
          vx[i] = nvx; vy[i] = nvy;
          // Only recompute heading when velocity actually curved
          if (spin[i] === 0) ang[i] = Math.atan2(nvy, nvx);
        }
        if (spin[i] !== 0) ang[i] += spin[i] * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        life[i] -= dt;
        if (life[i] <= 0) anyDead = 1;
      }

      if (wrapBounds) {
        const w = wrapBounds.width, h = wrapBounds.height;
        for (let i = 0; i < n; i++) {
          if (x[i] < 0) x[i] += w; else if (x[i] >= w) x[i] -= w;
          if (y[i] < 0) y[i] += h; else if (y[i] >= h) y[i] -= h;
        }
      }
      if (anyDead) this._compact();
    }

    _compact() {
      let i = 0;
      while (i < this.count) {
        if (this.life[i] <= 0) {
          const last = --this.count;
          if (i !== last) {
            this.x[i] = this.x[last]; this.y[i] = this.y[last];
            this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last];
            this.size[i] = this.size[last]; this.life[i] = this.life[last];
            this.invLife[i] = this.invLife[last]; this.spin[i] = this.spin[last];
            this.ang[i] = this.ang[last]; this.curve[i] = this.curve[last];
            this.style[i] = this.style[last]; this.colIdx[i] = this.colIdx[last];
            this.owner[i] = this.owner[last]; this.team[i] = this.team[last];
          }
          continue;
        }
        i++;
      }
    }

    // 2-Pass State-Batched Render: Pass 1 = all additive glows (1 composite switch); Pass 2 = all cores by colour
    render(ctx, quality = 1.0) {
      const n = this.count;
      if (n === 0) return;
      const k = this.palette.length;
      const counts = this._counts, starts = this._starts, sorted = this._sorted;
      const colIdx = this.colIdx, pal = this.palette;

      for (let i = 0; i < n; i++) counts[colIdx[i]]++;
      let off = 0;
      for (let c = 0; c < k; c++) { starts[c] = off; off += counts[c]; counts[c] = 0; }
      for (let i = 0; i < n; i++) sorted[starts[colIdx[i]]++] = i;

      // Pass 1: Batched additive glow sprites (single globalCompositeOperation switch)
      if (quality >= 0.65) {
        const prevComp = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        let lastCol = -1;
        let sprite = null;
        for (let i = 0; i < n; i++) {
          const idx = sorted[i];
          const c = colIdx[idx];
          if (c !== lastCol) { lastCol = c; sprite = getGlowSprite(pal[c], 64); }
          const t = this.life[idx] * this.invLife[idx];
          const alpha = t > 0.25 ? 0.55 : t * 2.2;
          const r = this.size[idx] * 2.2;
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, this.x[idx] - r, this.y[idx] - r, r + r, r + r);
        }
        ctx.globalCompositeOperation = prevComp;
      }

      // Pass 2: Colour-sorted solid vector cores
      let lastCol = -1;
      for (let i = 0; i < n; i++) {
        const idx = sorted[i];
        const c = colIdx[idx];
        if (c !== lastCol) {
          lastCol = c;
          const hex = pal[c];
          ctx.fillStyle = hex;
          ctx.strokeStyle = hex;
        }
        const t = this.life[idx] * this.invLife[idx];
        const alpha = t > 0.25 ? 1 : t * 4;
        const px = this.x[idx], py = this.y[idx], sz = this.size[idx], st = this.style[idx];
        ctx.globalAlpha = alpha;

        if (st === 0) {
          ctx.beginPath();
          ctx.arc(px, py, sz * 0.65, 0, TWO_PI);
          ctx.fill();
        } else if (st === 1) {
          const ca = Math.cos(this.ang[idx]), sa = Math.sin(this.ang[idx]);
          ctx.beginPath();
          ctx.moveTo(px + ca * sz * 1.8, py + sa * sz * 1.8);
          ctx.lineTo(px - sa * sz * 0.55, py + ca * sz * 0.55);
          ctx.lineTo(px - ca * sz * 1.4, py - sa * sz * 1.4);
          ctx.lineTo(px + sa * sz * 0.55, py - ca * sz * 0.55);
          ctx.closePath();
          ctx.fill();
        } else if (st === 2) {
          ctx.lineWidth = Math.max(1.5, sz * 0.25);
          ctx.beginPath();
          ctx.arc(px, py, sz, 0, TWO_PI);
          ctx.stroke();
        } else {
          const ca = Math.cos(this.ang[idx]), sa = Math.sin(this.ang[idx]);
          ctx.beginPath();
          ctx.moveTo(px + ca * sz * 1.3, py + sa * sz * 1.3);
          ctx.lineTo(px - ca * sz * 0.7 - sa * sz * 0.7, py - sa * sz * 0.7 + ca * sz * 0.7);
          ctx.lineTo(px - ca * sz * 0.7 + sa * sz * 0.7, py - sa * sz * 0.7 - ca * sz * 0.7);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  /* --------------------------------------------------------------------------
     7. OPT-IN WEBGL2 INSTANCED GLOW/QUAD BATCH (10,000+ QUADS IN 1 DRAW CALL)
     -------------------------------------------------------------------------- */
  class WebGL2QuadBatch {
    constructor(canvas, maxInstances = 4096) {
      this.canvas = canvas;
      this.maxInstances = maxInstances | 0;
      this.count = 0;
      this.data = new Float32Array(this.maxInstances * 7);
      this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, desynchronized: true });
      this.ready = false;
      if (this.gl) this._init();
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
      gl.deleteShader(sh);
      return null;
    }

    _init() {
      const gl = this.gl;
      const vs = this._compile(gl.VERTEX_SHADER, `#version 300 es
        layout(location=0) in vec2 aQuad;
        layout(location=1) in vec2 aPos;
        layout(location=2) in float aRad;
        layout(location=3) in vec4 aCol;
        uniform vec2 uResolution;
        out vec2 vUv;
        out vec4 vCol;
        void main() {
          vec2 world = aPos + aQuad * aRad;
          vec2 clip = (world / uResolution) * 2.0 - 1.0;
          gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
          vUv = aQuad;
          vCol = aCol;
        }`);
      const fs = this._compile(gl.FRAGMENT_SHADER, `#version 300 es
        precision mediump float;
        in vec2 vUv;
        in vec4 vCol;
        out vec4 outColor;
        void main() {
          float d = dot(vUv, vUv);
          if (d > 1.0) discard;
          float glow = pow(1.0 - d, 2.2);
          outColor = vec4(vCol.rgb, vCol.a * glow);
        }`);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      // Free shader objects immediately after linking (driver keeps linked binary)
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return;
      }
      this._prog = prog;
      this._uRes = gl.getUniformLocation(prog, 'uResolution');

      this._vao = gl.createVertexArray();
      gl.bindVertexArray(this._vao);

      const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
      this._quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      this._instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);

      const stride = 7 * 4;
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 0);  gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 8);  gl.vertexAttribDivisor(2, 1);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 12); gl.vertexAttribDivisor(3, 1);

      gl.bindVertexArray(null);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      this.ready = true;
    }

    begin() { this.count = 0; }

    push(point, radius, r, g, b, alpha = 1) {
      if (this.count >= this.maxInstances) return;
      const o = this.count * 7;
      const d = this.data;
      d[o] = point.x; d[o + 1] = point.y; d[o + 2] = radius;
      d[o + 3] = r; d[o + 4] = g; d[o + 5] = b; d[o + 6] = alpha;
      this.count++;
    }

    flush(viewSize) {
      if (!this.ready || this.gl.isContextLost()) return;
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (this.count === 0) return;

      gl.useProgram(this._prog);
      gl.uniform2f(this._uRes, viewSize.width, viewSize.height);
      gl.bindVertexArray(this._vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.count * 7));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
      gl.bindVertexArray(null);
    }

    destroy() {
      if (!this.gl || !this.ready) return;
      this.gl.deleteBuffer(this._quadBuf);
      this.gl.deleteBuffer(this._instBuf);
      this.gl.deleteVertexArray(this._vao);
      this.gl.deleteProgram(this._prog);
      this.ready = false;
    }
  }


  /* --------------------------------------------------------------------------
     8. CONFIG-DRIVEN PROCEDURAL MONSTER RENDERER (ZERO shadowBlur, 5 ARCHETYPES)
        Adapts colors, armor, limbs, horns & glowing cores from any Land monsterTheme!
     -------------------------------------------------------------------------- */
  const _mPt = { x: 0, y: 0 };

  function drawProceduralMonster(ctx, spec, x, y, ang, time, scale = 1, state = null) {
    const s = spec || { archetype: 'crawler', body: '#22c55e', trim: '#facc15', eye: '#ff2233' };
    const arch = s.archetype || 'crawler';
    const r = (s.radius || (arch === 'bossMech' ? 36 : arch === 'juggernaut' ? 18 : 14)) * scale;

    _mPt.x = x + 3 * scale; _mPt.y = y + 4 * scale;
    drawContactShadow(ctx, _mPt, r * 2.2, r * 1.8, 0.45);

    ctx.save();
    ctx.translate(x, y);

    if (arch === 'crawler') {
      // Articulated multi-limbed alien/mutant crawler with animated legs, mandibles & glowing eyes
      ctx.rotate(ang);
      const limbs = s.limbs || 4;
      ctx.strokeStyle = s.trim;
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.lineCap = 'round';
      for (let i = 0; i < limbs; i++) {
        const side = (i & 1) === 0 ? -1 : 1;
        const pair = (i >> 1) - (limbs * 0.25 - 0.5);
        const swing = Math.sin(time * 12 + i * 1.7) * 0.36;
        const bx = pair * r * 0.45, by = side * r * 0.55;
        const kx = bx + Math.cos(swing) * r * 0.42, ky = by + side * r * 0.48;
        const fx = kx + Math.sin(swing) * r * 0.36, fy = ky + side * r * 0.34;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      }
      // Segmented carapace body
      ctx.fillStyle = s.body; ctx.strokeStyle = s.trim; ctx.lineWidth = 1.6 * scale;
      ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 0.85, r * 0.62, 0, 0, TWO_PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.body;
      ctx.beginPath(); ctx.arc(r * 0.42, 0, r * 0.48, 0, TWO_PI); ctx.fill(); ctx.stroke();
      // Mandibles & glowing eyes
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.24); ctx.lineTo(r * 1.15, -r * 0.08);
      ctx.moveTo(r * 0.72,  r * 0.24); ctx.lineTo(r * 1.15,  r * 0.08);
      ctx.stroke();
      ctx.fillStyle = s.eye;
      ctx.beginPath(); ctx.arc(r * 0.56, -r * 0.18, r * 0.14, 0, TWO_PI); ctx.arc(r * 0.56, r * 0.18, r * 0.14, 0, TWO_PI); ctx.fill();
    } else if (arch === 'spikyOrb') {
      // Rotating shrapnel/crystal core with pulsing glow
      _mPt.x = 0; _mPt.y = 0;
      drawGlow(ctx, _mPt, r * 1.55, s.trim, 0.48, true);
      ctx.rotate(time * 2.4 + ang * 0.2);
      const spikes = s.spikes || 10;
      ctx.fillStyle = s.body; ctx.strokeStyle = s.trim; ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      for (let k = 0; k < spikes * 2; k++) {
        const a = (k * TWO_PI) / (spikes * 2);
        const rr = (k & 1) ? r * 0.62 : r * 1.12;
        if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.eye;
      ctx.beginPath(); ctx.arc(0, 0, r * (0.34 + Math.sin(time * 10) * 0.06), 0, TWO_PI); ctx.fill();
    } else if (arch === 'wraith') {
      // Hovering bomber/caster with undulating energy tendrils & glowing orb
      _mPt.x = 0; _mPt.y = 0;
      drawGlow(ctx, _mPt, r * 1.45, s.trim, 0.42, true);
      ctx.rotate(ang);
      const tendrils = s.limbs || 4;
      ctx.strokeStyle = s.trim; ctx.lineWidth = 2.0 * scale;
      for (let i = 0; i < tendrils; i++) {
        const off = (i - (tendrils - 1) * 0.5) * r * 0.36;
        const wv = Math.sin(time * 8 + i * 1.4) * r * 0.32;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, off);
        ctx.quadraticCurveTo(-r * 0.9, off + wv, -r * 1.35, off - wv * 0.6);
        ctx.stroke();
      }
      ctx.fillStyle = s.body; ctx.strokeStyle = s.trim; ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(r * 1.05, 0); ctx.lineTo(-r * 0.2, -r * 0.85); ctx.lineTo(-r * 0.7, 0); ctx.lineTo(-r * 0.2, r * 0.85);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.eye; ctx.beginPath(); ctx.arc(r * 0.25, 0, r * 0.26, 0, TWO_PI); ctx.fill();
    } else if (arch === 'juggernaut') {
      // Heavy armored tank/golem with treads/shoulders, visor & twin claws
      ctx.rotate(ang);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-r * 0.95, -r * 0.95, r * 1.85, r * 0.36);
      ctx.fillRect(-r * 0.95,  r * 0.59, r * 1.85, r * 0.36);
      ctx.fillStyle = s.body; ctx.strokeStyle = s.trim; ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(r * 0.95, -r * 0.45); ctx.lineTo(r * 0.95, r * 0.45);
      ctx.lineTo(r * 0.35, r * 0.82); ctx.lineTo(-r * 0.85, r * 0.72);
      ctx.lineTo(-r * 0.85, -r * 0.72); ctx.lineTo(r * 0.35, -r * 0.82);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.eye; ctx.fillRect(r * 0.3, -r * 0.35, r * 0.36, r * 0.70);
      ctx.fillStyle = s.trim; ctx.fillRect(r * 0.75, -r * 0.14, r * 0.55, r * 0.28);
    } else {
      // bossMech: Multi-turret Mutoid / Biome Overlord Boss!
      const leftOn  = !state || state.leftHp > 0;
      const rightOn = !state || state.rightHp > 0;
      _mPt.x = 0; _mPt.y = 0;
      drawGlow(ctx, _mPt, r * 1.8, s.core || s.trim, 0.45, true);
      // Armored tracks
      ctx.fillStyle = '#0f172a'; ctx.strokeStyle = s.trim; ctx.lineWidth = 1.6 * scale;
      ctx.fillRect(-r * 1.05, -r * 0.78, r * 0.34, r * 1.56); ctx.strokeRect(-r * 1.05, -r * 0.78, r * 0.34, r * 1.56);
      ctx.fillRect( r * 0.71, -r * 0.78, r * 0.34, r * 1.56); ctx.strokeRect( r * 0.71, -r * 0.78, r * 0.34, r * 1.56);
      // Octagonal reinforced torso
      ctx.fillStyle = s.body; ctx.strokeStyle = s.trim; ctx.lineWidth = 2.8 * scale;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * TWO_PI) / 8 + Math.PI / 8;
        if (k === 0) ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
        else ctx.lineTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Glowing visor & pulsing reactor core
      ctx.fillStyle = s.core || '#ff2233';
      ctx.fillRect(-r * 0.42, -r * 0.30, r * 0.84, r * 0.22);
      ctx.beginPath(); ctx.arc(0, r * 0.22, r * (0.20 + Math.sin(time * 9) * 0.04), 0, TWO_PI); ctx.fill();
      // Destructible twin side turrets
      if (leftOn)  { ctx.fillStyle = s.trim; ctx.fillRect(-r * 1.24, -r * 0.26, r * 0.46, r * 0.52); }
      if (rightOn) { ctx.fillStyle = s.trim; ctx.fillRect( r * 0.78, -r * 0.26, r * 0.46, r * 0.52); }
    }
    ctx.restore();
  }

  NS.Vector = Object.freeze({
    getColorLUT,
    rgbaLUT,
    getGlowSprite,
    getContactShadowSprite,
    clearCaches,
    drawGlow,
    drawContactShadow,
    strokeBloom,
    shouldDetail,
    solveTwoBoneIK,
    drawProceduralMonster,
    SpineRig,
    RibbonTrail,
    BoltPool,
    WebGL2QuadBatch,
    createSpine: (opts) => new SpineRig(opts),
    createRibbon: (cap) => new RibbonTrail(cap),
    createBolts: (cap) => new BoltPool(cap),
    createWebGL2Batch: (canvas, max) => new WebGL2QuadBatch(canvas, max)
  });
})(typeof window !== 'undefined' ? window : globalThis);

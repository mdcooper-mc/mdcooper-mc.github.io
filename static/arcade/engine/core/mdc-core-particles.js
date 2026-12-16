/**
 * MDC Core — Archetype SoA Particle Pools (SparkPool, RingPool, FloatTextPool)
 * Zero cross-dependencies (C_e = 0).
 * Uses 4x unrolled Loop Fission, Flat Counting-Sort render, precomputed invLife,
 * cached font strings, and oldest-slot eviction on FloatTextPool.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const TWO_PI = Math.PI * 2;
  const MAX_COLOURS = 32;

  class SparkPool {
    constructor(capacity = 512, palette) {
      this.capacity = capacity | 0;
      this.count = 0;
      this.palette = (palette || [
        '#00f0ff', '#ff2e93', '#39ff14', '#ffb800',
        '#facc15', '#34d399', '#c084fc', '#ff2a55', '#ffffff'
      ]).slice(0, MAX_COLOURS);
      this._colourMap = new Map();
      for (let i = 0; i < this.palette.length; i++) this._colourMap.set(this.palette[i], i);

      this.x = new Float32Array(this.capacity);
      this.y = new Float32Array(this.capacity);
      this.vx = new Float32Array(this.capacity);
      this.vy = new Float32Array(this.capacity);
      this.r = new Float32Array(this.capacity);
      this.life = new Float32Array(this.capacity);
      this.invLife = new Float32Array(this.capacity);
      this.colIdx = new Uint8Array(this.capacity);

      this._counts = new Int32Array(MAX_COLOURS);
      this._starts = new Int32Array(MAX_COLOURS);
      this._sorted = new Int32Array(this.capacity);
    }

    registerColour(hex) {
      let idx = this._colourMap.get(hex);
      if (idx !== undefined) return idx;
      if (this.palette.length >= MAX_COLOURS) return 0;
      idx = this.palette.length;
      this.palette.push(hex);
      this._colourMap.set(hex, idx);
      return idx;
    }

    clear() { this.count = 0; }

    _pushRaw(px, py, vx, vy, r, life, cIdx) {
      if (this.count >= this.capacity) return;
      const i = this.count++;
      const safe = life > 0.001 ? life : 0.001;
      this.x[i] = px; this.y[i] = py;
      this.vx[i] = vx; this.vy[i] = vy;
      this.r[i] = r; this.life[i] = safe; this.invLife[i] = 1 / safe;
      this.colIdx[i] = cIdx;
    }

    spawn(position, velocity, spec) {
      const cIdx = typeof spec.colour === 'number' ? spec.colour : this.registerColour(spec.colour);
      this._pushRaw(position.x, position.y, velocity.x, velocity.y, spec.radius, spec.life, cIdx);
    }

    burst(origin, spec, rng = Math.random) {
      const cIdx = typeof spec.colour === 'number' ? spec.colour : this.registerColour(spec.colour);
      const ox = origin.x, oy = origin.y;
      const count = spec.count || 12, spd = spec.speed || 160;
      const rad = spec.radius || 3, life = spec.life || 0.42;
      for (let k = 0; k < count; k++) {
        if (this.count >= this.capacity) break;
        const a = rng() * TWO_PI;
        const s = spd * (0.28 + rng() * 0.85);
        this._pushRaw(ox, oy, Math.cos(a) * s, Math.sin(a) * s, rad * (0.65 + rng() * 0.7), life * (0.7 + rng() * 0.6), cIdx);
      }
    }

    // Loop Fission: Pass 1 = 4x unrolled branchless update; Pass 2 = compaction only when needed
    update(dt, dampPerSec = 0.08, wrapBounds = null) {
      const n = this.count;
      if (n === 0) return;
      const damp = Math.pow(dampPerSec, dt);
      const x = this.x, y = this.y, vx = this.vx, vy = this.vy, life = this.life;
      const n4 = n & ~3;
      let anyDead = 0;

      for (let i = 0; i < n4; i += 4) {
        const i1 = i + 1, i2 = i + 2, i3 = i + 3;
        x[i]  += vx[i]  * dt; y[i]  += vy[i]  * dt; vx[i]  *= damp; vy[i]  *= damp; life[i]  -= dt;
        x[i1] += vx[i1] * dt; y[i1] += vy[i1] * dt; vx[i1] *= damp; vy[i1] *= damp; life[i1] -= dt;
        x[i2] += vx[i2] * dt; y[i2] += vy[i2] * dt; vx[i2] *= damp; vy[i2] *= damp; life[i2] -= dt;
        x[i3] += vx[i3] * dt; y[i3] += vy[i3] * dt; vx[i3] *= damp; vy[i3] *= damp; life[i3] -= dt;
        if (life[i] <= 0 || life[i1] <= 0 || life[i2] <= 0 || life[i3] <= 0) anyDead = 1;
      }
      for (let i = n4; i < n; i++) {
        x[i] += vx[i] * dt; y[i] += vy[i] * dt; vx[i] *= damp; vy[i] *= damp; life[i] -= dt;
        if (life[i] <= 0) anyDead = 1;
      }

      if (wrapBounds) this._wrap(wrapBounds.width, wrapBounds.height);
      if (anyDead) this._compact();
    }

    _wrap(w, h) {
      const x = this.x, y = this.y, n = this.count;
      for (let i = 0; i < n; i++) {
        if (x[i] < 0) x[i] += w; else if (x[i] >= w) x[i] -= w;
        if (y[i] < 0) y[i] += h; else if (y[i] >= h) y[i] -= h;
      }
    }

    _compact() {
      const x = this.x, y = this.y, vx = this.vx, vy = this.vy;
      const r = this.r, life = this.life, invLife = this.invLife, colIdx = this.colIdx;
      let i = 0;
      while (i < this.count) {
        if (life[i] <= 0) {
          const last = --this.count;
          if (i !== last) {
            x[i] = x[last]; y[i] = y[last]; vx[i] = vx[last]; vy[i] = vy[last];
            r[i] = r[last]; life[i] = life[last]; invLife[i] = invLife[last]; colIdx[i] = colIdx[last];
          }
          continue;
        }
        i++;
      }
    }

    // Flat 4-pass Counting-Sort draw — zero nested loops, minimal fillStyle mutations
    render(ctx) {
      const n = this.count;
      if (n === 0) return;
      const k = this.palette.length;
      const counts = this._counts, starts = this._starts, sorted = this._sorted;
      const colIdx = this.colIdx, pal = this.palette;
      const x = this.x, y = this.y, r = this.r, life = this.life, invLife = this.invLife;

      for (let i = 0; i < n; i++) counts[colIdx[i]]++;
      let off = 0;
      for (let c = 0; c < k; c++) { starts[c] = off; off += counts[c]; counts[c] = 0; }
      for (let i = 0; i < n; i++) { const c = colIdx[i]; sorted[starts[c]++] = i; }

      let lastCol = -1;
      for (let i = 0; i < n; i++) {
        const idx = sorted[i];
        const c = colIdx[idx];
        if (c !== lastCol) { lastCol = c; ctx.fillStyle = pal[c]; }
        const t = life[idx] * invLife[idx];
        const rad = r[idx];
        ctx.globalAlpha = t > 1 ? 1 : t < 0 ? 0 : t;
        ctx.fillRect(x[idx] - rad, y[idx] - rad, rad + rad, rad + rad);
      }
      ctx.globalAlpha = 1;
    }
  }

  class RingPool {
    constructor(capacity = 64) {
      this.capacity = capacity | 0;
      this.count = 0;
      this.x = new Float32Array(this.capacity);
      this.y = new Float32Array(this.capacity);
      this.r = new Float32Array(this.capacity);
      this.spd = new Float32Array(this.capacity);
      this.life = new Float32Array(this.capacity);
      this.invLife = new Float32Array(this.capacity);
      this.colour = new Array(this.capacity).fill('#facc15');
    }

    clear() { this.count = 0; }

    spawn(origin, spec) {
      if (this.count >= this.capacity) return;
      const i = this.count++;
      const life = spec && spec.life > 0.001 ? spec.life : 0.42;
      this.x[i] = origin.x;
      this.y[i] = origin.y;
      this.r[i] = spec && spec.startRadius !== undefined ? spec.startRadius : 8;
      this.spd[i] = spec && spec.expandSpeed !== undefined ? spec.expandSpeed : 210;
      this.life[i] = life;
      this.invLife[i] = 1 / life;
      this.colour[i] = (spec && spec.colour) || '#facc15';
    }

    update(dt) {
      const r = this.r, spd = this.spd, life = this.life;
      let i = 0;
      while (i < this.count) {
        const rem = life[i] - dt;
        if (rem <= 0) {
          const last = --this.count;
          if (i !== last) {
            this.x[i] = this.x[last]; this.y[i] = this.y[last];
            r[i] = r[last]; spd[i] = spd[last]; life[i] = life[last];
            this.invLife[i] = this.invLife[last]; this.colour[i] = this.colour[last];
          }
          continue;
        }
        life[i] = rem;
        r[i] += spd[i] * dt;
        i++;
      }
    }

    render(ctx, lineScale = 1) {
      const n = this.count;
      if (n === 0) return;
      const x = this.x, y = this.y, r = this.r, life = this.life, inv = this.invLife, col = this.colour;
      let lastCol = '';
      for (let i = 0; i < n; i++) {
        const t = life[i] * inv[i];
        ctx.globalAlpha = t > 1 ? 1 : t < 0 ? 0 : t;
        if (col[i] !== lastCol) { lastCol = col[i]; ctx.strokeStyle = lastCol; }
        ctx.lineWidth = Math.max(1, 2.8 * lineScale * t);
        ctx.beginPath();
        ctx.arc(x[i], y[i], r[i] > 0.2 ? r[i] : 0.2, 0, TWO_PI);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  class FloatTextPool {
    constructor(capacity = 24) {
      this.capacity = capacity | 0;
      this.count = 0;
      this.x = new Float32Array(this.capacity);
      this.y = new Float32Array(this.capacity);
      this.vy = new Float32Array(this.capacity);
      this.life = new Float32Array(this.capacity);
      this.invLife = new Float32Array(this.capacity);
      this.rot = new Uint8Array(this.capacity);
      this.text = new Array(this.capacity).fill('');
      this.colour = new Array(this.capacity).fill('#facc15');
      this._cachedFontSize = -1;
      this._cachedFontStr = '';
    }

    clear() { this.count = 0; }

    add(origin, text, colour = '#facc15', rot180 = false, life = 1.25, vy = -28) {
      let i;
      if (this.count < this.capacity) {
        i = this.count++;
      } else {
        // Evict the entry closest to expiring rather than repeatedly overwriting index 0
        i = 0;
        let minLife = this.life[0];
        for (let k = 1; k < this.capacity; k++) {
          if (this.life[k] < minLife) { minLife = this.life[k]; i = k; }
        }
      }
      const safe = life > 0.001 ? life : 0.001;
      this.x[i] = origin.x; this.y[i] = origin.y; this.vy[i] = vy;
      this.life[i] = safe; this.invLife[i] = 1 / safe;
      this.rot[i] = rot180 ? 1 : 0;
      this.text[i] = text; this.colour[i] = colour;
    }

    update(dt) {
      let i = 0;
      while (i < this.count) {
        const rem = this.life[i] - dt;
        if (rem <= 0) {
          const last = --this.count;
          if (i !== last) {
            this.x[i] = this.x[last]; this.y[i] = this.y[last]; this.vy[i] = this.vy[last];
            this.life[i] = this.life[last]; this.invLife[i] = this.invLife[last];
            this.rot[i] = this.rot[last]; this.text[i] = this.text[last]; this.colour[i] = this.colour[last];
          }
          continue;
        }
        this.life[i] = rem;
        this.y[i] += this.vy[i] * dt;
        i++;
      }
    }

    render(ctx, fontSize = 11) {
      const n = this.count;
      if (n === 0) return;
      const sz = Math.round(fontSize);
      if (sz !== this._cachedFontSize) {
        this._cachedFontSize = sz;
        this._cachedFontStr = `bold ${sz}px ui-monospace, monospace`;
      }
      ctx.font = this._cachedFontStr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const a = this.life[i] * this.invLife[i] * 1.4;
        ctx.globalAlpha = a > 1 ? 1 : a < 0 ? 0 : a;
        if (this.rot[i]) {
          ctx.save();
          ctx.translate(this.x[i], this.y[i]);
          ctx.rotate(Math.PI);
          ctx.fillStyle = '#05070e'; ctx.fillText(this.text[i], 1, 1);
          ctx.fillStyle = this.colour[i]; ctx.fillText(this.text[i], 0, 0);
          ctx.restore();
        } else {
          ctx.fillStyle = '#05070e'; ctx.fillText(this.text[i], this.x[i] + 1, this.y[i] + 1);
          ctx.fillStyle = this.colour[i]; ctx.fillText(this.text[i], this.x[i], this.y[i]);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  NS.Particles = Object.freeze({
    SparkPool,
    RingPool,
    FloatTextPool,
    createSparks: (cap, palette) => new SparkPool(cap, palette),
    createRings: (cap) => new RingPool(cap),
    createFloats: (cap) => new FloatTextPool(cap)
  });
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * MDC Core — Central Beautify, 10 Animated Lands & Event-Driven Juice Pipeline (v1.9.0)
 * Zero cross-dependencies (C_e = 0). Uses Dependency Injection to enhance any basic game.
 *
 * 10 Built-in Animated Lands (plus backwards-compatible 'tabletop-duel' preset):
 *   1. 'ocean-tactical'   — Deep Ocean: bathymetry + rolling sinusoidal wave crests & foam highlights
 *   2. 'volcano-caldera'  — Volcano Caldera: basalt crust + flowing molten lava rivers, bubbles & embers
 *   3. 'emerald-forest'   — Mystic Forest: mossy clearings + swaying sunbeams, leaves & fireflies
 *   4. 'frozen-glacier'   — Frozen Glacier: ice fractures + aurora borealis ribbons & snow flurries
 *   5. 'desert-dunes'     — Sun-Scorched Desert: sculpted dunes + wind-blown sand streaks & heat haze
 *   6. 'storm-peaks'      — Thunderstorm Peaks: mountain silhouettes + wind-slashed rain & forked lightning
 *   7. 'obsidian-neon'    — Deep Space Nebula: dual nebulae + twinkling parallax stars & shooting meteors
 *   8. 'mythic-ink'       — Celestial Sanctum: sacred ink halo + harmonic ripples & drifting petals
 *   9. 'retro-16bit'      — Synthwave Cyber Grid: neon grid + scrolling horizon scanlines & digital sparks
 *  10. 'toxic-swamp'      — Bioluminescent Swamp: bog pools + rising/popping toxic gas bubbles & mist
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const TWO_PI = Math.PI * 2;
  const MOTE_ALPHAS = Object.freeze([0.14, 0.28, 0.46]);

  const PRESETS = {
    'ocean-tactical': {
      label: 'OCEAN',
      bgInner: '#0a2d4d', bgMid: '#061a30', bgOuter: '#030c18',
      accent: '#38bdf8', secondary: '#7dd3fc', gold: '#facc15',
      pattern: 'ocean-waves', gridAlpha: 0.08, gridStep: 84,
      motes: 54, moteSpeed: 0.014, vignette: 0.42,
      hitStopMs: 30, shakeScale: 0.85
    },
    'volcano-caldera': {
      label: 'VOLCANO',
      bgInner: '#2e0c08', bgMid: '#180605', bgOuter: '#090202',
      accent: '#fb923c', secondary: '#ef4444', gold: '#facc15',
      pattern: 'volcano-lava', gridAlpha: 0.14, gridStep: 72,
      motes: 78, moteSpeed: 0.024, vignette: 0.54,
      hitStopMs: 36, shakeScale: 1.15
    },
    'emerald-forest': {
      label: 'FOREST',
      bgInner: '#0b2919', bgMid: '#06180f', bgOuter: '#030b06',
      accent: '#34d399', secondary: '#a3e635', gold: '#fde047',
      pattern: 'emerald-canopy', gridAlpha: 0.09, gridStep: 80,
      motes: 66, moteSpeed: 0.011, vignette: 0.46,
      hitStopMs: 28, shakeScale: 0.85
    },
    'frozen-glacier': {
      label: 'GLACIER',
      bgInner: '#0f2744', bgMid: '#08162a', bgOuter: '#040a16',
      accent: '#a5f3fc', secondary: '#38bdf8', gold: '#e0f2fe',
      pattern: 'frozen-aurora', gridAlpha: 0.09, gridStep: 76,
      motes: 84, moteSpeed: 0.026, vignette: 0.40,
      hitStopMs: 30, shakeScale: 0.90
    },
    'desert-dunes': {
      label: 'DESERT',
      bgInner: '#36210c', bgMid: '#1f1206', bgOuter: '#0d0702',
      accent: '#fbbf24', secondary: '#f97316', gold: '#fef08a',
      pattern: 'desert-dunes', gridAlpha: 0.11, gridStep: 86,
      motes: 72, moteSpeed: 0.036, vignette: 0.44,
      hitStopMs: 30, shakeScale: 0.95
    },
    'storm-peaks': {
      label: 'STORM',
      bgInner: '#171d33', bgMid: '#0c1020', bgOuter: '#050710',
      accent: '#93c5fd', secondary: '#c084fc', gold: '#fef08a',
      pattern: 'storm-lightning', gridAlpha: 0.10, gridStep: 70,
      motes: 90, moteSpeed: 0.055, vignette: 0.52,
      hitStopMs: 38, shakeScale: 1.20
    },
    'obsidian-neon': {
      label: 'SPACE',
      bgInner: '#0c152c', bgMid: '#070b18', bgOuter: '#03050b',
      accent: '#00f0ff', secondary: '#ff2e93', gold: '#facc15',
      pattern: 'nebula-grid', gridAlpha: 0.06, gridStep: 64,
      motes: 76, moteSpeed: 0.018, vignette: 0.45,
      hitStopMs: 32, shakeScale: 1.0
    },
    'mythic-ink': {
      label: 'SANCTUM',
      bgInner: '#0d162c', bgMid: '#070c19', bgOuter: '#03050a',
      accent: '#38bdf8', secondary: '#fb7185', gold: '#facc15',
      pattern: 'sanctum-ripples', gridAlpha: 0.075, gridStep: 118,
      motes: 68, moteSpeed: 0.012, vignette: 0.50,
      hitStopMs: 28, shakeScale: 0.90
    },
    'retro-16bit': {
      label: 'CYBER',
      bgInner: '#1a0f33', bgMid: '#0d071c', bgOuter: '#05030c',
      accent: '#39ff14', secondary: '#ff2e93', gold: '#ffb800',
      pattern: 'arcade-grid', gridAlpha: 0.10, gridStep: 48,
      motes: 54, moteSpeed: 0.025, vignette: 0.36,
      hitStopMs: 42, shakeScale: 1.25
    },
    'toxic-swamp': {
      label: 'SWAMP',
      bgInner: '#122611', bgMid: '#0a160b', bgOuter: '#040a05',
      accent: '#84cc16', secondary: '#a855f7', gold: '#bef264',
      pattern: 'toxic-swamp', gridAlpha: 0.11, gridStep: 78,
      motes: 64, moteSpeed: 0.010, vignette: 0.52,
      hitStopMs: 32, shakeScale: 0.90
    },
    // Backwards-compatible alias preset
    'tabletop-duel': {
      label: 'DUEL',
      bgInner: '#10182b', bgMid: '#080d1a', bgOuter: '#04060d',
      accent: '#00f0ff', secondary: '#ff2e93', gold: '#facc15',
      pattern: 'duel-rings', gridAlpha: 0.065, gridStep: 90,
      motes: 36, moteSpeed: 0.010, vignette: 0.38,
      hitStopMs: 26, shakeScale: 0.80
    }
  };

  // Canonical 10-Land list for 1-line Settings schema mounting
  const LAND_LIST = Object.freeze([
    ['ocean-tactical',  'OCEAN'],
    ['volcano-caldera', 'VOLCANO'],
    ['emerald-forest',  'FOREST'],
    ['frozen-glacier',  'GLACIER'],
    ['desert-dunes',    'DESERT'],
    ['storm-peaks',     'STORM'],
    ['obsidian-neon',   'SPACE'],
    ['mythic-ink',      'SANCTUM'],
    ['retro-16bit',     'CYBER'],
    ['toxic-swamp',     'SWAMP']
  ]);

  function mulberry32(seed) {
    let s = (seed >>> 0) || 0x2026CAFE;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#00f0ff').replace('#', '');
    const full = clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean;
    const n = parseInt(full, 16) || 0;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  const _vignetteCache = new Map();
  function getVignetteCanvas(strength = 0.45) {
    const key = Math.round((strength < 0 ? 0 : strength > 1 ? 1 : strength) * 20);
    let c = _vignetteCache.get(key);
    if (c) return c;
    const s = key / 20;
    c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 68, 128, 128, 152);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.65, `rgba(0,0,0,${(s * 0.38).toFixed(3)})`);
    grad.addColorStop(1, `rgba(0,0,0,${s.toFixed(3)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    _vignetteCache.set(key, c);
    return c;
  }

  /* --------------------------------------------------------------------------
     PRE-BAKED STATIC TERRAIN + ZERO-ALLOC ANIMATED LAND FEATURES
     -------------------------------------------------------------------------- */
  class BackdropLayer {
    constructor(profile, seed = 0x1987ACED) {
      this.profile = Object.assign({}, profile);
      this.size = { width: 320, height: 320 };
      this.canvas = document.createElement('canvas');
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.vignetteCanvas = getVignetteCanvas(this.profile.vignette || 0.45);
      this.seed = seed;

      // Primary ambient particle pool (stars / embers / snowflakes / rain / leaves / dust / spores)
      const cap = 96;
      this.moteCap = cap;
      this.mx = new Float32Array(cap);
      this.my = new Float32Array(cap);
      this.mr = new Float32Array(cap);
      this.mSpd = new Float32Array(cap);
      this.mPhase = new Float32Array(cap);

      // Secondary land feature pool (lava bubbles / swamp gas / dust devils / meteors)
      const fxCap = 24;
      this.fxCap = fxCap;
      this.fxX = new Float32Array(fxCap);
      this.fxY = new Float32Array(fxCap);
      this.fxR = new Float32Array(fxCap);
      this.fxAge = new Float32Array(fxCap);
      this.fxDur = new Float32Array(fxCap);

      // Storm lightning bolt scratch state (zero allocations)
      this._boltTimer = 1.6;
      this._boltFlash = 0;
      this._boltNodes = 10;
      this._boltX = new Float32Array(10);
      this._boltY = new Float32Array(10);
      this._rng = mulberry32(seed ^ 0x9E3779B9);

      this._initPools();
    }

    _initPools() {
      const rng = mulberry32(this.seed);
      for (let i = 0; i < this.moteCap; i++) {
        this.mx[i] = rng();
        this.my[i] = rng();
        this.mr[i] = 0.9 + rng() * 2.1;
        this.mSpd[i] = 0.45 + rng() * 1.45;
        this.mPhase[i] = rng() * TWO_PI;
      }
      for (let i = 0; i < this.fxCap; i++) {
        this.fxX[i] = 0.08 + rng() * 0.84;
        this.fxY[i] = 0.08 + rng() * 0.84;
        this.fxR[i] = 10 + rng() * 22;
        this.fxDur[i] = 1.6 + rng() * 2.4;
        this.fxAge[i] = rng() * this.fxDur[i];
      }
    }

    setProfile(profile, size = null) {
      this.profile = Object.assign({}, profile);
      this.vignetteCanvas = getVignetteCanvas(this.profile.vignette || 0.45);
      this.bake(size || this.size);
    }

    bake(dimensions) {
      const w = Math.max(2, dimensions.width | 0);
      const h = Math.max(2, dimensions.height | 0);
      this.size.width = w;
      this.size.height = h;
      this.canvas.width = w;
      this.canvas.height = h;

      const g = this.ctx;
      const p = this.profile;
      const cx = w * 0.5, cy = h * 0.5;
      const maxR = Math.max(w, h) * 0.84;
      const rng = mulberry32(this.seed ^ (p.pattern.length * 7919));

      // 1. Pre-baked atmospheric radial base gradient (paid ONCE, never per frame)
      const bg = g.createRadialGradient(cx, cy, 20, cx, cy, maxR);
      bg.addColorStop(0, p.bgInner);
      bg.addColorStop(0.56, p.bgMid);
      bg.addColorStop(1, p.bgOuter);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      const rgbA = hexToRgb(p.accent);
      const rgbB = hexToRgb(p.secondary);
      const pat = p.pattern;

      // 2. Representative static land terrain baked onto offscreen canvas
      if (pat === 'ocean-waves') {
        // Bathymetric seabed trenches + soft reef glows
        const trench = g.createRadialGradient(w * 0.32, h * 0.62, 10, w * 0.32, h * 0.62, maxR * 0.55);
        trench.addColorStop(0, 'rgba(2, 12, 26, 0.55)');
        trench.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = trench; g.fillRect(0, 0, w, h);

        const shallow = g.createRadialGradient(w * 0.72, h * 0.30, 12, w * 0.72, h * 0.30, maxR * 0.48);
        shallow.addColorStop(0, `rgba(${rgbA.r},${rgbA.g},${rgbA.b},0.14)`);
        shallow.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = shallow; g.fillRect(0, 0, w, h);

        // Bathymetric depth contour rings
        g.strokeStyle = `rgba(${rgbA.r},${rgbA.g},${rgbA.b},0.075)`;
        g.lineWidth = 1.2;
        g.beginPath();
        for (let r = 70; r < maxR; r += 78) {
          g.moveTo(cx + r, cy);
          g.ellipse(cx, cy, r * 1.15, r * 0.72, 0.22, 0, TWO_PI);
        }
        g.stroke();
      } else if (pat === 'volcano-lava') {
        // Glowing subterranean magma chambers under charred basalt crust
        for (let i = 0; i < 4; i++) {
          const mx = w * (0.18 + i * 0.22), my = h * (0.25 + (i % 2) * 0.46);
          const mag = g.createRadialGradient(mx, my, 8, mx, my, maxR * 0.34);
          mag.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
          mag.addColorStop(0.5, 'rgba(220, 38, 38, 0.12)');
          mag.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = mag; g.fillRect(0, 0, w, h);
        }
        // Jagged basalt rock fissures
        g.strokeStyle = 'rgba(239, 68, 68, 0.22)';
        g.lineWidth = 2.4;
        g.beginPath();
        for (let f = 0; f < 6; f++) {
          let fx = rng() * w, fy = rng() * h;
          g.moveTo(fx, fy);
          for (let s = 0; s < 6; s++) {
            fx += (rng() - 0.5) * w * 0.26;
            fy += (rng() - 0.5) * h * 0.26;
            g.lineTo(fx, fy);
          }
        }
        g.stroke();
      } else if (pat === 'emerald-canopy') {
        // Layered mossy glades & forest canopy shadows
        for (let i = 0; i < 7; i++) {
          const tx = rng() * w, ty = rng() * h;
          const tr = 60 + rng() * 110;
          const glade = g.createRadialGradient(tx, ty, 6, tx, ty, tr);
          glade.addColorStop(0, i % 2 === 0 ? 'rgba(52, 211, 153, 0.13)' : 'rgba(2, 18, 9, 0.42)');
          glade.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = glade; g.fillRect(0, 0, w, h);
        }
        // Subtle fern/canopy rings around edges
        g.strokeStyle = 'rgba(163, 230, 53, 0.08)';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const rx = rng() * w, ry = rng() * h, rad = 28 + rng() * 54;
          g.moveTo(rx + rad, ry);
          g.arc(rx, ry, rad, 0, TWO_PI);
        }
        g.stroke();
      } else if (pat === 'frozen-aurora') {
        // Glacial ice shelf cracks & crystalline facets
        const frost = g.createRadialGradient(cx, h * 0.18, 20, cx, h * 0.18, maxR * 0.72);
        frost.addColorStop(0, 'rgba(165, 243, 252, 0.15)');
        frost.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = frost; g.fillRect(0, 0, w, h);

        g.strokeStyle = 'rgba(165, 243, 252, 0.13)';
        g.lineWidth = 1.1;
        g.beginPath();
        for (let c = 0; c < 12; c++) {
          let x = rng() * w, y = rng() * h;
          g.moveTo(x, y);
          for (let k = 0; k < 4; k++) {
            x += (rng() - 0.5) * 150;
            y += (rng() - 0.5) * 150;
            g.lineTo(x, y);
          }
        }
        g.stroke();
      } else if (pat === 'desert-dunes') {
        // Sculpted golden sand dune bands baked across the landscape
        for (let d = 0; d < 7; d++) {
          const baseY = (d / 6.5) * h;
          g.fillStyle = d % 2 === 0 ? 'rgba(251, 191, 36, 0.065)' : 'rgba(15, 7, 2, 0.18)';
          g.beginPath();
          g.moveTo(0, baseY);
          for (let x = 0; x <= w; x += 48) {
            const y = baseY + Math.sin(x * 0.008 + d * 1.4) * 26 + Math.cos(x * 0.017 - d) * 10;
            g.lineTo(x, y);
          }
          g.lineTo(w, h); g.lineTo(0, h); g.closePath();
          g.fill();
        }
        // Subtle dune crest highlights
        g.strokeStyle = 'rgba(254, 240, 138, 0.11)';
        g.lineWidth = 1.2;
        g.beginPath();
        for (let d = 1; d < 6; d++) {
          const baseY = (d / 6.5) * h;
          for (let x = 0; x <= w; x += 32) {
            const y = baseY + Math.sin(x * 0.008 + d * 1.4) * 26 + Math.cos(x * 0.017 - d) * 10;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
        }
        g.stroke();
      } else if (pat === 'storm-lightning') {
        // Dark storm cloud bank & jagged mountain peak silhouettes at bottom
        const cloud = g.createRadialGradient(w * 0.5, h * 0.12, 10, w * 0.5, h * 0.12, maxR * 0.72);
        cloud.addColorStop(0, 'rgba(147, 197, 253, 0.14)');
        cloud.addColorStop(0.6, 'rgba(192, 132, 252, 0.06)');
        cloud.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = cloud; g.fillRect(0, 0, w, h);

        g.fillStyle = 'rgba(4, 6, 14, 0.52)';
        g.beginPath();
        g.moveTo(0, h);
        const peaks = 9;
        for (let i = 0; i <= peaks; i++) {
          const px = (i / peaks) * w;
          const py = h - (i % 2 === 0 ? h * 0.10 : h * (0.20 + rng() * 0.10));
          g.lineTo(px, py);
        }
        g.lineTo(w, h); g.closePath();
        g.fill();
      } else if (pat === 'toxic-swamp') {
        // Murky bioluminescent bog pools & stepped marsh contours
        for (let i = 0; i < 6; i++) {
          const sx = w * (0.14 + rng() * 0.72), sy = h * (0.14 + rng() * 0.72);
          const sr = 55 + rng() * 95;
          const pool = g.createRadialGradient(sx, sy, 8, sx, sy, sr);
          pool.addColorStop(0, 'rgba(132, 204, 22, 0.18)');
          pool.addColorStop(0.55, 'rgba(168, 85, 247, 0.08)');
          pool.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = pool; g.fillRect(0, 0, w, h);

          g.strokeStyle = 'rgba(190, 242, 100, 0.09)';
          g.lineWidth = 1.2;
          g.beginPath();
          g.ellipse(sx, sy, sr * 0.65, sr * 0.44, rng() * Math.PI, 0, TWO_PI);
          g.stroke();
        }
      } else if (pat === 'nebula-grid') {
        const neb1 = g.createRadialGradient(w * 0.24, h * 0.28, 10, w * 0.24, h * 0.28, maxR * 0.55);
        neb1.addColorStop(0, `rgba(${rgbA.r},${rgbA.g},${rgbA.b},0.13)`);
        neb1.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = neb1; g.fillRect(0, 0, w, h);

        const neb2 = g.createRadialGradient(w * 0.78, h * 0.72, 10, w * 0.78, h * 0.72, maxR * 0.52);
        neb2.addColorStop(0, `rgba(${rgbB.r},${rgbB.g},${rgbB.b},0.11)`);
        neb2.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = neb2; g.fillRect(0, 0, w, h);
        this._bakeGrid(g, w, h, p.gridStep, `rgba(${rgbA.r},${rgbA.g},${rgbA.b},${p.gridAlpha})`);
      } else if (pat === 'arcade-grid') {
        const sun = g.createRadialGradient(cx, h * 0.28, 10, cx, h * 0.28, maxR * 0.45);
        sun.addColorStop(0, 'rgba(255, 46, 147, 0.18)');
        sun.addColorStop(0.5, 'rgba(255, 184, 0, 0.08)');
        sun.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = sun; g.fillRect(0, 0, w, h);
        this._bakeGrid(g, w, h, p.gridStep, `rgba(${rgbA.r},${rgbA.g},${rgbA.b},${p.gridAlpha})`);
      } else if (pat === 'duel-rings') {
        g.strokeStyle = `rgba(${rgbA.r},${rgbA.g},${rgbA.b},${p.gridAlpha})`;
        g.lineWidth = 1;
        g.beginPath();
        const step = p.gridStep || 88;
        for (let r = step; r < maxR; r += step) { g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TWO_PI); }
        g.moveTo(0, cy); g.lineTo(w, cy);
        g.stroke();
      } else if (pat === 'sanctum-ripples') {
        const halo = g.createRadialGradient(cx, cy, 20, cx, cy, maxR * 0.65);
        halo.addColorStop(0, `rgba(${rgbA.r},${rgbA.g},${rgbA.b},0.11)`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = halo; g.fillRect(0, 0, w, h);
      }
    }

    _bakeGrid(g, w, h, step, strokeStyle) {
      g.strokeStyle = strokeStyle;
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x <= w; x += step) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); }
      for (let y = 0; y <= h; y += step) { g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); }
      g.stroke();
    }

    _triggerLightning() {
      const rng = this._rng;
      let x = 0.14 + rng() * 0.72;
      let y = 0.0;
      const n = this._boltNodes;
      for (let i = 0; i < n; i++) {
        this._boltX[i] = x;
        this._boltY[i] = y;
        x += (rng() - 0.5) * 0.09;
        y += 0.08 + rng() * 0.06;
      }
      this._boltFlash = 0.32;
      this._boltTimer = 2.0 + rng() * 3.4;
    }

    update(dt) {
      const pat = this.profile.pattern;
      const baseSpd = this.profile.moteSpeed || 0.014;
      const mx = this.mx, my = this.my, mSpd = this.mSpd;
      const n = this.moteCap;
      const step = dt * baseSpd;

      // Biome-directed ambient particle kinematics
      if (pat === 'volcano-lava' || pat === 'toxic-swamp') {
        // Rising incandescent embers / swamp spores
        for (let i = 0; i < n; i++) {
          let yi = my[i] - mSpd[i] * step;
          if (yi < 0) yi += 1;
          my[i] = yi;
        }
      } else if (pat === 'frozen-aurora' || pat === 'storm-lightning') {
        // Wind-driven diagonal snow / slashing rain
        const dxMul = pat === 'storm-lightning' ? -0.45 : 0.35;
        const dyMul = pat === 'storm-lightning' ? 4.2 : 1.3;
        for (let i = 0; i < n; i++) {
          let xi = mx[i] + mSpd[i] * step * dxMul;
          let yi = my[i] + mSpd[i] * step * dyMul;
          if (xi < 0) xi += 1; else if (xi >= 1) xi -= 1;
          if (yi >= 1) yi -= 1;
          mx[i] = xi; my[i] = yi;
        }
      } else if (pat === 'emerald-canopy') {
        // Gently falling forest leaves & drifting fireflies
        for (let i = 0; i < n; i++) {
          let xi = mx[i] + mSpd[i] * step * 0.45;
          let yi = my[i] + mSpd[i] * step * 0.65;
          if (xi >= 1) xi -= 1;
          if (yi >= 1) yi -= 1;
          mx[i] = xi; my[i] = yi;
        }
      } else {
        // 4x unrolled horizontal drift (ocean, desert wind, space, sanctum, cyber)
        const n4 = n & ~3;
        for (let i = 0; i < n4; i += 4) {
          let x0 = mx[i]     + mSpd[i]     * step; if (x0 >= 1) x0 -= 1; mx[i]     = x0;
          let x1 = mx[i + 1] + mSpd[i + 1] * step; if (x1 >= 1) x1 -= 1; mx[i + 1] = x1;
          let x2 = mx[i + 2] + mSpd[i + 2] * step; if (x2 >= 1) x2 -= 1; mx[i + 2] = x2;
          let x3 = mx[i + 3] + mSpd[i + 3] * step; if (x3 >= 1) x3 -= 1; mx[i + 3] = x3;
        }
        for (let i = n4; i < n; i++) {
          let xi = mx[i] + mSpd[i] * step; if (xi >= 1) xi -= 1; mx[i] = xi;
        }
      }

      // Advance secondary land feature timers (lava bubbles, swamp pops, meteors, dust devils)
      const fxAge = this.fxAge, fxDur = this.fxDur;
      for (let i = 0; i < this.fxCap; i++) {
        const a = fxAge[i] + dt;
        if (a >= fxDur[i]) {
          fxAge[i] = a - fxDur[i];
          this.fxX[i] = 0.08 + this._rng() * 0.84;
          this.fxY[i] = 0.08 + this._rng() * 0.84;
        } else {
          fxAge[i] = a;
        }
      }

      if (pat === 'storm-lightning') {
        if (this._boltFlash > 0) this._boltFlash = Math.max(0, this._boltFlash - dt);
        this._boltTimer -= dt;
        if (this._boltTimer <= 0) this._triggerLightning();
      }
    }

    renderBackground(ctx, targetSize, time, quality = 1.0, accentOverride = null) {
      const w = targetSize.width, h = targetSize.height;
      // 1 single blit for entire static pre-baked land canvas
      ctx.drawImage(this.canvas, 0, 0, w, h);

      const p = this.profile;
      const pat = p.pattern;
      const accent = accentOverride || p.accent;
      const sec = p.secondary;
      const gold = p.gold;

      // 2. Representative Live Animated Features per Land (all batched, 0 shadowBlur, 0 GC)
      if (pat === 'ocean-waves') {
        // Multi-layer rolling sinusoidal ocean waves + shimmering sea-foam crests
        const rows = quality >= 0.7 ? 8 : 5;
        const stepX = quality >= 0.7 ? 28 : 44;
        ctx.lineCap = 'round';

        // Deep turquoise wave bodies
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        for (let r = 0; r < rows; r++) {
          const baseY = ((r + 0.5) / rows) * h;
          const phase = time * (1.25 + (r & 1) * 0.35) + r * 1.4;
          for (let x = 0; x <= w + stepX; x += stepX) {
            const y = baseY + Math.sin(x * 0.014 + phase) * 11 + Math.cos(x * 0.006 - phase * 0.6) * 5;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        // Crisp sea-foam crest highlights
        if (quality >= 0.65) {
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = 0.20;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          for (let r = 0; r < rows; r++) {
            const baseY = ((r + 0.5) / rows) * h - 3;
            const phase = time * (1.25 + (r & 1) * 0.35) + r * 1.4;
            for (let x = 0; x <= w; x += stepX * 2) {
              const s = Math.sin(x * 0.014 + phase);
              if (s > 0.35) {
                const y = baseY + s * 11 + Math.cos(x * 0.006 - phase * 0.6) * 5;
                ctx.moveTo(x - 10, y);
                ctx.lineTo(x + 12, y - 1.5);
              }
            }
          }
          ctx.stroke();
        }
      } else if (pat === 'volcano-lava') {
        // Flowing molten lava rivers (2-pass outer magma + bright yellow-orange core)
        const rivers = 3;
        const stepX = 30;
        const pulse = 0.78 + Math.sin(time * 2.4) * 0.22;

        ctx.lineCap = 'round';
        ctx.strokeStyle = sec;
        ctx.globalAlpha = 0.34 * pulse;
        ctx.lineWidth = 16;
        ctx.beginPath();
        for (let r = 0; r < rivers; r++) {
          const baseY = h * (0.20 + r * 0.30);
          for (let x = 0; x <= w + stepX; x += stepX) {
            const y = baseY + Math.sin(x * 0.007 + r * 2.1 + time * 0.45) * 34 + Math.cos(x * 0.015 - time * 0.6) * 10;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
        }
        ctx.stroke();

        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.52 * pulse;
        ctx.lineWidth = 5.5;
        ctx.stroke();

        ctx.strokeStyle = gold;
        ctx.globalAlpha = 0.45 * pulse;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Bubbling molten lava vents
        const bCount = Math.min(14, Math.floor(14 * quality));
        ctx.strokeStyle = gold;
        ctx.fillStyle = accent;
        for (let i = 0; i < bCount; i++) {
          const t = this.fxAge[i] / this.fxDur[i];
          const px = this.fxX[i] * w, py = this.fxY[i] * h;
          const rad = 4 + t * this.fxR[i] * 0.9;
          ctx.globalAlpha = (1 - t) * 0.55;
          ctx.lineWidth = 2.0 * (1 - t) + 0.6;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, TWO_PI);
          ctx.stroke();
        }
      } else if (pat === 'emerald-canopy') {
        // Swaying dappled golden sunbeams slicing through forest canopy
        ctx.fillStyle = gold;
        ctx.globalAlpha = 0.065;
        const sway = Math.sin(time * 0.45) * 32;
        ctx.beginPath();
        for (let b = 0; b < 4; b++) {
          const bx = w * (0.14 + b * 0.24) + sway * (0.6 + (b & 1) * 0.5);
          ctx.moveTo(bx - 24, 0);
          ctx.lineTo(bx + 36, 0);
          ctx.lineTo(bx + 150, h);
          ctx.lineTo(bx + 60, h);
          ctx.closePath();
        }
        ctx.fill();
      } else if (pat === 'frozen-aurora') {
        // Shimmering Aurora Borealis ribbons across upper glacier sky
        const stepX = 32;
        ctx.lineCap = 'round';
        for (let band = 0; band < 3; band++) {
          ctx.strokeStyle = band === 1 ? '#34d399' : (band === 2 ? '#c084fc' : accent);
          ctx.globalAlpha = 0.14 + band * 0.03;
          ctx.lineWidth = 18 - band * 4;
          ctx.beginPath();
          const baseY = h * (0.14 + band * 0.09);
          for (let x = 0; x <= w + stepX; x += stepX) {
            const y = baseY + Math.sin(x * 0.008 + time * (0.7 + band * 0.2) + band) * 26
                            + Math.cos(x * 0.017 - time * 0.5) * 10;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (pat === 'desert-dunes') {
        // Shimmering heat-haze waves + wind-blown sand streaks + dust devil spirals
        ctx.strokeStyle = gold;
        ctx.globalAlpha = 0.15;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let s = 0; s < 10; s++) {
          const sy = ((s + 0.5) / 10) * h;
          const sx = ((time * (140 + (s % 3) * 45) + s * 173) % (w + 180)) - 90;
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + 48, sy - 6 + Math.sin(time * 3 + s) * 4, sx + 96, sy);
        }
        ctx.stroke();

        // Swirling dust-devil rings
        ctx.strokeStyle = accent;
        for (let i = 0; i < 6; i++) {
          const t = this.fxAge[i] / this.fxDur[i];
          const px = ((this.fxX[i] + time * 0.04) % 1) * w;
          const py = this.fxY[i] * h;
          const r = 8 + t * 24;
          ctx.globalAlpha = Math.sin(t * Math.PI) * 0.28;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(px, py, r, time * 5 + i, time * 5 + i + Math.PI * 1.45);
          ctx.stroke();
        }
      } else if (pat === 'storm-lightning') {
        // Periodic forked lightning bolt + brief sky illumination
        if (this._boltFlash > 0) {
          const f = this._boltFlash / 0.32;
          ctx.fillStyle = '#e0f2fe';
          ctx.globalAlpha = f * 0.16;
          ctx.fillRect(0, 0, w, h);

          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = accent;
          ctx.globalAlpha = f * 0.55;
          ctx.lineWidth = 7.5;
          ctx.beginPath();
          ctx.moveTo(this._boltX[0] * w, this._boltY[0] * h);
          for (let i = 1; i < this._boltNodes; i++) {
            ctx.lineTo(this._boltX[i] * w, this._boltY[i] * h);
          }
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = f * 0.92;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      } else if (pat === 'toxic-swamp') {
        // Rising & popping bioluminescent toxic gas bubbles
        const bCount = Math.min(18, Math.floor(18 * quality));
        ctx.strokeStyle = accent;
        ctx.fillStyle = gold;
        for (let i = 0; i < bCount; i++) {
          const t = this.fxAge[i] / this.fxDur[i];
          const px = this.fxX[i] * w + Math.sin(time * 2 + i) * 6;
          const py = this.fxY[i] * h - t * 24;
          const rad = 3 + t * this.fxR[i] * 0.72;
          ctx.globalAlpha = (1 - t) * 0.52;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, TWO_PI);
          ctx.stroke();
          if (t < 0.75) {
            ctx.globalAlpha = (1 - t) * 0.25;
            ctx.beginPath();
            ctx.arc(px - rad * 0.3, py - rad * 0.3, Math.max(1.2, rad * 0.22), 0, TWO_PI);
            ctx.fill();
          }
        }
      } else if (pat === 'sanctum-ripples' && quality >= 0.6) {
        const cx = w * 0.5, cy = h * 0.5;
        ctx.strokeStyle = accent;
        ctx.globalAlpha = p.gridAlpha + 0.03;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const tWave = time * 0.55;
        for (let r = 1; r <= 4; r++) {
          const rad = r * 118 + Math.sin(tWave + r) * 11;
          ctx.moveTo(cx + rad, cy);
          ctx.arc(cx, cy, rad, 0, TWO_PI);
        }
        ctx.stroke();
      } else if (pat === 'arcade-grid') {
        // Scrolling synthwave horizontal scan-bands
        const step = p.gridStep || 48;
        const offset = (time * 34) % step;
        ctx.strokeStyle = sec;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let y = offset; y < h; y += step) {
          ctx.moveTo(0, y); ctx.lineTo(w, y);
        }
        ctx.stroke();
      } else if (pat === 'nebula-grid' && quality >= 0.65) {
        // Occasional shooting meteor streaks across deep space
        ctx.strokeStyle = '#ffffff';
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) {
          const t = this.fxAge[i] / this.fxDur[i];
          if (t < 0.22) {
            const u = t / 0.22;
            const sx = this.fxX[i] * w + u * 160;
            const sy = this.fxY[i] * h + u * 85;
            ctx.globalAlpha = (1 - u) * 0.65;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 38, sy - 20);
            ctx.stroke();
          }
        }
      }

      // 3. 3-Tier Alpha-Batched Ambient Particles (shaped per land: rain streaks / snow / embers / leaves / stars)
      const activeCount = Math.min(this.moteCap, Math.floor((p.motes || 54) * quality));
      if (activeCount <= 0) { ctx.globalAlpha = 1; return; }

      const mx = this.mx, my = this.my, mr = this.mr, mPhase = this.mPhase;
      const tMote = time * 0.55;

      if (pat === 'storm-lightning') {
        // Slanted driving rain sheets
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        for (let tier = 0; tier < 3; tier++) {
          ctx.globalAlpha = MOTE_ALPHAS[tier] + 0.08;
          ctx.beginPath();
          for (let i = tier; i < activeCount; i += 3) {
            const px = mx[i] * w, py = my[i] * h;
            const len = 10 + mr[i] * 5;
            ctx.moveTo(px, py);
            ctx.lineTo(px - len * 0.28, py + len);
          }
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = pat === 'volcano-lava' ? gold : (pat === 'emerald-canopy' ? sec : accent);
        for (let tier = 0; tier < 3; tier++) {
          ctx.globalAlpha = MOTE_ALPHAS[tier];
          ctx.beginPath();
          for (let i = tier; i < activeCount; i += 3) {
            const sway = Math.sin(tMote + mPhase[i]) * 0.014;
            const px = ((mx[i] + (pat === 'volcano-lava' || pat === 'emerald-canopy' ? sway : 0) + 1) % 1) * w;
            const py = ((my[i] + (pat === 'ocean-waves' || pat === 'sanctum-ripples' ? sway : 0) + 1) % 1) * h;
            const r = mr[i];
            if (pat === 'frozen-aurora') {
              ctx.moveTo(px + r, py);
              ctx.arc(px, py, r, 0, TWO_PI);
            } else if (pat === 'emerald-canopy' || pat === 'sanctum-ripples') {
              ctx.rect(px - r * 1.4, py - r * 0.7, r * 2.8, r * 1.4);
            } else {
              ctx.rect(px - r, py - r, r + r, r + r);
            }
          }
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    renderBoundary(ctx, targetSize, mode = 'wrap', accentOverride = null) {
      const w = targetSize.width, h = targetSize.height;
      const accent = accentOverride || this.profile.accent;
      const pad = 4;

      ctx.save();
      if (mode === 'contain') {
        // Solid containment perimeter frame + glowing corner brackets
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 6;
        ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

        ctx.globalAlpha = 0.78;
        ctx.lineWidth = 2;
        ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

        const c = 22;
        ctx.strokeStyle = this.profile.gold;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pad, pad + c); ctx.lineTo(pad, pad); ctx.lineTo(pad + c, pad);
        ctx.moveTo(w - pad - c, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + c);
        ctx.moveTo(pad, h - pad - c); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + c, h - pad);
        ctx.moveTo(w - pad - c, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - c);
        ctx.stroke();
      } else {
        // Subtle dashed portal rim indicating wrap-around edges
        ctx.strokeStyle = accent;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([10, 14]);
        ctx.strokeRect(2, 2, w - 4, h - 4);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    renderForeground(ctx, targetSize, boundaryMode = null, accentOverride = null) {
      if (this.profile.vignette > 0 && this.vignetteCanvas) {
        ctx.drawImage(this.vignetteCanvas, 0, 0, targetSize.width, targetSize.height);
      }
      if (boundaryMode) {
        this.renderBoundary(ctx, targetSize, boundaryMode, accentOverride);
      }
    }

    destroy() {
      this.canvas.width = 0;
      this.canvas.height = 0;
    }
  }

  /* --------------------------------------------------------------------------
     EVENT-DRIVEN JUICE DIRECTOR (12 GAMEPLAY EVENT TYPES, 0 GC)
     -------------------------------------------------------------------------- */
  const DEFAULT_EVENT_TYPES = Object.freeze({
    SHOOT: 1, HIT: 2, KILL: 3, EXPLOSION: 4,
    PICKUP: 5, UPGRADE: 6, DASH: 7, WARP: 8,
    GOAL: 9, FRENZY: 10, ALARM: 11, WIN: 12
  });

  const DEFAULT_COLOURS = Object.freeze([
    '#00f0ff', '#ff2e93', '#39ff14', '#ffb800',
    '#facc15', '#34d399', '#c084fc', '#ff2a55', '#ffffff'
  ]);

  class JuiceDirector {
    constructor(profile, intensity = 1.0) {
      this.profile = profile;
      this.intensity = 1.0;
      this.setIntensity(intensity);
      this._unsubs = [];
      this._sparkSpec = { colour: '#00f0ff', radius: 3, life: 0.4, speed: 160, count: 12 };
      this._ringSpec  = { colour: '#facc15', expandSpeed: 210, life: 0.4, startRadius: 8 };
    }

    setIntensity(val) {
      const n = Number(val);
      if (!Number.isFinite(n)) return;
      this.intensity = n < 0 ? 0 : n > 2 ? 2 : n;
    }

    detach() {
      for (let i = 0; i < this._unsubs.length; i++) this._unsubs[i]();
      this._unsubs.length = 0;
    }

    attach(deps = {}) {
      this.detach();
      const bus = deps.bus;
      if (!bus || typeof bus.on !== 'function') return this;

      const audio  = deps.audio || null;
      const loop   = deps.loop || null;
      const sparks = deps.sparks || null;
      const rings  = deps.rings || null;
      const floats = deps.floats || null;
      const vp     = deps.viewport || null;
      const ET     = deps.eventTypes || DEFAULT_EVENT_TYPES;
      const pal    = deps.palette || DEFAULT_COLOURS;

      const panOf = (evt) => {
        const w = vp && vp.world ? vp.world.width : 1000;
        const p = (evt.position.x / Math.max(1, w)) * 2 - 1;
        return p < -1 ? -1 : p > 1 ? 1 : p;
      };
      const colOf = (evt) => pal[evt.colour % pal.length] || this.profile.accent;
      const eScale = () => (vp && vp.worldScale > 1 ? Math.pow(vp.worldScale, 0.72) : 1);
      const vScale = () => (vp && vp.worldScale > 1 ? Math.pow(vp.worldScale, 0.65) : 1);
      const sub = (type, fn) => { if (type !== undefined) this._unsubs.push(bus.on(type, fn)); };

      sub(ET.SHOOT, (e) => {
        if (audio && audio.playLaser) audio.playLaser(panOf(e), e.value >= 2);
        if (sparks && this.intensity > 0) {
          this._sparkSpec.colour = colOf(e);
          this._sparkSpec.count = Math.round(4 * this.intensity);
          this._sparkSpec.speed = 110 * vScale(); this._sparkSpec.radius = 2.2 * eScale(); this._sparkSpec.life = 0.22;
          sparks.burst(e.position, this._sparkSpec);
        }
      });

      sub(ET.HIT, (e) => {
        const k = this.intensity;
        if (audio && audio.playHit) audio.playHit(panOf(e));
        if (loop && k > 0) loop.shake(2.2 * k * this.profile.shakeScale, e.velocity);
        if (sparks && k > 0) {
          this._sparkSpec.colour = colOf(e);
          this._sparkSpec.count = Math.round(8 * k);
          this._sparkSpec.speed = 150 * vScale(); this._sparkSpec.radius = 2.6 * eScale(); this._sparkSpec.life = 0.30;
          sparks.burst(e.position, this._sparkSpec);
        }
      });

      sub(ET.EXPLOSION, (e) => {
        const k = this.intensity;
        const mag = Math.max(0.6, e.value || 1);
        if (audio) {
          if (audio.playExplosion) audio.playExplosion(panOf(e), mag >= 1.8);
          if (audio.vibrate && k > 0) audio.vibrate(mag >= 1.8 ? 22 : 12);
        }
        if (loop && k > 0) {
          loop.shake(3.8 * Math.min(2.0, mag) * k * this.profile.shakeScale, e.velocity);
          if (mag >= 2.0 && this.profile.hitStopMs > 0) loop.hitStop((this.profile.hitStopMs / 1000) * Math.min(1.2, k));
        }
        if (sparks && k > 0) {
          this._sparkSpec.colour = colOf(e);
          this._sparkSpec.count = Math.round(16 * mag * k);
          this._sparkSpec.speed = 190 * Math.min(1.6, mag) * vScale();
          this._sparkSpec.radius = 3.2 * eScale(); this._sparkSpec.life = 0.45;
          sparks.burst(e.position, this._sparkSpec);
        }
        if (rings && k > 0) {
          this._ringSpec.colour = colOf(e);
          this._ringSpec.expandSpeed = 210 * Math.min(1.8, mag) * vScale();
          this._ringSpec.life = 0.44; this._ringSpec.startRadius = 8 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
      });

      sub(ET.KILL, (e) => {
        const k = this.intensity;
        if (audio) {
          if (audio.playExplosion) audio.playExplosion(panOf(e), e.value >= 2);
          if (audio.vibrate && k > 0) audio.vibrate(18);
        }
        if (loop && k > 0) {
          loop.shake(4.5 * k * this.profile.shakeScale, e.velocity);
          if (this.profile.hitStopMs > 0) loop.hitStop(this.profile.hitStopMs / 1000);
        }
        if (sparks && k > 0) {
          this._sparkSpec.colour = colOf(e);
          this._sparkSpec.count = Math.round(20 * k);
          this._sparkSpec.speed = 210 * vScale(); this._sparkSpec.radius = 3.4 * eScale(); this._sparkSpec.life = 0.48;
          sparks.burst(e.position, this._sparkSpec);
        }
        if (rings && k > 0) {
          this._ringSpec.colour = this.profile.gold;
          this._ringSpec.expandSpeed = 260 * vScale(); this._ringSpec.life = 0.46; this._ringSpec.startRadius = 10 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
        if (floats && e.value > 0) {
          floats.add(e.position, `+${Math.round(e.value)}`, this.profile.gold, (e.flags & 1) !== 0);
        }
      });

      sub(ET.PICKUP, (e) => {
        if (audio && audio.playPickup) audio.playPickup(panOf(e));
        if (rings && this.intensity > 0) {
          this._ringSpec.colour = this.profile.gold;
          this._ringSpec.expandSpeed = 160 * vScale(); this._ringSpec.life = 0.34; this._ringSpec.startRadius = 6 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
      });

      sub(ET.UPGRADE, (e) => {
        const k = this.intensity;
        if (audio) {
          if (audio.playPickup) audio.playPickup(panOf(e));
          if (audio.vibrate && k > 0) audio.vibrate([12, 30, 16]);
        }
        if (rings && k > 0) {
          this._ringSpec.colour = this.profile.gold;
          this._ringSpec.expandSpeed = 240 * vScale(); this._ringSpec.life = 0.48; this._ringSpec.startRadius = 8 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
        if (sparks && k > 0) {
          this._sparkSpec.colour = this.profile.gold;
          this._sparkSpec.count = Math.round(14 * k);
          this._sparkSpec.speed = 175 * vScale(); this._sparkSpec.radius = 2.8 * eScale(); this._sparkSpec.life = 0.42;
          sparks.burst(e.position, this._sparkSpec);
        }
      });

      sub(ET.DASH, (e) => {
        const k = this.intensity;
        if (audio && audio.playWarp) audio.playWarp(panOf(e));
        if (sparks && k > 0) {
          this._sparkSpec.colour = colOf(e);
          this._sparkSpec.count = Math.round(9 * k);
          this._sparkSpec.speed = 140 * vScale(); this._sparkSpec.radius = 2.4 * eScale(); this._sparkSpec.life = 0.28;
          sparks.burst(e.position, this._sparkSpec);
        }
      });

      sub(ET.WARP, (e) => {
        if (audio && audio.playWarp) audio.playWarp(panOf(e));
        if (rings && this.intensity > 0) {
          this._ringSpec.colour = this.profile.accent;
          this._ringSpec.expandSpeed = 240 * vScale(); this._ringSpec.life = 0.38; this._ringSpec.startRadius = 6 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
      });

      sub(ET.GOAL, (e) => {
        const k = this.intensity;
        if (audio) {
          if (audio.playPop) audio.playPop(Math.max(1, e.value || 4), panOf(e));
          if (audio.vibrate && k > 0) audio.vibrate(20);
        }
        if (loop && k > 0) {
          loop.shake(8 * k * this.profile.shakeScale, e.velocity);
          if (this.profile.hitStopMs > 0) loop.hitStop(this.profile.hitStopMs / 1000);
        }
        if (rings && k > 0) {
          this._ringSpec.colour = colOf(e);
          this._ringSpec.expandSpeed = 290 * vScale(); this._ringSpec.life = 0.50; this._ringSpec.startRadius = 10 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
      });

      sub(ET.FRENZY, (e) => {
        const k = this.intensity;
        if (audio) {
          if (audio.playAlarm) audio.playAlarm();
          if (audio.vibrate && k > 0) audio.vibrate([16, 24, 16]);
        }
        if (loop && k > 0) loop.shake(5 * k * this.profile.shakeScale);
        if (rings && k > 0) {
          this._ringSpec.colour = this.profile.secondary;
          this._ringSpec.expandSpeed = 320 * vScale(); this._ringSpec.life = 0.52; this._ringSpec.startRadius = 12 * eScale();
          rings.spawn(e.position, this._ringSpec);
        }
      });

      sub(ET.ALARM, () => { if (audio && audio.playAlarm) audio.playAlarm(); });
      sub(ET.WIN,   () => { if (audio && audio.playVictory) audio.playVictory(); });

      return this;
    }
  }

  function createBeautify(opts = {}) {
    const presetName = opts.preset && PRESETS[opts.preset] ? opts.preset : 'ocean-tactical';
    const profile = Object.assign({}, PRESETS[presetName], opts.overrides || {});
    const backdrop = new BackdropLayer(profile, opts.seed || 0x1987ACED);
    const juice = new JuiceDirector(profile, opts.intensity !== undefined ? opts.intensity : 1.0);
    const crtEl = opts.crtElement
      ? (typeof opts.crtElement === 'string' ? document.querySelector(opts.crtElement) : opts.crtElement)
      : document.getElementById('crt-overlay');

    const api = {
      presetName,
      profile,
      backdrop,
      juice,

      setPreset(name, size = null) {
        if (!PRESETS[name]) return;
        api.presetName = name;
        Object.assign(api.profile, PRESETS[name]);
        backdrop.setProfile(api.profile, size);
      },

      setCRT(on) { if (crtEl) crtEl.classList.toggle('off', !on); },
      setIntensity(val) { juice.setIntensity(val); },
      resize(dimensions) { backdrop.bake(dimensions); },
      attach(deps) { juice.attach(deps); return api; },
      update(dt) { backdrop.update(dt); },
      renderBackground(ctx, targetSize, time, quality = 1.0, accentOverride = null) {
        backdrop.renderBackground(ctx, targetSize, time, quality, accentOverride);
      },
      renderBoundary(ctx, targetSize, mode = 'wrap', accentOverride = null) { backdrop.renderBoundary(ctx, targetSize, mode, accentOverride); },
      renderForeground(ctx, targetSize, boundaryMode = null, accentOverride = null) { backdrop.renderForeground(ctx, targetSize, boundaryMode, accentOverride); },
      destroy() {
        juice.detach();
        backdrop.destroy();
      }
    };

    if (opts.size) backdrop.bake(opts.size);
    if (opts.crt !== undefined) api.setCRT(opts.crt);
    return api;
  }

  NS.Beautify = Object.freeze({
    PRESETS,
    LAND_LIST,
    BackdropLayer,
    JuiceDirector,
    registerPreset(name, config) { PRESETS[name] = Object.assign({}, PRESETS['obsidian-neon'], config); },
    clearCaches: () => { _vignetteCache.forEach((c) => { c.width = 0; c.height = 0; }); _vignetteCache.clear(); },
    create: createBeautify
  });
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * MDC Core — Composable Procedural Weapon & Projectile Movement Library (v2.1.0)
 * Zero cross-dependencies (C_e = 0). Zero ctx.shadowBlur.
 *
 * Separates weapons into 3 orthogonal data-driven axes so every game gets huge bespoke
 * arsenals from compact config objects with zero duplicated projectile physics:
 *   1. Emitter   — single / spread / twin-lateral / ring
 *   2. Movement  — stateless Weapons.MOVERS strategy:
 *                  'linear' | 'accelerate' | 'homing' | 'sine' | 'spiral' |
 *                  'boomerang' | 'ricochet' | 'arc' (lobbed mortar) | 'mine'
 *                  (+ extensible via Weapons.registerMover(id, stepFn))
 *   3. Payload   — pierce | splashR AoE | splitInto (cluster sub-munitions) |
 *                  chain lightning | lingering hazard pools
 *
 * Built-in Catalog (18 Auto-Configured Lv.1–3 Weapons):
 *   gun, gatling, spread, flak, flame, laser, plasma, grenade, missile, tesla, glaive, mine,
 *   ricochet, mortar, cluster, sineWave, torpedo, spiralOrb
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const TWO_PI = Math.PI * 2;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function angleDiff(a, b) {
    let d = (b - a + Math.PI) % TWO_PI;
    if (d < 0) d += TWO_PI;
    return d - Math.PI;
  }
  function mulberry32(seed) {
    let s = (seed >>> 0) || 0x9E3779B9;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Bounded flyweight LRU glow sprite cache (zero ctx.shadowBlur!, zero GPU canvas leaks)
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
    g.addColorStop(0.35, hex);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 48, 48);
    _glowCache.set(hex, cv);
    return cv;
  }

  function drawGlow(ctx, x, y, r, hex, alpha = 0.72) {
    const sp = getGlow(hex);
    const prevA = ctx.globalAlpha, prevC = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prevA;
    ctx.globalCompositeOperation = prevC;
  }

  /* --------------------------------------------------------------------------
     1. STATELESS COMPOSABLE PROJECTILE MOVEMENT LIBRARY (Weapons.MOVERS)
        Signature: step(p, dt, bounds, targets) -> returns true if projectile should expire
     -------------------------------------------------------------------------- */
  const MOVERS = {
    linear(p, dt) {
      if (p.drag !== 1) { const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vy *= d; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    },

    accelerate(p, dt) {
      const accel = p.accel || 520;
      const maxSpd = p.maxSpd || (p.spd * 2.4);
      const cur = Math.hypot(p.vx, p.vy) || 1;
      const next = Math.min(maxSpd, cur + accel * dt);
      p.vx = (p.vx / cur) * next;
      p.vy = (p.vy / cur) * next;
      p.ang = Math.atan2(p.vy, p.vx);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    },

    homing(p, dt, bounds, targets) {
      if (!p.target || p.target.dead || (p.target.hp !== undefined && p.target.hp <= 0)) {
        let best = null, bestD2 = Infinity;
        if (targets) {
          for (let t = 0; t < targets.length; t++) {
            const cand = targets[t];
            if (!cand || cand.dead || cand.id === p.owner) continue;
            const dx = cand.x - p.x, dy = cand.y - p.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) { bestD2 = d2; best = cand; }
          }
        }
        p.target = best;
      }
      if (p.target) {
        const desired = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        p.ang += clamp(angleDiff(p.ang, desired), -p.turnRate * dt, p.turnRate * dt);
        p.vx = Math.cos(p.ang) * p.spd;
        p.vy = Math.sin(p.ang) * p.spd;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p._hasTrail) {
        const idx = p._trailHead;
        p._trailX[idx] = p.x;
        p._trailY[idx] = p.y;
        p._trailHead = (idx + 1) % 10;
        if (p._trailLen < 10) p._trailLen++;
      }
      return false;
    },

    sine(p, dt) {
      const freq = p.waveFreq || 15;
      const amp  = p.waveAmp || 210;
      const perp = p.baseAng + Math.PI * 0.5;
      const lat  = Math.cos(p.age * freq + p.phase) * amp;
      p.vx = Math.cos(p.baseAng) * p.spd + Math.cos(perp) * lat;
      p.vy = Math.sin(p.baseAng) * p.spd + Math.sin(perp) * lat;
      p.ang = Math.atan2(p.vy, p.vx);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    },

    spiral(p, dt) {
      const spin = p.turnRate || 4.8;
      p.ang += spin * dt;
      const radSpd = p.spd + p.age * (p.accel || 140);
      p.vx = Math.cos(p.ang) * radSpd;
      p.vy = Math.sin(p.ang) * radSpd;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    },

    boomerang(p, dt) {
      p.spinAng += dt * 16;
      if (p.age > 0.45 && p.ownerRef && !p.ownerRef.dead) {
        const dx = p.ownerRef.x - p.x, dy = p.ownerRef.y - p.y;
        const catchR = (p.ownerRef.r || 14) + p.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < catchR * catchR) return true; // Caught by owner!
        const d = Math.sqrt(d2) || 1;
        p.vx += (dx / d) * 1150 * dt;
        p.vy += (dy / d) * 1150 * dt;
        const maxS = p.spd * 1.25;
        const s2 = p.vx * p.vx + p.vy * p.vy;
        if (s2 > maxS * maxS) {
          const invS = maxS / Math.sqrt(s2);
          p.vx *= invS; p.vy *= invS;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    },

    ricochet(p, dt, bounds) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const minX = bounds.x || 0, minY = bounds.y || 0;
      const maxX = minX + (bounds.width || 640), maxY = minY + (bounds.height || 480);
      let bounced = false;
      if (p.x < minX + p.r) { p.x = minX + p.r; p.vx = Math.abs(p.vx); bounced = true; }
      else if (p.x > maxX - p.r) { p.x = maxX - p.r; p.vx = -Math.abs(p.vx); bounced = true; }
      if (p.y < minY + p.r) { p.y = minY + p.r; p.vy = Math.abs(p.vy); bounced = true; }
      else if (p.y > maxY - p.r) { p.y = maxY - p.r; p.vy = -Math.abs(p.vy); bounced = true; }
      if (bounced) {
        p.ang = Math.atan2(p.vy, p.vx);
        if (p.bounces > 0) p.bounces--;
        else return true;
      }
      return false;
    },

    arc(p, dt) {
      // Ballistic lobbed mortar/grenade: flies over obstacles until z hits 0, then detonates!
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vz -= (p.gravity || 620) * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.detonateNow = true;
        return true;
      }
      return false;
    },

    mine(p, dt) {
      const d = Math.pow(0.18, dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return false;
    }
  };

  function registerMover(id, stepFn) {
    if (id && typeof stepFn === 'function') MOVERS[id] = stepFn;
  }

  /* --------------------------------------------------------------------------
     2. BUILT-IN AUTO-CONFIGURED WEAPON PRESETS (18 WEAPONS, LV.1 -> LV.3)
     -------------------------------------------------------------------------- */
  const PRESETS = {
    gun: {
      id: 'gun', code: 'GUN', name: 'PULSE RIFLE', kind: 'bolt', mover: 'linear',
      col: '#ffee55', barrel: '#94a3b8', barrelLen: 14,
      rates: [0.15, 0.13, 0.11], speed: 490, dmg: [1.0, 1.2, 1.6],
      count: [1, 2, 3], spread: [0, 0, 0.18], lateral: [0, 5, 0],
      radius: 4.2, life: 1.35, pierce: false, splashR: 0, glow: true
    },
    gatling: {
      id: 'gatling', code: 'GAT', name: 'VULCAN GATLING', kind: 'bolt', mover: 'linear',
      col: '#facc15', barrel: '#facc15', barrelLen: 19,
      rates: [0.072, 0.054, 0.042], speed: 580, dmg: [1.0, 1.15, 1.35],
      count: [1, 2, 3], spread: [0.12, 0.14, 0.14], lateral: [0, 4.5, 5.5],
      radius: 3.4, life: 1.2, pierce: false, splashR: 0, jitter: 0.11, glow: true
    },
    spread: {
      id: 'spread', code: '3X', name: 'SPREAD CANNON', kind: 'bolt', mover: 'linear',
      col: '#fde047', barrel: '#fbbf24', barrelLen: 15,
      rates: [0.20, 0.18, 0.16], speed: 510, dmg: [1.1, 1.2, 1.35],
      count: [3, 5, 7], spread: [0.42, 0.62, 0.84], lateral: [0, 0, 0],
      radius: 4.2, life: 1.15, pierce: false, splashR: 0, glow: true
    },
    flak: {
      id: 'flak', code: 'FLK', name: 'FLAK SHREDDER', kind: 'bolt', mover: 'linear',
      col: '#fde047', barrel: '#eab308', barrelLen: 15,
      rates: [0.24, 0.20, 0.17], speed: 450, dmg: [1.2, 1.35, 1.5],
      count: [5, 7, 9], spread: [0.58, 0.72, 0.85], lateral: [0, 0, 0],
      radius: 3.6, life: 0.56, pierce: false, splashR: 0, jitter: 0.18, glow: false
    },
    flame: {
      id: 'flame', code: 'FLM', name: 'HELLFIRE FLAMER', kind: 'flame', mover: 'linear',
      col: '#ff7722', colMax: '#55e8ff', barrel: '#ff6622', barrelLen: 16,
      rates: [0.06, 0.05, 0.042], speed: 245, dmg: [1.0, 1.2, 1.65],
      count: [2, 3, 4], spread: [0.24, 0.36, 0.46], lateral: [0, 0, 0],
      radius: 7.0, life: 0.44, pierce: true, splashR: 0, drag: 0.955, expand: 16, glow: true
    },
    laser: {
      id: 'laser', code: 'LAS', name: 'PRISM RAIL LANCE', kind: 'lance', mover: 'linear',
      col: '#c084fc', colMax: '#67e8f9', barrel: '#c084fc', barrelLen: 18,
      rates: [0.16, 0.14, 0.12], speed: 710, dmg: [2.0, 2.4, 3.0],
      count: [1, 2, 3], spread: [0, 0, 0.24], lateral: [0, 5.5, 0],
      radius: 4.5, life: 1.15, pierce: true, splashR: 0, glow: true
    },
    plasma: {
      id: 'plasma', code: 'PLS', name: 'PLASMA MORTAR', kind: 'orb', mover: 'linear',
      col: '#fb923c', barrel: '#fb923c', barrelLen: 16,
      rates: [0.34, 0.28, 0.22], speed: 340, dmg: [3.2, 4.2, 5.4],
      count: [1, 1, 2], spread: [0, 0, 0.22], lateral: [0, 0, 0],
      radius: 8.5, life: 1.5, pierce: false, splashR: 72, glow: true
    },
    grenade: {
      id: 'grenade', code: 'GRN', name: 'BLAST GRENADE', kind: 'orb', mover: 'arc',
      col: '#ff4422', barrel: '#f97316', barrelLen: 16,
      rates: [0.35, 0.28, 0.24], speed: 340, dmg: [3.4, 4.4, 5.6],
      count: [1, 1, 2], spread: [0, 0, 0.20], lateral: [0, 0, 0],
      radius: 7.2, life: 1.4, vz: 250, gravity: 640, pierce: false, splashR: 82, glow: true
    },
    missile: {
      id: 'missile', code: 'MSL', name: 'HOMING MISSILE', kind: 'missile', mover: 'homing',
      col: '#ff2a55', barrel: '#ff2a55', barrelLen: 17,
      rates: [0.40, 0.34, 0.28], speed: 410, dmg: [4.5, 5.5, 6.8],
      count: [1, 2, 3], spread: [0, 0.36, 0.56], lateral: [0, 0, 0],
      radius: 6.5, life: 3.4, pierce: false, splashR: 54, turnRate: 7.8, glow: true
    },
    tesla: {
      id: 'tesla', code: 'TSL', name: 'TESLA ARC COIL', kind: 'chain', mover: 'linear',
      col: '#55e8ff', colMax: '#facc15', barrel: '#55e8ff', barrelLen: 17,
      rates: [0.23, 0.19, 0.15], speed: 0, dmg: [2.2, 2.8, 3.8],
      count: [2, 4, 6], range: 250, jumpRange: 135, glow: true
    },
    glaive: {
      id: 'glaive', code: 'GLV', name: 'BOOMERANG GLAIVE', kind: 'glaive', mover: 'boomerang',
      col: '#a855f7', barrel: '#a855f7', barrelLen: 16,
      rates: [0.42, 0.34, 0.28], speed: 440, dmg: [2.8, 3.6, 4.6],
      count: [1, 2, 3], spread: [0, 0.38, 0.56], lateral: [0, 0, 0],
      radius: 10.5, life: 2.3, pierce: true, splashR: 0, glow: true
    },
    mine: {
      id: 'mine', code: 'MIN', name: 'PROXIMITY MINE', kind: 'mine', mover: 'mine',
      col: '#f97316', barrel: '#f43f5e', barrelLen: 14,
      rates: [0.55, 0.45, 0.35], speed: 45, dmg: [5.0, 6.5, 8.0],
      count: [1, 1, 2], spread: [0, 0, 0.4], lateral: [0, 0, 0],
      radius: 11, life: 16.0, armTime: 0.45, splashR: 72, glow: true
    },
    // New Composable Movement Showcase Weapons (v2.1.0)
    ricochet: {
      id: 'ricochet', code: 'RIC', name: 'RICOCHET BANKSHOT', kind: 'bolt', mover: 'ricochet',
      col: '#38bdf8', colMax: '#00f0ff', barrel: '#38bdf8', barrelLen: 17,
      rates: [0.18, 0.15, 0.12], speed: 520, dmg: [2.2, 2.8, 3.6],
      count: [1, 2, 3], spread: [0, 0.22, 0.36], lateral: [0, 0, 0],
      radius: 5.5, life: 2.8, bounces: 4, pierce: false, splashR: 0, glow: true
    },
    mortar: {
      id: 'mortar', code: 'MRT', name: 'CLUSTER MORTAR', kind: 'orb', mover: 'arc',
      col: '#f97316', colMax: '#facc15', barrel: '#f97316', barrelLen: 18,
      rates: [0.46, 0.38, 0.30], speed: 300, dmg: [4.5, 5.8, 7.2],
      count: [1, 1, 2], spread: [0, 0, 0.25], lateral: [0, 0, 0],
      radius: 9.0, life: 1.8, vz: 290, gravity: 620, splashR: 92,
      splitInto: 'flak', splitCount: 6, glow: true
    },
    cluster: {
      id: 'cluster', code: 'CLU', name: 'CLUSTER NUKE', kind: 'orb', mover: 'linear',
      col: '#ff2e93', colMax: '#facc15', barrel: '#ff2e93', barrelLen: 21,
      rates: [0.52, 0.42, 0.34], speed: 350, dmg: [6.8, 9.0, 12.0],
      count: [1, 1, 2], spread: [0, 0, 0.28], lateral: [0, 0, 0],
      radius: 11.5, life: 1.65, splashR: 135, splitInto: 'ricochet', splitCount: 6, glow: true
    },
    sineWave: {
      id: 'sineWave', code: 'WVE', name: 'HELIX WEAVER', kind: 'bolt', mover: 'sine',
      col: '#c084fc', colMax: '#00f0ff', barrel: '#c084fc', barrelLen: 18,
      rates: [0.16, 0.13, 0.10], speed: 460, dmg: [2.0, 2.5, 3.2],
      count: [2, 3, 4], spread: [0.14, 0.24, 0.36], lateral: [0, 0, 0],
      radius: 5.2, life: 1.5, waveAmp: 220, waveFreq: 16, pierce: true, splashR: 0, glow: true
    },
    torpedo: {
      id: 'torpedo', code: 'TRP', name: 'TURBO TORPEDO', kind: 'missile', mover: 'accelerate',
      col: '#39ff14', colMax: '#facc15', barrel: '#39ff14', barrelLen: 19,
      rates: [0.30, 0.24, 0.19], speed: 150, accel: 920, maxSpd: 780, dmg: [4.2, 5.5, 7.0],
      count: [1, 2, 3], spread: [0, 0.18, 0.30], lateral: [0, 6, 0],
      radius: 7.0, life: 2.2, splashR: 72, glow: true
    },
    spiralOrb: {
      id: 'spiralOrb', code: 'VTX', name: 'VORTEX SPIRAL', kind: 'orb', mover: 'spiral',
      col: '#00f0ff', colMax: '#ff2e93', barrel: '#00f0ff', barrelLen: 18,
      rates: [0.28, 0.22, 0.17], speed: 210, accel: 170, turnRate: 4.5, dmg: [2.6, 3.4, 4.4],
      count: [2, 3, 4], spread: [3.14, 2.09, 1.57], lateral: [0, 0, 0],
      radius: 7.5, life: 1.9, pierce: true, splashR: 0, glow: true
    }
  };

  function define(id, cfg) {
    const base = PRESETS.gun;
    const merged = Object.assign({}, base, cfg, { id });
    if (!merged.mover) {
      merged.mover = merged.kind === 'missile' ? 'homing' : (merged.kind === 'glaive' ? 'boomerang' : (merged.kind === 'mine' ? 'mine' : 'linear'));
    }
    PRESETS[id] = merged;
    return merged;
  }

  function get(id) {
    return PRESETS[id] || PRESETS.gun;
  }

  // Procedurally synthesize a balanced composable weapon from a numeric seed
  function synthesize(seed, overrides = {}) {
    const rnd = mulberry32(seed || 0xBEEF2026);
    const movers = ['linear', 'accelerate', 'homing', 'sine', 'spiral', 'boomerang', 'ricochet', 'arc'];
    const cols   = ['#00f0ff', '#ff2e93', '#39ff14', '#facc15', '#fb923c', '#c084fc', '#38bdf8'];
    const mover  = overrides.mover || movers[(rnd() * movers.length) | 0];
    const kind   = overrides.kind || (mover === 'homing' || mover === 'accelerate' ? 'missile' : mover === 'boomerang' ? 'glaive' : mover === 'arc' ? 'orb' : 'bolt');
    const col    = overrides.col || cols[(rnd() * cols.length) | 0];
    const baseRate = 0.14 + rnd() * 0.24;
    const baseDmg  = kind === 'orb' || kind === 'missile' ? 3.2 + rnd() * 2.2 : 1.4 + rnd() * 1.4;
    const id = overrides.id || `wep-${(seed >>> 0).toString(16).slice(0, 4)}`;
    return Object.assign({
      id, code: id.slice(0, 3).toUpperCase(), name: `PROTO ${id.toUpperCase()}`,
      kind, mover, col, barrel: col, barrelLen: 17,
      rates: [baseRate, baseRate * 0.85, baseRate * 0.72],
      speed: mover === 'accelerate' ? 160 : (kind === 'orb' ? 340 : 460 + rnd() * 120),
      accel: 760, maxSpd: 720, bounces: 3, vz: 250, gravity: 620, waveAmp: 200, waveFreq: 14,
      dmg: [baseDmg, baseDmg * 1.25, baseDmg * 1.55],
      count: [1, 2, 3], spread: [0, 0.24, 0.42], lateral: [0, 0, 0],
      radius: kind === 'orb' ? 8.5 : 5, life: mover === 'homing' ? 3.2 : 1.6,
      pierce: mover === 'boomerang' || mover === 'sine' || mover === 'spiral',
      splashR: kind === 'orb' || kind === 'missile' ? 68 : 0,
      turnRate: 7.5, range: 240, jumpRange: 130, glow: true
    }, overrides);
  }

  function renderBarrel(ctx, weaponId, muzzleTimer = 0, scale = 1) {
    const w = get(weaponId);
    const len = (w.barrelLen || 15) * scale;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(5 * scale, 1.5 * scale, len, 5 * scale);
    ctx.fillStyle = w.barrel || w.col;
    ctx.fillRect(7 * scale, 2.5 * scale, Math.max(4 * scale, len - 4 * scale), 2.6 * scale);
    if (muzzleTimer > 0) {
      drawGlow(ctx, 6 * scale + len, 4 * scale, 11 * scale, w.col, 0.85);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6 * scale + len, 1.5 * scale, 5 * scale, 5 * scale);
    }
  }

  /* --------------------------------------------------------------------------
     3. LIVE COMPOSABLE ARSENAL ENGINE: Weapons.createArsenal(opts)
     -------------------------------------------------------------------------- */
  const _EMPTY_OPTS = Object.freeze({});
  const _EMPTY_CB = Object.freeze({});

  function createArsenal(opts = _EMPTY_OPTS) {
    const maxProj = opts.maxProjectiles || 320;
    const rng = typeof opts.rng === 'function' ? opts.rng : mulberry32(opts.seed || 0xBEEF2026);
    const projectiles = [];
    const arcs = [];
    const zones = [];
    const _projPool = [];
    const _arcPool = [];
    const _zonePool = [];
    const _liveTargets = [];
    const _liveRadii = [];
    const _chainVisited = new Set();
    const _chainHits = [];
    const _chainMeta = { kind: 'chain', owner: 0, team: 0, col: '#ffffff' };

    function acquireProj(wantPierce, wantTrail) {
      let p = _projPool.pop();
      if (!p) {
        p = {
          kind: 'bolt', mover: 'linear', weaponId: 'gun',
          x: 0, y: 0, z: 0, vz: 0, gravity: 620,
          vx: 0, vy: 0, ang: 0, baseAng: 0, spinAng: 0, phase: 0,
          spd: 0, accel: 520, maxSpd: 1000, r: 4, dmg: 1, col: '#ffffff',
          pierce: false, splashR: 0, splitInto: null, splitCount: 0,
          drag: 1, expand: 0, turnRate: 7.5, waveAmp: 210, waveFreq: 15,
          bounces: 3, armT: 0, glow: true, owner: 0, team: 0, es: 1,
          ownerRef: null, target: null, age: 0, life: 1, maxLife: 1,
          hitCD: 0, detonateNow: false,
          hitSet: null, _setRef: null,
          _hasTrail: false, _trailX: null, _trailY: null, _trailHead: 0, _trailLen: 0,
          _pooled: false
        };
      }
      p._pooled = false;
      if (wantPierce) {
        if (!p._setRef) p._setRef = new Set();
        else p._setRef.clear();
        p.hitSet = p._setRef;
      } else {
        p.hitSet = null;
      }
      if (wantTrail) {
        if (!p._trailX) { p._trailX = new Float32Array(10); p._trailY = new Float32Array(10); }
        p._hasTrail = true; p._trailHead = 0; p._trailLen = 0;
      } else {
        p._hasTrail = false; p._trailLen = 0;
      }
      return p;
    }

    function removeProj(i) {
      const dead = projectiles[i];
      const last = projectiles.pop();
      if (i < projectiles.length) projectiles[i] = last;
      if (dead && !dead._pooled && _projPool.length < maxProj) {
        dead._pooled = true;
        dead.ownerRef = null;
        dead.target = null;
        if (dead._setRef) dead._setRef.clear();
        _projPool.push(dead);
      }
    }

    function pushArc(x1, y1, x2, y2, col, life) {
      let a = _arcPool.pop();
      if (!a) a = { x1: 0, y1: 0, x2: 0, y2: 0, col: '#ffffff', life: 0, maxLife: 0 };
      a.x1 = x1; a.y1 = y1; a.x2 = x2; a.y2 = y2; a.col = col; a.life = life; a.maxLife = life;
      arcs.push(a);
    }

    function removeArc(i) {
      const dead = arcs[i];
      const last = arcs.pop();
      if (i < arcs.length) arcs[i] = last;
      if (dead && _arcPool.length < 128) _arcPool.push(dead);
    }

    function pushZone(x, y, r, col, life) {
      let z = _zonePool.pop();
      if (!z) z = { x: 0, y: 0, r: 0, col: '#ffffff', life: 0, maxLife: 0 };
      z.x = x; z.y = y; z.r = r; z.col = col; z.life = life; z.maxLife = life;
      zones.push(z);
    }

    function removeZone(i) {
      const dead = zones[i];
      const last = zones.pop();
      if (i < zones.length) zones[i] = last;
      if (dead && _zonePool.length < 128) _zonePool.push(dead);
    }

    function spawnSubmunitions(parent) {
      if (!parent.splitInto || parent.splitCount <= 0) return;
      const subW = get(parent.splitInto);
      const cnt = parent.splitCount;
      for (let k = 0; k < cnt; k++) {
        if (projectiles.length >= maxProj) break;
        const a = (k * TWO_PI) / cnt + (parent.ang || 0);
        const spd = (subW.speed || 420) * 0.78;
        const p = acquireProj(!!subW.pierce, false);
        p.kind = subW.kind; p.mover = subW.mover || 'linear'; p.weaponId = subW.id;
        p.x = parent.x; p.y = parent.y; p.z = 0; p.vz = 0; p.gravity = 620;
        p.vx = Math.cos(a) * spd; p.vy = Math.sin(a) * spd;
        p.ang = a; p.baseAng = a; p.spinAng = a; p.phase = k; p.spd = spd;
        p.accel = subW.accel || 500; p.maxSpd = subW.maxSpd || spd * 2;
        p.r = (subW.radius || 4) * (parent.es || 1); p.dmg = (subW.dmg ? subW.dmg[0] : 1.5);
        p.col = subW.col || parent.col; p.pierce = !!subW.pierce;
        p.splashR = 0; p.splitInto = null; p.splitCount = 0;
        p.drag = subW.drag || 1; p.expand = 0; p.turnRate = subW.turnRate || 6;
        p.waveAmp = subW.waveAmp || 160; p.waveFreq = subW.waveFreq || 14;
        p.bounces = subW.bounces || 2; p.armT = 0; p.glow = subW.glow !== false;
        p.owner = parent.owner; p.team = parent.team; p.ownerRef = parent.ownerRef; p.target = null;
        p.es = parent.es || 1; p.age = 0; p.life = 0.75; p.maxLife = 0.75; p.hitCD = 0; p.detonateNow = false;
        projectiles.push(p);
      }
    }

    function fire(weaponId, level, origin, dirAngle, owner, fOpts = _EMPTY_OPTS) {
      const w = typeof weaponId === 'object' ? weaponId : get(weaponId);
      const lv = clamp((level | 0) || 1, 1, 3);
      const li = lv - 1;
      const es = fOpts.entityScale || 1;
      const sm = fOpts.speedScale || 1;
      const dmgMult = fOpts.dmgMult || 1;
      const col = fOpts.colour || (lv === 3 && w.colMax ? w.colMax : w.col);
      const team = fOpts.team !== undefined ? fOpts.team : 0;
      const rate = (w.rates ? w.rates[li] : 0.16) || 0.16;

      if (w.kind === 'chain') {
        const maxJumps = (w.count && w.count[li]) || (lv * 2);
        const dmg = ((w.dmg && w.dmg[li]) || 2.2) * dmgMult;
        const targets = fOpts.targets || [];
        const cosD = Math.cos(dirAngle), sinD = Math.sin(dirAngle);
        let cx = origin.x + cosD * 16 * es;
        let cy = origin.y + sinD * 16 * es;
        _chainVisited.clear();
        _chainHits.length = 0;
        for (let j = 0; j < maxJumps; j++) {
          const maxR = (j === 0 ? (w.range || 240) : (w.jumpRange || 130)) * es;
          let best = null, bestD2 = maxR * maxR;
          for (let i = 0; i < targets.length; i++) {
            const t = targets[i];
            if (!t || t.dead || _chainVisited.has(t)) continue;
            if (t.owner === owner && fOpts.ignoreOwner !== false) continue;
            const dx = t.x - cx, dy = t.y - cy;
            const d2 = dx * dx + dy * dy;
            if (d2 >= bestD2) continue;
            if (j === 0) {
              const odx = t.x - origin.x, ody = t.y - origin.y;
              const dot = odx * cosD + ody * sinD;
              if (dot <= 0 || dot * dot < 0.04 * (odx * odx + ody * ody)) continue;
            }
            bestD2 = d2; best = t;
          }
          if (!best) {
            if (j === 0) pushArc(cx, cy, cx + cosD * 140 * es, cy + sinD * 140 * es, col, 0.15);
            break;
          }
          _chainVisited.add(best); _chainHits.push(best);
          pushArc(cx, cy, best.x, best.y, col, 0.17);
          cx = best.x; cy = best.y;
        }
        if (fOpts.onHit && _chainHits.length) {
          _chainMeta.owner = owner; _chainMeta.team = team; _chainMeta.col = col;
          for (let i = 0; i < _chainHits.length; i++) fOpts.onHit(_chainHits[i], dmg, _chainMeta);
        }
        _chainVisited.clear();
        _chainHits.length = 0;
        return rate;
      }

      const mover = fOpts.mover || w.mover || (w.kind === 'missile' ? 'homing' : w.kind === 'glaive' ? 'boomerang' : w.kind === 'mine' ? 'mine' : 'linear');
      const count = (w.count && w.count[li]) || 1;
      const spread = (w.spread && w.spread[li]) || 0;
      const lateral = ((w.lateral && w.lateral[li]) || 0) * es;
      const dmg = ((w.dmg && w.dmg[li]) || 1.2) * dmgMult;
      const spd = (w.speed || 460) * sm;
      const radius = (w.radius || 4) * es;
      const life = (w.life || 1.2) * (fOpts.lifeMult || 1);
      const cosDir = Math.cos(dirAngle), sinDir = Math.sin(dirAngle);
      const px = -sinDir, py = cosDir;
      const wantTrail = mover === 'homing' || mover === 'accelerate';

      for (let k = 0; k < count; k++) {
        if (projectiles.length >= maxProj) break;
        const frac = count === 1 ? 0 : (k / (count - 1) - 0.5);
        const jit = w.jitter ? (rng() - 0.5) * w.jitter : 0;
        const a = dirAngle + frac * spread + jit;
        const side = lateral ? frac * lateral * 2 : 0;
        const offFwd = (w.kind === 'mine' ? -20 : 16) * es;

        const p = acquireProj(!!w.pierce, wantTrail);
        p.kind = w.kind; p.mover = mover; p.weaponId = w.id;
        p.x = origin.x + px * side + cosDir * offFwd;
        p.y = origin.y + py * side + sinDir * offFwd;
        p.z = mover === 'arc' ? 4 : 0;
        p.vz = mover === 'arc' ? (w.vz || 260) : 0;
        p.gravity = w.gravity || 620;
        p.vx = Math.cos(a) * spd; p.vy = Math.sin(a) * spd;
        p.ang = a; p.baseAng = a; p.spinAng = a;
        p.phase = (k & 1) === 0 ? 0 : Math.PI;
        p.spd = spd; p.accel = (w.accel || 520) * sm; p.maxSpd = (w.maxSpd || spd * 2.4) * sm;
        p.r = radius; p.dmg = dmg; p.col = col;
        p.pierce = !!w.pierce;
        p.splashR = (w.splashR || 0) * es * (1 + li * 0.18);
        p.splitInto = w.splitInto || null;
        p.splitCount = (w.splitCount || 0) + (w.splitInto ? li * 2 : 0);
        p.drag = w.drag || 1;
        p.expand = (w.expand || 0) * es;
        p.turnRate = w.turnRate || 7.5;
        p.waveAmp = (w.waveAmp || 210) * sm;
        p.waveFreq = w.waveFreq || 15;
        p.bounces = (w.bounces || 3) + li;
        p.armT = w.armTime || 0;
        p.glow = w.glow !== false;
        p.owner = owner; p.team = team; p.es = es;
        p.ownerRef = fOpts.ownerRef || null;
        p.target = fOpts.target || null;
        p.age = 0; p.life = life; p.maxLife = life; p.hitCD = 0; p.detonateNow = false;
        projectiles.push(p);
      }
      return rate;
    }

    function detonateSplash(p, targets, cb) {
      pushZone(p.x, p.y, p.splashR, p.col, 0.30);
      if (cb.onExplode) cb.onExplode(p.x, p.y, p.splashR, p.col, p);
      if (targets) {
        const px = p.x, py = p.y, sr = p.splashR;
        for (let k = targets.length - 1; k >= 0; k--) {
          const kt = targets[k];
          if (!kt || kt.dead) continue;
          const rSum = sr + (kt.r || kt.radius || 14);
          const dx = kt.x - px;
          if (dx > rSum || dx < -rSum) continue;
          const dy = kt.y - py;
          if (dy > rSum || dy < -rSum) continue;
          if (dx * dx + dy * dy <= rSum * rSum) {
            if (cb.canHit && !cb.canHit(p, kt)) continue;
            if (cb.onHit) cb.onHit(kt, p.dmg, p);
          }
        }
      }
      spawnSubmunitions(p);
    }

    let _gP = null, _gPx = 0, _gPy = 0, _gPr = 0, _gIsBoom = false;
    let _gCanHit = null, _gOnHit = null, _gTargets = null, _gGridList = null, _gCb = null;
    let _gRemove = false;

    function _gridVisitor(idx) {
      const t = _gGridList[idx];
      if (!t || t.dead) return true;
      const rSum = (t.r || t.radius || 14) + _gPr;
      const dx = t.x - _gPx;
      if (dx > rSum || dx < -rSum) return true;
      const dy = t.y - _gPy;
      if (dy > rSum || dy < -rSum) return true;
      if (dx * dx + dy * dy > rSum * rSum) return true;
      if (_gCanHit && !_gCanHit(_gP, t)) return true;
      if (!_gIsBoom && _gP.hitSet && _gP.hitSet.has(t)) return true;
      if (_gP.splashR > 0) {
        detonateSplash(_gP, _gTargets, _gCb);
        _gRemove = true;
        return false;
      }
      if (_gOnHit) _gOnHit(t, _gP.dmg, _gP);
      if (_gIsBoom) { _gP.hitCD = 0.14; return true; }
      if (_gP.hitSet) { _gP.hitSet.add(t); return true; }
      if (_gP.splitInto) spawnSubmunitions(_gP);
      _gRemove = true;
      return false;
    }

    function update(dt, bounds, targets, cb = _EMPTY_CB) {
      const minX = bounds.x || 0, minY = bounds.y || 0;
      const maxX = minX + (bounds.width || 640), maxY = minY + (bounds.height || 480);

      for (let i = arcs.length - 1; i >= 0; i--) { arcs[i].life -= dt; if (arcs[i].life <= 0) removeArc(i); }
      for (let i = zones.length - 1; i >= 0; i--) { zones[i].life -= dt; if (zones[i].life <= 0) removeZone(i); }

      // Pre-collect live targets & radii once per frame (avoids P x T dead checks & property lookups)
      _liveTargets.length = 0;
      _liveRadii.length = 0;
      if (targets) {
        for (let j = 0, n = targets.length; j < n; j++) {
          const t = targets[j];
          if (t && !t.dead) {
            _liveTargets.push(t);
            _liveRadii.push(t.r || t.radius || 14);
          }
        }
      }
      const liveCount = _liveTargets.length;
      const canHitFn = cb.canHit || null;
      const onHitFn = cb.onHit || null;
      const useGrid = !!(cb.grid && typeof cb.grid.query === 'function');
      const gridList = useGrid ? (cb.gridTargets || targets) : null;
      const extraTargets = useGrid ? (cb.extraTargets || null) : null;

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.age += dt; p.life -= dt;
        if (p.armT > 0) p.armT -= dt;
        if (p.hitCD > 0) p.hitCD -= dt;
        if (p.expand) p.r += p.expand * dt;

        // Execute stateless composable movement strategy!
        const moverFn = MOVERS[p.mover] || MOVERS.linear;
        const expiredByMover = moverFn(p, dt, bounds, _liveTargets);

        if (p.detonateNow) {
          detonateSplash(p, targets, cb);
          removeProj(i);
          continue;
        }

        let remove = expiredByMover || p.life <= 0 ||
          (p.mover !== 'ricochet' && (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY));

        // Lobbed 'arc' projectiles fly overhead while z > 18 and detonate on landing!
        if (!remove && liveCount > 0 && p.armT <= 0 && p.z < 18) {
          const px = p.x, py = p.y, pr = p.r;
          const isBoom = p.mover === 'boomerang';
          if (!isBoom || p.hitCD <= 0) {
            if (useGrid && gridList) {
              _gP = p; _gPx = px; _gPy = py; _gPr = pr; _gIsBoom = isBoom;
              _gCanHit = canHitFn; _gOnHit = onHitFn; _gTargets = targets; _gGridList = gridList; _gCb = cb;
              _gRemove = false;
              cb.grid.query(p, _gridVisitor);
              if (!_gRemove && extraTargets) {
                _gGridList = extraTargets;
                for (let e = 0, en = extraTargets.length; e < en; e++) {
                  if (_gridVisitor(e) === false) break;
                }
              }
              remove = _gRemove;
            } else {
              for (let j = liveCount - 1; j >= 0; j--) {
                const t = _liveTargets[j];
                if (t.dead) continue;
                const rSum = _liveRadii[j] + pr;
                const dx = t.x - px;
                if (dx > rSum || dx < -rSum) continue;
                const dy = t.y - py;
                if (dy > rSum || dy < -rSum) continue;
                if (dx * dx + dy * dy > rSum * rSum) continue;

                if (canHitFn && !canHitFn(p, t)) continue;
                if (!isBoom && p.hitSet && p.hitSet.has(t)) continue;

                if (p.splashR > 0) {
                  detonateSplash(p, targets, cb);
                  remove = true;
                  break;
                } else {
                  if (onHitFn) onHitFn(t, p.dmg, p);
                  if (isBoom) p.hitCD = 0.14;
                  else if (p.hitSet) p.hitSet.add(t);
                  else {
                    if (p.splitInto) spawnSubmunitions(p);
                    remove = true; break;
                  }
                }
              }
            }
          }
        }

        if (remove) removeProj(i);
      }
    }

    function render(ctx, scale = 1, quality = 1.0) {
      if (zones.length > 0) {
        const prevA = ctx.globalAlpha;
        ctx.lineWidth = 3 * scale;
        for (let i = 0; i < zones.length; i++) {
          const z = zones[i], u = Math.max(0, z.life / z.maxLife);
          ctx.strokeStyle = z.col;
          ctx.globalAlpha = u * 0.85;
          ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (1.15 - u * 0.55), 0, TWO_PI); ctx.stroke();
        }
        ctx.globalAlpha = prevA;
      }

      for (let i = 0; i < projectiles.length; i++) {
        const p = projectiles[i];
        // Lobbed 'arc' ground shadow + elevated draw Y
        const drawY = p.z > 0 ? p.y - p.z * 0.55 : p.y;
        const arcSc = p.z > 0 ? (1 + p.z / 110) : 1;
        if (p.z > 0) {
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.9, p.r * 0.55, 0, 0, TWO_PI); ctx.fill();
        }

        if (p.kind === 'flame') {
          const u = Math.max(0, p.life / p.maxLife);
          const fCol = p.col === '#55e8ff' ? (u > 0.5 ? '#ffffff' : '#55e8ff') : (u > 0.65 ? '#fef08a' : u > 0.35 ? '#ff7722' : '#dc2626');
          if (quality >= 0.7) drawGlow(ctx, p.x, drawY, p.r * 1.7, fCol, u * 0.65);
          ctx.fillStyle = fCol; ctx.globalAlpha = Math.min(1, u * 1.4);
          ctx.beginPath(); ctx.arc(p.x, drawY, p.r * 0.72, 0, TWO_PI); ctx.fill();
          ctx.globalAlpha = 1;
        } else if (p.kind === 'lance') {
          const a = Math.atan2(p.vy, p.vx), len = 20 * scale;
          ctx.save(); ctx.translate(p.x, drawY); ctx.rotate(a);
          if (quality >= 0.7) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = p.col; ctx.globalAlpha = 0.45; ctx.lineWidth = p.r * 2.4;
            ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len * 0.5, 0); ctx.stroke();
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          }
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2 * scale, p.r * 0.75);
          ctx.beginPath(); ctx.moveTo(-len * 0.8, 0); ctx.lineTo(len * 0.5, 0); ctx.stroke();
          ctx.restore();
        } else if (p.kind === 'missile') {
          if (p._hasTrail && p._trailLen > 1) {
            ctx.strokeStyle = p.col; ctx.globalAlpha = 0.65; ctx.lineWidth = 2.4 * scale;
            ctx.beginPath();
            const start = p._trailLen < 10 ? 0 : p._trailHead;
            for (let k = 0; k < p._trailLen; k++) {
              const ti = (start + k) % 10;
              if (k === 0) ctx.moveTo(p._trailX[ti], p._trailY[ti]);
              else ctx.lineTo(p._trailX[ti], p._trailY[ti]);
            }
            ctx.stroke(); ctx.globalAlpha = 1;
          }
          if (p.target && !p.target.dead) {
            ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 1.5 * scale;
            ctx.beginPath(); ctx.arc(p.target.x, p.target.y, (p.target.r || 16) + 7 * scale, 0, TWO_PI); ctx.stroke();
          }
          ctx.save(); ctx.translate(p.x, drawY); ctx.rotate(p.ang); ctx.scale(scale, scale);
          ctx.fillStyle = p.col; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -4.5); ctx.lineTo(-6, 4.5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -1.5, 6, 3);
          ctx.restore();
        } else if (p.kind === 'glaive') {
          if (quality >= 0.7) drawGlow(ctx, p.x, drawY, p.r * 1.6, p.col, 0.55);
          ctx.save(); ctx.translate(p.x, drawY); ctx.rotate(p.spinAng);
          ctx.strokeStyle = p.col; ctx.lineWidth = 2.4 * scale;
          ctx.beginPath();
          for (let b = 0; b < 3; b++) {
            const ba = (b * TWO_PI) / 3;
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(Math.cos(ba + 0.5) * p.r * 0.85, Math.sin(ba + 0.5) * p.r * 0.85, Math.cos(ba) * p.r * 1.25, Math.sin(ba) * p.r * 1.25);
          }
          ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, p.r * 0.3, 0, TWO_PI); ctx.fill();
          ctx.restore();
        } else if (p.kind === 'mine') {
          const blink = Math.floor(p.age * 10) % 2 === 0;
          ctx.fillStyle = '#1e293b'; ctx.strokeStyle = blink ? '#ff2a55' : p.col; ctx.lineWidth = 2 * scale;
          ctx.beginPath(); ctx.arc(p.x, drawY, p.r * 0.85, 0, TWO_PI); ctx.fill(); ctx.stroke();
          ctx.fillStyle = blink ? '#ffffff' : '#ff2a55'; ctx.beginPath(); ctx.arc(p.x, drawY, p.r * 0.34, 0, TWO_PI); ctx.fill();
        } else if (p.kind === 'orb') {
          if (quality >= 0.7) drawGlow(ctx, p.x, drawY, p.r * 2.2 * arcSc, p.col, 0.78);
          ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, drawY, p.r * arcSc, 0, TWO_PI); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, drawY, p.r * 0.48 * arcSc, 0, TWO_PI); ctx.fill();
        } else {
          if (p.glow && quality >= 0.7) drawGlow(ctx, p.x, drawY, p.r * 2.1, p.col, 0.55);
          ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, drawY, p.r, 0, TWO_PI); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, drawY, p.r * 0.5, 0, TWO_PI); ctx.fill();
        }
      }

      if (arcs.length > 0) {
        const prevA = ctx.globalAlpha, prevC = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < arcs.length; i++) {
          const a = arcs[i], u = Math.max(0, a.life / a.maxLife);
          const mx = (a.x1 + a.x2) * 0.5 + (rng() - 0.5) * 18 * scale;
          const my = (a.y1 + a.y2) * 0.5 + (rng() - 0.5) * 18 * scale;
          ctx.strokeStyle = a.col; ctx.globalAlpha = u * 0.55; ctx.lineWidth = 6 * scale;
          ctx.beginPath(); ctx.moveTo(a.x1, a.y1); ctx.lineTo(mx, my); ctx.lineTo(a.x2, a.y2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = u; ctx.lineWidth = 2.2 * scale;
          ctx.stroke();
        }
        ctx.globalCompositeOperation = prevC;
        ctx.globalAlpha = prevA;
      }
    }

    return {
      projectiles,
      arcs,
      zones,
      fire,
      update,
      render,
      clear() {
        while (projectiles.length) removeProj(projectiles.length - 1);
        while (arcs.length) removeArc(arcs.length - 1);
        while (zones.length) removeZone(zones.length - 1);
      }
    };
  }

  NS.Weapons = Object.freeze({
    PRESETS,
    MOVERS,
    registerMover,
    define,
    get,
    synthesize,
    renderBarrel,
    createArsenal,
    clearCaches: () => {
      for (const cv of _glowCache.values()) { if (cv) { cv.width = 0; cv.height = 0; } }
      _glowCache.clear();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

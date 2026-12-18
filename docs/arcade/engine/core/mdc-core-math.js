/**
 * MDC Core — High-Performance Math, Trig LUT, PRNG, Noise, Torus & Geometry
 * Zero cross-dependencies (C_e = 0). Uses structural Point/Dimensions/Circle/Rect/Segment contracts.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  const TWO_PI = Math.PI * 2;
  const TRIG_SIZE = 4096;
  const TRIG_MASK = TRIG_SIZE - 1;
  const COS_OFF = TRIG_SIZE >> 2;
  const RAD_TO_IDX = TRIG_SIZE / TWO_PI;
  const STEP = TWO_PI / TRIG_SIZE;

  const SIN_LUT = new Float32Array(TRIG_SIZE);
  for (let i = 0; i < TRIG_SIZE; i += 4) {
    SIN_LUT[i]     = Math.sin(i * STEP);
    SIN_LUT[i + 1] = Math.sin((i + 1) * STEP);
    SIN_LUT[i + 2] = Math.sin((i + 2) * STEP);
    SIN_LUT[i + 3] = Math.sin((i + 3) * STEP);
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function wrapAngle(a) {
    const r = (a + Math.PI) % TWO_PI;
    return r < 0 ? r + Math.PI : r - Math.PI;
  }

  function wrapDelta(d, span) {
    const half = span * 0.5;
    return d > half ? d - span : d < -half ? d + span : d;
  }

  function hash2D(ix, iy, seed) {
    let n = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul((seed | 0) || 1337, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2D(ix, iy, seed), b = hash2D(ix + 1, iy, seed);
    const c = hash2D(ix, iy + 1, seed), d = hash2D(ix + 1, iy + 1, seed);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  NS.Math = Object.freeze({
    TWO_PI,
    SIN_LUT,
    clamp,
    lerp: (a, b, t) => a + (b - a) * t,
    // Coerce float product to 32-bit int before bitmask for deterministic V8 Smi path
    fastSin: (rad) => SIN_LUT[((rad * RAD_TO_IDX) | 0) & TRIG_MASK],
    fastCos: (rad) => SIN_LUT[(((rad * RAD_TO_IDX) | 0) + COS_OFF) & TRIG_MASK],
    wrapAngle,
    angleDiff: (a, b) => wrapAngle(b - a),
    lerpAngle: (a, b, t) => a + wrapAngle(b - a) * clamp(t, 0, 1),
    wrapVal: (v, span) => ((v % span) + span) % span,
    wrapDelta,
    hash2D,
    valueNoise2D,
    fbm2D: (x, y, seed) =>
      valueNoise2D(x, y, seed) * 0.58 +
      valueNoise2D(x * 2.13, y * 2.13, seed) * 0.28 +
      valueNoise2D(x * 4.27, y * 4.27, seed) * 0.14,

    mulberry32(seed) {
      let s = (seed >>> 0) || 0x1987ACED;
      return function nextRand() {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    swapPop(arr, idx) {
      const last = arr.pop();
      if (idx < arr.length) arr[idx] = last;
      return last;
    },

    distSq(ptA, ptB) {
      const dx = ptB.x - ptA.x, dy = ptB.y - ptA.y;
      return dx * dx + dy * dy;
    },

    wrapPoint(pt, bounds) {
      const w = bounds.width, h = bounds.height;
      pt.x = ((pt.x % w) + w) % w;
      pt.y = ((pt.y % h) + h) % h;
      return pt;
    },

    // Unified area boundary enforcement: 'wrap' | 'contain' | 'bounce'
    // Returns bitmask: 0=inside, 1=X crossed/clamped, 2=Y crossed/clamped, 3=both
    applyBounds(pt, vel, bounds, mode = 'wrap', radius = 0, restitution = 0.8) {
      const w = bounds.width, h = bounds.height;
      let hit = 0;

      if (mode === 'wrap') {
        if (pt.x < 0)       { pt.x = ((pt.x % w) + w) % w; hit |= 1; }
        else if (pt.x >= w) { pt.x = pt.x % w;             hit |= 1; }
        if (pt.y < 0)       { pt.y = ((pt.y % h) + h) % h; hit |= 2; }
        else if (pt.y >= h) { pt.y = pt.y % h;             hit |= 2; }
        return hit;
      }

      const r = radius > 0 ? radius : 0;
      const minX = r, maxX = w - r > minX ? w - r : minX;
      const minY = r, maxY = h - r > minY ? h - r : minY;
      const isBounce = mode === 'bounce';

      if (pt.x < minX) {
        pt.x = minX; hit |= 1;
        if (vel && vel.x < 0) vel.x = isBounce ? -vel.x * restitution : 0;
      } else if (pt.x > maxX) {
        pt.x = maxX; hit |= 1;
        if (vel && vel.x > 0) vel.x = isBounce ? -vel.x * restitution : 0;
      }

      if (pt.y < minY) {
        pt.y = minY; hit |= 2;
        if (vel && vel.y < 0) vel.y = isBounce ? -vel.y * restitution : 0;
      } else if (pt.y > maxY) {
        pt.y = maxY; hit |= 2;
        if (vel && vel.y > 0) vel.y = isBounce ? -vel.y * restitution : 0;
      }
      return hit;
    },

    torusDelta(ptA, ptB, bounds, outVec) {
      outVec.x = wrapDelta(ptB.x - ptA.x, bounds.width);
      outVec.y = wrapDelta(ptB.y - ptA.y, bounds.height);
      return outVec;
    },

    torusDistSq(ptA, ptB, bounds) {
      const dx = wrapDelta(ptB.x - ptA.x, bounds.width);
      const dy = wrapDelta(ptB.y - ptA.y, bounds.height);
      return dx * dx + dy * dy;
    },

    torusAngle(ptA, ptB, bounds) {
      return Math.atan2(
        wrapDelta(ptB.y - ptA.y, bounds.height),
        wrapDelta(ptB.x - ptA.x, bounds.width)
      );
    },

    intersectsCircle(circleA, circleB) {
      const dx = circleB.x - circleA.x, dy = circleB.y - circleA.y;
      const rSum = circleA.radius + circleB.radius;
      return dx * dx + dy * dy <= rSum * rSum;
    },

    closestPointOnSegment(pt, seg, outPt) {
      const vx = seg.b.x - seg.a.x, vy = seg.b.y - seg.a.y;
      const lenSq = vx * vx + vy * vy;
      const t = lenSq > 1e-5
        ? clamp(((pt.x - seg.a.x) * vx + (pt.y - seg.a.y) * vy) / lenSq, 0, 1)
        : 0;
      outPt.x = seg.a.x + vx * t;
      outPt.y = seg.a.y + vy * t;
      return t;
    },

    resolveCircleRect(circle, rect) {
      const cx = clamp(circle.x, rect.x, rect.x + rect.width);
      const cy = clamp(circle.y, rect.y, rect.y + rect.height);
      const dx = circle.x - cx, dy = circle.y - cy;
      const dSq = dx * dx + dy * dy;
      const r = circle.radius;
      if (dSq >= r * r || dSq <= 1e-5) return false;
      const d = Math.sqrt(dSq), push = r - d;
      circle.x += (dx / d) * push;
      circle.y += (dy / d) * push;
      return true;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);

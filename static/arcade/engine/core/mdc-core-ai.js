/**
 * MDC Core — Zero-Allocation Autonomous AI (Steering, Predictive Intercept, FSM & Utility Brain) (v1.6.0)
 * Zero cross-dependencies (C_e = 0). Uses structural Point/Vec2 ({ x, y }) & Dimensions ({ width, height }).
 *
 * Subsystems exposed on window.MDCCore.AI:
 *   - AI.DIFFICULTIES         Canonical 'rookie' | 'veteran' | 'apex' tuning profiles
 *   - AI.Steering             Zero-alloc Reynolds behaviors: seek, flee, arrive, pursue, evade,
 *                             orbit, wander, avoidBounds, accumulateSeparation, leadIntercept,
 *                             blendForce, integrateVelocity
 *   - AI.createFSM(opts)      Deterministic Finite State Machine with transition hysteresis
 *   - AI.createUtilityBrain() Allocation-free scored Utility AI selector with bias/hysteresis
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  const DIFFICULTIES = Object.freeze({
    rookie:  Object.freeze({ id: 'rookie',  label: 'ROOKIE',  speedScale: 0.78, reactionSec: 0.32, leadAccuracy: 0.35, dodgeRadius: 95,  fireInterval: 0.72, jitterRad: 0.24 }),
    veteran: Object.freeze({ id: 'veteran', label: 'VETERAN', speedScale: 0.96, reactionSec: 0.16, leadAccuracy: 0.78, dodgeRadius: 145, fireInterval: 0.42, jitterRad: 0.09 }),
    apex:    Object.freeze({ id: 'apex',    label: 'APEX',    speedScale: 1.12, reactionSec: 0.06, leadAccuracy: 0.98, dodgeRadius: 195, fireInterval: 0.26, jitterRad: 0.02 })
  });

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* --------------------------------------------------------------------------
     1. ZERO-ALLOCATION REYNOLDS STEERING & PREDICTIVE INTERCEPT
     -------------------------------------------------------------------------- */
  const Steering = Object.freeze({
    seek(pos, vel, targetPos, maxSpeed, outForce) {
      const dx = targetPos.x - pos.x;
      const dy = targetPos.y - pos.y;
      const d = Math.hypot(dx, dy);
      if (d < 1e-4) { outForce.x = 0; outForce.y = 0; return outForce; }
      const inv = maxSpeed / d;
      outForce.x = dx * inv - vel.x;
      outForce.y = dy * inv - vel.y;
      return outForce;
    },

    flee(pos, vel, threatPos, maxSpeed, panicRadius, outForce) {
      const dx = pos.x - threatPos.x;
      const dy = pos.y - threatPos.y;
      const dSq = dx * dx + dy * dy;
      if (panicRadius > 0 && dSq > panicRadius * panicRadius) {
        outForce.x = 0; outForce.y = 0;
        return outForce;
      }
      const d = Math.sqrt(dSq) || 1e-4;
      const inv = maxSpeed / d;
      outForce.x = dx * inv - vel.x;
      outForce.y = dy * inv - vel.y;
      return outForce;
    },

    arrive(pos, vel, targetPos, maxSpeed, slowRadius, outForce) {
      const dx = targetPos.x - pos.x;
      const dy = targetPos.y - pos.y;
      const d = Math.hypot(dx, dy);
      if (d < 1e-4) { outForce.x = -vel.x; outForce.y = -vel.y; return outForce; }
      const desiredSpeed = d < slowRadius ? maxSpeed * (d / slowRadius) : maxSpeed;
      const inv = desiredSpeed / d;
      outForce.x = dx * inv - vel.x;
      outForce.y = dy * inv - vel.y;
      return outForce;
    },

    // Predictive pursuit: intercepts moving target along its velocity vector
    pursue(pos, vel, targetPos, targetVel, maxSpeed, maxLeadSec, outForce, outInterceptPt = null) {
      const dx = targetPos.x - pos.x;
      const dy = targetPos.y - pos.y;
      const dist = Math.hypot(dx, dy);
      const speed = Math.max(40, maxSpeed);
      let lead = dist / speed;
      if (lead > maxLeadSec) lead = maxLeadSec;

      const px = targetPos.x + targetVel.x * lead;
      const py = targetPos.y + targetVel.y * lead;
      if (outInterceptPt) { outInterceptPt.x = px; outInterceptPt.y = py; }

      const ix = px - pos.x, iy = py - pos.y;
      const id = Math.hypot(ix, iy) || 1e-4;
      const inv = maxSpeed / id;
      outForce.x = ix * inv - vel.x;
      outForce.y = iy * inv - vel.y;
      return outForce;
    },

    evade(pos, vel, threatPos, threatVel, maxSpeed, panicRadius, outForce) {
      const dx = threatPos.x - pos.x;
      const dy = threatPos.y - pos.y;
      const distSq = dx * dx + dy * dy;
      if (panicRadius > 0 && distSq > panicRadius * panicRadius) {
        outForce.x = 0; outForce.y = 0;
        return outForce;
      }
      const dist = Math.sqrt(distSq);
      const lead = Math.min(0.65, dist / Math.max(60, maxSpeed));
      const fx = pos.x - (threatPos.x + threatVel.x * lead);
      const fy = pos.y - (threatPos.y + threatVel.y * lead);
      const fd = Math.hypot(fx, fy) || 1e-4;
      const inv = maxSpeed / fd;
      outForce.x = fx * inv - vel.x;
      outForce.y = fy * inv - vel.y;
      return outForce;
    },

    // Orbital strafe around a center/enemy at preferred combat radius
    orbit(pos, vel, centerPos, radius, tangentSign, maxSpeed, outForce) {
      const rx = pos.x - centerPos.x;
      const ry = pos.y - centerPos.y;
      const d = Math.hypot(rx, ry) || 1e-4;
      const nx = rx / d, ny = ry / d;
      // Tangent vector + spring pull toward desired ring radius
      const tx = -ny * tangentSign;
      const ty =  nx * tangentSign;
      const radialErr = clamp((radius - d) / Math.max(24, radius), -1, 1);
      const dx = tx + nx * radialErr * 0.85;
      const dy = ty + ny * radialErr * 0.85;
      const dl = Math.hypot(dx, dy) || 1e-4;
      const inv = maxSpeed / dl;
      outForce.x = dx * inv - vel.x;
      outForce.y = dy * inv - vel.y;
      return outForce;
    },

    // Smooth Reynolds wander (mutates wanderState.angle in place, zero allocs)
    wander(pos, vel, wanderState, maxSpeed, outForce, rng = Math.random) {
      const jitter = wanderState.jitter !== undefined ? wanderState.jitter : 0.45;
      wanderState.angle += (rng() * 2 - 1) * jitter;
      const speed = Math.hypot(vel.x, vel.y);
      const hx = speed > 1 ? vel.x / speed : Math.cos(wanderState.angle);
      const hy = speed > 1 ? vel.y / speed : Math.sin(wanderState.angle);
      const dist = wanderState.distance || 64;
      const rad = wanderState.radius || 32;
      const tx = hx * dist + Math.cos(wanderState.angle) * rad;
      const ty = hy * dist + Math.sin(wanderState.angle) * rad;
      const tl = Math.hypot(tx, ty) || 1e-4;
      const inv = maxSpeed / tl;
      outForce.x = tx * inv - vel.x;
      outForce.y = ty * inv - vel.y;
      return outForce;
    },

    // Softly steer away from rectangular arena boundaries
    avoidBounds(pos, bounds, margin, maxSpeed, outForce) {
      let fx = 0, fy = 0;
      const m = margin > 1 ? margin : 1;
      if (pos.x < m) fx = (m - pos.x) / m;
      else if (pos.x > bounds.width - m) fx = -(pos.x - (bounds.width - m)) / m;
      if (pos.y < m) fy = (m - pos.y) / m;
      else if (pos.y > bounds.height - m) fy = -(pos.y - (bounds.height - m)) / m;
      outForce.x = fx * maxSpeed * 1.8;
      outForce.y = fy * maxSpeed * 1.8;
      return outForce;
    },

    // Composable with CSRGrid.query(): call per neighbor to accumulate inverse-distance repulsion
    accumulateSeparation(myPos, otherPos, sepRadiusSq, outAccum) {
      const dx = myPos.x - otherPos.x;
      const dy = myPos.y - otherPos.y;
      const dSq = dx * dx + dy * dy;
      if (dSq > 1e-4 && dSq < sepRadiusSq) {
        const inv = 1 / Math.sqrt(dSq);
        const weight = 1 - Math.sqrt(dSq / sepRadiusSq);
        outAccum.x += dx * inv * weight;
        outAccum.y += dy * inv * weight;
        return true;
      }
      return false;
    },

    // Analytic quadratic predictive lead-aim intercept solver (zero allocations)
    leadIntercept(shooterPos, projSpeed, targetPos, targetVel, outPoint, accuracy = 1.0) {
      const rx = targetPos.x - shooterPos.x;
      const ry = targetPos.y - shooterPos.y;
      const vx = targetVel.x;
      const vy = targetVel.y;
      const s2 = projSpeed * projSpeed;
      const a = vx * vx + vy * vy - s2;
      const b = 2 * (rx * vx + ry * vy);
      const c = rx * rx + ry * ry;

      let t = 0;
      if (Math.abs(a) < 1e-4) {
        t = Math.abs(b) > 1e-4 ? -c / b : 0;
      } else {
        const disc = b * b - 4 * a * c;
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          const t1 = (-b - sq) / (2 * a);
          const t2 = (-b + sq) / (2 * a);
          if (t1 > 0 && t2 > 0) t = t1 < t2 ? t1 : t2;
          else if (t1 > 0) t = t1;
          else if (t2 > 0) t = t2;
        }
      }
      if (t <= 0 || t > 2.2) {
        t = Math.min(1.5, Math.sqrt(c) / Math.max(40, projSpeed));
      }
      const scaledT = t * clamp(accuracy, 0, 1);
      outPoint.x = targetPos.x + vx * scaledT;
      outPoint.y = targetPos.y + vy * scaledT;
      return scaledT;
    },

    // Weighted force accumulator & velocity integrator
    blendForce(accumForce, addForce, weight) {
      accumForce.x += addForce.x * weight;
      accumForce.y += addForce.y * weight;
      return accumForce;
    },

    integrateVelocity(vel, force, maxForce, maxSpeed, dt) {
      const fLen = Math.hypot(force.x, force.y);
      let fx = force.x, fy = force.y;
      if (fLen > maxForce && fLen > 1e-5) {
        const s = maxForce / fLen;
        fx *= s; fy *= s;
      }
      vel.x += fx * dt;
      vel.y += fy * dt;
      const vLen = Math.hypot(vel.x, vel.y);
      if (vLen > maxSpeed && vLen > 1e-5) {
        const s = maxSpeed / vLen;
        vel.x *= s; vel.y *= s;
      }
      return vel;
    }
  });

  /* --------------------------------------------------------------------------
     2. FINITE STATE MACHINE WITH HYSTERESIS (ZERO PER-TICK ALLOCATIONS)
     -------------------------------------------------------------------------- */
  function createFSM(opts = {}) {
    const states = opts.states || {};
    const minHold = opts.minStateTime || 0;
    let current = opts.initial || Object.keys(states)[0] || 'IDLE';
    let previous = current;
    let age = 0;

    const fsm = {
      get current() { return current; },
      get previous() { return previous; },
      get age() { return age; },

      transition(nextName, ctx = null, force = false) {
        if (!nextName || nextName === current || !states[nextName]) return false;
        if (!force && age < minHold) return false;
        const curDef = states[current];
        if (curDef && typeof curDef.exit === 'function') curDef.exit(ctx, nextName);
        previous = current;
        current = nextName;
        age = 0;
        const nextDef = states[current];
        if (nextDef && typeof nextDef.enter === 'function') nextDef.enter(ctx, previous);
        return true;
      },

      update(dt, ctx = null) {
        age += dt;
        const def = states[current];
        if (def && typeof def.update === 'function') {
          const requested = def.update(dt, ctx, fsm);
          if (typeof requested === 'string' && requested !== current) {
            fsm.transition(requested, ctx);
          }
        }
        return current;
      },

      reset(initialName = opts.initial) {
        previous = current;
        current = initialName && states[initialName] ? initialName : current;
        age = 0;
      }
    };

    return fsm;
  }

  /* --------------------------------------------------------------------------
     3. UTILITY AI SELECTOR (ALLOCATION-FREE SCORING + HYSTERESIS)
     -------------------------------------------------------------------------- */
  function createUtilityBrain(actions = []) {
    const list = actions.slice();
    let currentId = list.length > 0 ? list[0].id : null;
    let bestScore = 0;

    return {
      get current() { return currentId; },
      get lastScore() { return bestScore; },

      select(ctx) {
        let winId = currentId;
        let winScore = -Infinity;
        for (let i = 0; i < list.length; i++) {
          const act = list[i];
          let sc = act.score(ctx);
          if (act.id === currentId && act.hysteresis) sc += act.hysteresis;
          if (sc > winScore) {
            winScore = sc;
            winId = act.id;
          }
        }
        currentId = winId;
        bestScore = winScore;
        return currentId;
      }
    };
  }

  NS.AI = Object.freeze({
    DIFFICULTIES,
    Steering,
    createFSM,
    createUtilityBrain
  });
})(typeof window !== 'undefined' ? window : globalThis);

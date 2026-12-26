/*!
 * mdc-core-collision.js v2.3.4 — Unified 2D & 3D Zero-Allocation Collision Engine for MDC Core.
 * Zero cross-dependencies (C_e = 0). Attaches cleanly to window.MDCCore.Collision.
 *
 * Includes:
 *   - Collision.D2 : Circle-Circle, Circle-AABB, AABB-AABB, Segment-Circle, Segment-AABB (swept ray),
 *                    plus MTV push-out resolution writing into pre-allocated Contact2D scratch objects.
 *   - Collision.D3 : Sphere-Sphere, Sphere-AABB, AABB-AABB, Cylinder-AABB (ideal for 3D vehicles & towers),
 *                    Segment-AABB (3D laser/projectile occlusion), Heightfield ground checks, and MTV push-out.
 *   - Collision.createWorld2D(cap) : Managed 2D solid/trigger collider world with bitmask layer filtering.
 *   - Collision.createWorld3D(cap) : Managed 3D solid/tall-obstacle/hazard AABB world with fast XZ broadphase,
 *                                    altitude-aware cylinder/AABB push-out & 3D raycast queries.
 */
(function (global) {
  'use strict';
  const NS = (global.MDCCore = global.MDCCore || {});

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function createContact2D() {
    return { hit: false, nx: 0, ny: 0, depth: 0, t: 1, tag: 0, id: -1, userData: null };
  }

  function createContact3D() {
    return { hit: false, nx: 0, ny: 0, nz: 0, depth: 0, t: 1, tag: 0, id: -1, userData: null };
  }

  // ---------------------------------------------------------------------------
  // 2D COLLISION PRIMITIVES (Zero-Allocation)
  // ---------------------------------------------------------------------------
  const D2 = {
    createContact: createContact2D,

    aabbOverlap(ax0, ay0, ax1, ay1, bx0, by0, bx1, by1) {
      return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0;
    },

    aabbResolve(ax0, ay0, ax1, ay1, bx0, by0, bx1, by1, out) {
      const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
      if (ox <= 0) { if (out) out.hit = false; return false; }
      const oy = Math.min(ay1, by1) - Math.max(ay0, by0);
      if (oy <= 0) { if (out) out.hit = false; return false; }
      if (out) {
        out.hit = true;
        if (ox < oy) {
          out.depth = ox;
          out.nx = (ax0 + ax1) < (bx0 + bx1) ? -1 : 1;
          out.ny = 0;
        } else {
          out.depth = oy;
          out.nx = 0;
          out.ny = (ay0 + ay1) < (by0 + by1) ? -1 : 1;
        }
      }
      return true;
    },

    circleCircle(ax, ay, ar, bx, by, br, out) {
      const dx = ax - bx, dy = ay - by, rSum = ar + br;
      const dSq = dx * dx + dy * dy;
      if (dSq >= rSum * rSum) { if (out) out.hit = false; return false; }
      if (out) {
        const d = Math.sqrt(dSq);
        out.hit = true;
        out.depth = rSum - d;
        if (d > 1e-6) { out.nx = dx / d; out.ny = dy / d; }
        else { out.nx = 0; out.ny = 1; }
      }
      return true;
    },

    circleAABB(cx, cy, r, minX, minY, maxX, maxY, out) {
      const qx = clamp(cx, minX, maxX);
      const qy = clamp(cy, minY, maxY);
      const dx = cx - qx, dy = cy - qy;
      const dSq = dx * dx + dy * dy;
      if (dSq >= r * r) { if (out) out.hit = false; return false; }
      if (out) {
        out.hit = true;
        if (dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          out.depth = r - d;
          out.nx = dx / d;
          out.ny = dy / d;
        } else {
          // Center inside AABB: push out along nearest face
          const dL = cx - minX, dR = maxX - cx, dT = cy - minY, dB = maxY - cy;
          const m = Math.min(dL, dR, dT, dB);
          out.depth = m + r;
          if (m === dL) { out.nx = -1; out.ny = 0; }
          else if (m === dR) { out.nx = 1; out.ny = 0; }
          else if (m === dT) { out.nx = 0; out.ny = -1; }
          else { out.nx = 0; out.ny = 1; }
        }
      }
      return true;
    },

    segmentCircle(x1, y1, x2, y2, cx, cy, r, out) {
      const vx = x2 - x1, vy = y2 - y1;
      const lenSq = vx * vx + vy * vy;
      const t = lenSq > 1e-8 ? clamp(((cx - x1) * vx + (cy - y1) * vy) / lenSq, 0, 1) : 0;
      const px = x1 + vx * t, py = y1 + vy * t;
      const dx = px - cx, dy = py - cy;
      const dSq = dx * dx + dy * dy;
      if (dSq > r * r) { if (out) out.hit = false; return false; }
      if (out) {
        const d = Math.sqrt(dSq);
        out.hit = true; out.t = t; out.depth = r - d;
        out.nx = d > 1e-6 ? dx / d : 0;
        out.ny = d > 1e-6 ? dy / d : -1;
      }
      return true;
    },

    segmentAABB(x1, y1, x2, y2, minX, minY, maxX, maxY, out) {
      const dx = x2 - x1, dy = y2 - y1;
      let tMin = 0, tMax = 1, nx = 0, ny = 0;
      if (Math.abs(dx) < 1e-8) {
        if (x1 < minX || x1 > maxX) { if (out) out.hit = false; return false; }
      } else {
        const inv = 1 / dx;
        let t1 = (minX - x1) * inv, t2 = (maxX - x1) * inv, s = -1;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
        if (t1 > tMin) { tMin = t1; nx = s; ny = 0; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) { if (out) out.hit = false; return false; }
      }
      if (Math.abs(dy) < 1e-8) {
        if (y1 < minY || y1 > maxY) { if (out) out.hit = false; return false; }
      } else {
        const inv = 1 / dy;
        let t1 = (minY - y1) * inv, t2 = (maxY - y1) * inv, s = -1;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
        if (t1 > tMin) { tMin = t1; nx = 0; ny = s; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) { if (out) out.hit = false; return false; }
      }
      if (out) { out.hit = true; out.t = tMin; out.nx = nx; out.ny = ny; out.depth = 0; }
      return true;
    }
  };

  // ---------------------------------------------------------------------------
  // 3D COLLISION PRIMITIVES (Zero-Allocation)
  // ---------------------------------------------------------------------------
  const D3 = {
    createContact: createContact3D,

    aabbOverlap(ax0, ay0, az0, ax1, ay1, az1, bx0, by0, bz0, bx1, by1, bz1) {
      return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0 && az0 < bz1 && az1 > bz0;
    },

    aabbResolve(ax0, ay0, az0, ax1, ay1, az1, bx0, by0, bz0, bx1, by1, bz1, out) {
      const ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
      if (ox <= 0) { if (out) out.hit = false; return false; }
      const oy = Math.min(ay1, by1) - Math.max(ay0, by0);
      if (oy <= 0) { if (out) out.hit = false; return false; }
      const oz = Math.min(az1, bz1) - Math.max(az0, bz0);
      if (oz <= 0) { if (out) out.hit = false; return false; }
      if (out) {
        out.hit = true;
        if (ox <= oy && ox <= oz) {
          out.depth = ox; out.nx = (ax0 + ax1) < (bx0 + bx1) ? -1 : 1; out.ny = 0; out.nz = 0;
        } else if (oz <= ox && oz <= oy) {
          out.depth = oz; out.nx = 0; out.ny = 0; out.nz = (az0 + az1) < (bz0 + bz1) ? -1 : 1;
        } else {
          out.depth = oy; out.nx = 0; out.ny = (ay0 + ay1) < (by0 + by1) ? -1 : 1; out.nz = 0;
        }
      }
      return true;
    },

    sphereSphere(ax, ay, az, ar, bx, by, bz, br, out) {
      const dx = ax - bx, dy = ay - by, dz = az - bz, rSum = ar + br;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq >= rSum * rSum) { if (out) out.hit = false; return false; }
      if (out) {
        const d = Math.sqrt(dSq);
        out.hit = true; out.depth = rSum - d;
        if (d > 1e-6) { out.nx = dx / d; out.ny = dy / d; out.nz = dz / d; }
        else { out.nx = 0; out.ny = 1; out.nz = 0; }
      }
      return true;
    },

    sphereAABB(cx, cy, cz, r, minX, minY, minZ, maxX, maxY, maxZ, out) {
      const qx = clamp(cx, minX, maxX);
      const qy = clamp(cy, minY, maxY);
      const qz = clamp(cz, minZ, maxZ);
      const dx = cx - qx, dy = cy - qy, dz = cz - qz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq >= r * r) { if (out) out.hit = false; return false; }
      if (out) {
        out.hit = true;
        if (dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          out.depth = r - d;
          out.nx = dx / d; out.ny = dy / d; out.nz = dz / d;
        } else {
          const dL = cx - minX, dR = maxX - cx, dB = cy - minY, dT = maxY - cy, dN = cz - minZ, dF = maxZ - cz;
          const m = Math.min(dL, dR, dB, dT, dN, dF);
          out.depth = m + r;
          out.nx = out.ny = out.nz = 0;
          if (m === dL) out.nx = -1;
          else if (m === dR) out.nx = 1;
          else if (m === dN) out.nz = -1;
          else if (m === dF) out.nz = 1;
          else if (m === dB) out.ny = -1;
          else out.ny = 1;
        }
      }
      return true;
    },

    // Vertical Cylinder (x, yBottom..yTop, z, radius) vs 3D AABB — ideal for Helicopters, Jeeps & Tanks!
    cylinderAABB(cx, yMin, yMax, cz, r, minX, minY, minZ, maxX, maxY, maxZ, out) {
      if (yMax <= minY || yMin >= maxY) { if (out) out.hit = false; return false; }
      const qx = clamp(cx, minX, maxX);
      const qz = clamp(cz, minZ, maxZ);
      const dx = cx - qx, dz = cz - qz;
      const dSq = dx * dx + dz * dz;
      if (dSq >= r * r) { if (out) out.hit = false; return false; }
      if (out) {
        out.hit = true;
        out.ny = 0;
        if (dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          out.depth = r - d;
          out.nx = dx / d;
          out.nz = dz / d;
        } else {
          const dL = cx - minX, dR = maxX - cx, dN = cz - minZ, dF = maxZ - cz;
          const m = Math.min(dL, dR, dN, dF);
          out.depth = m + r;
          out.nx = out.nz = 0;
          if (m === dL) out.nx = -1;
          else if (m === dR) out.nx = 1;
          else if (m === dN) out.nz = -1;
          else out.nz = 1;
        }
      }
      return true;
    },

    // 3D Ray / Segment vs AABB (Zero-Allocation Unrolled Scalar Slab Method)
    segmentAABB(x1, y1, z1, x2, y2, z2, minX, minY, minZ, maxX, maxY, maxZ, out) {
      const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
      let tMin = 0, tMax = 1, nx = 0, ny = 0, nz = 0;

      // X slab
      if (Math.abs(dx) < 1e-8) {
        if (x1 < minX || x1 > maxX) { if (out) out.hit = false; return false; }
      } else {
        const inv = 1 / dx;
        let t1 = (minX - x1) * inv, t2 = (maxX - x1) * inv, s = -1;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
        if (t1 > tMin) { tMin = t1; nx = s; ny = 0; nz = 0; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) { if (out) out.hit = false; return false; }
      }

      // Y slab
      if (Math.abs(dy) < 1e-8) {
        if (y1 < minY || y1 > maxY) { if (out) out.hit = false; return false; }
      } else {
        const inv = 1 / dy;
        let t1 = (minY - y1) * inv, t2 = (maxY - y1) * inv, s = -1;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
        if (t1 > tMin) { tMin = t1; nx = 0; ny = s; nz = 0; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) { if (out) out.hit = false; return false; }
      }

      // Z slab
      if (Math.abs(dz) < 1e-8) {
        if (z1 < minZ || z1 > maxZ) { if (out) out.hit = false; return false; }
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - z1) * inv, t2 = (maxZ - z1) * inv, s = -1;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
        if (t1 > tMin) { tMin = t1; nx = 0; ny = 0; nz = s; }
        if (t2 < tMax) tMax = t2;
        if (tMin > tMax) { if (out) out.hit = false; return false; }
      }

      if (out) { out.hit = true; out.t = tMin; out.nx = nx; out.ny = ny; out.nz = nz; out.depth = 0; }
      return true;
    }
  };

  // ---------------------------------------------------------------------------
  // MANAGED 2D COLLIDER WORLD (SoA Float32Array + Layer Bitmask Filtering)
  // ---------------------------------------------------------------------------
  function createWorld2D(maxBoxes) {
    const cap = maxBoxes || 512;
    const minX = new Float32Array(cap), minY = new Float32Array(cap);
    const maxX = new Float32Array(cap), maxY = new Float32Array(cap);
    const mask = new Uint32Array(cap), tags = new Int32Array(cap);
    const meta = new Array(cap);
    let count = 0;
    const _tmp = createContact2D();

    return {
      get count() { return count; },
      clear() { count = 0; },

      addBox(x0, y0, x1, y1, layerMask, tag, userData) {
        if (count >= cap) return -1;
        const i = count++;
        minX[i] = x0; minY[i] = y0; maxX[i] = x1; maxY[i] = y1;
        mask[i] = layerMask || 1; tags[i] = tag || 0; meta[i] = userData || null;
        return i;
      },

      resolveCircle(pos, r, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        let hitAny = false;
        if (outContact) { outContact.hit = false; outContact.depth = 0; outContact.id = -1; outContact.userData = null; }
        for (let iter = 0; iter < 3; iter++) {
          let moved = false;
          for (let i = 0; i < count; i++) {
            if (!(mask[i] & m)) continue;
            if (pos.x + r <= minX[i] || pos.x - r >= maxX[i] || pos.y + r <= minY[i] || pos.y - r >= maxY[i]) continue;
            if (D2.circleAABB(pos.x, pos.y, r, minX[i], minY[i], maxX[i], maxY[i], _tmp)) {
              pos.x += _tmp.nx * _tmp.depth;
              pos.y += _tmp.ny * _tmp.depth;
              moved = true; hitAny = true;
              if (outContact && _tmp.depth >= outContact.depth) {
                outContact.hit = true; outContact.nx = _tmp.nx; outContact.ny = _tmp.ny;
                outContact.depth = _tmp.depth; outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
              }
            }
          }
          if (!moved) break;
        }
        return hitAny;
      },

      testCircle(x, y, r, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        if (outContact) { outContact.hit = false; outContact.depth = 0; outContact.id = -1; outContact.tag = 0; outContact.userData = null; }
        for (let i = 0; i < count; i++) {
          if (!(mask[i] & m)) continue;
          if (x + r <= minX[i] || x - r >= maxX[i] || y + r <= minY[i] || y - r >= maxY[i]) continue;
          if (D2.circleAABB(x, y, r, minX[i], minY[i], maxX[i], maxY[i], _tmp)) {
            if (outContact) {
              outContact.hit = true; outContact.nx = _tmp.nx; outContact.ny = _tmp.ny;
              outContact.depth = _tmp.depth; outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
            }
            return true;
          }
        }
        return false;
      },

      raycast(x1, y1, x2, y2, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        let bestT = 2, hitAny = false;
        if (outContact) { outContact.hit = false; outContact.t = 1; outContact.id = -1; outContact.userData = null; }
        for (let i = 0; i < count; i++) {
          if (!(mask[i] & m)) continue;
          if (D2.segmentAABB(x1, y1, x2, y2, minX[i], minY[i], maxX[i], maxY[i], _tmp) && _tmp.t < bestT) {
            bestT = _tmp.t; hitAny = true;
            if (outContact) {
              outContact.hit = true; outContact.t = _tmp.t; outContact.nx = _tmp.nx; outContact.ny = _tmp.ny;
              outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
            }
          }
        }
        return hitAny;
      }
    };
  }

  // ---------------------------------------------------------------------------
  // MANAGED 3D COLLIDER WORLD (SoA Float32Array + Altitude-Aware Cylinder/AABB Push-Out)
  // ---------------------------------------------------------------------------
  function createWorld3D(maxBoxes) {
    const cap = maxBoxes || 1024;
    const minX = new Float32Array(cap), minY = new Float32Array(cap), minZ = new Float32Array(cap);
    const maxX = new Float32Array(cap), maxY = new Float32Array(cap), maxZ = new Float32Array(cap);
    const mask = new Uint32Array(cap), tags = new Int32Array(cap);
    const meta = new Array(cap);
    let count = 0;
    const _tmp = createContact3D();

    return {
      get count() { return count; },
      clear() { count = 0; },

      addBox(x0, y0, z0, x1, y1, z1, layerMask, tag, userData) {
        if (count >= cap) return -1;
        const i = count++;
        minX[i] = x0; minY[i] = y0; minZ[i] = z0;
        maxX[i] = x1; maxY[i] = y1; maxZ[i] = z1;
        mask[i] = layerMask || 1; tags[i] = tag || 0; meta[i] = userData || null;
        return i;
      },

      addCenteredBox(cx, yBase, cz, halfW, height, halfD, layerMask, tag, userData) {
        return this.addBox(cx - halfW, yBase, cz - halfD, cx + halfW, yBase + height, cz + halfD, layerMask, tag, userData);
      },

      // Resolve a vertical cylinder entity (e.g. Jeep or Helicopter) in XZ against all 3D boxes overlapping [yMin, yMax]!
      resolveCylinderXZ(pos, yMin, yMax, radius, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        let hitAny = false;
        if (outContact) { outContact.hit = false; outContact.depth = 0; outContact.nx = outContact.ny = outContact.nz = 0; outContact.id = -1; outContact.tag = 0; outContact.userData = null; }
        for (let iter = 0; iter < 3; iter++) {
          let moved = false;
          for (let i = 0; i < count; i++) {
            if (!(mask[i] & m)) continue;
            if (yMax <= minY[i] || yMin >= maxY[i]) continue;
            if (pos.x + radius <= minX[i] || pos.x - radius >= maxX[i] || pos.z + radius <= minZ[i] || pos.z - radius >= maxZ[i]) continue;
            if (D3.cylinderAABB(pos.x, yMin, yMax, pos.z, radius, minX[i], minY[i], minZ[i], maxX[i], maxY[i], maxZ[i], _tmp)) {
              pos.x += _tmp.nx * _tmp.depth;
              pos.z += _tmp.nz * _tmp.depth;
              moved = true; hitAny = true;
              if (outContact && _tmp.depth >= outContact.depth) {
                outContact.hit = true; outContact.nx = _tmp.nx; outContact.ny = 0; outContact.nz = _tmp.nz;
                outContact.depth = _tmp.depth; outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
              }
            }
          }
          if (!moved) break;
        }
        return hitAny;
      },

      // Query without pushing (ideal for trigger zones, water/lava checks, or projectile hits)
      testSphere(x, y, z, r, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        if (outContact) { outContact.hit = false; outContact.id = -1; outContact.userData = null; }
        for (let i = 0; i < count; i++) {
          if (!(mask[i] & m)) continue;
          if (x + r <= minX[i] || x - r >= maxX[i] || y + r <= minY[i] || y - r >= maxY[i] || z + r <= minZ[i] || z - r >= maxZ[i]) continue;
          if (D3.sphereAABB(x, y, z, r, minX[i], minY[i], minZ[i], maxX[i], maxY[i], maxZ[i], _tmp)) {
            if (outContact) {
              outContact.hit = true; outContact.nx = _tmp.nx; outContact.ny = _tmp.ny; outContact.nz = _tmp.nz;
              outContact.depth = _tmp.depth; outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
            }
            return true;
          }
        }
        return false;
      },

      raycast(x1, y1, z1, x2, y2, z2, layerMask, outContact) {
        const m = layerMask || 0xFFFFFFFF;
        let bestT = 2, hitAny = false;
        if (outContact) { outContact.hit = false; outContact.t = 1; outContact.id = -1; outContact.userData = null; }
        for (let i = 0; i < count; i++) {
          if (!(mask[i] & m)) continue;
          if (D3.segmentAABB(x1, y1, z1, x2, y2, z2, minX[i], minY[i], minZ[i], maxX[i], maxY[i], maxZ[i], _tmp) && _tmp.t < bestT) {
            bestT = _tmp.t; hitAny = true;
            if (outContact) {
              outContact.hit = true; outContact.t = _tmp.t; outContact.nx = _tmp.nx; outContact.ny = _tmp.ny; outContact.nz = _tmp.nz;
              outContact.tag = tags[i]; outContact.id = i; outContact.userData = meta[i];
            }
          }
        }
        return hitAny;
      }
    };
  }

  NS.Collision = Object.freeze({
    D2: Object.freeze(D2),
    D3: Object.freeze(D3),
    createContact2D,
    createContact3D,
    createWorld2D,
    createWorld3D
  });
})(typeof window !== 'undefined' ? window : globalThis);

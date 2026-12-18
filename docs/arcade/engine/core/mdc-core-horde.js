/**
 * MDC Core — Zero-Allocation Horde Director, Crowd Separation & Loot Scaler (v2.1.0)
 * Zero cross-dependencies (C_e = 0). Accepts any injected Spatial Grid (e.g. CSRGrid)
 * exposing clear(), insert(id, pt), build(), query(pt, visitor).
 *
 * Designed so enemy-heavy games (Smash TV, Tank Clash, Astro Clash, Crossfire, Fleet Armada)
 * get wave pacing, multi-door/edge burst spawning, boss minion timers, smooth O(N) crowd
 * separation, kill-combo overdrive, and horde-normalized loot odds in ~10 lines of game code.
 *
 * Exports on window.MDCCore.Horde:
 *   - Horde.create(opts) -> HordeDirector
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // Weighted random picker over [{ kind, weight, minRound? }]
  function pickWeighted(table, round, rng) {
    if (!table || table.length === 0) return 'grunt';
    let total = 0;
    for (let i = 0; i < table.length; i++) {
      const e = table[i];
      if (e.minRound && round < e.minRound) continue;
      total += (e.weight > 0 ? e.weight : 0);
    }
    if (total <= 0) return table[0].kind || 'grunt';
    let roll = rng() * total;
    for (let i = 0; i < table.length; i++) {
      const e = table[i];
      if (e.minRound && round < e.minRound) continue;
      roll -= (e.weight > 0 ? e.weight : 0);
      if (roll <= 0) return e.kind;
    }
    return table[table.length - 1].kind || 'grunt';
  }

  function createHorde(opts = {}) {
    let hordeMult     = clamp(Number(opts.hordeMult) || 1, 1, 16);
    let maxConcurrent = opts.maxConcurrent || 220;
    let baseCapPerX   = opts.baseCapPerX || 32;
    let baseInterval  = opts.baseInterval || 0.48;
    let minInterval   = opts.minInterval || 0.09;
    let round         = 1;
    let remaining     = 0;
    let cleared       = false;
    let spawnTimer    = 0.25;
    let bossMinionT   = 2.6;
    let bossMode      = false;
    let combo         = 0;
    let comboTimer    = 0;
    const comboWindow = opts.comboWindow || 2.6;
    const comboStep   = opts.comboStep || 8;
    const maxMult     = opts.maxComboMult || 5;
    const rng         = opts.rng || Math.random;

    let spawnPoints   = opts.spawnPoints || []; // [{ id, x, y }]
    let roster        = opts.roster || [{ kind: 'grunt', weight: 1 }];
    const onSpawn     = opts.onSpawn || null;
    const onClear     = opts.onClear || null;
    const onCombo     = opts.onCombo || null;

    // Zero-allocation scratch output for separation queries
    const _sepOut = { x: 0, y: 0 };

    function effectiveCap() {
      return Math.min(maxConcurrent, Math.max(12, Math.round(baseCapPerX * hordeMult)));
    }

    function startWave(cfg = {}) {
      if (cfg.round !== undefined) round = cfg.round | 0;
      if (cfg.hordeMult !== undefined) hordeMult = clamp(Number(cfg.hordeMult) || 1, 1, 16);
      if (cfg.roster) roster = cfg.roster;
      if (cfg.spawnPoints) spawnPoints = cfg.spawnPoints;
      bossMode = !!cfg.bossMode;
      cleared = false;

      if (bossMode) {
        remaining = 0;
        bossMinionT = cfg.bossMinionDelay !== undefined ? cfg.bossMinionDelay : 2.4;
      } else {
        const baseCount = cfg.baseCount !== undefined ? cfg.baseCount : 34;
        const diffScale = cfg.diffScale !== undefined ? cfg.diffScale : 1.0;
        const roundAdd  = cfg.roundAdd !== undefined ? cfg.roundAdd : 6;
        remaining = Math.max(1, Math.round((baseCount + round * roundAdd) * diffScale * hordeMult));
        spawnTimer = cfg.initialDelay !== undefined ? cfg.initialDelay : 0.22;
      }
    }

    function spawnOne(activeCount) {
      if (!onSpawn) return false;
      let pt = null;
      if (spawnPoints && spawnPoints.length > 0) {
        pt = spawnPoints[(rng() * spawnPoints.length) | 0];
      }
      const kind = pickWeighted(roster, round, rng);
      onSpawn(kind, pt, { round, hordeMult, activeCount, remaining });
      return true;
    }

    function update(dt, activeEnemiesCount, bossAlive = false) {
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) {
          combo = 0;
          comboTimer = 0;
          if (onCombo) onCombo(0, 1);
        }
      }

      if (cleared) return;

      const cap = effectiveCap();

      if (bossMode) {
        if (!bossAlive) {
          cleared = true;
          if (onClear) onClear({ round, bossMode: true });
          return;
        }
        bossMinionT -= dt;
        const bossMinionCap = Math.min(cap, Math.max(10, Math.round(12 * hordeMult)));
        if (bossMinionT <= 0 && activeEnemiesCount < bossMinionCap) {
          bossMinionT = Math.max(1.3, 3.6 - hordeMult * 0.24);
          const burst = Math.min(6, Math.max(2, Math.round(hordeMult * 0.9)));
          for (let i = 0; i < burst && activeEnemiesCount + i < bossMinionCap; i++) {
            spawnOne(activeEnemiesCount + i);
          }
        }
        return;
      }

      if (remaining > 0) {
        spawnTimer -= dt;
        if (spawnTimer <= 0 && activeEnemiesCount < cap) {
          const burst = Math.min(remaining, Math.max(2, Math.round(hordeMult * 1.65)));
          let spawned = 0;
          for (let b = 0; b < burst && (activeEnemiesCount + spawned) < cap; b++) {
            if (spawnOne(activeEnemiesCount + spawned)) {
              remaining--;
              spawned++;
            }
          }
          spawnTimer = Math.max(minInterval, (baseInterval - Math.min(0.24, round * 0.02)) / Math.sqrt(hordeMult));
        }
      } else if (activeEnemiesCount <= 0 && !bossAlive) {
        cleared = true;
        if (onClear) onClear({ round, bossMode: false });
      }
    }

    let _invDropScale = 1 / Math.pow(hordeMult, 0.56);

    // Register a kill to bump combo streak & return current score multiplier (1..maxMult)
    function registerKill(count = 1) {
      combo += count;
      comboTimer = comboWindow;
      const mult = Math.min(maxMult, 1 + Math.floor(combo / comboStep));
      if (onCombo) onCombo(combo, mult);
      return mult;
    }

    // Horde-normalized drop probability so 10x swarms don't flood the screen with 200 crates
    function shouldDrop(baseChance, currentDrops = 0, maxDrops = 24) {
      if (currentDrops >= maxDrops) return false;
      return rng() < baseChance * _invDropScale;
    }

    // Zero-allocation hoisted grid neighbor callback for O(N) crowd separation
    let _qEntities = null, _qIdx = -1, _qE = null, _qSepR2 = 0, _qOut = null;
    function _onGridNeighbor(oid) {
      if (oid === _qIdx) return;
      const o = _qEntities[oid];
      if (!o || o.dead) return;
      const dx = _qE.x - o.x, dy = _qE.y - o.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.1 && d2 < _qSepR2) {
        const inv = 1 / Math.sqrt(d2);
        _qOut.x += dx * inv;
        _qOut.y += dy * inv;
      }
    }

    // O(N) crowd separation using an injected CSRGrid (or O(N^2) fallback for tiny packs)
    function computeSeparation(entities, idx, grid, sepScale = 2.1, outVec = _sepOut) {
      outVec.x = 0; outVec.y = 0;
      const e = entities[idx];
      if (!e) return outVec;
      const sepR = (e.r || e.radius || 14) * sepScale;
      const sepR2 = sepR * sepR;

      if (grid && typeof grid.query === 'function') {
        _qEntities = entities; _qIdx = idx; _qE = e; _qSepR2 = sepR2; _qOut = outVec;
        grid.query(e, _onGridNeighbor);
      } else {
        const limit = Math.min(entities.length, 48);
        for (let j = 0; j < limit; j++) {
          if (j === idx) continue;
          const o = entities[j];
          if (!o || o.dead) continue;
          const dx = e.x - o.x, dy = e.y - o.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > 0.1 && d2 < sepR2) {
            const inv = 1 / Math.sqrt(d2);
            outVec.x += dx * inv;
            outVec.y += dy * inv;
          }
        }
      }
      return outVec;
    }

    // Rebuild an injected spatial grid in one call
    function indexEntities(entities, grid) {
      if (!grid || typeof grid.clear !== 'function') return;
      grid.clear();
      for (let i = 0; i < entities.length; i++) {
        const e = entities[i];
        if (e && !e.dead) grid.insert(i, e);
      }
      grid.build();
    }

    return {
      get hordeMult() { return hordeMult; },
      get round() { return round; },
      get remaining() { return remaining; },
      get cleared() { return cleared; },
      get bossMode() { return bossMode; },
      get combo() { return combo; },
      get comboMult() { return Math.min(maxMult, 1 + Math.floor(combo / comboStep)); },
      get fireRateBonus() { return combo >= 24 ? 0.80 : (combo >= 12 ? 0.90 : 1.0); },
      get maxConcurrent() { return effectiveCap(); },

      setHordeMult(m) { hordeMult = clamp(Number(m) || 1, 1, 16); _invDropScale = 1 / Math.pow(hordeMult, 0.56); },
      setSpawnPoints(pts) { spawnPoints = pts || []; },
      setRoster(list) { roster = list || [{ kind: 'grunt', weight: 1 }]; },
      resetCombo() { combo = 0; comboTimer = 0; if (onCombo) onCombo(0, 1); },

      startWave,
      update,
      registerKill,
      shouldDrop,
      indexEntities,
      computeSeparation
    };
  }

  NS.Horde = Object.freeze({
    create: createHorde,
    pickWeighted
  });
})(typeof window !== 'undefined' ? window : globalThis);

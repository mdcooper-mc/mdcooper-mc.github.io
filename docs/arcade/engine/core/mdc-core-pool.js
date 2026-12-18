/**
 * MDC Core — Monomorphic ObjectPool & EnTT-Style SparseSet
 * Zero cross-dependencies (C_e = 0). Eliminates V8 nursery GC churn & tracks telemetry.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  class ObjectPool {
    constructor(factoryFn, resetFn, initialCap = 128, maxCap = 2048) {
      this._factory = factoryFn;
      this._reset = resetFn;
      this._maxCap = Math.max(initialCap, maxCap);
      this._store = new Array(initialCap);
      this._avail = initialCap;
      this._created = initialCap;
      this._stats = { available: initialCap, capacity: initialCap, created: initialCap, maxCap: this._maxCap };
      for (let i = 0; i < initialCap; i++) this._store[i] = factoryFn();
    }

    acquire() {
      if (this._avail > 0) {
        const i = --this._avail;
        const obj = this._store[i];
        this._store[i] = null;
        return obj;
      }
      this._created++;
      return this._factory();
    }

    release(obj) {
      if (!obj) return;
      this._reset(obj);
      if (this._avail < this._maxCap) {
        this._store[this._avail++] = obj;
      }
    }

    clear() {
      this._store.fill(null, 0, this._avail);
      this._avail = 0;
    }

    get available() { return this._avail; }

    getStats() {
      this._stats.available = this._avail;
      this._stats.capacity = this._store.length;
      this._stats.created = this._created;
      return this._stats;
    }
  }

  class SparseSet {
    constructor(maxEntityId = 2048) {
      this.capacity = maxEntityId | 0;
      this.count = 0;
      this.sparse = new Int32Array(this.capacity);
      this.sparse.fill(-1);
      this.dense = new Int32Array(this.capacity);
    }

    has(id) {
      const i = id | 0;
      return i >= 0 && i < this.capacity && this.sparse[i] !== -1;
    }

    indexOf(id) {
      const i = id | 0;
      return i >= 0 && i < this.capacity ? this.sparse[i] : -1;
    }

    add(id) {
      const i = id | 0;
      if (i < 0 || i >= this.capacity) return -1;
      const existing = this.sparse[i];
      if (existing !== -1) return existing;
      const idx = this.count++;
      this.dense[idx] = i;
      this.sparse[i] = idx;
      return idx;
    }

    // O(1) swap-pop removal; returns entity ID moved into vacated slot (or -1)
    remove(id) {
      const idx = this.indexOf(id);
      if (idx === -1) return -1;
      const lastIdx = --this.count;
      const movedId = this.dense[lastIdx];
      this.dense[idx] = movedId;
      this.sparse[movedId] = idx;
      this.sparse[id | 0] = -1;
      return idx !== lastIdx ? movedId : -1;
    }

    clear() {
      const dense = this.dense, sparse = this.sparse;
      for (let i = 0; i < this.count; i++) sparse[dense[i]] = -1;
      this.count = 0;
    }
  }

  NS.Pool = Object.freeze({
    ObjectPool,
    SparseSet,
    createObjectPool: (factory, reset, initCap, maxCap) => new ObjectPool(factory, reset, initCap, maxCap),
    createSparseSet: (maxId) => new SparseSet(maxId)
  });
})(typeof window !== 'undefined' ? window : globalThis);

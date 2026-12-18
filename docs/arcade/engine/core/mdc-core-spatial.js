/**
 * MDC Core — Flat CSR (Compressed Sparse Row) Spatial Grid Broadphase
 * Zero cross-dependencies (C_e = 0). Zero linked-list pointer chasing, zero nested loops.
 * Accepts Dimensions ({ width, height }) and Point ({ x, y }).
 * Invariant: Set cellSize >= 2 * maxEntityRadius so all collisions lie within the 3x3 stencil.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  class CSRGrid {
    constructor(worldSize, cellSize = 64, maxEntities = 1024) {
      this.maxEntities = maxEntities | 0;
      this.count = 0;
      this.ids = new Int32Array(this.maxEntities);
      this.entCell = new Int32Array(this.maxEntities);
      this.sortedIds = new Int32Array(this.maxEntities);

      this.cellShift = Math.max(3, Math.round(Math.log2(Math.max(8, cellSize || 64))));
      this.cellSize = 1 << this.cellShift;
      this.cols = 1;
      this.rows = 1;
      this.numCells = 1;
      this.cellCounts = new Int32Array(1);
      this.cellStart = new Int32Array(1);
      this.cellEnd = new Int32Array(1);
      this.resize(worldSize);
    }

    resize(worldSize, cellSize) {
      if (cellSize) {
        this.cellShift = Math.max(3, Math.round(Math.log2(Math.max(8, cellSize))));
        this.cellSize = 1 << this.cellShift;
      }
      const w = Math.max(1, (worldSize && worldSize.width) | 0);
      const h = Math.max(1, (worldSize && worldSize.height) | 0);
      this.cols = Math.max(1, ((w - 1) >> this.cellShift) + 1);
      this.rows = Math.max(1, ((h - 1) >> this.cellShift) + 1);
      this.numCells = this.cols * this.rows;
      if (this.cellCounts.length < this.numCells) {
        this.cellCounts = new Int32Array(this.numCells);
        this.cellStart = new Int32Array(this.numCells);
        this.cellEnd = new Int32Array(this.numCells);
      }
      this.clear();
    }

    clear() { this.count = 0; }

    // O(1) single-cell insertion — zero loops
    insert(entityId, point) {
      const i = this.count;
      if (i >= this.maxEntities) return;
      const sh = this.cellShift;
      const maxC = this.cols - 1, maxR = this.rows - 1;
      let cx = (point.x | 0) >> sh;
      let cy = (point.y | 0) >> sh;
      cx = cx < 0 ? 0 : cx > maxC ? maxC : cx;
      cy = cy < 0 ? 0 : cy > maxR ? maxR : cy;
      this.ids[i] = entityId | 0;
      this.entCell[i] = cy * this.cols + cx;
      this.count = i + 1;
    }

    // 3 flat linear passes (Counting Sort -> Contiguous CSR slices)
    build() {
      const n = this.count, numCells = this.numCells;
      const counts = this.cellCounts, starts = this.cellStart, ends = this.cellEnd;
      const entCell = this.entCell, ids = this.ids, sorted = this.sortedIds;

      counts.fill(0, 0, numCells);
      for (let i = 0; i < n; i++) counts[entCell[i]]++;

      let sum = 0;
      for (let c = 0; c < numCells; c++) {
        starts[c] = sum;
        ends[c] = sum;
        sum += counts[c];
      }

      for (let i = 0; i < n; i++) {
        const c = entCell[i];
        sorted[ends[c]++] = ids[i];
      }
    }

    _visitCell(cellIdx, visitor) {
      const end = this.cellEnd[cellIdx];
      const sorted = this.sortedIds;
      for (let i = this.cellStart[cellIdx]; i < end; i++) {
        if (visitor(sorted[i]) === false) return false;
      }
      return true;
    }

    // Fully unrolled 3x3 stencil — zero nested loops
    query(point, visitor) {
      if (this.count === 0) return;
      const sh = this.cellShift, cols = this.cols;
      const maxC = cols - 1, maxR = this.rows - 1;
      let cx = (point.x | 0) >> sh, cy = (point.y | 0) >> sh;
      cx = cx < 0 ? 0 : cx > maxC ? maxC : cx;
      cy = cy < 0 ? 0 : cy > maxR ? maxR : cy;

      const center = cy * cols + cx;
      const hasL = cx > 0, hasR = cx < maxC;

      if (!this._visitCell(center, visitor)) return;
      if (hasL && !this._visitCell(center - 1, visitor)) return;
      if (hasR && !this._visitCell(center + 1, visitor)) return;

      if (cy > 0) {
        const up = center - cols;
        if (!this._visitCell(up, visitor)) return;
        if (hasL && !this._visitCell(up - 1, visitor)) return;
        if (hasR && !this._visitCell(up + 1, visitor)) return;
      }
      if (cy < maxR) {
        const dn = center + cols;
        if (!this._visitCell(dn, visitor)) return;
        if (hasL && !this._visitCell(dn - 1, visitor)) return;
        if (hasR && !this._visitCell(dn + 1, visitor)) return;
      }
    }
  }

  NS.Spatial = Object.freeze({
    CSRGrid,
    createGrid: (worldSize, cellSize, maxEnt) => new CSRGrid(worldSize, cellSize, maxEnt)
  });
})(typeof window !== 'undefined' ? window : globalThis);

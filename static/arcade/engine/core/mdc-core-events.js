/**
 * MDC Core — Zero-Allocation Typed Ring Buffer Event Bus
 * Zero cross-dependencies (C_e = 0). Accepts & dispatches structured GameEvent objects.
 * Automatically rounds capacity up to the nearest power of 2 and guards event type bounds.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  const EventTypes = Object.freeze({
    NONE: 0, SHOOT: 1, HIT: 2, KILL: 3, EXPLOSION: 4,
    PICKUP: 5, UPGRADE: 6, DASH: 7, WARP: 8, GOAL: 9,
    FRENZY: 10, ALARM: 11, WIN: 12, UI_CLICK: 13
  });

  function nextPowerOfTwo(n) {
    let p = 16;
    const target = Math.max(16, n | 0);
    while (p < target && p < 65536) p <<= 1;
    return p;
  }

  class EventBus {
    constructor(capacity = 256, maxEventTypes = 32, scratchEvent = null) {
      const cap = nextPowerOfTwo(capacity);
      this.capacity = cap;
      this.maxEventTypes = Math.max(16, maxEventTypes | 0);
      this._mask = cap - 1;
      this._head = 0;
      this._tail = 0;
      this.dropped = 0;

      this._type  = new Uint16Array(cap);
      this._px    = new Float32Array(cap);
      this._py    = new Float32Array(cap);
      this._vx    = new Float32Array(cap);
      this._vy    = new Float32Array(cap);
      this._val   = new Float32Array(cap);
      this._col   = new Uint8Array(cap);
      this._flags = new Uint16Array(cap);

      this._single = new Array(this.maxEventTypes).fill(null);
      this._multi  = new Array(this.maxEventTypes).fill(null);

      this._evt = scratchEvent || {
        type: 0,
        position: { x: 0, y: 0 },
        velocity: { x: 0, y: 0 },
        value: 0, colour: 0, flags: 0
      };
    }

    emit(event) {
      const t = event.type | 0;
      if (t < 0 || t >= this.maxEventTypes) return false;
      const next = (this._tail + 1) & this._mask;
      if (next === this._head) { this.dropped++; return false; }
      const i = this._tail;
      this._type[i]  = t;
      this._px[i]    = event.position.x;
      this._py[i]    = event.position.y;
      this._vx[i]    = event.velocity.x;
      this._vy[i]    = event.velocity.y;
      this._val[i]   = event.value;
      this._col[i]   = event.colour;
      this._flags[i] = event.flags;
      this._tail = next;
      return true;
    }

    on(type, fn) {
      const t = type | 0;
      if (t < 0 || t >= this.maxEventTypes || typeof fn !== 'function') return () => {};
      if (!this._single[t] && !this._multi[t]) {
        this._single[t] = fn;
      } else {
        if (!this._multi[t]) {
          this._multi[t] = [this._single[t]];
          this._single[t] = null;
        }
        this._multi[t].push(fn);
      }
      return () => this.off(t, fn);
    }

    off(type, fn) {
      const t = type | 0;
      if (t < 0 || t >= this.maxEventTypes) return;
      if (this._single[t] === fn) { this._single[t] = null; return; }
      const list = this._multi[t];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx === -1) return;
      const last = list.pop();
      if (idx < list.length) list[idx] = last;
      if (list.length === 1) {
        this._single[t] = list[0];
        this._multi[t] = null;
      }
    }

    clear() { this._head = 0; this._tail = 0; }

    destroy() {
      this.clear();
      this._single.fill(null);
      this._multi.fill(null);
    }

    _invokeMulti(list, evt) {
      for (let i = 0; i < list.length; i++) list[i](evt);
    }

    flush() {
      const evt = this._evt, single = this._single, multi = this._multi;
      while (this._head !== this._tail) {
        const i = this._head;
        this._head = (i + 1) & this._mask;
        const t = this._type[i];
        evt.type = t;
        evt.position.x = this._px[i]; evt.position.y = this._py[i];
        evt.velocity.x = this._vx[i]; evt.velocity.y = this._vy[i];
        evt.value = this._val[i]; evt.colour = this._col[i]; evt.flags = this._flags[i];

        const fn = single[t];
        if (fn) fn(evt);
        else if (multi[t]) this._invokeMulti(multi[t], evt);
      }
    }
  }

  NS.Events = Object.freeze({
    Types: EventTypes,
    EventBus,
    create: (cap, maxTypes, scratchEvent) => new EventBus(cap, maxTypes, scratchEvent)
  });
})(typeof window !== 'undefined' ? window : globalThis);

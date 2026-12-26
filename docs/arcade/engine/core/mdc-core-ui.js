/**
 * MDC Core — DirtyHUD (WeakMap-Keyed Deferred Command Queue), 4-Overlay Mediator, DualBanner & Podium
 * Zero cross-dependencies (C_e = 0).
 * Uses WeakMap for per-element dirty state so DOM element references never collide or leak.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const COLOURS = Object.freeze(['#00f0ff', '#ff2e93', '#39ff14', '#ffb800']);

  function createDirtyHUD() {
    const idToEl = new Map();
    let elState = new WeakMap(); // Element -> { text, width, classes: Map, attrs: Map }
    const queue = [];            // Flat stride-4 command queue: [op, el, argA, argB]

    const resolveEl = (idOrEl) => {
      if (!idOrEl) return null;
      if (typeof idOrEl !== 'string') return idOrEl;
      let el = idToEl.get(idOrEl);
      if (el && el.isConnected === false) {
        idToEl.delete(idOrEl);
        el = null;
      }
      if (!el) {
        el = document.getElementById(idOrEl);
        if (el) idToEl.set(idOrEl, el);
      }
      return el;
    };

    const getState = (el) => {
      let st = elState.get(el);
      if (!st) {
        st = { text: undefined, width: undefined, progress: undefined, classes: null, attrs: null };
        elState.set(el, st);
      }
      return st;
    };

    return {
      setText(idOrEl, val) {
        const el = resolveEl(idOrEl);
        if (!el) return;
        const s = String(val);
        const st = getState(el);
        if (st.text === s) return;
        st.text = s;
        queue.push(0, el, s, null);
      },

      setWidth(idOrEl, pct) {
        const el = resolveEl(idOrEl);
        if (!el) return;
        const p = Math.round(pct < 0 ? 0 : pct > 100 ? 100 : pct);
        const st = getState(el);
        if (st.width === p) return;
        st.width = p;
        queue.push(1, el, p + '%', null);
      },

      setProgress(idOrEl, ratio01) {
        const el = resolveEl(idOrEl);
        if (!el) return;
        const c = ratio01 < 0 ? 0 : ratio01 > 1 ? 1 : ratio01;
        const r = Math.round(c * 1000) / 1000;
        const st = getState(el);
        if (st.progress === r) return;
        st.progress = r;
        queue.push(4, el, 'scaleX(' + r + ')', null);
      },

      setClass(idOrEl, cls, on) {
        const el = resolveEl(idOrEl);
        if (!el) return;
        const b = !!on;
        const st = getState(el);
        if (!st.classes) st.classes = new Map();
        if (st.classes.get(cls) === b) return;
        st.classes.set(cls, b);
        queue.push(2, el, cls, b);
      },

      setAttr(idOrEl, attr, val) {
        const el = resolveEl(idOrEl);
        if (!el) return;
        const s = String(val);
        const st = getState(el);
        if (!st.attrs) st.attrs = new Map();
        if (st.attrs.get(attr) === s) return;
        st.attrs.set(attr, s);
        queue.push(3, el, attr, s);
      },

      flush() {
        const n = queue.length;
        if (n === 0) return;
        for (let i = 0; i < n; i += 4) {
          const op = queue[i], el = queue[i + 1];
          if (op === 0) el.textContent = queue[i + 2];
          else if (op === 1) el.style.width = queue[i + 2];
          else if (op === 2) el.classList.toggle(queue[i + 2], queue[i + 3]);
          else if (op === 4) el.style.transform = queue[i + 2];
          else el.setAttribute(queue[i + 2], queue[i + 3]);
        }
        queue.length = 0;
      },

      invalidate() {
        elState = new WeakMap();
      },

      destroy() {
        queue.length = 0;
        idToEl.clear();
        elState = new WeakMap();
      }
    };
  }

  function createOverlays(idMap, focusTarget = null) {
    const entries = Object.entries(idMap).map(([k, v]) => [k, typeof v === 'string' ? document.getElementById(v) : v]);
    let activeKey = null;

    return {
      show(key) {
        activeKey = key || null;
        for (let i = 0; i < entries.length; i++) {
          const el = entries[i][1];
          if (el) el.classList.toggle('hidden', entries[i][0] !== key);
        }
        if (!key && focusTarget && focusTarget.focus) focusTarget.focus({ preventScroll: true });
      },
      hideAll() { this.show(null); },
      getActive: () => activeKey,
      destroy() {
        this.show(null);
        entries.length = 0;
      }
    };
  }

  function createDualBanner(botId = 'banner-p1', topId = 'banner-p2') {
    const bot = document.getElementById(botId);
    const top = document.getElementById(topId);
    let timer = 0;
    return {
      show(text, col = '#facc15', ms = 1700, mirrorTop = true) {
        clearTimeout(timer);
        if (bot) { bot.textContent = text; bot.style.borderColor = col; bot.classList.add('show'); }
        if (top) {
          if (mirrorTop) { top.textContent = text; top.style.borderColor = col; top.classList.add('show'); }
          else top.classList.remove('show');
        }
        timer = setTimeout(() => {
          if (bot) bot.classList.remove('show');
          if (top) top.classList.remove('show');
        }, ms);
      },
      hide() {
        clearTimeout(timer);
        if (bot) bot.classList.remove('show');
        if (top) top.classList.remove('show');
      },
      destroy() {
        this.hide();
      }
    };
  }

  function renderPodium(hostOrId, rows) {
    const host = typeof hostOrId === 'string' ? document.getElementById(hostOrId) : hostOrId;
    if (!host || !Array.isArray(rows)) return;
    const ord = ['1ST', '2ND', '3RD', '4TH'];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const div = document.createElement('div');
      div.className = i === 0 ? 'mdc-core-pod-row first' : 'mdc-core-pod-row';

      const rk = document.createElement('span');
      rk.className = 'mdc-core-pod-rank';
      rk.textContent = ord[i] || `${i + 1}TH`;

      const bg = document.createElement('span');
      bg.className = 'mdc-core-badge';
      bg.style.background = r.colour || COLOURS[(r.id || i) & 3];
      bg.textContent = r.tag || `P${(r.id || i) + 1}`;

      const st = document.createElement('span');
      st.className = 'mdc-core-pod-stats';
      st.textContent = r.stats || String(r.score || 0);

      div.appendChild(rk); div.appendChild(bg); div.appendChild(st);
      frag.appendChild(div);
    }
    host.textContent = '';
    host.appendChild(frag);
  }

  NS.UI = Object.freeze({ createDirtyHUD, createOverlays, createDualBanner, renderPodium });
})(typeof window !== 'undefined' ? window : globalThis);

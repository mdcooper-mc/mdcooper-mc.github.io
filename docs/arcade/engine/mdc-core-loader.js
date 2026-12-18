/*!
 * mdc-core-loader.js v2.2.0 — Portable Local-First + Remote Fallback Loader for MDC Core.
 * Supports all 17 modular core scripts including '3d' (core/mdc-core-3d.js).
 */
(function (global) {
  'use strict';

  const MODULE_FILES = Object.freeze({
    ns:        'core/mdc-core-ns.js',
    types:     'core/mdc-core-types.js',
    math:      'core/mdc-core-math.js',
    pool:      'core/mdc-core-pool.js',
    spatial:   'core/mdc-core-spatial.js',
    particles: 'core/mdc-core-particles.js',
    events:    'core/mdc-core-events.js',
    loop:      'core/mdc-core-loop.js',
    viewport:  'core/mdc-core-viewport.js',
    audio:     'core/mdc-core-audio.js',
    settings:  'core/mdc-core-settings.js',
    ui:        'core/mdc-core-ui.js',
    vector:    'core/mdc-core-vector.js',
    beautify:  'core/mdc-core-beautify.js',
    controls:  'core/mdc-core-controls.js',
    ai:        'core/mdc-core-ai.js',
    '3d':      'core/mdc-core-3d.js'
  });

  const ALL_ORDER = Object.keys(MODULE_FILES);
  const DEFAULT_REMOTE = 'https://mdcooper-mc.github.io/arcade/engine/';
  const DEFAULT_VERSION = '2.2.0';

  const status = {
    version: DEFAULT_VERSION,
    localBase: '../engine/',
    remoteBase: DEFAULT_REMOTE,
    source: 'pending',
    cssSource: 'none',
    loaded: [],
    failed: []
  };

  let _loadPromise = null;

  function normBase(b) {
    if (!b) return '';
    return b.endsWith('/') ? b : b + '/';
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = false;
      s.onload = () => resolve(url);
      s.onerror = () => { s.remove(); reject(new Error('Failed: ' + url)); };
      document.head.appendChild(s);
    });
  }

  function loadCSS(localBase, remoteBase, ver) {
    return new Promise((resolve) => {
      const q = ver ? '?v=' + encodeURIComponent(ver) : '';
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = localBase + 'mdc-core.css' + q;
      link.onload = () => { status.cssSource = 'local'; resolve('local'); };
      link.onerror = () => {
        if (!remoteBase || remoteBase === localBase) { status.cssSource = 'failed'; resolve('failed'); return; }
        link.href = remoteBase + 'mdc-core.css' + q;
        link.onload = () => { status.cssSource = 'remote'; resolve('remote'); };
        link.onerror = () => { status.cssSource = 'failed'; resolve('failed'); };
      };
      document.head.appendChild(link);
    });
  }

  function waitDom() {
    if (document.readyState !== 'loading') return Promise.resolve();
    return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  function load(opts) {
    if (_loadPromise) return _loadPromise;
    const o = opts || global.MDC_CORE_BOOT || {};
    const ver = o.version || DEFAULT_VERSION;
    const q = ver ? '?v=' + encodeURIComponent(ver) : '';
    const localBase = normBase(o.localBase || '../engine/');
    const remoteBase = normBase(o.remoteBase || DEFAULT_REMOTE);
    const reqMods = (o.modules === 'all' || !Array.isArray(o.modules)) ? ALL_ORDER : o.modules;

    status.version = ver;
    status.localBase = localBase;
    status.remoteBase = remoteBase;
    status.loaded = [];
    status.failed = [];

    let localHits = 0, remoteHits = 0;

    const tasks = [];
    if (o.css !== false) tasks.push(loadCSS(localBase, remoteBase, ver));

    for (const key of reqMods) {
      const rel = MODULE_FILES[key];
      if (!rel) continue;
      tasks.push(
        loadScript(localBase + rel + q)
          .then(() => { localHits++; status.loaded.push(key); })
          .catch(() => {
            if (!remoteBase || remoteBase === localBase) { status.failed.push(key); return; }
            return loadScript(remoteBase + rel + q)
              .then(() => { remoteHits++; status.loaded.push(key); })
              .catch(() => { status.failed.push(key); });
          })
      );
    }

    _loadPromise = Promise.all(tasks).then(() => waitDom()).then(() => {
      if (status.failed.length && !status.loaded.length) status.source = 'failed';
      else if (localHits && remoteHits) status.source = 'mixed';
      else if (remoteHits) status.source = 'remote';
      else status.source = 'local';

      global.MDCCoreReady = true;
      global.dispatchEvent(new Event('mdc-core-ready'));
      return status;
    });

    return _loadPromise;
  }

  function ready(cb) {
    const p = _loadPromise || load(global.MDC_CORE_BOOT);
    if (typeof cb === 'function') p.then(() => cb(status));
    return p;
  }

  global.MDCCoreLoader = Object.freeze({
    MODULE_FILES,
    status,
    load,
    ready
  });

  if (global.MDC_CORE_BOOT) load(global.MDC_CORE_BOOT);
})(typeof window !== 'undefined' ? window : globalThis);

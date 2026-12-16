/**
 * MDC Core — Portable Local-First + GitHub Pages Fallback Loader (v1.9.0)
 * Zero dependencies (C_e = 0). Works on local HTTP, file://, and https://mdcooper-mc.github.io/
 *
 * Resolution order:
 *   1. Local relative base (default: auto-detected from script src or '../engine/')
 *   2. Remote fallback (default: 'https://mdcooper-mc.github.io/arcade/engine/')
 *
 * Usage A — Declarative Auto-Boot (via window.MDC_CORE_BOOT before loading script):
 *   window.MDC_CORE_BOOT = {
 *     modules: ['ns','types','math','particles','events','loop','viewport','audio','settings','ui'],
 *     css: true,
 *     localBase: '../engine/',
 *     remoteBase: 'https://mdcooper-mc.github.io/arcade/engine/',
 *     version: '1.9.0'
 *   };
 *
 * Usage B — Imperative Promise / Callback:
 *   MDCCoreLoader.ready(function (MDCCore, status) { ... });
 *   // or:
 *   MDCCoreLoader.load({ modules: 'all', css: true }).then((status) => { ... });
 */
(function (global) {
  'use strict';

  const DEFAULT_REMOTE = 'https://mdcooper-mc.github.io/arcade/engine/';
  const DEFAULT_VERSION = '1.9.0';

  const MODULE_MAP = Object.freeze({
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
    ai:        'core/mdc-core-ai.js'
  });

  const ALL_MODULES = Object.freeze(Object.keys(MODULE_MAP));

  function ensureSlash(url) {
    if (!url) return '';
    return url.endsWith('/') ? url : url + '/';
  }

  function detectBaseFromScript(scriptEl) {
    if (!scriptEl || !scriptEl.src) return '../engine/';
    const clean = scriptEl.src.split('?')[0].split('#')[0];
    const idx = clean.lastIndexOf('/');
    return idx >= 0 ? clean.slice(0, idx + 1) : '../engine/';
  }

  function resolveModulePath(entry) {
    const key = String(entry || '').trim();
    if (!key) return null;
    if (MODULE_MAP[key]) return MODULE_MAP[key];
    return key;
  }

  function normalizeList(mods) {
    if (!mods || mods === 'all') return ALL_MODULES.map((k) => MODULE_MAP[k]);
    const arr = typeof mods === 'string' ? mods.split(',') : Array.isArray(mods) ? mods : [];
    const out = [];
    const seen = new Set();
    for (let i = 0; i < arr.length; i++) {
      const p = resolveModulePath(arr[i]);
      if (p && !seen.has(p)) {
        seen.add(p);
        out.push(p);
      }
    }
    return out;
  }

  const currentScript = typeof document !== 'undefined' ? document.currentScript : null;
  const detectedBase = detectBaseFromScript(currentScript);

  const loadedScripts = new Set();
  let cssLoaded = false;
  let readyPromise = null;
  let isReady = false;
  const readyCallbacks = [];

  const status = {
    version: DEFAULT_VERSION,
    localBase: detectedBase,
    remoteBase: DEFAULT_REMOTE,
    source: 'pending', // 'local' | 'remote' | 'mixed' | 'failed'
    cssSource: 'none',
    loaded: [],
    failed: []
  };

  function loadStylesheet(localBase, remoteBase, query) {
    if (cssLoaded || typeof document === 'undefined') return Promise.resolve('cached');
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      const primaryUrl = localBase + 'mdc-core.css' + query;
      const fallbackUrl = remoteBase + 'mdc-core.css' + query;
      link.href = primaryUrl;

      link.onload = () => {
        cssLoaded = true;
        status.cssSource = primaryUrl === fallbackUrl ? 'remote' : 'local';
        resolve(status.cssSource);
      };
      link.onerror = () => {
        if (primaryUrl === fallbackUrl) {
          status.cssSource = 'failed';
          resolve('failed');
          return;
        }
        link.onerror = () => {
          status.cssSource = 'failed';
          resolve('failed');
        };
        link.onload = () => {
          cssLoaded = true;
          status.cssSource = 'remote';
          resolve('remote');
        };
        link.href = fallbackUrl;
      };
      document.head.appendChild(link);
    });
  }

  function loadSingleScript(relPath, localBase, remoteBase, query) {
    if (loadedScripts.has(relPath)) return Promise.resolve({ path: relPath, source: 'cached' });

    return new Promise((resolve) => {
      const primaryUrl = localBase + relPath + query;
      const fallbackUrl = remoteBase + relPath + query;

      const s = document.createElement('script');
      s.async = false;
      s.src = primaryUrl;

      s.onload = () => {
        loadedScripts.add(relPath);
        resolve({ path: relPath, source: primaryUrl === fallbackUrl ? 'remote' : 'local' });
      };

      s.onerror = () => {
        if (primaryUrl === fallbackUrl) {
          resolve({ path: relPath, source: 'failed' });
          return;
        }
        const fb = document.createElement('script');
        fb.async = false;
        fb.src = fallbackUrl;
        fb.onload = () => {
          loadedScripts.add(relPath);
          resolve({ path: relPath, source: 'remote' });
        };
        fb.onerror = () => {
          resolve({ path: relPath, source: 'failed' });
        };
        document.head.appendChild(fb);
      };

      document.head.appendChild(s);
    });
  }

  function dispatchReadyNow() {
    isReady = true;
    global.MDCCoreReady = true;
    while (readyCallbacks.length > 0) {
      const fn = readyCallbacks.shift();
      try { fn(global.MDCCore, status); } catch (err) { console.error('[MDCCoreLoader]', err); }
    }
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('mdc-core-ready', { detail: status }));
    }
  }

  // Guarantee DOM & body inline scripts are parsed before firing mdc-core-ready
  function finalizeReady() {
    if (typeof document !== 'undefined' && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', dispatchReadyNow, { once: true });
    } else {
      dispatchReadyNow();
    }
  }

  function load(opts = {}) {
    const localBase = ensureSlash(opts.localBase || detectedBase || '../engine/');
    const remoteBase = ensureSlash(opts.remoteBase || DEFAULT_REMOTE);
    const version = opts.version !== undefined ? String(opts.version) : DEFAULT_VERSION;
    const query = version ? `?v=${encodeURIComponent(version)}` : '';
    const modPaths = normalizeList(opts.modules || 'all');
    const wantCss = opts.css !== false;

    status.version = version;
    status.localBase = localBase;
    status.remoteBase = remoteBase;

    const tasks = modPaths.map((p) => loadSingleScript(p, localBase, remoteBase, query));
    if (wantCss) tasks.unshift(loadStylesheet(localBase, remoteBase, query));

    readyPromise = Promise.all(tasks).then((results) => {
      let localCount = 0, remoteCount = 0, failCount = 0;
      const startIdx = wantCss ? 1 : 0;
      for (let i = startIdx; i < results.length; i++) {
        const r = results[i];
        if (r.source === 'failed') {
          failCount++;
          if (status.failed.indexOf(r.path) === -1) status.failed.push(r.path);
        } else {
          if (r.source === 'local') localCount++;
          else if (r.source === 'remote') remoteCount++;
          if (status.loaded.indexOf(r.path) === -1) status.loaded.push(r.path);
        }
      }

      if (failCount > 0 && localCount === 0 && remoteCount === 0) status.source = 'failed';
      else if (localCount > 0 && remoteCount > 0) status.source = 'mixed';
      else if (remoteCount > 0) status.source = 'remote';
      else status.source = 'local';

      finalizeReady();
      return status;
    });

    return readyPromise;
  }

  function ready(cb) {
    if (typeof cb !== 'function') return readyPromise || Promise.resolve(status);
    if (isReady) {
      cb(global.MDCCore, status);
    } else {
      readyCallbacks.push(cb);
    }
    return readyPromise;
  }

  const Loader = Object.freeze({
    VERSION: DEFAULT_VERSION,
    DEFAULT_REMOTE,
    MODULE_MAP,
    ALL_MODULES,
    status,
    load,
    ready
  });

  global.MDCCoreLoader = Loader;

  // Declarative Auto-Boot via window.MDC_CORE_BOOT or <script data-modules="...">
  const bootCfg = global.MDC_CORE_BOOT || null;
  const ds = currentScript && currentScript.dataset ? currentScript.dataset : null;
  if (bootCfg) {
    load(bootCfg);
  } else if (ds && (ds.modules || ds.css)) {
    load({
      modules: ds.modules || 'all',
      css: ds.css !== 'false',
      localBase: ds.localBase || detectedBase,
      remoteBase: ds.remoteBase || DEFAULT_REMOTE,
      version: ds.version !== undefined ? ds.version : DEFAULT_VERSION
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);

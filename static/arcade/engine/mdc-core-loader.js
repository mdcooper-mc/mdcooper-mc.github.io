/*!
 * mdc-core-loader.js v2.3.4 — Parallel Async Local-First + Remote Fallback Loader for MDC Core.
 * Supports all 21 C_e=0 modular core scripts with parallel async loading, remote-origin short-circuit,
 * canonical URL deduplication, and WebKit-safe stylesheet replacement + timeout guard.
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
    collision: 'core/mdc-core-collision.js',
    horde:     'core/mdc-core-horde.js',
    lands:     'core/mdc-core-lands.js',
    weapons:   'core/mdc-core-weapons.js',
    '3d':      'core/mdc-core-3d.js'
  });

  const ALL_ORDER = Object.freeze(Object.keys(MODULE_FILES));
  const DEFAULT_REMOTE = 'https://mdcooper-mc.github.io/arcade/engine/';
  const DEFAULT_VERSION = '2.3.4';

  const currentScript = typeof document !== 'undefined' ? document.currentScript : null;
  const loaderSrc = (currentScript && currentScript.src) ? currentScript.src : '';

  function normBase(b) {
    if (!b) return '';
    return b.endsWith('/') ? b : b + '/';
  }

  function canonicalUrl(u) {
    try {
      const base = (global.location && global.location.href) ? global.location.href : DEFAULT_REMOTE;
      return new URL(u, base).href;
    } catch (_) {
      return u;
    }
  }

  function parseSemver(v) {
    if (!v) return [0, 0, 0];
    const m = String(v).match(/(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
    return m ? [Number(m[1]) || 0, Number(m[2]) || 0, Number(m[3]) || 0] : [0, 0, 0];
  }

  function maxSemver(a, b) {
    if (!a) return b || DEFAULT_VERSION;
    if (!b) return a;
    const pa = parseSemver(a), pb = parseSemver(b);
    for (let i = 0; i < 3; i++) {
      if (pa[i] !== pb[i]) return pa[i] > pb[i] ? a : b;
    }
    return a;
  }

  const status = {
    version: DEFAULT_VERSION,
    localBase: '../engine/',
    remoteBase: DEFAULT_REMOTE,
    source: 'pending',
    cssSource: 'none',
    loaded: [],
    failed: []
  };

  const _loadedKeys = new Set();
  let _cssLoaded = false;
  let _loadPromise = null;

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.async = true; // Parallel non-blocking download & execution (all 21 core scripts are C_e = 0)
      s.src = url;
      s.onload = () => resolve(url);
      s.onerror = () => { s.remove(); reject(new Error('Failed: ' + url)); };
      document.head.appendChild(s);
    });
  }

  function mountStylesheet(href, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        link.remove(); // Prevent late-arriving primary stylesheet from duplicating fallback
        resolve(false);
      }, timeoutMs || 5000);

      link.onload = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(true);
      };
      link.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        link.remove(); // Replace rather than mutate href (prevents WebKit/Safari onload deadlock)
        resolve(false);
      };

      const firstStyle = document.head.querySelector ? document.head.querySelector('style') : null;
      if (firstStyle && document.head.insertBefore) document.head.insertBefore(link, firstStyle);
      else document.head.appendChild(link);
    });
  }

  function loadCSS(localBase, remoteBase, q, skipLocal) {
    if (_cssLoaded) return Promise.resolve(status.cssSource);
    const primary = localBase + 'mdc-core.css' + q;
    const fallback = remoteBase ? (remoteBase + 'mdc-core.css' + q) : '';
    const sameUrl = !fallback || canonicalUrl(primary) === canonicalUrl(fallback);

    if (skipLocal && fallback) {
      return mountStylesheet(fallback, 5000).then((ok) => {
        _cssLoaded = ok;
        status.cssSource = ok ? 'remote' : 'failed';
        return status.cssSource;
      });
    }

    return mountStylesheet(primary, 5000).then((ok) => {
      if (ok) {
        _cssLoaded = true;
        status.cssSource = 'local';
        return 'local';
      }
      if (sameUrl) {
        status.cssSource = 'failed';
        return 'failed';
      }
      return mountStylesheet(fallback, 5000).then((fbOk) => {
        _cssLoaded = fbOk;
        status.cssSource = fbOk ? 'remote' : 'failed';
        return status.cssSource;
      });
    });
  }

  function waitDom() {
    if (document.readyState !== 'loading') return Promise.resolve();
    return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }

  let _localHits = 0, _remoteHits = 0;

  function load(opts) {
    const o = opts || global.MDC_CORE_BOOT || {};
    const ver = (o.pinVersion && o.version) ? o.version : maxSemver(DEFAULT_VERSION, o.version);
    const q = ver ? '?v=' + encodeURIComponent(ver) : '';
    const localBase = normBase(o.localBase || status.localBase || '../engine/');
    const remoteBase = normBase(o.remoteBase || status.remoteBase || DEFAULT_REMOTE);
    const reqMods = (o.modules === 'all' || !Array.isArray(o.modules))
      ? ALL_ORDER
      : o.modules;

    const pendingKeys = [];
    for (let i = 0; i < reqMods.length; i++) {
      const key = String(reqMods[i] || '').trim();
      if (key && !_loadedKeys.has(key) && pendingKeys.indexOf(key) === -1) pendingKeys.push(key);
    }
    const needCss = o.css !== false && !_cssLoaded;
    if (_loadPromise && !pendingKeys.length && !needCss) return _loadPromise;

    // If loader itself fell back to remoteBase, skip 21 local 404 probes
    const skipLocal = Boolean(
      remoteBase &&
      loaderSrc &&
      loaderSrc.indexOf(remoteBase) === 0 &&
      canonicalUrl(localBase) !== canonicalUrl(remoteBase)
    );

    status.version = ver;
    status.localBase = localBase;
    status.remoteBase = remoteBase;

    const tasks = [];
    if (_loadPromise) tasks.push(_loadPromise);
    if (needCss) tasks.push(loadCSS(localBase, remoteBase, q, skipLocal));

    for (let i = 0; i < pendingKeys.length; i++) {
      const key = pendingKeys[i];
      const rel = MODULE_FILES[key] || (key.endsWith('.js') ? key : null);
      if (!rel) continue;

      const primary = localBase + rel + q;
      const fallback = remoteBase ? (remoteBase + rel + q) : '';
      const sameUrl = !fallback || canonicalUrl(primary) === canonicalUrl(fallback);

      if (skipLocal && fallback) {
        tasks.push(
          loadScript(fallback)
            .then(() => { _loadedKeys.add(key); _remoteHits++; status.loaded.push(key); })
            .catch(() => { status.failed.push(key); })
        );
      } else {
        tasks.push(
          loadScript(primary)
            .then(() => { _loadedKeys.add(key); _localHits++; status.loaded.push(key); })
            .catch(() => {
              if (sameUrl) { status.failed.push(key); return; }
              return loadScript(fallback)
                .then(() => { _loadedKeys.add(key); _remoteHits++; status.loaded.push(key); })
                .catch(() => { status.failed.push(key); });
            })
        );
      }
    }

    _loadPromise = Promise.all(tasks).then(() => waitDom()).then(() => {
      if (status.failed.length && !status.loaded.length) status.source = 'failed';
      else if (_localHits && _remoteHits) status.source = 'mixed';
      else if (_remoteHits) status.source = 'remote';
      else status.source = 'local';

      if (status.source !== 'failed') {
        global.MDCCoreReady = true;
        const evt = typeof CustomEvent === 'function'
          ? new CustomEvent('mdc-core-ready', { detail: status })
          : new Event('mdc-core-ready');
        global.dispatchEvent(evt);
      }
      return status;
    });

    return _loadPromise;
  }

  function ready(cb) {
    const p = _loadPromise || load(global.MDC_CORE_BOOT);
    if (typeof cb === 'function') p.then(() => cb(status, global.MDCCore));
    return p;
  }

  global.MDCCoreLoader = Object.freeze({
    VERSION: DEFAULT_VERSION,
    DEFAULT_REMOTE,
    MODULE_FILES,
    MODULE_MAP: MODULE_FILES,
    ALL_MODULES: ALL_ORDER,
    status,
    load,
    ready
  });

  if (global.MDC_CORE_BOOT) load(global.MDC_CORE_BOOT);
})(typeof window !== 'undefined' ? window : globalThis);

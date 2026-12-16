/**
 * MDC Core — Procedural Web Audio Facade (Compressor, Cached Noise Buffer, Rate-Limiter & Haptics)
 * Zero cross-dependencies (C_e = 0). Includes AbortController unlock lifecycle, visibility suspend, and destroy().
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});
  const PENTA = Object.freeze([392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]);

  function createAudio(opts = {}) {
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;

    const api = {
      ctx: null, master: null, noiseBuf: null,
      enabled: opts.enabled !== false,
      haptics: opts.haptics !== false,
      volume: opts.volume !== undefined ? opts.volume : 0.85,
      _cues: new Map(),

      unlock() {
        try {
          if (!api.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            const ctx = new AC();
            api.ctx = ctx;

            api.master = ctx.createGain();
            api.master.gain.value = api.enabled ? api.volume : 0.0001;

            if (typeof ctx.createDynamicsCompressor === 'function') {
              const comp = ctx.createDynamicsCompressor();
              comp.threshold.value = -14; comp.knee.value = 18;
              comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.12;
              api.master.connect(comp);
              comp.connect(ctx.destination);
            } else {
              api.master.connect(ctx.destination);
            }

            // Single pre-allocated 1-second white-noise buffer
            const sr = ctx.sampleRate || 48000;
            const buf = ctx.createBuffer(1, sr, sr);
            const ch = buf.getChannelData(0);
            for (let i = 0; i < sr; i++) ch[i] = Math.random() * 2 - 1;
            api.noiseBuf = buf;
          }
          if (api.ctx.state === 'suspended' && !document.hidden) {
            api.ctx.resume().catch(() => {});
          }
          return true;
        } catch (_) { api.ctx = null; return false; }
      },

      setEnabled(on) {
        api.enabled = !!on;
        if (api.master && api.ctx) {
          api.master.gain.setTargetAtTime(api.enabled ? api.volume : 0.0001, api.ctx.currentTime, 0.015);
        }
      },

      setHaptics(on) { api.haptics = !!on; },

      setVolume(v) {
        api.volume = v < 0 ? 0 : v > 1 ? 1 : v;
        if (api.master && api.ctx && api.enabled) {
          api.master.gain.setTargetAtTime(api.volume, api.ctx.currentTime, 0.015);
        }
      },

      canPlay(key, minMs) {
        const now = performance.now();
        if (now - (api._cues.get(key) || 0) < minMs) return false;
        api._cues.set(key, now);
        return true;
      },

      vibrate(pattern) {
        if (!api.haptics || !navigator.vibrate) return;
        try { navigator.vibrate(pattern); } catch (_) {}
      },

      _route(node, pan) {
        if (pan && Math.abs(pan) > 0.02 && typeof api.ctx.createStereoPanner === 'function') {
          const p = api.ctx.createStereoPanner();
          p.pan.value = pan < -1 ? -1 : pan > 1 ? 1 : pan;
          node.connect(p); p.connect(api.master);
        } else {
          node.connect(api.master);
        }
      },

      tone(f1, f2, dur = 0.08, type = 'triangle', vol = 0.1, pan = 0, delay = 0) {
        if (!api.enabled || !api.unlock()) return;
        const safeDur = dur > 0.005 ? dur : 0.005;
        const safeVol = vol > 0.002 ? vol : 0.002;
        try {
          const t = api.ctx.currentTime + (delay > 0 ? delay : 0);
          const o = api.ctx.createOscillator(), g = api.ctx.createGain();
          o.type = type;
          o.frequency.setValueAtTime(f1 > 20 ? f1 : 20, t);
          o.frequency.exponentialRampToValueAtTime(f2 > 20 ? f2 : 20, t + safeDur);
          g.gain.setValueAtTime(safeVol, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + safeDur);
          o.connect(g); api._route(g, pan);
          o.start(t); o.stop(t + safeDur + 0.015);
        } catch (_) {}
      },

      noise(dur = 0.16, vol = 0.11, lpHz = 1200, pan = 0, delay = 0) {
        if (!api.enabled || !api.unlock() || !api.noiseBuf) return;
        const safeDur = dur > 0.005 ? (dur < 0.95 ? dur : 0.95) : 0.005;
        const safeVol = vol > 0.002 ? vol : 0.002;
        try {
          const t = api.ctx.currentTime + (delay > 0 ? delay : 0);
          const src = api.ctx.createBufferSource();
          src.buffer = api.noiseBuf;
          const g = api.ctx.createGain();
          g.gain.setValueAtTime(safeVol, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + safeDur);
          if (lpHz > 0 && typeof api.ctx.createBiquadFilter === 'function') {
            const f = api.ctx.createBiquadFilter();
            f.type = 'lowpass'; f.frequency.value = lpHz;
            src.connect(f); f.connect(g);
          } else {
            src.connect(g);
          }
          api._route(g, pan);
          src.start(t, Math.random() * Math.max(0.02, 1 - safeDur), safeDur + 0.01);
        } catch (_) {}
      },

      arpeggio(freqs, step = 0.045, dur = 0.11, type = 'triangle', vol = 0.1, pan = 0) {
        for (let i = 0; i < freqs.length; i++) api.tone(freqs[i], freqs[i] * 1.03, dur, type, vol, pan, i * step);
      },

      playLaser(pan = 0, heavy = false) {
        if (api.canPlay('lsr', 45)) api.tone(heavy ? 1120 : 780, 210, heavy ? 0.09 : 0.055, heavy ? 'sawtooth' : 'square', heavy ? 0.08 : 0.06, pan);
      },
      playExplosion(pan = 0, big = false) {
        if (!api.canPlay(big ? 'xpb' : 'xps', 50)) return;
        api.tone(big ? 115 : 175, 26, big ? 0.32 : 0.15, 'sawtooth', big ? 0.15 : 0.10, pan);
        api.noise(big ? 0.28 : 0.12, big ? 0.14 : 0.08, big ? 800 : 1400, pan);
      },
      playHit(pan = 0) {
        if (api.canPlay('hit', 40)) api.tone(300, 120, 0.05, 'triangle', 0.07, pan);
      },
      playPop(combo = 1, pan = 0) {
        if (!api.canPlay('pop', 35)) return;
        const idx = combo < 1 ? 0 : combo > PENTA.length ? PENTA.length - 1 : (combo | 0) - 1;
        api.tone(PENTA[idx], PENTA[idx] * 1.15, 0.11, 'sine', 0.11, pan);
      },
      playPickup(pan = 0) { if (api.canPlay('pkp', 65)) api.arpeggio([523.25, 659.25, 783.99, 1046.5], 0.042, 0.11, 'triangle', 0.095, pan); },
      playWarp(pan = 0)   { if (api.canPlay('wrp', 90)) api.tone(240, 1140, 0.20, 'sine', 0.11, pan); },
      playAlarm() {
        if (!api.canPlay('alm', 350)) return;
        api.tone(420, 860, 0.18, 'sawtooth', 0.11);
        api.tone(860, 420, 0.18, 'sawtooth', 0.11, 0, 0.19);
      },
      playVictory() { api.arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.075, 0.24, 'triangle', 0.12); },

      destroy() {
        if (ac) ac.abort();
        else {
          window.removeEventListener('pointerdown', once, true);
          window.removeEventListener('keydown', once, true);
          document.removeEventListener('visibilitychange', onVis);
        }
        api._cues.clear();
        if (api.ctx && typeof api.ctx.close === 'function') {
          api.ctx.close().catch(() => {});
        }
        api.ctx = null;
        api.master = null;
        api.noiseBuf = null;
      }
    };

    const once = () => {
      if (api.unlock()) {
        window.removeEventListener('pointerdown', once, true);
        window.removeEventListener('keydown', once, true);
      }
    };

    const onVis = () => {
      if (!api.ctx) return;
      if (document.hidden && api.ctx.state === 'running') {
        api.ctx.suspend().catch(() => {});
      } else if (!document.hidden && api.enabled && api.ctx.state === 'suspended') {
        api.ctx.resume().catch(() => {});
      }
    };

    const capOpts = ac ? { capture: true, signal: ac.signal } : true;
    const visOpts = ac ? { signal: ac.signal } : undefined;
    window.addEventListener('pointerdown', once, capOpts);
    window.addEventListener('keydown', once, capOpts);
    document.addEventListener('visibilitychange', onVis, visOpts);
    return api;
  }

  NS.Audio = Object.freeze({ create: createAudio });
})(typeof window !== 'undefined' ? window : globalThis);

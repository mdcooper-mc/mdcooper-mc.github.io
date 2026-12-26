/*!
 * mdc-core-audio.js v2.2.0 — 48 kHz Studio Web Audio Engine for MDC Core.
 * 100% backwards-compatible with v1.x / v2.1.x + new musicBus, convolver reverb,
 * Acorn 8-bit log PCM LUT, Paul Kellet pink-noise buffer, saturation curve & 50 Hz tracker.
 */
(function (global) {
  'use strict';
  const NS = (global.MDCCore = global.MDCCore || {});

  const ACORN_LOG_LUT = (() => {
    const lut = new Float32Array(256);
    for (let b = 0; b < 256; b++) {
      const sign = (b & 1) ? -1 : 1;
      const m = (b >> 1) & 0x0F;
      const c = (b >> 5) & 0x07;
      lut[b] = (sign * ((((m << 1) + 33) << c) - 33)) / 4063.0;
    }
    return lut;
  })();

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function createPinkNoiseBuffer(ctx, seconds) {
    const sr = (ctx && ctx.sampleRate) || 48000;
    const len = Math.max(1024, Math.floor(sr * (seconds || 3.0)));
    const buf = ctx.createBuffer(2, len, sr);
    const xfade = Math.min(2048, (len / 8) | 0);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
        d[i] = Math.max(-1, Math.min(1, pink));
      }
      for (let i = 0; i < xfade; i++) {
        const u = i / xfade;
        d[i] = d[i] * u + d[len - xfade + i] * (1 - u);
      }
    }
    return buf;
  }

  function createSaturationCurve(drive) {
    const d = drive != null ? drive : 2.2;
    const n = 256, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * d);
    }
    return curve;
  }

  function buildReverbIR(ctx, seconds) {
    try {
      const sr = ctx.sampleRate || 48000;
      const len = Math.floor(sr * (seconds || 0.85));
      const ir = ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8) * 0.34;
      }
      return ir;
    } catch (_) {
      return null;
    }
  }

  function createAudio(opts) {
    const o = opts || {};
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const cueTimes = new Map();

    const api = {
      ctx: null,
      master: null,
      comp: null,
      sfxBus: null,
      musicBus: null,
      reverbNode: null,
      noiseBuf: null,
      logNoiseBuf: null,
      enabled: o.enabled !== false,
      musicEnabled: o.musicEnabled !== false,
      haptics: o.haptics !== false,
      volume: o.volume != null ? o.volume : 0.85,
      musicVolume: o.musicVolume != null ? o.musicVolume : 0.36,
      useReverb: !!o.reverb,
      unlocked: false,
      maxVoices: Math.max(4, (o.maxVoices | 0) || 40),
      activeVoices: 0,

      unlock() {
        try {
          if (!api.ctx) {
            const AC = global.AudioContext || global.webkitAudioContext;
            if (!AC) return false;
            const c = new AC();
            api.ctx = c;
            const sr = c.sampleRate || 48000;

            api.master = c.createGain();
            api.master.gain.value = 0.94;
            if (c.createDynamicsCompressor) {
              api.comp = c.createDynamicsCompressor();
              api.comp.threshold.value = -14;
              api.comp.knee.value = 14;
              api.comp.ratio.value = 3.5;
              api.comp.attack.value = 0.003;
              api.comp.release.value = 0.14;
              api.master.connect(api.comp);
              api.comp.connect(c.destination);
            } else {
              api.master.connect(c.destination);
            }

            api.sfxBus = c.createGain();
            api.sfxBus.gain.value = api.enabled ? api.volume : 0.0001;
            api.sfxBus.connect(api.master);

            api.musicBus = c.createGain();
            api.musicBus.gain.value = api.musicEnabled ? api.musicVolume : 0.0001;
            api.musicBus.connect(api.master);

            if (api.useReverb && c.createConvolver) {
              const ir = buildReverbIR(c, 0.88);
              if (ir) {
                api.reverbNode = c.createConvolver();
                api.reverbNode.buffer = ir;
                const send = c.createGain();
                send.gain.value = 0.24;
                api.musicBus.connect(send);
                send.connect(api.reverbNode);
                api.reverbNode.connect(api.master);
              }
            }

            // Cached 1s white noise + 1.4s Acorn log-PCM noise buffers
            const len = Math.floor(sr * 1.0);
            api.noiseBuf = c.createBuffer(1, len, sr);
            const wd = api.noiseBuf.getChannelData(0);
            for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

            const lLen = Math.floor(sr * 1.4);
            api.logNoiseBuf = c.createBuffer(1, lLen, sr);
            const ld = api.logNoiseBuf.getChannelData(0);
            for (let i = 0; i < lLen; i++) ld[i] = ACORN_LOG_LUT[(Math.random() * 256) | 0];
          }
          if (api.ctx.state === 'suspended' || api.ctx.state === 'interrupted') {
            api.ctx.resume().catch(() => {});
          }
          if (!api.unlocked && api.ctx) {
            const kick = api.ctx.createBuffer(1, 1, api.ctx.sampleRate || 48000);
            const src = api.ctx.createBufferSource();
            src.buffer = kick; src.connect(api.ctx.destination); src.start(0);
            api.unlocked = true;
          }
          return true;
        } catch (_) {
          return false;
        }
      },

      getContext() { return api.ctx; },
      getSfxBus() { return api.sfxBus; },
      getMusicBus() { return api.musicBus; },
      getLogNoiseBuffer() { return api.logNoiseBuf || api.noiseBuf; },

      setEnabled(on) {
        api.enabled = !!on;
        if (api.enabled) api.unlock();
        if (api.ctx && api.sfxBus) {
          api.sfxBus.gain.setTargetAtTime(api.enabled ? api.volume : 0.0001, api.ctx.currentTime, 0.02);
        }
      },

      setMusicEnabled(on) {
        api.musicEnabled = !!on;
        if (api.musicEnabled) api.unlock();
        if (api.ctx && api.musicBus) {
          api.musicBus.gain.setTargetAtTime(api.musicEnabled ? api.musicVolume : 0.0001, api.ctx.currentTime, 0.02);
        }
      },

      setVolume(v) {
        api.volume = Math.max(0, Math.min(1.2, v));
        if (api.ctx && api.sfxBus && api.enabled) {
          api.sfxBus.gain.setTargetAtTime(api.volume, api.ctx.currentTime, 0.02);
        }
      },

      setMusicVolume(v) {
        api.musicVolume = Math.max(0, Math.min(1.0, v));
        if (api.ctx && api.musicBus && api.musicEnabled) {
          api.musicBus.gain.setTargetAtTime(api.musicVolume, api.ctx.currentTime, 0.02);
        }
      },

      setHaptics(on) { api.haptics = !!on; },

      vibrate(pattern) {
        if (!api.haptics || !global.navigator || !global.navigator.vibrate) return;
        try { global.navigator.vibrate(pattern || 18); } catch (_) {}
      },

      canPlay(key, minMs) {
        if (!api.enabled) return false;
        if (!api.ctx) api.unlock();
        if (!api.ctx || !api.sfxBus) return false;
        if (api.ctx.state === 'suspended') api.ctx.resume().catch(() => {});
        const now = performance.now();
        const prev = cueTimes.get(key) || 0;
        if (now - prev < (minMs || 45)) return false;
        cueTimes.set(key, now);
        return true;
      },

      _connectPan(node, bus, pan) {
        try {
          if (api.ctx && api.ctx.createStereoPanner) {
            const p = api.ctx.createStereoPanner();
            p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan || 0)), api.ctx.currentTime);
            node.connect(p); p.connect(bus); return p;
          }
        } catch (_) {}
        node.connect(bus);
        return null;
      },

      _playToneOnBus(bus, f1, f2, dur, type, vol, pan, delay, detune) {
        if (!api.ctx || !bus || api.activeVoices >= api.maxVoices) return;
        try {
          const t0 = api.ctx.currentTime + (delay || 0);
          const d = Math.max(0.015, dur || 0.08);
          const o = api.ctx.createOscillator(), g = api.ctx.createGain();
          o.type = type || 'triangle';
          if (detune) o.detune.value = detune;
          o.frequency.setValueAtTime(Math.max(20, f1 || 440), t0);
          if (f2 != null && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(22, f2), t0 + d);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(Math.max(0.001, vol != null ? vol : 0.10), t0 + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
          o.connect(g);
          const panner = api._connectPan(g, bus, pan);
          api.activeVoices++;
          o.onended = () => {
            api.activeVoices = Math.max(0, api.activeVoices - 1);
            try { o.disconnect(); } catch (_) {}
            try { g.disconnect(); } catch (_) {}
            if (panner) { try { panner.disconnect(); } catch (_) {} }
          };
          o.start(t0); o.stop(t0 + d + 0.02);
        } catch (_) {}
      },

      _playNoiseOnBus(bus, dur, vol, f0, f1, pan, delay, fType, useLog) {
        const buf = useLog ? (api.logNoiseBuf || api.noiseBuf) : api.noiseBuf;
        if (!api.ctx || !bus || !buf || api.activeVoices >= api.maxVoices) return;
        try {
          const t0 = api.ctx.currentTime + (delay || 0);
          const d = Math.max(0.015, dur || 0.14);
          const s = api.ctx.createBufferSource(); s.buffer = buf;
          const flt = api.ctx.createBiquadFilter();
          flt.type = fType || 'lowpass';
          flt.frequency.setValueAtTime(Math.max(40, f0 || 1200), t0);
          if (f1 != null && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + d);
          const g = api.ctx.createGain();
          g.gain.setValueAtTime(Math.max(0.001, vol != null ? vol : 0.11), t0);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + d);
          s.connect(flt); flt.connect(g);
          const panner = api._connectPan(g, bus, pan);
          api.activeVoices++;
          s.onended = () => {
            api.activeVoices = Math.max(0, api.activeVoices - 1);
            try { s.disconnect(); } catch (_) {}
            try { flt.disconnect(); } catch (_) {}
            try { g.disconnect(); } catch (_) {}
            if (panner) { try { panner.disconnect(); } catch (_) {} }
          };
          s.start(t0); s.stop(t0 + d + 0.02);
        } catch (_) {}
      },

      // Standard v1/v2.1 SFX primitives
      tone(f1, f2, dur, type, vol, pan, delay, detune) {
        if (!api.enabled) return;
        if (!api.ctx) api.unlock();
        api._playToneOnBus(api.sfxBus, f1, f2, dur, type, vol, pan, delay, detune);
      },

      noise(dur, vol, lpHz, pan, delay, endHz, fType) {
        if (!api.enabled) return;
        if (!api.ctx) api.unlock();
        api._playNoiseOnBus(api.sfxBus, dur, vol, lpHz || 1200, endHz != null ? endHz : lpHz, pan, delay, fType || 'lowpass', true);
      },

      // Explicit Music Bus primitives (v2.2.0)
      musicTone(f1, f2, dur, type, vol, pan, detune) {
        if (!api.musicEnabled || !api.ctx || api.ctx.state !== 'running') return;
        api._playToneOnBus(api.musicBus, f1, f2, dur, type, vol, pan, 0, detune);
      },

      musicNoise(dur, vol, f0, f1, pan, fType) {
        if (!api.musicEnabled || !api.ctx || api.ctx.state !== 'running') return;
        api._playNoiseOnBus(api.musicBus, dur, vol, f0 || 4800, f1 != null ? f1 : 900, pan, 0, fType || 'bandpass', true);
      },

      arpeggio(freqs, step, dur, type, vol, pan) {
        if (!api.enabled || !Array.isArray(freqs)) return;
        if (!api.ctx) api.unlock();
        const st = step != null ? step : 0.045;
        for (let i = 0; i < freqs.length; i++) {
          api._playToneOnBus(api.sfxBus, freqs[i], freqs[i] * 1.015, dur || 0.11, type || 'triangle', vol != null ? vol : 0.11, pan, i * st, 0);
        }
      },

      playLaser(pan, heavy) {
        if (!api.canPlay(heavy ? 'laserH' : 'laser', heavy ? 90 : 50)) return;
        if (heavy) {
          api.tone(1120, 180, 0.16, 'sawtooth', 0.14, pan);
          api.tone(560, 95, 0.14, 'square', 0.08, pan);
        } else {
          api.tone(760, 210, 0.065, 'square', 0.10, pan);
        }
      },

      playExplosion(pan, big) {
        if (!api.canPlay(big ? 'explB' : 'expl', big ? 120 : 68)) return;
        api.tone(big ? 105 : 92, big ? 24 : 34, big ? 0.34 : 0.24, 'sawtooth', big ? 0.19 : 0.15, pan);
        api.noise(big ? 0.32 : 0.22, big ? 0.22 : 0.17, big ? 2100 : 1500, pan, 0, big ? 85 : 130);
        if (big) api.vibrate(45);
      },

      playHit(pan) {
        if (!api.canPlay('hit', 38)) return;
        api.tone(250, 95, 0.045, 'square', 0.085, pan);
      },

      playPop(combo, pan) {
        if (!api.canPlay('pop', 45)) return;
        const f = 460 + Math.min(10, combo || 1) * 75;
        api.tone(f, f * 1.35, 0.07, 'triangle', 0.11, pan);
      },

      playPickup(pan) {
        if (!api.canPlay('pickup', 85)) return;
        api.arpeggio([660, 880, 1175], 0.045, 0.095, 'triangle', 0.13, pan);
      },

      playWarp(pan) {
        if (!api.canPlay('warp', 95)) return;
        api.tone(240, 1180, 0.18, 'sine', 0.13, pan);
        api.tone(480, 1520, 0.16, 'triangle', 0.09, pan);
      },

      playAlarm() {
        if (!api.canPlay('alarm', 260)) return;
        for (let k = 0; k < 3; k++) {
          api.tone(660, 320, 0.16, 'sawtooth', 0.13, k % 2 === 0 ? -0.55 : 0.55, k * 0.20);
        }
      },

      playVictory() {
        if (!api.canPlay('victory', 200)) return;
        api.arpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.055, 0.16, 'triangle', 0.14, 0);
      },

      createTracker(cfg) {
        const c = cfg || {};
        const bass = c.bass || [];
        const lead = c.lead || [];
        const bossLead = c.bossLead || lead;
        const chords = c.chords || [];
        let tick = 0, row = 0;
        return {
          reset() { tick = 0; row = 0; },
          tick50Hz(isPlaying, bossActive, fast) {
            if (!api.musicEnabled || !api.ctx || api.ctx.state !== 'running' || !isPlaying) return;
            tick++;
            const stepLen = fast ? (c.fastStep || 5) : (c.normalStep || 6);
            if (chords.length && tick % 2 === 0) {
              const ch = chords[(row >> 2) % chords.length];
              const note = ch[(tick >> 1) % ch.length] + (bossActive ? 12 : 0);
              const f = midiToFreq(note);
              api.musicTone(f, f, 0.052, 'triangle', bossActive ? 0.08 : 0.095, 0.42, 0);
            }
            if (tick < stepLen) return;
            tick = 0;
            const r = row % Math.max(1, bass.length || lead.length || 32);
            row++;
            if (bass.length && bass[r] > 0) {
              const bf = midiToFreq(bass[r]);
              api.musicTone(bf, bf * 0.99, 0.12, 'sawtooth', 0.21, -0.18, 0);
            }
            if ((r & 3) === 0) api.musicTone(132, 36, 0.09, 'sine', 0.28, -0.05, 0);
            if ((r & 3) === 2) {
              api.musicTone(220, 118, 0.075, 'triangle', 0.14, 0.22, 0);
              api.musicNoise(0.09, 0.14, 5200, 950, 0.34, 'bandpass');
            } else {
              api.musicNoise(0.025, 0.055, 7800, 4400, 0.38, 'highpass');
            }
            const lArr = bossActive ? bossLead : lead;
            if (lArr.length && lArr[r] > 0) {
              const lf = midiToFreq(lArr[r]);
              api.musicTone(lf * 0.993, lf, 0.22, 'sawtooth', 0.13, 0.16, -6);
              api.musicTone(lf * 1.005, lf, 0.22, 'square', 0.075, -0.16, 7);
            }
          }
        };
      },

      destroy() {
        if (ac) ac.abort();
        if (api.ctx && typeof api.ctx.close === 'function') api.ctx.close().catch(() => {});
        api.ctx = api.master = api.comp = api.sfxBus = api.musicBus = api.reverbNode = api.noiseBuf = api.logNoiseBuf = null;
      }
    };

    const once = () => {
      if (api.unlock()) {
        global.removeEventListener('pointerdown', once, true);
        global.removeEventListener('keydown', once, true);
      }
    };
    const onVis = () => {
      if (!api.ctx) return;
      if (document.hidden && api.ctx.state === 'running') api.ctx.suspend().catch(() => {});
      else if (!document.hidden && (api.enabled || api.musicEnabled) && api.ctx.state === 'suspended') api.ctx.resume().catch(() => {});
    };

    const capOpts = ac ? { capture: true, signal: ac.signal } : true;
    const visOpts = ac ? { signal: ac.signal } : undefined;
    global.addEventListener('pointerdown', once, capOpts);
    global.addEventListener('keydown', once, capOpts);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis, visOpts);
    return api;
  }

  NS.Audio = Object.freeze({
    ACORN_LOG_LUT,
    midiToFreq,
    createPinkNoiseBuffer,
    createSaturationCurve,
    create: createAudio
  });
})(typeof window !== 'undefined' ? window : globalThis);

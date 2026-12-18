/**
 * MDC Core — Constants & Canonical 1–4P Tabletop Identities (v2.1.1)
 * Zero cross-dependencies (C_e = 0). Can be loaded in any order.
 */
(function (global) {
  'use strict';
  const NS = global.MDCCore || (global.MDCCore = {});

  NS.VERSION = '2.1.1';

  NS.PLAYERS = Object.freeze([
    Object.freeze({ id: 0, tag: 'P1', name: 'CYAN',  colour: '#00f0ff', dark: '#0369a1', glow: 'rgba(0, 240, 255, 0.52)',  rot180: false }),
    Object.freeze({ id: 1, tag: 'P2', name: 'ROSE',  colour: '#ff2e93', dark: '#9f1239', glow: 'rgba(255, 46, 147, 0.52)', rot180: true  }),
    Object.freeze({ id: 2, tag: 'P3', name: 'LIME',  colour: '#39ff14', dark: '#15803d', glow: 'rgba(57, 255, 20, 0.52)',  rot180: true  }),
    Object.freeze({ id: 3, tag: 'P4', name: 'AMBER', colour: '#ffb800', dark: '#a16207', glow: 'rgba(255, 184, 0, 0.52)',  rot180: false })
  ]);

  NS.DEFAULT_PALETTE = Object.freeze([
    '#00f0ff', '#ff2e93', '#39ff14', '#ffb800',
    '#facc15', '#34d399', '#c084fc', '#ff2a55',
    '#ffffff', '#38bdf8', '#fb923c', '#94a3b8'
  ]);

  NS.EventTypes = Object.freeze({
    NONE: 0, SHOOT: 1, HIT: 2, KILL: 3, EXPLOSION: 4,
    PICKUP: 5, UPGRADE: 6, DASH: 7, WARP: 8, GOAL: 9,
    FRENZY: 10, ALARM: 11, WIN: 12, UI_CLICK: 13
  });
})(typeof window !== 'undefined' ? window : globalThis);

/**
 * MDC Core v2.1.1 — Ambient TypeScript Type Definitions
 * Modern TypeScript 6.0+ compliant (`declare namespace`, strict types, zero deprecated `module` syntax).
 * Drop into your project or reference via `/// <reference path="./mdc-core.d.ts" />` for full IDE autocomplete.
 */

declare namespace MDCCoreLoader {
  export type ModuleKey =
    | 'ns' | 'types' | 'math' | 'pool' | 'spatial' | 'particles'
    | 'events' | 'loop' | 'viewport' | 'audio' | 'settings' | 'ui'
    | 'vector' | 'beautify' | 'controls' | 'ai' | 'lands' | 'weapons' | 'horde';

  export interface LoadOptions {
    /** Module keys (or custom relative paths), comma-separated string, or `'all'`. Default: `'all'`. */
    modules?: ModuleKey[] | string[] | 'all' | string;
    /** Whether to load `mdc-core.css`. Default: `true`. */
    css?: boolean;
    /** Local relative base directory (e.g. `'../arcade/engine/'`). Auto-detected from script tag if omitted. */
    localBase?: string;
    /** Remote fallback base URL. Default: `'https://mdcooper-mc.github.io/arcade/engine/'`. */
    remoteBase?: string;
    /** Cache-busting query string version (e.g. `'2.1.1'`). */
    version?: string;
  }

  export interface LoaderStatus {
    version: string;
    localBase: string;
    remoteBase: string;
    source: 'pending' | 'local' | 'remote' | 'mixed' | 'failed';
    cssSource: 'none' | 'cached' | 'local' | 'remote' | 'failed' | 'timeout';
    loaded: string[];
    failed: string[];
  }

  export const VERSION: string;
  export const DEFAULT_REMOTE: string;
  export const MODULE_MAP: Readonly<Record<ModuleKey, string>>;
  export const ALL_MODULES: readonly ModuleKey[];
  export const status: LoaderStatus;

  export function load(opts?: LoadOptions): Promise<LoaderStatus>;
  export function ready(cb?: (core: typeof MDCCore, status: LoaderStatus) => void): Promise<LoaderStatus>;
}

declare namespace MDCCore {
  export const VERSION: string;

  export interface PlayerIdentity {
    readonly id: 0 | 1 | 2 | 3;
    readonly tag: 'P1' | 'P2' | 'P3' | 'P4';
    readonly name: 'CYAN' | 'ROSE' | 'LIME' | 'AMBER';
    readonly colour: string;
    readonly dark: string;
    readonly glow: string;
    readonly rot180: boolean;
  }

  export const PLAYERS: readonly [PlayerIdentity, PlayerIdentity, PlayerIdentity, PlayerIdentity];
  export const DEFAULT_PALETTE: readonly string[];

  export interface EventTypeMap {
    readonly NONE: 0;
    readonly SHOOT: 1;
    readonly HIT: 2;
    readonly KILL: 3;
    readonly EXPLOSION: 4;
    readonly PICKUP: 5;
    readonly UPGRADE: 6;
    readonly DASH: 7;
    readonly WARP: 8;
    readonly GOAL: 9;
    readonly FRENZY: 10;
    readonly ALARM: 11;
    readonly WIN: 12;
    readonly UI_CLICK: 13;
  }

  export const EventTypes: EventTypeMap;

  /** Structural 2D point / vector contract accepted across all C_e = 0 modules. */
  export interface PointLike { x: number; y: number; }
  export interface DimensionsLike { width: number; height: number; }
  export interface CircleLike extends PointLike { radius: number; }
  export interface RectLike extends PointLike, DimensionsLike {}
  export interface SegmentLike { a: PointLike; b: PointLike; }

  /* ------------------------------------------------------------------------
     Types (mdc-core-types.js)
     ------------------------------------------------------------------------ */
  export namespace Types {
    export class Vec2 implements PointLike {
      static readonly ZERO: Readonly<Vec2>;
      x: number;
      y: number;
      constructor(x?: number, y?: number);
      set(x: number, y: number): this;
      copy(other: PointLike): this;
      add(other: PointLike): this;
      sub(other: PointLike): this;
      scale(s: number): this;
      addScaled(other: PointLike, s: number): this;
      dot(other: PointLike): number;
      lengthSq(): number;
      length(): number;
      normalise(): this;
      equals(other: PointLike, eps?: number): boolean;
      clone(): Vec2;
    }

    export type Point = Vec2;
    export const Point: typeof Vec2;

    export class Dimensions implements DimensionsLike {
      width: number;
      height: number;
      constructor(width?: number, height?: number);
      set(width: number, height: number): this;
      copy(other: DimensionsLike): this;
      area(): number;
      aspect(): number;
      equals(other: DimensionsLike): boolean;
      clone(): Dimensions;
    }

    export class Rect implements RectLike {
      x: number;
      y: number;
      width: number;
      height: number;
      constructor(x?: number, y?: number, width?: number, height?: number);
      set(x: number, y: number, width: number, height: number): this;
      setFromCenter(cx: number, cy: number, width: number, height: number): this;
      containsPoint(pt: PointLike): boolean;
      intersects(other: RectLike): boolean;
      clone(): Rect;
    }

    export class Circle implements CircleLike {
      x: number;
      y: number;
      radius: number;
      constructor(x?: number, y?: number, radius?: number);
      set(x: number, y: number, radius: number): this;
      setAt(pt: PointLike, radius: number): this;
      clone(): Circle;
    }

    export class Segment implements SegmentLike {
      a: Vec2;
      b: Vec2;
      constructor(ax?: number, ay?: number, bx?: number, by?: number);
      setPoints(ptA: PointLike, ptB: PointLike): this;
    }

    export class GameEvent {
      type: number;
      position: Vec2;
      velocity: Vec2;
      value: number;
      colour: number;
      flags: number;
      constructor(type?: number, position?: PointLike, velocity?: PointLike, value?: number, colour?: number, flags?: number);
      set(type: number, position?: PointLike, velocity?: PointLike, value?: number, colour?: number, flags?: number): this;
      reset(): this;
    }

    export class SparkSpec {
      colour: string;
      radius: number;
      life: number;
      speed: number;
      count: number;
      constructor(colour?: string, radius?: number, life?: number, speed?: number, count?: number);
    }

    export class RingSpec {
      colour: string;
      expandSpeed: number;
      life: number;
      startRadius: number;
      constructor(colour?: string, expandSpeed?: number, life?: number, startRadius?: number);
    }
  }

  /* ------------------------------------------------------------------------
     Math (mdc-core-math.js)
     ------------------------------------------------------------------------ */
  export namespace Math {
    export type BoundaryMode = 'wrap' | 'contain' | 'bounce';
    export const TWO_PI: number;
    export const SIN_LUT: Float32Array;
    export function clamp(v: number, lo: number, hi: number): number;
    export function lerp(a: number, b: number, t: number): number;
    export function fastSin(rad: number): number;
    export function fastCos(rad: number): number;
    export function wrapAngle(rad: number): number;
    export function angleDiff(a: number, b: number): number;
    export function lerpAngle(a: number, b: number, t: number): number;
    export function wrapVal(v: number, span: number): number;
    export function wrapDelta(delta: number, span: number): number;
    export function hash2D(ix: number, iy: number, seed?: number): number;
    export function valueNoise2D(x: number, y: number, seed?: number): number;
    export function fbm2D(x: number, y: number, seed?: number): number;
    export function mulberry32(seed: number): () => number;
    export function swapPop<T>(arr: T[], idx: number): T | undefined;
    export function distSq(ptA: PointLike, ptB: PointLike): number;
    export function wrapPoint<T extends PointLike>(pt: T, bounds: DimensionsLike): T;
    /** Enforces wrap/contain/bounce bounds; returns bitmask (0=inside, 1=X hit, 2=Y hit, 3=both). */
    export function applyBounds(pt: PointLike, vel: PointLike | null, bounds: DimensionsLike, mode?: BoundaryMode, radius?: number, restitution?: number): number;
    export function torusDelta<T extends PointLike>(ptA: PointLike, ptB: PointLike, bounds: DimensionsLike, outVec: T): T;
    export function torusDistSq(ptA: PointLike, ptB: PointLike, bounds: DimensionsLike): number;
    export function torusAngle(ptA: PointLike, ptB: PointLike, bounds: DimensionsLike): number;
    export function intersectsCircle(circleA: CircleLike, circleB: CircleLike): boolean;
    export function closestPointOnSegment(pt: PointLike, seg: SegmentLike, outPt: PointLike): number;
    export function resolveCircleRect(circle: CircleLike, rect: RectLike): boolean;
  }

  /* ------------------------------------------------------------------------
     Pool (mdc-core-pool.js)
     ------------------------------------------------------------------------ */
  export namespace Pool {
    export interface PoolStats {
      available: number;
      capacity: number;
      created: number;
      maxCap: number;
    }

    export class ObjectPool<T> {
      constructor(factoryFn: () => T, resetFn?: (obj: T) => void, initialCap?: number, maxCap?: number);
      acquire(): T;
      release(obj: T): void;
      stats(): PoolStats;
    }

    export class SparseSet {
      readonly capacity: number;
      readonly dense: Int32Array;
      readonly sparse: Int32Array;
      count: number;
      constructor(maxId?: number);
      has(id: number): boolean;
      indexOf(id: number): number;
      add(id: number): number;
      remove(id: number): number;
      clear(): void;
    }

    export function createObjectPool<T>(factory: () => T, reset?: (obj: T) => void, initCap?: number, maxCap?: number): ObjectPool<T>;
    export function createSparseSet(maxId?: number): SparseSet;
  }

  /* ------------------------------------------------------------------------
     Spatial (mdc-core-spatial.js)
     ------------------------------------------------------------------------ */
  export namespace Spatial {
    export class CSRGrid {
      readonly maxEntities: number;
      count: number;
      cols: number;
      rows: number;
      cellSize: number;
      constructor(worldSize: DimensionsLike, cellSize?: number, maxEntities?: number);
      resize(worldSize: DimensionsLike, cellSize?: number): void;
      clear(): void;
      insert(id: number, point: PointLike): void;
      build(): void;
      /** Unrolled 3x3 stencil query. Return `false` from visitor to stop early. */
      query(point: PointLike, visitor: (entityId: number) => boolean | void): void;
    }

    export function createGrid(worldSize: DimensionsLike, cellSize?: number, maxEntities?: number): CSRGrid;
  }

  /* ------------------------------------------------------------------------
     Particles (mdc-core-particles.js)
     ------------------------------------------------------------------------ */
  export namespace Particles {
    export class SparkPool {
      readonly capacity: number;
      count: number;
      palette: string[];
      constructor(capacity?: number, palette?: string[]);
      registerColour(hex: string): number;
      clear(): void;
      spawn(pos: PointLike, vel: PointLike, spec: Types.SparkSpec): void;
      burst(origin: PointLike, spec: Types.SparkSpec, rng?: () => number): void;
      update(dt: number, drag?: number, wrapBounds?: DimensionsLike | null): void;
      render(ctx: CanvasRenderingContext2D): void;
    }

    export class RingPool {
      readonly capacity: number;
      count: number;
      constructor(capacity?: number);
      clear(): void;
      spawn(origin: PointLike, spec: Types.RingSpec): void;
      update(dt: number): void;
      render(ctx: CanvasRenderingContext2D, lineScale?: number): void;
    }

    export class FloatTextPool {
      readonly capacity: number;
      count: number;
      constructor(capacity?: number);
      clear(): void;
      add(origin: PointLike, text: string, colour?: string, rot180?: boolean, life?: number): void;
      update(dt: number): void;
      render(ctx: CanvasRenderingContext2D, fontSize?: number): void;
    }

    export function createSparks(cap?: number, palette?: string[]): SparkPool;
    export function createRings(cap?: number): RingPool;
    export function createFloats(cap?: number): FloatTextPool;
  }

  /* ------------------------------------------------------------------------
     Events (mdc-core-events.js)
     ------------------------------------------------------------------------ */
  export namespace Events {
    export const Types: EventTypeMap;
    export type EventListener = (evt: MDCCore.Types.GameEvent) => void;

    export class EventBus {
      constructor(capacity?: number, maxTypes?: number, scratchEvent?: MDCCore.Types.GameEvent);
      emit(evt: MDCCore.Types.GameEvent): boolean;
      on(type: number, fn: EventListener): () => void;
      off(type: number, fn: EventListener): void;
      clear(): void;
      flush(): void;
      destroy(): void;
    }

    export function create(cap?: number, maxTypes?: number, scratchEvent?: MDCCore.Types.GameEvent): EventBus;
  }

  /* ------------------------------------------------------------------------
     Loop (mdc-core-loop.js)
     ------------------------------------------------------------------------ */
  export namespace Loop {
    export interface LoopOptions {
      onUpdate?: (dt: number, state: LoopState) => void;
      onRender?: (alpha: number, dt: number, state: LoopState) => void;
      onFlushHUD?: () => void;
      onFps?: (fps: number, quality: number, avgFrameMs: number) => void;
      onError?: (err: unknown) => void;
      /** Fixed simulation rate in Hz (e.g. `60`). Set `0` for variable-dt mode. */
      fixedHz?: number;
      maxDt?: number;
      maxSteps?: number;
      budgetMs?: number;
      renderWhenPaused?: boolean;
      /** Maximum screen-shake displacement in CSS px. Default: `9.0`. */
      maxShake?: number;
      /** Enable or disable camera shake at startup. Default: `true`. */
      shakeEnabled?: boolean;
      shakeOffset?: PointLike;
    }

    export interface LoopState {
      running: boolean;
      paused: boolean;
      time: number;
      tick: number;
      fps: number;
      quality: number;
      avgFrameMs: number;
      hitStopT: number;
      shakeMag: number;
      shakeEnabled: boolean;
      readonly shakeOffset: PointLike;
      start(): void;
      stop(): void;
      pause(): void;
      resume(): void;
      hitStop(sec: number): void;
      shake(magnitude: number, directionVec?: PointLike | null): void;
      setShakeEnabled(on: boolean): void;
      destroy(): void;
    }

    export function create(opts?: LoopOptions): LoopState;
  }

  /* ------------------------------------------------------------------------
     Viewport (mdc-core-viewport.js)
     ------------------------------------------------------------------------ */
  export namespace Viewport {
    export interface ViewportOptions {
      container?: Element | string | null;
      worldScale?: number;
      maxDpr?: number;
      view?: DimensionsLike;
      world?: DimensionsLike;
      offset?: PointLike;
      alpha?: boolean;
    }

    export interface ViewportInstance {
      readonly canvas: HTMLCanvasElement;
      readonly ctx: CanvasRenderingContext2D;
      readonly view: DimensionsLike;
      readonly world: DimensionsLike;
      readonly offset: PointLike;
      dpr: number;
      worldScale: number;
      onResize(fn: (vp: ViewportInstance) => void): () => void;
      resize(force?: boolean, notify?: boolean): void;
      setWorldScale(scale: number): void;
      setMaxDpr(maxDpr: number): void;
      clientToScreen<T extends PointLike>(clientPt: PointLike, outPt: T): T;
      clientToWorld<T extends PointLike>(clientPt: PointLike, outPt: T): T;
      worldToScreen<T extends PointLike>(worldPt: PointLike, outPt: T): T;
      applyWorldTransform(): void;
      applyScreenTransform(): void;
      destroy(): void;
    }

    export function create(canvasOrSelector: HTMLCanvasElement | string, opts?: ViewportOptions): ViewportInstance;
    export function getColorLUT(hex: string, steps?: number): readonly string[];
    export function rgbaLUT(lut: readonly string[], alpha: number): string;
    export function clearCaches(): void;
    export function makeOffscreen(size: DimensionsLike, alpha?: boolean): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D };
    export function drawCircle(ctx: CanvasRenderingContext2D, circle: CircleLike): void;
    export function drawRoundRect(ctx: CanvasRenderingContext2D, rect: RectLike, radius?: number): void;
  }

  /* ------------------------------------------------------------------------
     Audio (mdc-core-audio.js)
     ------------------------------------------------------------------------ */
  export namespace Audio {
    export interface AudioOptions {
      enabled?: boolean;
      haptics?: boolean;
      volume?: number;
    }

    export interface AudioFacade {
      ctx: AudioContext | null;
      master: GainNode | null;
      noiseBuf: AudioBuffer | null;
      enabled: boolean;
      haptics: boolean;
      volume: number;
      unlock(): boolean;
      setEnabled(on: boolean): void;
      setHaptics(on: boolean): void;
      setVolume(v: number): void;
      canPlay(key: string, minMs: number): boolean;
      vibrate(pattern: number | number[]): void;
      tone(f1: number, f2: number, dur?: number, type?: OscillatorType, vol?: number, pan?: number, delay?: number): void;
      noise(dur?: number, vol?: number, cutoff?: number, pan?: number): void;
      arpeggio(freqs: number[], step?: number, dur?: number, type?: OscillatorType, vol?: number, pan?: number): void;
      playLaser(pan?: number, heavy?: boolean): void;
      playExplosion(pan?: number, big?: boolean): void;
      playHit(pan?: number): void;
      playPop(step?: number, pan?: number): void;
      playPickup(step?: number, pan?: number): void;
      playWarp(pan?: number): void;
      playAlarm(pan?: number): void;
      playVictory(): void;
      destroy(): void;
    }

    export function create(opts?: AudioOptions): AudioFacade;
  }

  /* ------------------------------------------------------------------------
     Settings (mdc-core-settings.js)
     ------------------------------------------------------------------------ */
  export namespace Settings {
    export type ArenaSizeId = 'large' | 'massive' | 'titan' | 'ridiculous' | 'ludicrous' | 'omega' | 'galactic';
    export type SetupPresetId = 'basic' | 'advanced' | 'hulk' | 'titan' | 'universe' | 'ludicrous';
    export type FieldScope = 'start' | 'pause';

    export interface ArenaSizeDef {
      readonly id: ArenaSizeId;
      readonly label: string;
      readonly short: string;
      readonly scale: number;
    }

    export interface ArenaMetrics {
      id: ArenaSizeId;
      scale: number;
      entityScale: number;
      speedScale: number;
      gridCellSize: number;
      showLocator: boolean;
    }

    export interface SetupPresetDef {
      readonly id: SetupPresetId;
      readonly label: string;
      readonly badge: string;
      readonly accent: string;
      readonly values: Readonly<Record<string, unknown>>;
    }

    export interface StorageAdapter {
      getItem(key: string): string | null;
      setItem(key: string, value: string): void;
      removeItem?(key: string): void;
    }

    export interface FieldSchema {
      key: string;
      type: 'seg' | 'tog' | 'range' | 'slot' | string;
      label: string;
      options?: ReadonlyArray<readonly [unknown, string]>;
      default?: unknown;
      autoValue?: unknown;
      min?: number;
      max?: number;
      step?: number;
      gridCols?: number;
      badge?: string;
      collapsible?: boolean;
      persist?: boolean;
      section?: 'controls' | 'custom';
      group?: string;
      scopes?: FieldScope[];
    }

    export interface SettingsOptions {
      storageKey?: string;
      storage?: StorageAdapter;
      presets?: boolean;
      defaultPreset?: SetupPresetId;
      presetOverrides?: Partial<Record<SetupPresetId, { badge?: string; values?: Record<string, unknown> }>>;
      schema: FieldSchema[];
    }

    export interface SettingsStore {
      get(key: string): any;
      resolve(key: string): any;
      getSlots(key: string): HTMLElement[];
      set(key: string, value: unknown): void;
      toggle(key: string): boolean;
      applyPreset(presetId: SetupPresetId): void;
      resetCustomisations(): void;
      subscribe(key: string, fn: (resolvedValue: any, rawValue: any, key: string) => void): () => void;
      subscribeAny(fn: (key: string, resolvedValue: any, rawValue: any) => void): () => void;
      mountScope(hostOrSelector: HTMLElement | string, scope: FieldScope): void;
      destroy(): void;
    }

    export const ARENA_SIZES: Readonly<Record<ArenaSizeId, ArenaSizeDef>>;
    export const ARENA_SIZE_ORDER: readonly ArenaSizeId[];
    export const SETUP_PRESETS: Readonly<Record<SetupPresetId, SetupPresetDef>>;
    export const SETUP_PRESET_ORDER: readonly SetupPresetId[];
    export const MemoryStorageAdapter: StorageAdapter;

    export const Presets: Readonly<{
      players(o?: Partial<FieldSchema> & { min?: number; max?: number }): FieldSchema;
      controls(o?: Partial<FieldSchema>): FieldSchema;
      pointerMode(o?: Partial<FieldSchema>): FieldSchema;
      keybinds(o?: Partial<FieldSchema>): FieldSchema;
      touchUI(o?: Partial<FieldSchema>): FieldSchema;
      spacing(o?: Partial<FieldSchema>): FieldSchema;
      fatFingers(o?: Partial<FieldSchema>): FieldSchema;
      bots(o?: Partial<FieldSchema>): FieldSchema;
      difficulty(o?: Partial<FieldSchema>): FieldSchema;
      speed(o?: Partial<FieldSchema>): FieldSchema;
      aiFill(o?: Partial<FieldSchema>): FieldSchema;
      arenaSize(o?: Partial<FieldSchema>): FieldSchema;
      edgeWrap(o?: Partial<FieldSchema>): FieldSchema;
      land(o?: Partial<FieldSchema> & { lands?: ReadonlyArray<readonly [string, string]> }): FieldSchema;
      juice(o?: Partial<FieldSchema>): FieldSchema;
      crt(o?: Partial<FieldSchema>): FieldSchema;
      audio(o?: Partial<FieldSchema>): FieldSchema;
      haptics(o?: Partial<FieldSchema>): FieldSchema;
      screenShake(o?: Partial<FieldSchema>): FieldSchema;
    }>;

    export function getArenaScale(sizeIdOrNumber: ArenaSizeId | number): number;
    export function getArenaMetrics(sizeIdOrNumber: ArenaSizeId | number, baseCellSize?: number): ArenaMetrics;
    export function registerWidget(type: string, factoryFn: (...args: any[]) => any): void;
    export function create(opts: SettingsOptions): SettingsStore;
    export function createStandard(opts?: Record<string, any>): SettingsStore;
    export function bindStandard(store: SettingsStore, deps: Record<string, any>): () => void;
  }

  /* ------------------------------------------------------------------------
     UI (mdc-core-ui.js)
     ------------------------------------------------------------------------ */
  export namespace UI {
    export interface DirtyHUD {
      setText(idOrEl: string | Element, value: string | number): void;
      setWidth(idOrEl: string | Element, pct: number): void;
      setClass(idOrEl: string | Element, className: string, on: boolean): void;
      setAttr(idOrEl: string | Element, attr: string, value: string | null): void;
      flush(): void;
      invalidate(): void;
      destroy(): void;
    }

    export interface OverlayMediator {
      show(name: string): void;
      hideAll(): void;
      getActive(): string | null;
    }

    export interface DualBanner {
      show(text: string, borderHex?: string, durationMs?: number, mirrorTop?: boolean): void;
      hide(): void;
      destroy(): void;
    }

    export interface PodiumRow {
      id?: number;
      tag?: string;
      colour?: string;
      score?: number;
      stats?: string;
    }

    export function createDirtyHUD(): DirtyHUD;
    export function createOverlays(map: Record<string, string | Element>, focusFallback?: HTMLElement | null): OverlayMediator;
    export function createDualBanner(bottomId: string, topId?: string): DualBanner;
    export function renderPodium(hostOrId: string | HTMLElement, rows: PodiumRow[]): void;
  }

  /* ------------------------------------------------------------------------
     Vector (mdc-core-vector.js)
     ------------------------------------------------------------------------ */
  export namespace Vector {
    export interface TwoBoneIKOut { joint: PointLike; end: PointLike; }

    export interface SpineOptions {
      count?: number;
      spacing?: number;
      torsoCount?: number;
      maxTorsoBend?: number;
      maxTailBend?: number;
      waveAmp?: number;
      waveFreq?: number;
      widthScale?: number;
      widthProfile?: (t: number) => number;
    }

    export class SpineRig {
      readonly count: number;
      readonly x: Float32Array;
      readonly y: Float32Array;
      readonly ang: Float32Array;
      readonly cos: Float32Array;
      readonly sin: Float32Array;
      readonly rad: Float32Array;
      readonly leftX: Float32Array;
      readonly leftY: Float32Array;
      readonly rightX: Float32Array;
      readonly rightY: Float32Array;
      readonly bounds: CircleLike;
      constructor(opts?: SpineOptions);
      reset(originPt: PointLike, angle?: number): void;
      update(headPt: PointLike, headAngle: number, phase?: number, scale?: number): void;
      traceSilhouette(ctx: CanvasRenderingContext2D): void;
      traceSpineLine(ctx: CanvasRenderingContext2D): void;
      getAnchor<T extends PointLike>(segIdx: number, lateralRatio: number, outPt: T): T;
    }

    export class RibbonTrail {
      readonly capacity: number;
      constructor(capacity?: number);
      clear(): void;
      push(point: PointLike): void;
      render(ctx: CanvasRenderingContext2D, outerHex: string, coreHex: string, width?: number, quality?: number, wrapSkipDist?: number): void;
    }

    export interface BoltSpawnOptions {
      size?: number;
      life?: number;
      style?: number;
      colour?: string;
      spin?: number;
      curve?: number;
      owner?: number;
      team?: number;
    }

    export class BoltPool {
      readonly capacity: number;
      count: number;
      readonly x: Float32Array;
      readonly y: Float32Array;
      readonly vx: Float32Array;
      readonly vy: Float32Array;
      readonly size: Float32Array;
      readonly life: Float32Array;
      readonly invLife: Float32Array;
      readonly spin: Float32Array;
      readonly ang: Float32Array;
      readonly curve: Float32Array;
      readonly style: Uint8Array;
      readonly colIdx: Uint8Array;
      readonly owner: Int16Array;
      readonly team: Int8Array;
      constructor(capacity?: number);
      registerColour(hex: string): number;
      clear(): void;
      spawn(position: PointLike, velocity: PointLike, opts?: BoltSpawnOptions): number;
      update(dt: number, wrapBounds?: DimensionsLike | null): void;
      render(ctx: CanvasRenderingContext2D, quality?: number): void;
    }

    export class WebGL2QuadBatch {
      readonly ready: boolean;
      count: number;
      constructor(canvas: HTMLCanvasElement, maxInstances?: number);
      begin(): void;
      push(point: PointLike, radius: number, r: number, g: number, b: number, alpha?: number): void;
      flush(viewSize: DimensionsLike): void;
      destroy(): void;
    }

    export function getColorLUT(hex: string, steps?: number): readonly string[];
    export function rgbaLUT(lut: readonly string[], alpha: number): string;
    export function getGlowSprite(hex: string, size?: number): HTMLCanvasElement;
    export function getContactShadowSprite(): HTMLCanvasElement;
    export function clearCaches(): void;
    export function drawGlow(ctx: CanvasRenderingContext2D, point: PointLike, radius: number, hex: string, alpha?: number, additive?: boolean): void;
    export function drawContactShadow(ctx: CanvasRenderingContext2D, point: PointLike, width: number, height: number, alpha?: number): void;
    export function strokeBloom(ctx: CanvasRenderingContext2D, tracePathFn: (ctx: CanvasRenderingContext2D) => void, outerHex: string, coreHex: string, baseWidth: number, quality?: number, outerAlpha?: number): void;
    export function shouldDetail(worldRadius: number, screenScale?: number, minPx?: number): boolean;
    export function drawProceduralMonster(ctx: CanvasRenderingContext2D, spec: Record<string, any>, x: number, y: number, ang: number, time: number, scale?: number, state?: Record<string, any> | null): void;
    export function solveTwoBoneIK<T extends TwoBoneIKOut>(rootPt: PointLike, targetPt: PointLike, len1: number, len2: number, bendDir: 1 | -1, outIK: T): T;
    export function createSpine(opts?: SpineOptions): SpineRig;
    export function createRibbon(cap?: number): RibbonTrail;
    export function createBolts(cap?: number): BoltPool;
    export function createWebGL2Batch(canvas: HTMLCanvasElement, max?: number): WebGL2QuadBatch;
  }

  /* ------------------------------------------------------------------------
     Beautify (mdc-core-beautify.js)
     ------------------------------------------------------------------------ */
  export namespace Beautify {
    export type LandPresetId =
      | 'ocean-tactical' | 'volcano-caldera' | 'emerald-forest' | 'frozen-glacier'
      | 'desert-dunes' | 'storm-peaks' | 'obsidian-neon' | 'mythic-ink'
      | 'retro-16bit' | 'toxic-swamp' | 'tabletop-duel';

    export interface BeautifyOptions {
      preset?: LandPresetId | string;
      intensity?: number;
      crt?: boolean;
      crtId?: string;
      size?: DimensionsLike;
      overrides?: Record<string, unknown>;
    }

    export interface JuiceDependencies {
      bus: Events.EventBus;
      audio?: Audio.AudioFacade;
      loop?: Loop.LoopState;
      sparks?: Particles.SparkPool;
      rings?: Particles.RingPool;
      floats?: Particles.FloatTextPool;
      viewport?: Viewport.ViewportInstance;
      eventTypes?: EventTypeMap;
    }

    export interface BeautifyInstance {
      presetName: string;
      profile: Record<string, any>;
      setPreset(name: string, size?: DimensionsLike | null): void;
      setCRT(on: boolean): void;
      setIntensity(val: number): void;
      resize(dimensions: DimensionsLike): void;
      attach(deps: JuiceDependencies): BeautifyInstance;
      update(dt: number): void;
      renderBackground(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, time: number, quality?: number, accentOverride?: string | null): void;
      renderBoundary(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, mode?: Math.BoundaryMode, accentOverride?: string | null): void;
      renderForeground(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, boundaryMode?: Math.BoundaryMode | null, accentOverride?: string | null): void;
      destroy(): void;
    }

    export class BackdropLayer {
      constructor(profile: Record<string, any>);
      setProfile(profile: Record<string, any>, size?: DimensionsLike | null): void;
      bake(size: DimensionsLike): void;
      update(dt: number): void;
      renderBackground(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, time: number, quality?: number, accentOverride?: string | null): void;
      renderBoundary(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, mode?: Math.BoundaryMode, accentOverride?: string | null): void;
      renderForeground(ctx: CanvasRenderingContext2D, targetSize: DimensionsLike, boundaryMode?: Math.BoundaryMode | null, accentOverride?: string | null): void;
      destroy(): void;
    }

    export class JuiceDirector {
      constructor(profile: Record<string, any>, intensity?: number);
      setIntensity(val: number): void;
      attach(deps: JuiceDependencies): void;
      detach(): void;
    }

    export const PRESETS: Record<string, Record<string, any>>;
    export const MOVERS: Record<string, (p: any, dt: number, bounds: any, targets?: any[]) => boolean>;
    export function registerMover(id: string, stepFn: (p: any, dt: number, bounds: any, targets?: any[]) => boolean): void;
    export const LAND_LIST: ReadonlyArray<readonly [LandPresetId, string]>;
    export function registerPreset(name: string, config: Record<string, unknown>): void;
    export function clearCaches(): void;
    export function create(opts?: BeautifyOptions): BeautifyInstance;
  }

  /* ------------------------------------------------------------------------
     Controls (mdc-core-controls.js)
     ------------------------------------------------------------------------ */
  export namespace Controls {
    export type ControlStyle = 'arcade-deck' | 'finger-tow' | 'twin-stick' | 'tactical-direct';
    export type PointerMode = 'auto' | 'mouse-aim' | 'cursor-follow' | 'drag-steer' | 'off';
    export type KeySlot = 'up' | 'down' | 'left' | 'right' | 'act1' | 'act2' | 'act3';
    export type KeyMap = Record<KeySlot, string[]>;

    export interface ButtonDef {
      bit: number;
      label: string;
    }

    export interface PlayerInputState {
      readonly id: number;
      readonly move: PointLike;
      readonly aim: PointLike;
      readonly aimActive: boolean;
      readonly target: PointLike;
      readonly dragStart: PointLike;
      readonly hasTarget: boolean;
      /** Held action bitmask (bit 1 = Act1, bit 2 = Act2, bit 4 = Act3). */
      readonly actions: number;
      /** Rising-edge pressed bitmask for this tick only. */
      readonly pressed: number;
    }

    export interface TurnManager {
      readonly players: number;
      readonly mode: 'turn' | 'simultaneous' | 'frenzy';
      readonly currentPlayer: number;
      readonly streak: number;
      readonly turnAge: number;
      setPlayers(n: number): void;
      setMode(mode: 'turn' | 'simultaneous' | 'frenzy'): void;
      canAct(pIdx: number): boolean;
      commitAction(pIdx: number, keepTurn?: boolean): boolean;
      nextTurn(): number;
      setCurrent(pIdx: number): void;
      update(dt: number): void;
      reset(): void;
    }

    export interface ControlsOptions {
      canvas?: HTMLCanvasElement | string;
      viewport?: Viewport.ViewportInstance;
      container?: HTMLElement | string;
      players?: number;
      style?: ControlStyle;
      pointerMode?: PointerMode;
      touchUI?: 'auto' | 'on' | 'off';
      spacing?: 'compact' | 'wide' | 'extra-wide';
      fatFingers?: boolean;
      active?: boolean;
      turns?: TurnManager | null;
      deadzoneRadius?: number;
      keyStorageKey?: string;
      buttons?: ButtonDef[];
      getEntityPos?: (pIdx: number) => PointLike | null;
      onTap?: (pIdx: number, worldPt: PointLike) => void;
      onDragRelease?: (pIdx: number, startPt: PointLike, endPt: PointLike) => void;
    }

    export interface ControlsInstance {
      readonly players: number;
      readonly style: ControlStyle;
      readonly pointerMode: PointerMode;
      readonly touchUI: string;
      readonly spacing: string;
      readonly fatFingers: boolean;
      readonly isTouchDevice: boolean;
      readonly isCapturing: boolean;
      readonly layer: HTMLDivElement;
      get(pIdx: number): PlayerInputState;
      getButtons(): ButtonDef[];
      getKeyMap(pIdx: number): KeyMap;
      getKeyMaps(): KeyMap[];
      getPointerMode(): PointerMode;
      getEffectivePointerMode(): Exclude<PointerMode, 'auto'>;
      setKeyBinding(pIdx: number, slotKey: KeySlot, code: string): boolean;
      resetKeyMaps(): void;
      mountKeyBinder(hostOrList: HTMLElement | HTMLElement[] | string): void;
      setPlayers(n: number): void;
      setStyle(nextStyle: ControlStyle): void;
      setPointerMode(nextMode: PointerMode): void;
      setTouchUI(mode: 'auto' | 'on' | 'off'): void;
      setSpacing(nextSpacing: 'compact' | 'wide' | 'extra-wide'): void;
      setFatFingers(on: boolean): void;
      setActive(on: boolean): void;
      setTurns(turnMgr: TurnManager | null): void;
      sample(): void;
      renderOverlay(ctx: CanvasRenderingContext2D): void;
      resetAll(): void;
      destroy(): void;
    }

    export const STYLES: Readonly<{
      ARCADE_DECK: 'arcade-deck';
      FINGER_TOW: 'finger-tow';
      TWIN_STICK: 'twin-stick';
      TACTICAL_DIRECT: 'tactical-direct';
    }>;

    export const POINTER_MODES: Readonly<{
      AUTO: 'auto';
      MOUSE_AIM: 'mouse-aim';
      CURSOR_FOLLOW: 'cursor-follow';
      DRAG_STEER: 'drag-steer';
      OFF: 'off';
    }>;

    export const SEAT_PALETTE: ReadonlyArray<{ id: number; tag: string; colour: string; rot180: boolean }>;
    export const DEFAULT_KEY_MAPS: readonly [KeyMap, KeyMap, KeyMap, KeyMap];

    export function formatKeyCode(code: string): string;
    export function loadKeyMaps(storageKey?: string): KeyMap[];
    export function saveKeyMaps(maps: KeyMap[], storageKey?: string): void;
    export function create(opts?: ControlsOptions): ControlsInstance;
    export function createTurns(opts?: {
      players?: number;
      mode?: 'turn' | 'simultaneous' | 'frenzy';
      streakCap?: number;
      watchdogSec?: number;
      onTurnChange?: (playerIdx: number, mode: string) => void;
      onWatchdog?: (playerIdx: number) => void;
    }): TurnManager;
  }

  /* ------------------------------------------------------------------------
     AI (mdc-core-ai.js)
     ------------------------------------------------------------------------ */
  export namespace AI {
    export type DifficultyId = 'rookie' | 'veteran' | 'apex';

    export interface DifficultyProfile {
      readonly id: DifficultyId;
      readonly label: string;
      readonly speedScale: number;
      readonly reactionSec: number;
      readonly leadAccuracy: number;
      readonly dodgeRadius: number;
      readonly fireInterval: number;
      readonly jitterRad: number;
    }

    export interface WanderState {
      angle: number;
      distance: number;
      radius: number;
      jitter: number;
    }

    export const DIFFICULTIES: Readonly<Record<DifficultyId, DifficultyProfile>>;

    export const Steering: Readonly<{
      seek<T extends PointLike>(pos: PointLike, vel: PointLike, targetPos: PointLike, maxSpeed: number, outForce: T): T;
      flee<T extends PointLike>(pos: PointLike, vel: PointLike, threatPos: PointLike, maxSpeed: number, panicRadius: number, outForce: T): T;
      arrive<T extends PointLike>(pos: PointLike, vel: PointLike, targetPos: PointLike, maxSpeed: number, slowRadius: number, outForce: T): T;
      pursue<T extends PointLike>(pos: PointLike, vel: PointLike, targetPos: PointLike, targetVel: PointLike, maxSpeed: number, maxLeadSec: number, outForce: T, outInterceptPt?: PointLike | null): T;
      evade<T extends PointLike>(pos: PointLike, vel: PointLike, threatPos: PointLike, threatVel: PointLike, maxSpeed: number, panicRadius: number, outForce: T): T;
      orbit<T extends PointLike>(pos: PointLike, vel: PointLike, centerPos: PointLike, radius: number, tangentSign: 1 | -1, maxSpeed: number, outForce: T): T;
      wander<T extends PointLike>(pos: PointLike, vel: PointLike, wanderState: WanderState, maxSpeed: number, outForce: T, rng?: () => number): T;
      avoidBounds<T extends PointLike>(pos: PointLike, bounds: DimensionsLike, margin: number, maxSpeed: number, outForce: T): T;
      accumulateSeparation<T extends PointLike>(myPos: PointLike, otherPos: PointLike, sepRadiusSq: number, outAccum: T): T;
      leadIntercept<T extends PointLike>(shooterPos: PointLike, projSpeed: number, targetPos: PointLike, targetVel: PointLike, outPoint: T, accuracy?: number): T;
      blendForce<T extends PointLike>(accumForce: T, addForce: PointLike, weight: number): T;
      integrateVelocity<T extends PointLike>(vel: T, force: PointLike, maxForce: number, maxSpeed: number, dt: number): T;
    }>;

    export interface FSMStateHandler<TCtx = any> {
      enter?: (ctx: TCtx, prevState: string | null) => void;
      update?: (dt: number, ctx: TCtx, fsm: FSM<TCtx>) => void;
      exit?: (ctx: TCtx, nextState: string) => void;
    }

    export interface FSM<TCtx = any> {
      readonly current: string;
      readonly previous: string | null;
      readonly age: number;
      transition(nextName: string, ctx?: TCtx, force?: boolean): boolean;
      update(dt: number, ctx?: TCtx): void;
      reset(initialName?: string): void;
    }

    export interface UtilityAction<TCtx = any> {
      id: string;
      hysteresis?: number;
      score: (ctx: TCtx) => number;
    }

    export interface UtilityBrain<TCtx = any> {
      readonly current: string | null;
      readonly lastScore: number;
      select(ctx: TCtx): string | null;
    }

    export function createFSM<TCtx = any>(opts: {
      initial: string;
      minHoldSec?: number;
      states: Record<string, FSMStateHandler<TCtx>>;
    }): FSM<TCtx>;

    export function createUtilityBrain<TCtx = any>(actions: UtilityAction<TCtx>[]): UtilityBrain<TCtx>;
  }
}

  export namespace Lands {
    export const CONFIGS: Record<string, Record<string, any>>;
    export const MOVEMENT_PROFILES: Record<string, Record<string, any>>;
    export const WEATHER_MODS: Record<string, { id: string; name: string; gripMult: number; dragAdd: number }>;
    export const PROP_TYPES: readonly string[];
    export function define(id: string, cfg: Record<string, any>): Record<string, any>;
    export function get(id: string): Record<string, any>;
    export function synthesize(seed: number, overrides?: Record<string, any>): Record<string, any>;
    export function clearCaches(): void;
    export function create(opts?: Record<string, any>): Record<string, any>;
  }

  export namespace Weapons {
    export const PRESETS: Record<string, Record<string, any>>;
    export const MOVERS: Record<string, (p: any, dt: number, bounds: any, targets?: any[]) => boolean>;
    export function registerMover(id: string, stepFn: (p: any, dt: number, bounds: any, targets?: any[]) => boolean): void;
    export function define(id: string, cfg: Record<string, any>): Record<string, any>;
    export function get(id: string): Record<string, any>;
    export function synthesize(seed: number, overrides?: Record<string, any>): Record<string, any>;
    export function renderBarrel(ctx: CanvasRenderingContext2D, weaponId: string, muzzleTimer?: number, scale?: number): void;
    export function createArsenal(opts?: { maxProjectiles?: number }): Record<string, any>;
    export function clearCaches(): void;
  }
}

  export namespace Horde {
    export function pickWeighted(table: Array<{ kind: string; weight: number; minRound?: number }>, round: number, rng: () => number): string;
    export function create(opts?: Record<string, any>): Record<string, any>;
  }
}

interface Window {
  MDCCore?: typeof MDCCore;
  MDCCoreLoader?: typeof MDCCoreLoader;
  MDCCoreReady?: boolean;
  MDC_CORE_BOOT?: MDCCoreLoader.LoadOptions;
}

interface WindowEventMap {
  'mdc-core-ready': CustomEvent<MDCCoreLoader.LoaderStatus>;
}

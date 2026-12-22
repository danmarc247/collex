/**
 * Shared cross-layer contracts (`src/game/contracts/`).
 *
 * Pure TypeScript type/interface definitions and lightweight read-only type guards shared by
 * `src/game/view/`, `src/game/hud/`, `src/game/story/`, and the composition root `src/game/game.ts`.
 *
 * Layer invariant: zero runtime imports from any module, and zero imports (type or runtime) from
 * `src/game/hud/`, `src/game/view/`, `src/game/story/`, or `three`.
 */
import type { Command, SceneId } from '../../sim/actions';
import type { SimDebugAction } from '../../sim/debugSandbox';
import type { SimEvent } from '../../sim/events';
import type { Currencies, Item, ItemSlot, Stats, WeaponClass } from '../../sim/items';
import type { StationKind } from '../../sim/level';
import type { Sim } from '../../sim/sim';
import type { StockEntry } from '../../sim/traits';

export const FLOAT_TEXT_STYLES = ['hit', 'crit', 'hurt', 'pickup', 'compliance', 'friction'] as const;
export type FloatTextStyle = (typeof FLOAT_TEXT_STYLES)[number];

/** Screen-space floating combat or pickup label produced by views/hudSync for the HTML HUD. */
export interface FloatTextEntry {
  id: number;
  /** Screen position in CSS pixels. */
  x: number;
  y: number;
  text: string;
  style: FloatTextStyle;
}

/** Screen-space loot drop label projected from world coordinates for the HTML HUD. */
export interface LootLabelEntry {
  /** Entity id of the drop. */
  id: number;
  /** Screen position in CSS pixels. */
  x: number;
  y: number;
  name: string;
  tier: number;
}

/** Per-rendered-frame timing and camera focus snapshot shared across views and HUD sync. */
export interface FrameInfo {
  /** Simulation tick of the newest step. */
  tick: number;
  /** 0..1 between the last two steps (1 in test mode). */
  alpha: number;
  /** Deterministic time in seconds: (tick - 1 + alpha) / 60. Use it for all animation. */
  time: number;
  /** Seconds since the previous rendered frame (1/60 in test mode). */
  dt: number;
  /** Interpolated player position: the camera focus. */
  focus: { x: number; z: number };
  /** Camera azimuth in radians. */
  azimuth: number;
}

/** Frame-level camera/screen feedback cue derived from simulation events. */
export interface FeedbackCue {
  /** Steps of hit-stop requested by events of this frame (0..4). */
  hitStop: number;
  /** Camera shake impulse 0..1. */
  shake: number;
  /** Screen flash 0..1 with 0xRRGGBB colour. */
  flash: { amount: number; color: number };
}

/** Read-only simulation queries supplied to feedback evaluation without coupling layers. */
export interface FeedbackOptions {
  /** True when the entity is an elite enemy (hits on elites count as heavy). */
  isElite?(entity: number): boolean;
}

/** Single story or ambient bark line emitted by a narrator. */
export interface StoryDialogLine {
  readonly speaker: string;
  readonly line: string;
  readonly card?: string;
}

/** Player-selectable choice in an active story conversation. */
export interface StoryDialogChoice {
  readonly index: number;
  readonly text: string;
}

/** Read-only snapshot of an active interactive story conversation. */
export interface StoryDialogSnapshot {
  readonly lines: readonly StoryDialogLine[];
  readonly choices: readonly StoryDialogChoice[];
  readonly mustAnswer?: boolean;
}

/** Story module contract: observes simulation and events, emits lines, never writes to sim. */
export interface NarratorContract {
  /** Called once per rendered frame with the events since the last call. */
  update(sim: Sim, events: readonly SimEvent[]): readonly StoryDialogLine[];
  /** Lines a station says when the player walks up and opens it. */
  greet(sim: Sim, station: StationKind): readonly StoryDialogLine[];
  /** Active interactive chapter conversation, or null. */
  conversation?(): StoryDialogSnapshot | null;
  /** Picks a choice in the active conversation. */
  choose?(index: number): void;
  /** Reached ending id: '' | 'quiet' | 'courtesy' | 'audit' | 'renewal'. */
  ending?(): string;
  /** Next echo lines during the Act IV Collapse. */
  collapse?(): readonly StoryDialogLine[];
  /** 0..1 share of interface decay that comes from story progress. */
  decay(): number;
  /** Serialized story state for saving, or null when nothing changed. */
  save(): string | null;
}

/** View module lifecycle contract: read-only simulation observer updated once per rendered frame. */
export interface ViewLifecycleContract {
  /**
   * @param sim read-only
   * @param events simulation events since the previous rendered frame, in order
   */
  update(sim: Sim, events: readonly SimEvent[], frame: FrameInfo): void;
  dispose(): void;
}

export const HUD_FLOW_NAMES = ['title', 'playing', 'paused', 'dead'] as const;
export type HudFlowName = (typeof HUD_FLOW_NAMES)[number];

export const HUD_FLOW_ACTIONS = ['start', 'deploy', 'pause', 'resume', 'respawn', 'title'] as const;
export type HudFlowAction = (typeof HUD_FLOW_ACTIONS)[number];

export const HUD_QUALITY_OPTIONS = ['auto', 'minimal', 'low', 'mid', 'high', 'ultra'] as const;
export type HudQualityOption = (typeof HUD_QUALITY_OPTIONS)[number];

export const HUD_UI_SOUNDS = ['hover', 'click', 'open', 'close', 'deny', 'equip', 'tab'] as const;
export type HudUiSoundName = (typeof HUD_UI_SOUNDS)[number];

export const HUD_SCENE_IDS = [
  'reference',
  'hub',
  'tenement',
  'foundry',
  'stacks',
] as const satisfies readonly SceneId[];

export const HUD_STATION_KINDS = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
  'exit',
] as const satisfies readonly StationKind[];

export const MINIMAP_DOT_KINDS = ['enemy', 'elite', 'drop', 'station', 'exit'] as const;
export type MinimapDotKind = (typeof MINIMAP_DOT_KINDS)[number];

export const COLLAPSE_HUD_PHASES = ['idle', 'running', 'hold', 'prompt'] as const;
export type CollapseHudPhaseKind = (typeof COLLAPSE_HUD_PHASES)[number];

export interface HudSettingsSnapshot {
  readonly master: number;
  readonly effects: number;
  readonly ambience: number;
  readonly music?: number;
  readonly muted?: boolean;
  readonly reducedMotion: boolean;
  readonly subtitles: boolean;
  readonly combatText: boolean;
  readonly enemyNameplates: boolean;
  readonly textScale: number;
  readonly hudScale?: number;
  readonly uiSkin?: string;
  readonly compactHud?: boolean;
  readonly minimapOpacity?: number;
  readonly autoPickupScrip?: boolean;
  readonly quality: HudQualityOption;
  readonly keybinds?: Readonly<Record<string, readonly string[] | undefined>>;
}

export interface MinimapDotEntry {
  readonly x: number;
  readonly z: number;
  readonly kind: MinimapDotKind;
  readonly station?: StationKind;
}

export interface MinimapRoomEntry {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly kind: string;
  readonly anchor: boolean;
}

export interface MinimapThreatEntry {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly kind: 'elite' | 'boss';
}

export interface MinimapPackEntry {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly n: number;
}

export interface MinimapFeedSnapshot {
  readonly rooms: readonly MinimapRoomEntry[];
  readonly crates: readonly { readonly x: number; readonly z: number }[];
  readonly threats: readonly MinimapThreatEntry[];
  readonly packs: readonly MinimapPackEntry[];
}

export interface BarkEntry {
  readonly id: number;
  readonly speaker: string;
  readonly line: string;
}

export interface EnemyBarEntry {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly pct: number;
  readonly elite: boolean;
  readonly boss: boolean;
  readonly name: string;
}

export interface HudCharacterSnapshot {
  readonly level: number;
  readonly xp: number;
  readonly xpNext: number;
  readonly weaponClass: WeaponClass;
  readonly hasWeapon: boolean;
}

/** Read-only HUD view-model slice for health, energy, compliance/friction meters, and player level. */
export interface HudVitalsView {
  readonly hp: number;
  readonly hpMax: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly compliance: number;
  readonly friction: number;
  readonly decay: number;
  readonly character?: Pick<HudCharacterSnapshot, 'level'>;
}

/** Read-only HUD view-model slice for currencies, stims, sector place/depth banner, and kill streak. */
export interface HudCurrenciesView {
  readonly currencies: Readonly<Currencies>;
  readonly stims: number;
  readonly scene: SceneId;
  readonly place: string;
  readonly depth: number;
  readonly streak: number;
}

/** Read-only HUD view-model slice for the bottom-centre interact prompt. */
export interface HudPromptView {
  readonly prompt: { readonly station: StationKind; readonly text: string } | null;
  readonly conversation?: Pick<StoryDialogSnapshot, 'mustAnswer'> | null;
}

/** Read-only view-model snapshot projected from sim + view state for HTML/CSS HUD rendering. */
export interface HudReadonlySnapshot extends HudVitalsView, HudCurrenciesView, HudPromptView {
  readonly flow: HudFlowName;
  readonly kills: number;
  readonly items: readonly Item[];
  readonly equipped: Readonly<Record<ItemSlot, Item | null>>;
  readonly sheet: Readonly<Stats>;
  readonly character?: HudCharacterSnapshot;
  readonly openStation: StationKind | null;
  readonly stock: {
    readonly merchant: readonly StockEntry[];
    readonly gaffer: readonly StockEntry[];
    readonly supervisor: readonly StockEntry[];
    readonly gamblePrice: number;
    readonly stimPrice: number;
    readonly restockPrice?: number;
  };
  readonly telemetry: {
    readonly deaths: number;
    readonly fellFor: number;
    readonly sectorsCleared: number;
    readonly bestDepth: number;
  };
  readonly map: {
    readonly w: number;
    readonly h: number;
    readonly tiles: ArrayLike<number>;
    readonly rev: number;
  };
  readonly me: { readonly x: number; readonly z: number; readonly angle: number };
  readonly azimuth: number;
  readonly dots: readonly MinimapDotEntry[];
  readonly minimap?: MinimapFeedSnapshot;
  readonly barks: readonly BarkEntry[];
  readonly conversation?: StoryDialogSnapshot | null;
  readonly collapsePhase?: CollapseHudPhaseKind;
  readonly floats: readonly FloatTextEntry[];
  readonly enemyBars?: readonly EnemyBarEntry[];
  readonly loot: readonly LootLabelEntry[];
  readonly decay: number;
  readonly settings: HudSettingsSnapshot;
  readonly fps: number;
}

export type HudDebugAction =
  | SimDebugAction
  | { readonly type: 'toggle_god' }
  | { readonly type: 'toggle_stats' }
  | { readonly type: 'trigger_collapse' }
  | { readonly type: 'trigger_flyby' }
  | { readonly type: 'set_decay'; readonly value: number | null };

/** Discriminated action intent emitted by the HUD toward the composition root. */
export type HudActionIntent =
  | { readonly type: 'command'; readonly command: Command }
  | { readonly type: 'flow'; readonly action: HudFlowAction }
  | { readonly type: 'openStation'; readonly station: StationKind | null }
  | { readonly type: 'toggleInventory'; readonly open?: boolean }
  | { readonly type: 'settings'; readonly patch: Partial<HudSettingsSnapshot> }
  | { readonly type: 'uiSound'; readonly name: HudUiSoundName }
  | { readonly type: 'chooseStory'; readonly index: number }
  | { readonly type: 'newTake' }
  | { readonly type: 'debugAction'; readonly action: HudDebugAction };

/** Callback sink contract through which HUD widgets emit user action intents. */
export interface HudIntentsContract {
  command(cmd: Command): void;
  flow(action: HudFlowAction): void;
  openStation(station: StationKind | null): void;
  toggleInventory(open?: boolean): void;
  settings(patch: Partial<HudSettingsSnapshot>): void;
  uiSound(name: HudUiSoundName): void;
  chooseStory?(index: number): void;
  newTake?(): void;
  debugAction?(action: HudDebugAction): string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function isStoryDialogLine(value: unknown): value is StoryDialogLine {
  return (
    isRecord(value) &&
    typeof value.speaker === 'string' &&
    typeof value.line === 'string' &&
    (value.card === undefined || typeof value.card === 'string')
  );
}

function isStoryDialogChoice(value: unknown): value is StoryDialogChoice {
  return isRecord(value) && isFiniteNumber(value.index) && typeof value.text === 'string';
}

/** Lightweight read-only type guard for `FloatTextEntry`. */
export function isFloatTextEntry(value: unknown): value is FloatTextEntry {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    typeof value.text === 'string' &&
    isOneOf(value.style, FLOAT_TEXT_STYLES)
  );
}

/** Lightweight read-only type guard for `LootLabelEntry`. */
export function isLootLabelEntry(value: unknown): value is LootLabelEntry {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    typeof value.name === 'string' &&
    isFiniteNumber(value.tier)
  );
}

/** Lightweight read-only type guard for `FrameInfo`. */
export function isFrameInfo(value: unknown): value is FrameInfo {
  return (
    isRecord(value) &&
    isFiniteNumber(value.tick) &&
    isFiniteNumber(value.alpha) &&
    isFiniteNumber(value.time) &&
    isFiniteNumber(value.dt) &&
    isFiniteNumber(value.azimuth) &&
    isRecord(value.focus) &&
    isFiniteNumber(value.focus.x) &&
    isFiniteNumber(value.focus.z)
  );
}

/** Lightweight read-only type guard for `FeedbackCue`. */
export function isFeedbackCue(value: unknown): value is FeedbackCue {
  return (
    isRecord(value) &&
    isFiniteNumber(value.hitStop) &&
    isFiniteNumber(value.shake) &&
    isRecord(value.flash) &&
    isFiniteNumber(value.flash.amount) &&
    isFiniteNumber(value.flash.color)
  );
}

/** Lightweight read-only type guard for `FeedbackOptions`. */
export function isFeedbackOptions(value: unknown): value is FeedbackOptions {
  return isRecord(value) && (value.isElite === undefined || typeof value.isElite === 'function');
}

/** Lightweight read-only type guard for `StoryDialogSnapshot`. */
export function isStoryDialogSnapshot(value: unknown): value is StoryDialogSnapshot {
  return (
    isRecord(value) &&
    Array.isArray(value.lines) &&
    value.lines.every(isStoryDialogLine) &&
    Array.isArray(value.choices) &&
    value.choices.every(isStoryDialogChoice)
  );
}

/** Lightweight read-only structural type guard for `NarratorContract`. */
export function isNarratorContract(value: unknown): value is NarratorContract {
  return (
    isRecord(value) &&
    typeof value.update === 'function' &&
    typeof value.greet === 'function' &&
    typeof value.decay === 'function' &&
    typeof value.save === 'function' &&
    (value.conversation === undefined || typeof value.conversation === 'function') &&
    (value.choose === undefined || typeof value.choose === 'function') &&
    (value.ending === undefined || typeof value.ending === 'function') &&
    (value.collapse === undefined || typeof value.collapse === 'function')
  );
}

/** Lightweight read-only structural type guard for `ViewLifecycleContract`. */
export function isViewLifecycleContract(value: unknown): value is ViewLifecycleContract {
  return isRecord(value) && typeof value.update === 'function' && typeof value.dispose === 'function';
}

/** Lightweight read-only type guard for `HudActionIntent`. */
export function isHudActionIntent(value: unknown): value is HudActionIntent {
  if (!isRecord(value) || typeof value.type !== 'string') return false;
  switch (value.type) {
    case 'command':
      return isRecord(value.command) && typeof value.command.type === 'string';
    case 'flow':
      return isOneOf(value.action, HUD_FLOW_ACTIONS);
    case 'openStation':
      return value.station === null || isOneOf(value.station, HUD_STATION_KINDS);
    case 'toggleInventory':
      return value.open === undefined || typeof value.open === 'boolean';
    case 'settings':
      return isRecord(value.patch);
    case 'uiSound':
      return isOneOf(value.name, HUD_UI_SOUNDS);
    case 'chooseStory':
      return isFiniteNumber(value.index) && Number.isInteger(value.index) && value.index >= 0;
    case 'newTake':
      return true;
    case 'debugAction':
      return isRecord(value.action) && typeof value.action.type === 'string';
    default:
      return false;
  }
}

/** Lightweight read-only structural type guard for `HudVitalsView`. */
export function isHudVitalsView(value: unknown): value is HudVitalsView {
  if (!isRecord(value)) return false;
  if (
    !isFiniteNumber(value.hp) ||
    !isFiniteNumber(value.hpMax) ||
    !isFiniteNumber(value.energy) ||
    !isFiniteNumber(value.energyMax) ||
    !isFiniteNumber(value.compliance) ||
    !isFiniteNumber(value.friction) ||
    !isFiniteNumber(value.decay)
  ) {
    return false;
  }
  if (
    value.character !== undefined &&
    (!isRecord(value.character) || !isFiniteNumber(value.character.level))
  ) {
    return false;
  }
  return true;
}

/** Lightweight read-only structural type guard for `HudCurrenciesView`. */
export function isHudCurrenciesView(value: unknown): value is HudCurrenciesView {
  if (!isRecord(value)) return false;
  if (!isOneOf(value.scene, HUD_SCENE_IDS)) return false;
  if (typeof value.place !== 'string') return false;
  if (!isFiniteNumber(value.depth) || !isFiniteNumber(value.streak) || !isFiniteNumber(value.stims)) {
    return false;
  }
  if (
    !isRecord(value.currencies) ||
    !isFiniteNumber(value.currencies.scrip) ||
    !isFiniteNumber(value.currencies.tape) ||
    !isFiniteNumber(value.currencies.redactions)
  ) {
    return false;
  }
  return true;
}

/** Lightweight read-only structural type guard for `HudPromptView`. */
export function isHudPromptView(value: unknown): value is HudPromptView {
  if (!isRecord(value)) return false;
  return (
    value.prompt === null ||
    (isRecord(value.prompt) &&
      isOneOf(value.prompt.station, HUD_STATION_KINDS) &&
      typeof value.prompt.text === 'string')
  );
}

/** Lightweight read-only structural type guard for `HudReadonlySnapshot`. */
export function isHudReadonlySnapshot(value: unknown): value is HudReadonlySnapshot {
  if (!isRecord(value)) return false;
  if (!isOneOf(value.flow, HUD_FLOW_NAMES)) return false;
  if (!isHudVitalsView(value) || !isHudCurrenciesView(value) || !isHudPromptView(value)) return false;
  if (!isFiniteNumber(value.kills) || !isFiniteNumber(value.azimuth) || !isFiniteNumber(value.fps)) {
    return false;
  }
  if (!Array.isArray(value.items) || !isRecord(value.equipped) || !isRecord(value.sheet)) return false;
  if (value.openStation !== null && !isOneOf(value.openStation, HUD_STATION_KINDS)) return false;
  if (!isRecord(value.stock) || !isRecord(value.telemetry) || !isRecord(value.map)) return false;
  if (
    !isRecord(value.me) ||
    !isFiniteNumber(value.me.x) ||
    !isFiniteNumber(value.me.z) ||
    !isFiniteNumber(value.me.angle)
  ) {
    return false;
  }
  if (!Array.isArray(value.dots) || !Array.isArray(value.barks)) return false;
  if (!Array.isArray(value.floats) || !value.floats.every(isFloatTextEntry)) return false;
  if (!Array.isArray(value.loot) || !value.loot.every(isLootLabelEntry)) return false;
  if (
    value.conversation !== undefined &&
    value.conversation !== null &&
    !isStoryDialogSnapshot(value.conversation)
  ) {
    return false;
  }
  if (
    !isRecord(value.settings) ||
    !isFiniteNumber(value.settings.master) ||
    !isFiniteNumber(value.settings.effects) ||
    !isFiniteNumber(value.settings.ambience) ||
    (value.settings.music !== undefined && !isFiniteNumber(value.settings.music)) ||
    (value.settings.muted !== undefined && typeof value.settings.muted !== 'boolean') ||
    typeof value.settings.reducedMotion !== 'boolean' ||
    typeof value.settings.subtitles !== 'boolean' ||
    typeof value.settings.combatText !== 'boolean' ||
    typeof value.settings.enemyNameplates !== 'boolean' ||
    !isFiniteNumber(value.settings.textScale) ||
    (value.settings.hudScale !== undefined && !isFiniteNumber(value.settings.hudScale)) ||
    (value.settings.uiSkin !== undefined && typeof value.settings.uiSkin !== 'string') ||
    (value.settings.compactHud !== undefined && typeof value.settings.compactHud !== 'boolean') ||
    (value.settings.minimapOpacity !== undefined && !isFiniteNumber(value.settings.minimapOpacity)) ||
    (value.settings.autoPickupScrip !== undefined && typeof value.settings.autoPickupScrip !== 'boolean') ||
    !isOneOf(value.settings.quality, HUD_QUALITY_OPTIONS)
  ) {
    return false;
  }
  return true;
}

/**
 * Type-only re-exports for the transport-agnostic simulation seam (`./simTransport`).
 * The runtime factory `createLocalSimTransport` lives directly in `./simTransport` so this
 * barrel preserves its zero-runtime-import boundary invariant.
 */
export type {
  HudReadonlySnapshot as SimTransportHudSnapshot,
  LocalSimTransportOptions,
  SimHudReadonlySnapshot,
  SimTransport,
  SimTransportMode,
} from './simTransport';

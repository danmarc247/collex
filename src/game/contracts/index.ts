/**
 * Shared cross-layer contracts (`src/game/contracts/`).
 *
 * Pure TypeScript type/interface definitions and lightweight read-only type guards shared by
 * `src/game/view/`, `src/game/hud/`, `src/game/story/`, and the composition root `src/game/game.ts`.
 *
 * Layer invariant: zero runtime imports from any module, and zero imports (type or runtime) from
 * `src/game/hud/`, `src/game/view/`, `src/game/story/`, or `three`.
 */

import type { Currencies, Item, ItemSlot, Stats, WeaponClass } from '../../sim/items';
import type { StationKind } from '../../sim/level';
import type { SceneId } from '../../sim/world/actions';
import type { StockEntry } from '../../sim/world/traits';
import type { MinimapPackEntry, MinimapRoomEntry, MinimapThreatEntry } from './minimapEntries';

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
  damagePrefix?: string;
  /** Camera azimuth in radians. */
  azimuth: number;
  /** The camera looks closely at something the hero stands in front of: the hero is not drawn. */
  closeUp?: boolean;
  /** The boss that is being introduced, and how it stands. Everything else keeps still meanwhile. */
  posing?: PosingBoss | null;
}

/** A place in one clip of its file for half of the body. The weights of each half add up to 1. */
export interface PosePart {
  readonly clip: string;
  /** Hips and legs, or everything above them. */
  readonly half: 'legs' | 'upper';
  /** 0 to 1. */
  readonly share: number;
  readonly weight: number;
}

/** Light on a posing boss. It borrows a lamp that is in the scene anyway. */
export interface PoseLamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly color: number;
  readonly intensity: number;
}

export interface PosingBoss {
  readonly id: number;
  readonly parts: readonly PosePart[];
  readonly lamps: readonly PoseLamp[];
  /** Where it turns to, radians. */
  readonly facing: number;
  /** 0 = as the fight has it, 1 = fully posed. */
  readonly weight: number;
}

/** Read-only simulation queries supplied to feedback evaluation without coupling layers. */
export interface FeedbackOptions {
  /** True when the entity is an elite enemy (hits on elites count as heavy). */
  isElite?(entity: number): boolean;
}

import type { StoryDialogSnapshot } from './narration';

export type { StoryDialogChoice, StoryDialogLine, StoryDialogSnapshot } from './narration';

export const HUD_FLOW_NAMES = ['title', 'playing', 'paused', 'dead'] as const;
export type HudFlowName = (typeof HUD_FLOW_NAMES)[number];

export const HUD_QUALITY_OPTIONS = ['auto', 'minimal', 'low', 'mid', 'high', 'ultra'] as const;
export type HudQualityOption = (typeof HUD_QUALITY_OPTIONS)[number];

export const HUD_UI_SOUNDS = [
  'typing',
  'word',
  'hover',
  'click',
  'open',
  'close',
  'deny',
  'equip',
  'tab',
  'lowHealth',
  'partner',
] as const;
export type HudUiSoundName = (typeof HUD_UI_SOUNDS)[number];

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

export type { MinimapPackEntry, MinimapRoomEntry, MinimapThreatEntry } from './minimapEntries';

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

/** Read-only HUD view-model slice for currencies, stims, sector place/depth banner and the length of the kill chain. */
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
  readonly prompt: {
    readonly station?: StationKind;
    readonly text: string;
    readonly shortcut?: string;
  } | null;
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

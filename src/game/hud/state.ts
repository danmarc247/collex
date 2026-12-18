import type { Command, SceneId } from '../../sim/actions';
import type { Currencies, Item, ItemSlot, Stats } from '../../sim/items/types';
import type { StationKind } from '../../sim/level/schema';
import type { StockEntry } from '../../sim/traits';

export type FlowName = 'title' | 'playing' | 'paused' | 'dead';

export interface Settings {
  master: number;
  effects: number;
  ambience: number;
  reducedMotion: boolean;
  subtitles: boolean;
  textScale: number;
  /** Graphics tier override. */
  quality: 'auto' | 'low' | 'mid' | 'high';
}

export interface MinimapDot {
  x: number;
  z: number;
  kind: 'enemy' | 'elite' | 'drop' | 'station' | 'exit';
}

export interface Bark {
  id: number;
  speaker: string;
  line: string;
}

/** A chapter title card: `label` is the chapter number, `title` its name, `note` one line under it. */
export interface ChapterCard {
  id: number;
  label: string;
  title: string;
  note: string;
}

/** One open story conversation: the lines since the last choice and the replies on offer. */
export interface ConversationView {
  lines: { speaker: string; line: string }[];
  /** `index` is the story's own choice index, not the list position. Empty: the conversation is over. */
  choices: { index: number; text: string }[];
}

export interface FloatText {
  id: number;
  /** Screen position in CSS pixels. */
  x: number;
  y: number;
  text: string;
  style: 'hit' | 'crit' | 'hurt' | 'pickup' | 'compliance' | 'friction';
}

export interface LootLabel {
  /** Entity id of the drop. */
  id: number;
  x: number;
  y: number;
  name: string;
  tier: number;
}

/** View model of the HUD. Written once per frame by the game; the HUD reads nothing else. */
export interface HudState {
  flow: FlowName;
  scene: SceneId;
  /** Display name of the place, for example "TENEMENT ROW" or "THE STACKS // FLOOR 3". */
  place: string;
  depth: number;
  hp: number;
  hpMax: number;
  energy: number;
  energyMax: number;
  /** 0..100 each. */
  compliance: number;
  friction: number;
  streak: number;
  stims: number;
  currencies: Currencies;
  kills: number;
  /** Owned, unequipped items. */
  items: Item[];
  equipped: Record<ItemSlot, Item | null>;
  /** Total stats from equipment. */
  sheet: Stats;
  /** Interact prompt near a station, drop or exit, or null. */
  prompt: { station: StationKind; text: string } | null;
  /** Vendor or station panel that is open, or null. */
  openStation: StationKind | null;
  stock: {
    merchant: StockEntry[];
    gaffer: StockEntry[];
    supervisor: StockEntry[];
    gamblePrice: number;
    stimPrice: number;
  };
  /** Telemetry for the Script Supervisor's log. */
  telemetry: { deaths: number; fellFor: number; sectorsCleared: number; bestDepth: number };
  /** Minimap: level grid (tiles array, 0 void, 1 floor, 2 wall), bumped revision when the level changes. */
  map: { w: number; h: number; tiles: ArrayLike<number>; rev: number };
  me: { x: number; z: number; angle: number };
  /** Camera azimuth in radians, so the minimap can rotate with the view. */
  azimuth: number;
  dots: MinimapDot[];
  barks: Bark[];
  /** The chapter title card being shown (a new `id` shows it again), or null. Never takes input. */
  card: ChapterCard | null;
  /** The latest echo line of the Collapse (shown as a quiet subtitle), or null. */
  echo: Bark | null;
  /** Open story conversation with choices, or null. While set, the panel owns input. */
  conversation: ConversationView | null;
  floats: FloatText[];
  loot: LootLabel[];
  /**
   * 0..1 interface decay. 0: a gritty, straight ARPG interface. Toward 1 the labels leak stage
   * directions (health becomes AUDIENCE RETENTION, energy CAFFEINE / ADRENALINE, enemy dots
   * become stage marks). Derived from friction and story progress.
   */
  decay: number;
  settings: Settings;
  /** Frames per second, dev only (0 hides it). */
  fps: number;
  /**
   * The Collapse (Act IV finale). 'none' in normal play; 'cursor': all HUD text gives way to one
   * blinking `>`; 'black': nothing at all; 'done': the title shows only [START NEW TAKE].
   */
  collapse: 'none' | 'cursor' | 'black' | 'done';
  /** The story allows the gate to offer Hangar-00. */
  finaleOpen: boolean;
}

/** What the HUD may ask of the game. The HUD never touches the ECS or the scene. */
export interface HudIntents {
  command(cmd: Command): void;
  /** 'newTake': the only choice after the Collapse, a fresh run. */
  flow(action: 'start' | 'pause' | 'resume' | 'respawn' | 'title' | 'newTake'): void;
  openStation(station: StationKind | null): void;
  toggleInventory(open?: boolean): void;
  /** Story conversation: picks the choice with this story index; with no choices left it closes the conversation. */
  chooseStory?(index: number): void;
  settings(patch: Partial<Settings>): void;
  uiSound(name: 'hover' | 'click' | 'open' | 'close' | 'deny' | 'equip' | 'tab'): void;
}

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8,
  effects: 0.9,
  ambience: 0.8,
  reducedMotion: false,
  subtitles: true,
  textScale: 1,
  quality: 'auto',
};

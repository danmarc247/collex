import {
  type ActionName,
  type Bindings,
  mergeBindings,
  type PadBindings,
  parsePadBindings,
} from '../../engine/bindings';
import type {
  Outpost2ServiceHudStateContract,
  Sector2HazardHudStateContract,
} from '../../sim/content/contracts';
import type { SimDebugAction } from '../../sim/debugSandbox';
import type { Currencies, InventoryState, Item, ItemSlot, Stats, WeaponClass } from '../../sim/items';
import type { StationKind } from '../../sim/level';
import type { ObservedPoint } from '../../sim/observations';
import type {
  ActiveReplay,
  AilmentsSnapshot,
  ComboHint,
  PassiveSkillsState,
  PrologueStep,
  ProvingBaySnapshot,
  ProvingMode,
  ProvingTelemetry,
  SectorClearanceHudSnapshot,
  SkillLoadoutState,
  SkillSlotIndex,
} from '../../sim/systems';
import type { Command, SceneId } from '../../sim/world/actions';
import type { StockEntry } from '../../sim/world/traits';
import type { BossHudState } from './bossHudState';
import type { CampaignProgress } from './campaignProgress';
import type { FloatTextEntry, HudUiSoundName, LootLabelEntry } from './index';
import type { InspectorHudState } from './inspectorHud';
import { DEFAULT_LOOT_FILTER, type LootFilter } from './lootFilter';
import type { MinimapFeed } from './minimapData';
import type { OutpostGateState } from './outpostGate';
import type { OutpostServices } from './outpostServices';
import type { PartnerHudState } from './partner';
import type { TrialHudState } from './provingTrial';
import type { ReplayBoardState } from './replayBoard';
import type { ScreenBox } from './screenBox';
import type { Sector1GateState } from './sector1Gate';
import type { SkillBarViewModel } from './skillBarModel';

export type Sector2HazardHudState = Sector2HazardHudStateContract;
export type Outpost2ServiceHudState = Outpost2ServiceHudStateContract;

export interface PrologueBannerState {
  readonly active?: boolean;
  readonly step: PrologueStep;
  readonly distanceMovedMeters?: number;
  readonly dashesTriggered?: number;
  readonly hostilesDefeated: number;
  readonly sampleItemSpawned?: boolean;
  readonly sampleItemPickedUp?: boolean;
  readonly sampleItemEquipped?: boolean;
  readonly outpostGateOpen?: boolean;
  readonly prologueCompleted: boolean;
  /** Places of the way reached; see PrologueState. */
  readonly placesReached?: number;
}

export interface DeathRecapState {
  /** The killing blow in one sentence. */
  readonly sentence: string;
  /** The largest sources of the last seconds; `share` is percent of maximum health. */
  readonly rows: readonly { readonly name: string; readonly amount: number; readonly share: number }[];
  readonly hint: string;
}

export type FlowName = 'title' | 'playing' | 'paused' | 'dead';

export interface Settings {
  lootFilter: LootFilter;
  master: number;
  effects: number;
  ambience: number;
  /** Music volume (0..1), for the owner's loops in `public/music/`. */
  music: number;
  /** Master mute toggle: silences output while preserving slider levels. */
  muted: boolean;
  reducedMotion: boolean;
  shakeScale: number;
  flashScale: number;
  /** Photosensitive safety: lights dim slowly, no screen flash, no glitch transition. */
  reduceFlashing: boolean;
  /** How strongly the picture breaks up when the player takes a critical hit. */
  screenBreak: 'full' | 'half' | 'off';
  subtitles: boolean;
  /** Toggle for 3D world-space hit numbers, crits & special event callouts. */
  combatText: boolean;
  /** Toggle for 2D overlay enemy nameplates (level badge & integrity bars). */
  paintDecay: 'off' | 'slow' | 'fast';
  hubNameplates: 'always' | 'contextual';
  enemyNameplates: boolean;
  /** Base HUD size, independent of the text multiplier. */
  uiScale: 'auto' | number;
  /** Legacy text scale alias (synced with `hudScale`). */
  textScale: number;
  /** Text size multiplier shared with older saves. */
  hudScale: number;
  /** Active semantic UI skin id (e.g. 'industrial-noir', 'high-contrast-telemetry'). */
  uiSkin: string;
  /** Compact HUD layout mode (`data-hud-compact="true"`). */
  compactHud: boolean;
  /** Context-aware idle auto-fade for peripheral HUD chrome (`data-hud-autofade="true"`). */
  hudAutoFade: boolean;
  /** Minimap overlay opacity in [0.2, 1.0]. */
  minimapOpacity: number;
  /** Automatically collect nearby scrip drops. */
  autoPickupScrip: boolean;
  /** Speed of the running game, 0.5 to 1. */
  gameSpeed: number;
  /** The game waits while a panel or map is open. */
  pausePanels: boolean;
  /** One press of attack goes on until the next. */
  attackToggle: boolean;
  /** Attacks and skills turn to the enemy closest to the aimed direction. */
  aimAssist: boolean;
  /** Graphics tier override (5 detail levels, always defaulting to ultra). */
  quality: 'auto' | 'minimal' | 'low' | 'mid' | 'high' | 'ultra';
  bindings: Bindings;
  padBindings: PadBindings;
  /** Legacy partial overrides accepted by the settings intent. */
  keybinds?: Partial<Record<ActionName, string[]>>;
}

export interface MinimapDot {
  tier?: number;
  x: number;
  z: number;
  kind: 'enemy' | 'elite' | 'drop' | 'station' | 'exit';
  /** Which station, for station dots (the minimap draws NPCs and machines differently). */
  station?: StationKind;
  unread?: boolean;
  /** Active onboarding/shift-intro contact: always visible through fog with a pulsing halo on the minimap. */
  guided?: boolean;
}

export interface Bark {
  id: number;
  speaker: string;
  line: string;
}

export interface LevelUpLine {
  hp: number;
  damagePct: number;
  id: number;
  level: number;
}

/** Something a level-up unlocked, ready to show. */
export interface UnlockInfo {
  id: string;
  name: string;
  effect: string;
}

export type FloatText = FloatTextEntry;

export interface StoryConversation {
  lines: readonly { speaker: string; line: string; sfx?: string; mood?: string }[];
  /** A new number shows a talk again that the player had closed. */
  asked?: number;
  /** `note` stands directly under the choice, in plain interface text. */
  choices: readonly { index: number; text: string; note?: string }[];
  /** Plain interface text under all choices. */
  note?: string;
  /** The game waits for this answer, so an open question cannot be closed. */
  mustAnswer?: boolean;
}

export type CollapseHudPhase = 'hex' | 'cursor' | 'idle' | 'running' | 'hold' | 'prompt';

export interface EnemyBar {
  id: number;
  x: number;
  y: number;
  pct: number;
  elite: boolean;
  name: string;
}

export interface LootLabel extends LootLabelEntry {
  cue?: string;
  detail?: string;
  compact?: boolean;
  worldX?: number;
  worldZ?: number;
}

export interface HubLabel {
  talkKey?: boolean;
  idleLine?: string;
  speaker?: boolean;
  /** Screen height of the feet of the person or gate a new character should go to next. */
  footY?: number;
  direction?: string;
  kind: StationKind | null;
  name: string;
  x: number;
  y: number;
}

export type DebugAction =
  | SimDebugAction
  | { type: 'toggle_god' }
  | { type: 'toggle_stats' }
  | { type: 'trigger_collapse' }
  | { type: 'trigger_flyby' }
  | { type: 'set_decay'; value: number | null };

/** What the HUD may ask of the game. The HUD never touches the ECS or the scene. */
export type HubService =
  | 'merchant'
  | 'gaffer'
  | 'supervisor'
  | 'vending'
  | 'proptable'
  | 'dubbing'
  | 'calibration'
  | 'stash'
  | 'bounties'
  | 'telemetry';
export interface HudIntents {
  openHubService?(service: HubService): void;
  musicStatus?(): string;
  captureBinding?: import('../../engine/input').InputState['capture'];
  stopWaypointTravel?(): void;
  travelToWaypoint?(point: { x: number; z: number }): void;
  command(cmd: Command): void;
  flow(action: 'start' | 'pause' | 'resume' | 'respawn' | 'respawnHub' | 'title'): void;
  openStation(station: StationKind | null): void;
  toggleInventory(open?: boolean): void;
  settings(patch: Partial<Settings>): void;
  dialogueVoice?(name: string | null, glyph?: string): void;
  storySfx?(name: string): void;
  storyMood?(mood: 'hush' | 'hold' | 'void' | null): void;
  uiSound(name: HudUiSoundName): void;
  chooseStory?(index: number): void;
  storyVisits?(): { visitCount(path: string): number } | null;
  runStorySample?(storyJson: string): Promise<string>;
  /** The story dialog was closed before the last answer. */
  postponeStory?(): void;
  newTake?(): void;
  /** Saves, loads the page again and goes on with this character. */
  restart?(): void;
  activateSkill?(slotIndex: SkillSlotIndex): void;
  pickupDrop?(dropEntityId: number, worldX?: number, worldZ?: number): void;
  skipPrologue?(): void;
  debugAction?(action: DebugAction): string;
}

export const DEFAULT_SETTINGS: Settings = {
  bindings: mergeBindings(),
  padBindings: parsePadBindings(undefined),
  lootFilter: DEFAULT_LOOT_FILTER,
  master: 0.8,
  effects: 0.9,
  ambience: 0.8,
  music: 0.7,
  muted: false,
  reducedMotion: false,
  shakeScale: 1,
  flashScale: 1,
  reduceFlashing: false,
  screenBreak: 'full',
  subtitles: true,
  combatText: true,
  paintDecay: 'off',
  hubNameplates: 'always',
  enemyNameplates: true,
  uiScale: 'auto',
  textScale: 1,
  hudScale: 1,
  uiSkin: 'industrial-noir',
  compactHud: false,
  hudAutoFade: true,
  minimapOpacity: 0.95,
  autoPickupScrip: true,
  gameSpeed: 1,
  pausePanels: false,
  attackToggle: false,
  aimAssist: false,
  quality: 'ultra',
};

/** Chassis Profile identifiers used across the HUD (never referred to as "class"). */
export type ChassisProfileId = 'vanguard_breacher' | 'arc_technician' | 'optic_marksman';

/** What the character screen needs besides equipment: copied read-only from the Run and Player traits. */
export interface CharacterInfo {
  level: number;
  xp: number;
  xpNext: number;
  weaponClass: WeaponClass;
  hasWeapon: boolean;
  sovereignCatalysts?: InventoryState['sovereignCatalysts'];
  chassisProfileId?: ChassisProfileId;
}

export interface FloorDescentHudState {
  readonly currentFloor: number;
  readonly totalFloors: number;
  readonly isFinalFloor: boolean;
  readonly descentGateOpen: boolean;
  readonly extractionGateOpen: boolean;
  readonly sealedFloorsCount: number;
  readonly statusBanner?: string;
}

export type SectorClearanceHudInput = SectorClearanceHudSnapshot & {
  readonly floorDescent?: FloorDescentHudState;
};

export type ProvingReadoutInput = ProvingBaySnapshot | (ProvingTelemetry & { readonly mode?: ProvingMode });
export type ProvingReadoutState = NonNullable<ProvingReadoutInput>;

/** View model of the HUD. Written once per frame by the game; the HUD reads nothing else. */
export interface HudState {
  saveWarning?: boolean;
  /** The game stayed slow: the tier to offer, or null when there is no lower one. */
  slowGame?: { readonly lower: 'low' | 'minimal' | null };
  flow: FlowName;
  scene: SceneId;
  /** Display name of the place, for example "TENEMENT ROW" or "THE STACKS". */
  place: string;
  depth: number;
  hp: number;
  hpMax: number;
  energy: number;
  energyMax: number;
  dodgeCooling: boolean;
  /** Percent remaining, based on the gear worn when the roll began. */
  dodgeCooldownPct: number;
  /** 0..100 each. */
  compliance: number;
  friction: number;
  streak: number;
  actionStamp?: ActionStamp | null;
  stims: number;
  stimCooldown?: number;
  currencies: Currencies;
  kills: number;
  /** The extracted module in store and the number of orders at the workshop. */
  workshop?: InventoryState['workshop'];
  /** Owned, unequipped items. */
  items: Item[];
  equipped: Record<ItemSlot, Item | null>;
  /** Total stats from equipment. */
  sheet: Stats;
  /** Character level, XP and weapon class for the character screen (read-only copy, character-screen). */
  character?: CharacterInfo;
  /** Interact prompt near a station, drop or exit, or null. */
  nearbyScrip?: number;
  prompt: { station?: StationKind; text: string; shortcut?: string } | null;
  /** The locked store or rigged offer of this floor. */
  point?: ObservedPoint | null;
  /** Vendor or station panel that is open, or null. */
  openStation: StationKind | null;
  stock: {
    buyback?: StockEntry[];
    merchant: StockEntry[];
    gaffer: StockEntry[];
    supervisor: StockEntry[];
    gamblePrice: number;
    stimPrice: number;
    /** Price of ordering another restock at Outpost II. */
    restockPrice?: number;
  };
  /** Telemetry for the Script Supervisor's log. */
  telemetry: { deaths: number; fellFor: number; sectorsCleared: number };
  /** Minimap: level grid (tiles array, 0 void, 1 floor, 2 wall), bumped revision when the level changes. */
  map: { w: number; h: number; tiles: ArrayLike<number>; rev: number; finale?: boolean };
  me: { x: number; z: number; angle: number };
  /** Camera azimuth in radians, so the minimap can rotate with the view. */
  azimuth: number;
  dots: MinimapDot[];
  /** Minimap extras: rooms, crates, seen elites and boss, awake packs (minimap-plus). */
  minimap?: MinimapFeed;
  barks: Bark[];
  /** The line of the latest level-up while it shows. */
  levelUp?: LevelUpLine | null;
  /** The one prompt for the first combination, with the keys 0 to 3 of its skills; -1 is no key. */
  comboHint?: ComboHint | null;
  /** Everything this character unlocked since the game started, oldest first. */
  newUnlocks?: readonly UnlockInfo[];
  conversation?: StoryConversation | null;
  /** The cost of refusing the last fight, while standing still leads there. */
  refusalNotice?: { readonly text: string; readonly hint: string } | null;
  collapsePhase?: CollapseHudPhase;
  refusalStep?: number;
  floats: FloatText[];
  hubLabels?: HubLabel[];
  enemyBars?: EnemyBar[];
  loot: LootLabel[];
  /**
   * 0..1 interface decay. 0: a gritty, straight ARPG interface. Toward 1 the labels leak stage
   * directions (health becomes AUDIENCE RETENTION, energy CAFFEINE / ADRENALINE, enemy dots
   * become stage marks). Derived from friction and story progress.
   */
  decay: number;
  settings: Settings;
  /** What killed the player, while the death screen is open. */
  deathCost?: number;
  deathRecap?: DeathRecapState | null;
  /** Live player status ailments (burn, poison, shock buildup/stacks/timers/immunity). */
  ailments?: AilmentsSnapshot | null;
  /** Steps for which an enemy effect still lowers the hero's armor; 0 or absent: none. */
  armorLossSteps?: number;
  /** Live survival passives state (unlocked passives, shields, cooldowns). */
  passives?: PassiveSkillsState | null;
  /** Live item-granted 1-2-3-4 active skill bar state or view model. */
  skills?: SkillLoadoutState | SkillBarViewModel | null;
  /** Live boss encounter banner state (HP, phase, stagger, status), or null when inactive. */
  boss?: BossHudState | null;
  /** Where that boss stands in the picture; the same object every frame. */
  bossBox?: Readonly<ScreenBox> | null;
  /** Live sector clearance gauge & multi-floor descent state, or null when in hub. */
  sectorClearance?: SectorClearanceHudInput | null;
  /** The console can be used outside the live telemetry area. */
  provingMode?: ProvingMode | null;
  /** Live Ballistics Proving Bay DPS telemetry readout state, or null when inactive/outside Proving Bay. */
  proving?: ProvingReadoutState | null;
  /** The chassis trial on offer or running in Outpost-04, or null elsewhere. */
  trial?: TrialHudState | null;
  /** The operator on the line: the offer at a gate, or the call during a replay. */
  partner?: PartnerHudState | null;
  /** The announced rogue inspector of the floor, or null. */
  inspector?: InspectorHudState | null;
  /** Live Prologue Onboarding Tutorial HUD banner state, or null when complete/inactive. */
  prologue?: PrologueBannerState | null;
  /** Live Sector 2 Foundry hazard & heat-shield calibration telemetry, or null when inactive. */
  sector2?: Sector2HazardHudState | null;
  /** Open zones and outposts of this character, in every place. */
  campaign?: CampaignProgress | null;
  /** Sector I zones and their locks at the gate of Outpost-04, or null elsewhere. */
  sector1Gate?: Sector1GateState | null;
  /** Zones, ways out and the finale at the gate of Outposts II to V, or null elsewhere. */
  outpostGate?: OutpostGateState | null;
  /** Replays and contracts at every gate, or null until all 15 Zones are cleared. */
  replayBoard?: ReplayBoardState | null;
  /** The contract of the replay being played, or null. */
  contract?: ActiveReplay | null;
  /** Live Outpost II (`hub_foundry`) services, restock, repair, crafting & zone clearance snapshot. */
  outpost2?: Outpost2ServiceHudState | null;
  /** Shop and standing of Outposts III to V, or null elsewhere. */
  outpostServices?: OutpostServices | null;
  /** Progressive onboarding stage (0 prologue, 1 first outpost, 2 post-zone-1, 3 full). Undefined defaults to 3. */
  /** Highest lesson taught to this unit. */
  training?: number;
  onboardingStage?: 0 | 1 | 2 | 3;
  /** Frames per second, dev only (0 hides it). */
  fps: number;
}

export interface ActionStamp {
  readonly kind: 'chain' | 'surge' | 'rupture' | 'blackout' | 'wreckage' | 'backfire';
  readonly count: number;
  readonly remaining: number;
}

import type * as THREE from 'three/webgpu';
import type { MusicLoopDriver, MusicState, MusicStateTransition } from '../../engine/audio/musicHook';
import type { TierName } from '../../engine/quality';
import type { Backend } from '../../engine/renderer';
import type { Sector2ZoneIdContract } from '../../sim/content/contracts';
import type { Sector3ZoneIdContract } from '../../sim/content/sector3Contracts';
import type {
  BossPhase,
  PrologueHudState,
  Sector1ZoneId,
  Sector2HudSnapshot,
  Sector3HudSnapshot,
  TensionBand,
  ZoneBossState,
  ZoneTensionAudioHints,
  ZoneTensionVisualHints,
} from '../../sim/systems';
import type { Actions, SceneId } from '../../sim/world/actions';
import type { Settings } from '../contracts/hudState';
import type { BenchResult, GameSnapshot, Probe } from '../hooks';
import type { createHudStore } from '../hud';
import type { GameModules, ViewFactory } from './modules';

/** The store the HUD reads. Named here, because only the HUD may import zustand. */
export type HudStore = ReturnType<typeof createHudStore>;

export interface GameOptions {
  review?: import('../contracts/reviews').Review;
  /** Owner at the time the save and story reads began. */
  loadedSlot?: import('../contracts/rosterStorage').CharacterSlot | null;
  canvas: HTMLCanvasElement;
  hudRoot: HTMLElement;
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  testMode: boolean;
  /** Loads and stores the character. Off in test mode unless ?save=1. Default: the opposite of testMode. */
  useSaves?: boolean;
  seed: number;
  scene: SceneId | null;
  /** Start depth from the URL (?depth=): which hub. Null: by progress. */
  depth?: number | null;
  /** Optional zone or tileset override from URL (?zone= or ?tileset=). */
  zone?: string | null;
  settings: Settings;
  rawSave: unknown;
  recovery?: import('../storage').Recovery;
  modules: GameModules;
  showFps: boolean;
  /** Forces a quality tier (URL ?quality=), also in test mode. Used for gallery captures. */
  quality: TierName | null;
  /** Starts the finale collapse Sequence immediately (URL ?collapse=1). */
  collapsePreview?: boolean;
  testTitle?: boolean;
  /** Feature flag enabling experimental Entropy narrative interference on world-space terminals (?worldUiNarrative=1). */
  worldUiNarrative?: boolean;
  /** Optional zone-tension listener; replaces the owner's loops while set (default: none). */
  musicDriver?: MusicLoopDriver | null;
  /** What is being prepared before the title, for the loading circle. */
  onLoading?(step: 'files' | 'models' | 'build' | 'shaders', part?: number): void;
  /** The frame loop or a level change failed and the game cannot go on. */
  onFatal(reason: unknown): void;
  /** Stops the loop and pending test frames when boot reports a fatal error. */
  fatalSignal?: AbortSignal;
}

export interface ZoneTensionTelemetry {
  readonly tension: number;
  readonly band: TensionBand;
  readonly musicState: MusicState;
  readonly floorIndex: number;
  readonly totalFloors: number;
  readonly clearanceRatio: number;
  readonly remainingHostiles: number;
  readonly awakeEnemies: number;
  readonly bossState: ZoneBossState;
  readonly bossPhase: BossPhase;
  readonly climaxVfxActive: boolean;
  readonly climaxVfxTriggerCount: number;
  readonly visualHints: ZoneTensionVisualHints;
  readonly audioHints: ZoneTensionAudioHints;
  readonly musicTransitions: readonly MusicStateTransition[];
}

export interface Game {
  snapshot(): GameSnapshot;
  step(n: number): void;
  frame(): Promise<void>;
  setActions(a: Partial<Actions>): void;
  setCamera(name: string): Promise<void>;
  bench(frames: number): Promise<BenchResult>;
  probe(): Probe;
  /** Stores the character now, like an autosave. */
  save(): Promise<void>;
  /** Read-only debug/telemetry snapshot of live Zone Tension, Boss Climax VFX, and music state. */
  zoneTension(): ZoneTensionTelemetry;
  /** Deploys into a Sector 1, Sector 2, or Sector 3 zone (routing Sector II/III tilesets through `deploySector2Zone` / `deploySector3Zone`). */
  deployZone(zoneId: Sector1ZoneId | Sector2ZoneIdContract | Sector3ZoneIdContract): boolean;
  /** Read-only live Prologue onboarding state and HUD prompt. */
  prologueState(): PrologueHudState;
  /** Read-only live Sector 2 zone progression and floor descent snapshot. */
  sector2State(): Sector2HudSnapshot;
  /** Read-only live Sector 3 zone progression and floor descent snapshot. */
  sector3State(): Sector3HudSnapshot;
  /** Attaches or swaps the zone-tension listener without touching sim state. */
  setMusicDriver(driver?: MusicLoopDriver | null): void;
  /** Hot-swaps view modules in-place without restarting the simulation (Vite HMR). */
  hotSwapViews(next: ViewFactory[]): Promise<void>;
  dispose(): void;
}

/** The settings now. They are replaced as a whole when the player changes one, so read them anew each time. */
export interface LiveSettings {
  current: Settings;
}

import type * as THREE from 'three/webgpu';
import type { SceneId } from '../sim/actions';
import {
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_STAGGER_MAX,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  type Sector1BossPhase,
  type Sector1BossStatus,
} from '../sim/ai/bossChoreography';
import type {
  Outpost2ServiceHudStateContract,
  Sector2HazardHudStateContract,
  Sector2ProgressionOps,
} from '../sim/content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../sim/content/registry';
import { createEmptyLoadouts, type LoadoutPreset } from '../sim/economy/loadouts';
import { createEmptyStash, type StashState } from '../sim/economy/stash';
import type { SimEvent } from '../sim/events';
import { type Currencies, ITEM_SLOTS, type ItemSlot, sheet, type WeaponClass } from '../sim/items';
import type { StationKind } from '../sim/level';
import { placeName } from '../sim/level';
import {
  type DebriefBeaconsSnapshot,
  HUB_OPERATOR_IDS,
  type HubTelemetryWall,
} from '../sim/npc/hubProgression';
import type { Sim } from '../sim/sim';
import {
  AILMENT_IDS,
  type AilmentState,
  type AilmentsSnapshot,
  getAilmentState,
  summarizeAilments,
} from '../sim/systems/ailments';
import { type ChassisProfileId, getActiveChassisProfile } from '../sim/systems/chassisProfiles';
import { getEnemyLiveState } from '../sim/systems/combat';
import type {
  HubBountiesState,
  Sector1DeploymentOption,
  Sector1ThreatDossier,
} from '../sim/systems/hubBounties';
import {
  getProvingTelemetry,
  isInsideProvingBay,
  type ProvingAilment,
  type ProvingBayState,
  type ProvingMode,
} from '../sim/systems/provingBay';
import {
  type ClearanceHudMode,
  computeClearancePct,
  type LocalBossState,
  type StragglerPing,
  shouldRevealStragglerPings,
} from '../sim/systems/sectorClearance';
import {
  getSkillLoadout,
  listSkillPool,
  type SkillEligibilityResult,
  type SkillGrantingItem,
  type SkillLoadoutState,
  syncGrantedSkills,
} from '../sim/systems/skills';
import {
  Clock,
  Drop,
  Enemy,
  Facing,
  Health,
  Inventory,
  Player,
  Position,
  PropEntity,
  Run,
  VendorStock,
} from '../sim/traits';
import { ENEMY, ENEMY_STATS } from '../sim/tuning';
import { isGalleryZoneId } from '../sim/zones/galleryArena';
import type { CameraRig } from './camera';
import { createPassivesFeed, readDescent } from './combatHudFeed';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
  type SimWithOutpost,
  toSeenBeatList,
} from './contracts/outpostSnapshots';
import { buildSector1GateState, type Sector1GateState, sameSector1Gate } from './contracts/sector1Gate';
import { type EnemyBarView, MAX_NAMEPLATE_RANGE_M } from './hud/floats';
import type { OutpostPanelKind } from './hud/index';
import {
  createThreatMemory,
  type MinimapFeed,
  type MinimapPack,
  type MinimapRoom,
  type MinimapThreat,
  packCentres,
} from './hud/minimap/data';
import type { SectorClearanceHudInput } from './hud/sectorClearanceHud';
import type { SkillBarViewModel } from './hud/skillBar';
import type { StashPanelViewModel } from './hud/stashPanel';
import type {
  Bark,
  BossHudState,
  FloatText,
  HudState,
  LootLabel,
  MinimapDot,
  ProvingReadoutState,
} from './hud/state';
import { stationName } from './hud/strings';

/**
 * Copies the few values the HUD needs out of the simulation, once per rendered frame.
 * One-way: nothing here writes to the simulation.
 */
export const HUD_SYNC = {
  /** Enemies and drops farther than this from the player are left off the minimap, metres. */
  minimapRange: 26,
  maxFloats: 24,
  /** Candidate cap for projected enemy nameplates before floats.ts priority-culls to 12. */
  maxEnemyBars: 24,
  /** Enemy nameplates are projected within this distance, metres (matches MAX_NAMEPLATE_RANGE_M). */
  enemyBarRange: MAX_NAMEPLATE_RANGE_M,
  maxLootLabels: 14,
  /** Loot labels are shown within this distance, metres. */
  lootLabelRange: 14,
  floatLifetime: 0.9,
  maxBarks: 6,
  /** Interval (seconds) between full minimap dot/pack/threat rescans when idle. */
  minimapScanInterval: 0.045,
} as const;

/** Interact prompts. Station names come from the panel titles via `stationName`, so they cannot drift. */
const PROMPT_OBJS: Record<StationKind, { station: StationKind; text: string }> = {
  merchant: { station: 'merchant', text: `F  Talk to ${stationName('merchant')}` },
  gaffer: { station: 'gaffer', text: `F  Talk to ${stationName('gaffer')}` },
  supervisor: { station: 'supervisor', text: `F  Approach ${stationName('supervisor')}` },
  vending: { station: 'vending', text: `F  Use ${stationName('vending')}` },
  proptable: { station: 'proptable', text: `F  Use ${stationName('proptable')}` },
  dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing')}` },
  gate: { station: 'gate', text: 'F  Open the gate schedule' },
  exit: { station: 'exit', text: 'F  Leave the sector' },
};
const PROMPT_OBJS_OUTPOST2: Record<StationKind, { station: StationKind; text: string }> = {
  merchant: { station: 'merchant', text: `F  Talk to ${stationName('merchant', 1)}` },
  gaffer: { station: 'gaffer', text: `F  Talk to ${stationName('gaffer', 1)}` },
  supervisor: { station: 'supervisor', text: `F  Approach ${stationName('supervisor', 1)}` },
  vending: { station: 'vending', text: `F  Use ${stationName('vending', 1)}` },
  proptable: { station: 'proptable', text: `F  Use ${stationName('proptable', 1)}` },
  dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing', 1)}` },
  gate: { station: 'gate', text: `F  Talk to ${stationName('gate', 1)}` },
  exit: { station: 'exit', text: 'F  Leave the sector' },
};
const EXIT_LOCKED_PROMPT: { station: StationKind; text: string } = {
  station: 'exit',
  text: 'Exit sealed. The scene is not finished.',
};

const SECTOR2_BOSS_NAMES: Readonly<Record<string, string>> = Object.freeze({
  cobalt_leviathan: 'COBALT LEVIATHAN',
  monolith_arbiter: 'MONOLITH ARBITER',
  copper_oxide_king: 'COPPER-OXIDE PRIME',
  copper_oxide_prime: 'COPPER-OXIDE PRIME',
  amber_hydra: 'AMBER MANIFOLD',
  amber_manifold: 'AMBER MANIFOLD',
});

function resolveBossDisplayName(archetypeId: string | undefined, fallback: string): string {
  if (!archetypeId || archetypeId === 'understudy') return fallback;
  return SECTOR2_BOSS_NAMES[archetypeId] ?? fallback;
}

interface LiveFloat extends FloatText {
  wx: number;
  wz: number;
  age: number;
}

export interface OutpostHudTarget {
  readonly getActiveOutpostPanel?: () => OutpostPanelKind | null;
  updateStash(viewModel: StashPanelViewModel): void;
  updateBounties(
    state: HubBountiesState | null | undefined,
    dossier?: Sector1ThreatDossier | null,
    wings?: readonly Sector1DeploymentOption[] | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
  updateTelemetryWall(
    wall: HubTelemetryWall | null | undefined,
    debriefs?: DebriefBeaconsSnapshot | null,
    outpost2?: Outpost2ServiceHudStateContract | null,
    hubDepth?: number,
  ): void;
}

export interface HudSyncOptions {
  readonly hud?: OutpostHudTarget | null;
  readonly seenBeatIds?: ReadonlySet<string> | readonly string[];
  readonly getEnemyNameplatesEnabled?: () => boolean;
}

export interface HudSync {
  /** Feeds events (damage numbers, barks) and returns the next HUD state patch. */
  build(
    sim: Sim,
    events: readonly SimEvent[],
    rig: CameraRig,
    focus: { x: number; z: number },
    viewport: { w: number; h: number },
    dt: number,
    outpostHud?: OutpostHudTarget | null,
  ): Partial<HudState>;
  /** Adds a line from outside the simulation (story). */
  bark(speaker: string, line: string): void;
  setOutpostHud?(hud: OutpostHudTarget | null): void;
  reset(): void;
}

const EMPTY_HAZARD_ZONES = Object.freeze([]);
const EMPTY_STRAGGLER_PINGS: readonly StragglerPing[] = Object.freeze([]);

function sameProvingAilments(a: readonly ProvingAilment[], b: readonly ProvingAilment[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

interface SimWithProving {
  readonly provingBay?: ProvingBayState | null;
  readonly proving?: ProvingReadoutState | null;
}

function isOutpostHudTarget(value: unknown): value is OutpostHudTarget {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as OutpostHudTarget).updateStash === 'function' &&
    typeof (value as OutpostHudTarget).updateBounties === 'function' &&
    typeof (value as OutpostHudTarget).updateTelemetryWall === 'function'
  );
}

export { buildHubBountiesSnapshot, buildStashPanelViewModel, buildTelemetryWallSnapshot };

function computeStashDirtyKey(
  sim: Sim,
  fallbackStash: StashState,
  fallbackPresets: readonly (LoadoutPreset | null)[],
  ailmentState: AilmentState,
): string {
  const simOut = sim as unknown as SimWithOutpost;
  const inv = sim.world.get(Inventory);
  const run = sim.world.get(Run);
  const stock = sim.world.get(VendorStock);
  const stash = simOut.stash ?? simOut.hubLoop?.hubStorage?.stash ?? fallbackStash;
  const presets = simOut.loadouts ?? simOut.presets ?? fallbackPresets;

  let stashSig = `${stash.activeTab}`;
  for (let t = 0; t < stash.tabs.length; t++) {
    const tab = stash.tabs[t];
    if (!tab) continue;
    for (let s = 0; s < tab.length; s++) {
      const it = tab[s];
      if (it) stashSig += `|${t}:${s}:${it.id}:${it.locked === true ? 1 : 0}`;
    }
  }

  let presetSig = '';
  for (let i = 0; i < presets.length; i++) {
    const p = presets[i];
    if (!p) {
      presetSig += '-';
    } else {
      const eq = p.equipped;
      presetSig += `${p.name}:${eq.weapon ?? 0},${eq.head ?? 0},${eq.chest ?? 0},${eq.gloves ?? 0},${eq.boots ?? 0},${eq.lanyard ?? 0}:${p.skills.join(',')};`;
    }
  }

  let bagSig = '';
  if (inv) {
    for (let i = 0; i < inv.items.length; i++) {
      const it = inv.items[i];
      if (it) bagSig += `${it.id}:${it.tier}:${it.value}:${it.locked === true ? 1 : 0};`;
    }
  }

  return [
    stashSig,
    presetSig,
    inv?.currencies.scrip ?? 0,
    inv?.stims ?? 0,
    run?.level ?? 1,
    stock?.stimPrice ?? 0,
    ailmentState.burn.active ? 1 : 0,
    ailmentState.poison.active ? 1 : 0,
    ailmentState.shock.active ? 1 : 0,
    bagSig,
    simOut.stashStatusMessage ?? '',
  ].join('#');
}

function computeBountiesDirtyKey(sim: Sim): string {
  const simOut = sim as unknown as SimWithOutpost;
  const run = sim.world.get(Run);
  const clock = sim.world.get(Clock);
  ensureDefaultSectorsRegistered();
  const zoneSig = getSectorModule('sector1')?.getHudSummary(sim).clearanceKey ?? '';
  const zone2Sig = getSectorModule('sector2')?.getHudSummary(sim).clearanceKey ?? '';
  const out2 =
    (run?.depth ?? 0) === 1
      ? getSectorOps<Sector2ProgressionOps>('sector2')?.getOutpost2HubHudState(sim)
      : null;
  const out2Sig = out2 ? `${out2.restockTier}:${out2.standingPoints}:${out2.capstoneDefeated ? 1 : 0}` : '';
  const explicit = simOut.hubBounties ?? simOut.bounties;
  const explicitSig = explicit
    ? `${explicit.seed}:${explicit.runCount}:${explicit.highestUnlockedWing}:${explicit.selectedDeployWing}:${explicit.bounties.map((b) => `${b.id}:${b.progress}:${b.status}`).join(',')}`
    : 'auto';

  return [
    clock?.seed ?? 7,
    run?.depth ?? 0,
    run?.level ?? 1,
    run?.sectorsCleared ?? 0,
    run?.bestDepth ?? 0,
    run?.deaths ?? 0,
    run?.friction ?? 0,
    zoneSig,
    zone2Sig,
    out2Sig,
    explicitSig,
  ].join('#');
}

function computeTelemetryDirtyKey(
  sim: Sim,
  seenBeatIds: ReadonlySet<string> | readonly string[] | undefined,
): string {
  const simOut = sim as unknown as SimWithOutpost;
  const run = sim.world.get(Run);
  ensureDefaultSectorsRegistered();
  const zoneSig = getSectorModule('sector1')?.getHudSummary(sim).clearanceKey ?? '';
  const zone2Sig = getSectorModule('sector2')?.getHudSummary(sim).clearanceKey ?? '';
  const out2 =
    (run?.depth ?? 0) === 1
      ? getSectorOps<Sector2ProgressionOps>('sector2')?.getOutpost2HubHudState(sim)
      : null;
  const out2Sig = out2 ? `${out2.restockTier}:${out2.standingPoints}:${out2.capstoneDefeated ? 1 : 0}` : '';
  const explicitWall = simOut.telemetryWall ?? simOut.hubLoop?.telemetryWall;
  const wallSig = explicitWall
    ? `${explicitWall.wingsCleared}:${explicitWall.zonesCleared ?? ''}:${explicitWall.raresNeutralized}:${explicitWall.bossDefeated ? 1 : 0}:${explicitWall.fastestExtractionTicks ?? 'null'}:${(explicitWall.clearedZoneIds ?? []).join(',')}`
    : 'auto';
  const explicitDebrief = simOut.debriefs ?? simOut.hubLoop?.debriefs;
  let debriefSig = 'auto';
  if (explicitDebrief) {
    debriefSig = HUB_OPERATOR_IDS.map((id) => {
      const op = explicitDebrief.operators[id];
      return 'unreadCount' in op
        ? `${op.unreadCount}:${op.unreadTopics.join(',')}`
        : op.unreadTopics.join(',');
    }).join('|');
  }
  const seenSig = toSeenBeatList(simOut.seenBeatIds, seenBeatIds).sort().join(',');

  return [
    run?.depth ?? 0,
    run?.sectorsCleared ?? 0,
    run?.deaths ?? 0,
    simOut.raresNeutralized ?? 0,
    simOut.fastestExtractionTicks ?? 'null',
    zoneSig,
    zone2Sig,
    out2Sig,
    wallSig,
    debriefSig,
    seenSig,
  ].join('#');
}

function mapEnemyBossStatus(state: string, staggered: boolean): Sector1BossStatus {
  if (staggered) return 'staggered';
  switch (state) {
    case 'windup':
      return 'windup';
    case 'strike':
      return 'active';
    case 'recover':
      return 'recovery';
    default:
      return 'idle';
  }
}

export function createHudSync(
  v3: THREE.Vector3,
  hudOrOptions?: OutpostHudTarget | HudSyncOptions | null,
): HudSync {
  let boundOutpostHud: OutpostHudTarget | null = isOutpostHudTarget(hudOrOptions)
    ? hudOrOptions
    : (hudOrOptions?.hud ?? null);
  const optionSeenBeatIds = isOutpostHudTarget(hudOrOptions) ? undefined : hudOrOptions?.seenBeatIds;
  const optionGetEnemyNameplatesEnabled = isOutpostHudTarget(hudOrOptions)
    ? undefined
    : hudOrOptions?.getEnemyNameplatesEnabled;
  const defaultStash = createEmptyStash();
  const defaultPresets = createEmptyLoadouts();
  let lastStashKey: string | null = null;
  let lastBountyKey: string | null = null;
  let lastTelemetryKey: string | null = null;
  let nextId = 1;
  const floats: LiveFloat[] = [];
  const floatOut: FloatText[] = [];
  let barks: Bark[] = [];
  let mapRev = 0;
  let lastLevel: unknown = null;
  // Minimap feed (minimap-plus): read-only copies; seen elites and boss are remembered per level.
  const threatMemory = createThreatMemory(HUD_SYNC.minimapRange);
  let minimapRooms: MinimapRoom[] = [];
  let lastEquipped: unknown = null;
  let cachedSheet = {};
  const proj = { x: 0, y: 0, ok: false };

  // Reused pools to avoid per-frame GC churn (Collex-mmu).
  const dotsPool: MinimapDot[] = [];
  const dots: MinimapDot[] = [];
  const enemyBarPool: EnemyBarView[] = [];
  const enemyBars: EnemyBarView[] = [];
  const lootPool: LootLabel[] = [];
  const loot: LootLabel[] = [];
  const livingPool: MinimapThreat[] = [];
  const living: MinimapThreat[] = [];
  const awakePool: { pack: number; x: number; z: number }[] = [];
  const awake: { pack: number; x: number; z: number }[] = [];
  const crates: { x: number; z: number }[] = [];
  let cratesDirty = true;
  let minimapTimer: number = HUD_SYNC.minimapScanInterval;
  let cachedThreats: MinimapThreat[] = [];
  let cachedPacks: MinimapPack[] = [];

  // Dirty-checked cached sub-objects.
  let cachedCurrencies: Currencies | null = null;
  let cachedCharacter: NonNullable<HudState['character']> | null = null;
  let cachedStock: HudState['stock'] | null = null;
  let cachedTelemetry: HudState['telemetry'] | null = null;
  let cachedMap: HudState['map'] | null = null;
  let cachedAilments: AilmentsSnapshot | null = null;
  const passivesFeed = createPassivesFeed();
  const prevEquippedSkillIds = new Int32Array(ITEM_SLOTS.length * 3).fill(-1);
  let lastSkillEnergy = Number.NaN;
  let lastSkillLoadoutSig = '';
  let lastSkillLevel = -1;
  let lastSkillChassisProfile: ChassisProfileId | null = null;
  let cachedSkills:
    | (SkillBarViewModel & {
        readonly chassisProfileId: ChassisProfileId;
        readonly eligibilityBySkillId: Readonly<Record<string, SkillEligibilityResult>>;
      })
    | null = null;
  let cachedBoss: BossHudState | null = null;
  let lastBossEntityId = -1;
  let lastBossHp = -1;
  let lastBossMaxHp = -1;
  let lastBossStagger = -1;
  let lastBossStaggered = false;
  let lastBossPhase: Sector1BossPhase = 0;
  let lastBossStatus: Sector1BossStatus = 'dormant';
  let lastBossEnraged = false;
  let lastBossArchetypeId = '';
  let cachedSector2: Sector2HazardHudStateContract | null = null;
  let cachedOutpost2: Outpost2ServiceHudStateContract | null = null;
  let cachedSector1Gate: Sector1GateState | null = null;
  let cachedClearance: SectorClearanceHudInput | null = null;
  let lastDescentSig = '';
  let levelInitialHostiles = 0;
  let lastClearanceScene: SceneId | null = null;
  let lastClearanceInitial = -1;
  let lastClearanceRemaining = -1;
  let lastClearanceExitOpen = false;
  let lastClearanceBossState: LocalBossState | null = null;
  let cachedProving: ProvingReadoutState | null = null;
  let lastProvingBay: ProvingBayState | null = null;
  let lastProvingTick = -1;
  let lastProvingMode: ProvingMode | null = null;
  let lastProvingHits = -1;
  let lastProvingDamage = -1;
  let lastProvingPeakCrit = -1;
  let lastProvingAilmentProcs = -1;
  let lastProvingDps = -1;
  let lastProvingActiveAilments: readonly ProvingAilment[] = EMPTY_HAZARD_ZONES;
  let lastProvingSource: ProvingReadoutState | null = null;
  const resetProvingCache = (): void => {
    cachedProving = null;
    lastProvingBay = null;
    lastProvingTick = -1;
    lastProvingMode = null;
    lastProvingHits = -1;
    lastProvingDamage = -1;
    lastProvingPeakCrit = -1;
    lastProvingAilmentProcs = -1;
    lastProvingDps = -1;
    lastProvingActiveAilments = EMPTY_HAZARD_ZONES;
    lastProvingSource = null;
  };
  const stragglerPool: { id: number; x: number; z: number }[] = [];
  const meObj = { x: 0, z: 0, angle: 0 };
  const minimapObj: MinimapFeed = { rooms: minimapRooms, crates, threats: cachedThreats, packs: cachedPacks };
  const patchObj: Partial<HudState> = {};

  const ailmentsChanged = (cached: AilmentsSnapshot, state: AilmentState): boolean => {
    for (let i = 0; i < AILMENT_IDS.length; i++) {
      const id = AILMENT_IDS[i];
      if (!id) continue;
      const a = cached[id];
      const b = state[id];
      if (
        a.active !== b.active ||
        a.stacks !== b.stacks ||
        a.remainingSteps !== b.remainingSteps ||
        a.immunitySteps !== b.immunitySteps ||
        a.buildup !== Math.round(b.buildup * 1e4) / 1e4
      ) {
        return true;
      }
    }
    return false;
  };

  const pushDot = (x: number, z: number, kind: MinimapDot['kind'], station?: StationKind) => {
    const idx = dots.length;
    let d = dotsPool[idx];
    if (!d) {
      d = { x, z, kind };
      dotsPool[idx] = d;
    } else {
      d.x = x;
      d.z = z;
      d.kind = kind;
    }
    if (station !== undefined) d.station = station;
    else delete d.station;
    dots.push(d);
  };

  const pushEnemyBar = (
    id: number,
    x: number,
    y: number,
    pct: number,
    elite: boolean,
    boss: boolean,
    name: string,
    spawnLevel: number,
    distance: number,
    hasEnergy: boolean,
    energyPct: number | undefined,
  ) => {
    const idx = enemyBars.length;
    let b = enemyBarPool[idx];
    if (!b) {
      b = {
        id,
        x,
        y,
        pct,
        elite,
        boss,
        name,
        level: spawnLevel,
        spawnLevel,
        distance,
        hasEnergy,
      };
      if (hasEnergy && energyPct !== undefined) {
        b.energyPct = energyPct;
      }
      enemyBarPool[idx] = b;
    } else {
      b.id = id;
      b.x = x;
      b.y = y;
      b.pct = pct;
      b.elite = elite;
      b.boss = boss;
      b.name = name;
      b.level = spawnLevel;
      b.spawnLevel = spawnLevel;
      b.distance = distance;
      b.hasEnergy = hasEnergy;
      if (hasEnergy && energyPct !== undefined) {
        b.energyPct = energyPct;
      } else {
        delete b.energyPct;
      }
    }
    enemyBars.push(b);
  };

  const pushLoot = (
    id: number,
    x: number,
    y: number,
    name: string,
    tier: number,
    worldX?: number,
    worldZ?: number,
  ) => {
    const idx = loot.length;
    let l = lootPool[idx];
    if (!l) {
      l = { id, x, y, name, tier, worldX, worldZ };
      lootPool[idx] = l;
    } else {
      l.id = id;
      l.x = x;
      l.y = y;
      l.name = name;
      l.tier = tier;
      l.worldX = worldX;
      l.worldZ = worldZ;
    }
    loot.push(l);
  };

  const pushLiving = (id: number, x: number, z: number, kind: 'elite' | 'boss') => {
    const idx = living.length;
    let t = livingPool[idx];
    if (!t) {
      t = { id, x, z, kind };
      livingPool[idx] = t;
    } else {
      t.id = id;
      t.x = x;
      t.z = z;
      t.kind = kind;
    }
    living.push(t);
  };

  const pushAwake = (pack: number, x: number, z: number) => {
    const idx = awake.length;
    let a = awakePool[idx];
    if (!a) {
      a = { pack, x, z };
      awakePool[idx] = a;
    } else {
      a.pack = pack;
      a.x = x;
      a.z = z;
    }
    awake.push(a);
  };

  const project = (rig: CameraRig, x: number, y: number, z: number, vp: { w: number; h: number }) => {
    v3.set(x, y, z).project(rig.camera);
    proj.x = (v3.x * 0.5 + 0.5) * vp.w;
    proj.y = (-v3.y * 0.5 + 0.5) * vp.h;
    proj.ok = v3.z < 1;
    return proj;
  };
  const addFloat = (wx: number, wz: number, text: string, style: FloatText['style']) => {
    floats.push({ id: nextId++, x: 0, y: 0, text, style, wx, wz, age: 0 });
    if (floats.length > HUD_SYNC.maxFloats) floats.splice(0, floats.length - HUD_SYNC.maxFloats);
  };
  const addBark = (speaker: string, line: string) => {
    barks = [...barks, { id: nextId++, speaker, line }].slice(-HUD_SYNC.maxBarks);
  };

  return {
    bark: addBark,
    setOutpostHud(hud: OutpostHudTarget | null) {
      boundOutpostHud = hud;
      lastStashKey = null;
      lastBountyKey = null;
      lastTelemetryKey = null;
    },
    reset() {
      floats.length = 0;
      floatOut.length = 0;
      cratesDirty = true;
      minimapTimer = HUD_SYNC.minimapScanInterval;
      cachedAilments = null;
      passivesFeed.reset();
      prevEquippedSkillIds.fill(-1);
      lastSkillEnergy = Number.NaN;
      lastSkillLoadoutSig = '';
      lastSkillLevel = -1;
      lastSkillChassisProfile = null;
      cachedSkills = null;
      cachedBoss = null;
      lastBossEntityId = -1;
      lastBossHp = -1;
      lastBossMaxHp = -1;
      lastBossStagger = -1;
      lastBossStaggered = false;
      lastBossPhase = 0;
      lastBossStatus = 'dormant';
      lastBossEnraged = false;
      lastBossArchetypeId = '';
      cachedSector2 = null;
      cachedOutpost2 = null;
      cachedClearance = null;
      levelInitialHostiles = 0;
      lastClearanceScene = null;
      lastClearanceInitial = -1;
      lastClearanceRemaining = -1;
      lastClearanceExitOpen = false;
      lastClearanceBossState = null;
      lastStashKey = null;
      lastBountyKey = null;
      lastTelemetryKey = null;
      resetProvingCache();
    },
    build(sim, events, rig, focus, vp, dt, outpostHud) {
      const world = sim.world;
      const run = world.get(Run);
      const inv = world.get(Inventory);
      const stock = world.get(VendorStock);
      if (!run || !inv || !stock) return {};

      let minimapEvent = false;
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (!e) continue;
        if (e.type === 'hit') {
          addFloat(
            e.x,
            e.z,
            String(Math.max(1, Math.round(e.amount))),
            e.player ? 'hurt' : e.crit ? 'crit' : 'hit',
          );
          if (e.killed) minimapEvent = true;
        } else if (e.type === 'pickup') {
          const text = e.item ? e.item.name : `+${e.amount} ${e.what}`;
          addFloat(e.x, e.z, text, 'pickup');
          minimapEvent = true;
        } else if (e.type === 'compliance' && Math.abs(e.delta) >= 1) {
          addFloat(
            focus.x,
            focus.z,
            `${e.delta > 0 ? '+' : ''}${Math.round(e.delta)} ${e.reason}`,
            'compliance',
          );
        } else if (e.type === 'friction' && Math.abs(e.delta) >= 1) {
          addFloat(
            focus.x,
            focus.z,
            `${e.delta > 0 ? '+' : ''}${Math.round(e.delta)} ${e.reason}`,
            'friction',
          );
        } else if (e.type === 'bark') {
          addBark(e.speaker, e.line);
        } else if (e.type === 'level') {
          floats.length = 0;
          cratesDirty = true;
          minimapEvent = true;
        } else if (e.type === 'propBreak') {
          cratesDirty = true;
        } else if (e.type === 'death') {
          minimapEvent = true;
        }
      }

      // Compact floats in place and project into reused output array.
      let writeIdx = 0;
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (!f) continue;
        f.age += dt;
        if (f.age < HUD_SYNC.floatLifetime) {
          const p = project(rig, f.wx, 1.9 + f.age * 1.2, f.wz, vp);
          f.x = p.x;
          f.y = p.y;
          floats[writeIdx] = f;
          let out = floatOut[writeIdx];
          if (!out) {
            out = { id: f.id, x: f.x, y: f.y, text: f.text, style: f.style };
            floatOut[writeIdx] = out;
          } else {
            out.id = f.id;
            out.x = f.x;
            out.y = f.y;
            out.text = f.text;
            out.style = f.style;
          }
          writeIdx++;
        }
      }
      floats.length = writeIdx;
      floatOut.length = writeIdx;

      const levelChanged = sim.level !== lastLevel;
      if (levelChanged) {
        lastLevel = sim.level;
        mapRev++;
        threatMemory.reset();
        minimapRooms = sim.level.rooms.map(({ x, y, w, h, kind, anchor }) => ({ x, y, w, h, kind, anchor }));
        cratesDirty = true;
        cachedMap = { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev };
      }

      let hp = 0;
      let hpMax = 1;
      let energy = 0;
      let energyMax = 1;
      let angle = 0;
      let weaponClass: WeaponClass = 'baton';
      const player = world.queryFirst(Player, Position);
      if (player !== undefined) {
        const h = player.get(Health);
        const P = player.get(Player);
        const f = player.get(Facing);
        if (h) {
          hp = h.hp;
          hpMax = h.max;
        }
        if (P) {
          energy = P.energy;
          energyMax = P.energyMax;
          weaponClass = P.weaponClass;
        }
        // The simulation's heading is atan2(dx, dz); the minimap wants atan2(dz, dx).
        if (f) angle = Math.PI / 2 - f.angle;
      }

      minimapTimer += dt;
      const scanMinimap = levelChanged || minimapEvent || minimapTimer >= HUD_SYNC.minimapScanInterval;
      if (scanMinimap) {
        minimapTimer = 0;
        dots.length = 0;
        living.length = 0;
        awake.length = 0;
      }

      let aliveHostiles = 0;
      let stragglerCount = 0;
      let activeBossId = -1;
      let activeBossHp = 0;
      let activeBossMaxHp = 1;
      let activeBossStagger = 0;
      let activeBossStaggered = false;
      let activeBossStateSteps = 0;
      let activeBossState = 'idle';
      let activeBossArchetypeId: string | undefined;

      enemyBars.length = 0;
      const r2 = HUD_SYNC.minimapRange ** 2;
      const barR2 = HUD_SYNC.enemyBarRange ** 2;
      const nameplatesEnabled = optionGetEnemyNameplatesEnabled ? optionGetEnemyNameplatesEnabled() : true;
      world.query(Enemy, Position, Health).forEach((e) => {
        const E = e.get(Enemy);
        const p = e.get(Position);
        const h = e.get(Health);
        if (!E || !p || !h || h.hp <= 0 || E.state === 'dead') return;
        aliveHostiles++;
        if (stragglerCount < 5) {
          let sp = stragglerPool[stragglerCount];
          if (!sp) {
            sp = { id: e as number, x: p.x, z: p.z };
            stragglerPool[stragglerCount] = sp;
          } else {
            sp.id = e as number;
            sp.x = p.x;
            sp.z = p.z;
          }
          stragglerCount++;
        }
        const boss = E.kind === 'understudy' || Boolean((E as { boss?: boolean }).boss);
        const live = getEnemyLiveState(world, e);
        if (boss && activeBossId === -1 && (E.awake || h.hp < h.max)) {
          activeBossId = e as number;
          activeBossHp = Math.max(0, h.hp);
          activeBossMaxHp = Math.max(1, h.max);
          activeBossStaggered = E.state === 'stagger';
          activeBossStagger = activeBossStaggered
            ? SECTOR1_BOSS_STAGGER_MAX
            : Math.max(0, Math.min(SECTOR1_BOSS_STAGGER_MAX, Math.round(E.stagger)));
          activeBossStateSteps = E.stateSteps;
          activeBossState = E.state;
          activeBossArchetypeId = live?.archetypeId;
        }
        if (scanMinimap && (E.elite || boss)) {
          pushLiving(e as number, p.x, p.z, boss ? 'boss' : 'elite');
        }
        const dx = p.x - focus.x;
        const dz = p.z - focus.z;
        const d2 = dx * dx + dz * dz;
        if (E.awake && scanMinimap) {
          pushAwake(E.pack, p.x, p.z);
          if (d2 <= r2) pushDot(p.x, p.z, E.elite ? 'elite' : 'enemy');
        }
        const shouldProjectBoss = boss && (E.awake || d2 <= barR2 || h.hp < h.max);
        const shouldProjectEnemy =
          nameplatesEnabled && d2 <= barR2 && enemyBars.length < HUD_SYNC.maxEnemyBars;
        if (shouldProjectBoss || shouldProjectEnemy) {
          const s = project(rig, p.x, boss ? 3.5 : E.elite ? 2.4 : 2.05, p.z, vp);
          if (s.ok || shouldProjectBoss) {
            const rawLevel = live?.spawnLevel ?? (E.level > 0 ? E.level : run.level);
            const spawnLevel =
              typeof rawLevel === 'number' && Number.isFinite(rawLevel) && rawLevel > 0
                ? Math.max(1, Math.floor(rawLevel))
                : Math.max(1, Math.floor(run.level));
            const pct = Math.max(0, Math.min(100, Math.round((h.hp / Math.max(1, h.max)) * 100)));
            const isCaster = E.kind === 'heretic' || E.kind === 'drone';
            const isShielded = Boolean(
              live?.affixes.includes('shield_projector') || live?.affixes.includes('arc_capacitor'),
            );
            const hasEnergy = boss || isCaster || isShielded;
            let energyPct: number | undefined;
            if (hasEnergy) {
              const maxCooldown = Math.max(1, ENEMY_STATS[E.kind]?.cooldown ?? 60);
              const cd = Math.max(0, E.attackCooldown);
              energyPct = Math.max(
                0,
                Math.min(100, Math.round((1 - Math.min(cd, maxCooldown) / maxCooldown) * 100)),
              );
            }
            const baseLabel =
              live?.archetypeId && live.archetypeId !== 'understudy'
                ? live.archetypeId.replaceAll('_', ' ').toUpperCase()
                : E.kind.toUpperCase();
            pushEnemyBar(
              e as number,
              s.x,
              s.y,
              pct,
              E.elite,
              boss,
              boss
                ? resolveBossDisplayName(live?.archetypeId, 'THE UNDERSTUDY')
                : E.elite
                  ? `ELITE ${baseLabel}`
                  : baseLabel,
              spawnLevel,
              Math.sqrt(d2),
              hasEnergy,
              energyPct,
            );
          }
        }
      });

      loot.length = 0;
      const l2 = HUD_SYNC.lootLabelRange ** 2;
      world.query(Drop, Position).forEach((e) => {
        const d = e.get(Drop);
        const p = e.get(Position);
        if (!d || !p) return;
        const dist2 = (p.x - focus.x) ** 2 + (p.z - focus.z) ** 2;
        if (scanMinimap && dist2 <= r2) pushDot(p.x, p.z, 'drop');
        if (d.item && dist2 <= l2 && loot.length < HUD_SYNC.maxLootLabels) {
          const s = project(rig, p.x, 0.9, p.z, vp);
          if (s.ok) pushLoot(e as number, s.x, s.y, d.item.name, d.item.tier, p.x, p.z);
        }
      });

      if (scanMinimap) {
        for (let i = 0; i < sim.level.stations.length; i++) {
          const s = sim.level.stations[i];
          if (!s) continue;
          if (s.kind === 'exit') {
            if (run.exitOpen) pushDot(s.x, s.z, 'exit');
          } else pushDot(s.x, s.z, 'station', s.kind);
        }
        cachedThreats = threatMemory.update(living, focus);
        cachedPacks = packCentres(awake);
      }

      if (cratesDirty) {
        cratesDirty = false;
        crates.length = 0;
        world.query(PropEntity, Position).forEach((e) => {
          const pr = e.get(PropEntity);
          const p = e.get(Position);
          if (pr?.kind === 'crate' && p) crates.push({ x: p.x, z: p.z });
        });
      }

      const near = run.nearStation;
      const promptTable = run.scene === 'hub' && run.depth === 1 ? PROMPT_OBJS_OUTPOST2 : PROMPT_OBJS;
      const prompt =
        near === ''
          ? null
          : near === 'exit'
            ? run.exitOpen
              ? promptTable.exit
              : EXIT_LOCKED_PROMPT
            : promptTable[near];

      const inPrologueZone0 = Boolean(sim.prologue && !sim.prologue.prologueCompleted && run.scene !== 'hub');
      const place = inPrologueZone0
        ? 'ZONE 0 // PROLOGUE CORRIDOR'
        : placeName(run.scene, run.depth, sim.level.tilesetId);

      if (inv.equipped !== lastEquipped) {
        lastEquipped = inv.equipped;
        cachedSheet = sheet(inv.equipped);
      }

      const cur = inv.currencies;
      if (
        !cachedCurrencies ||
        cachedCurrencies.scrip !== cur.scrip ||
        cachedCurrencies.tape !== cur.tape ||
        cachedCurrencies.redactions !== cur.redactions
      ) {
        cachedCurrencies = { ...cur };
      }

      const hasWeapon = inv.equipped.weapon !== null;
      const chassisProfileId = getActiveChassisProfile(sim);
      if (
        !cachedCharacter ||
        cachedCharacter.level !== run.level ||
        cachedCharacter.xp !== Math.floor(run.xp) ||
        cachedCharacter.xpNext !== run.xpNext ||
        cachedCharacter.weaponClass !== weaponClass ||
        cachedCharacter.hasWeapon !== hasWeapon ||
        cachedCharacter.chassisProfileId !== chassisProfileId
      ) {
        cachedCharacter = {
          level: run.level,
          xp: Math.floor(run.xp),
          xpNext: run.xpNext,
          weaponClass,
          hasWeapon,
          chassisProfileId,
        };
      }

      if (
        !cachedStock ||
        cachedStock.merchant !== stock.merchant ||
        cachedStock.gaffer !== stock.gaffer ||
        cachedStock.supervisor !== stock.supervisor ||
        cachedStock.gamblePrice !== stock.gamblePrice ||
        cachedStock.stimPrice !== stock.stimPrice ||
        cachedStock.restockPrice !== stock.restockPrice
      ) {
        cachedStock = {
          merchant: stock.merchant,
          gaffer: stock.gaffer,
          supervisor: stock.supervisor,
          gamblePrice: stock.gamblePrice,
          stimPrice: stock.stimPrice,
          restockPrice: stock.restockPrice,
        };
      }

      if (
        !cachedTelemetry ||
        cachedTelemetry.deaths !== run.deaths ||
        cachedTelemetry.fellFor !== run.fellFor ||
        cachedTelemetry.sectorsCleared !== run.sectorsCleared ||
        cachedTelemetry.bestDepth !== run.bestDepth
      ) {
        cachedTelemetry = {
          deaths: run.deaths,
          fellFor: run.fellFor,
          sectorsCleared: run.sectorsCleared,
          bestDepth: run.bestDepth,
        };
      }

      const ailmentState = getAilmentState(sim);
      if (!cachedAilments || ailmentsChanged(cachedAilments, ailmentState)) {
        cachedAilments = summarizeAilments(ailmentState);
      }

      const simLoadout = getSkillLoadout(sim);
      let skillGearChanged = !cachedSkills;
      for (let i = 0; i < ITEM_SLOTS.length; i++) {
        const slotName = ITEM_SLOTS[i];
        if (!slotName) continue;
        const item = inv.equipped[slotName];
        const id0 = item?.id ?? 0;
        const id1 = item?.sockets?.lens?.id ?? 0;
        const id2 = item?.sockets?.cue?.id ?? 0;
        const base = i * 3;
        if (
          prevEquippedSkillIds[base] !== id0 ||
          prevEquippedSkillIds[base + 1] !== id1 ||
          prevEquippedSkillIds[base + 2] !== id2
        ) {
          prevEquippedSkillIds[base] = id0;
          prevEquippedSkillIds[base + 1] = id1;
          prevEquippedSkillIds[base + 2] = id2;
          skillGearChanged = true;
        }
      }
      const loadoutSig = `${simLoadout.activeSlot}|${simLoadout.slots
        .map(
          (s) =>
            `${s.skillId ?? ''}:${s.sourceItemId ?? ''}:${s.sourceSlot ?? ''}:${s.charges}/${s.maxCharges}:${s.cooldownSteps}:${s.rechargeSteps}:${s.phase}:${s.channeling ? 1 : 0}`,
        )
        .join(',')}`;
      if (
        skillGearChanged ||
        lastSkillEnergy !== energy ||
        lastSkillLoadoutSig !== loadoutSig ||
        lastSkillLevel !== run.level ||
        lastSkillChassisProfile !== chassisProfileId
      ) {
        lastSkillEnergy = energy;
        lastSkillLoadoutSig = loadoutSig;
        lastSkillLevel = run.level;
        lastSkillChassisProfile = chassisProfileId;
        const viewLoadout: SkillLoadoutState = {
          slots: [
            { ...simLoadout.slots[0] },
            { ...simLoadout.slots[1] },
            { ...simLoadout.slots[2] },
            { ...simLoadout.slots[3] },
          ],
          activeSlot: simLoadout.activeSlot,
          castAngle: simLoadout.castAngle,
          hitEntities: [],
        };
        if (skillGearChanged) {
          syncGrantedSkills(
            viewLoadout,
            inv.equipped as unknown as Record<ItemSlot, SkillGrantingItem | null>,
          );
        }
        const eligibilityBySkillId: Record<string, SkillEligibilityResult> = {};
        for (const entry of listSkillPool(sim)) {
          eligibilityBySkillId[entry.skillId] = entry.eligibility;
        }
        cachedSkills = {
          slots: viewLoadout.slots,
          energy,
          activeSlot: viewLoadout.activeSlot,
          equipped: inv.equipped,
          chassisProfileId,
          eligibilityBySkillId,
        };
      }

      if (activeBossId === -1) {
        if (cachedBoss !== null) {
          cachedBoss = null;
          lastBossEntityId = -1;
          lastBossHp = -1;
          lastBossMaxHp = -1;
          lastBossStagger = -1;
          lastBossStaggered = false;
          lastBossPhase = 0;
          lastBossStatus = 'dormant';
          lastBossEnraged = false;
          lastBossArchetypeId = '';
        }
      } else {
        const phase = resolveSector1BossPhase(activeBossHp, activeBossMaxHp);
        const status = mapEnemyBossStatus(activeBossState, activeBossStaggered);
        const enraged = phase === 3;
        const archetypeKey = activeBossArchetypeId ?? '';
        if (
          !cachedBoss ||
          lastBossEntityId !== activeBossId ||
          lastBossHp !== activeBossHp ||
          lastBossMaxHp !== activeBossMaxHp ||
          lastBossStagger !== activeBossStagger ||
          lastBossStaggered !== activeBossStaggered ||
          lastBossPhase !== phase ||
          lastBossStatus !== status ||
          lastBossEnraged !== enraged ||
          lastBossArchetypeId !== archetypeKey
        ) {
          lastBossEntityId = activeBossId;
          lastBossHp = activeBossHp;
          lastBossMaxHp = activeBossMaxHp;
          lastBossStagger = activeBossStagger;
          lastBossStaggered = activeBossStaggered;
          lastBossPhase = phase;
          lastBossStatus = status;
          lastBossEnraged = enraged;
          lastBossArchetypeId = archetypeKey;
          const bossId =
            activeBossArchetypeId && activeBossArchetypeId !== 'understudy'
              ? activeBossArchetypeId
              : SECTOR1_BOSS_ID;
          const bossName = resolveBossDisplayName(activeBossArchetypeId, SECTOR1_BOSS_NAME);
          cachedBoss = {
            id: bossId as typeof SECTOR1_BOSS_ID,
            name: bossName as typeof SECTOR1_BOSS_NAME,
            active: true,
            defeated: false,
            gateLocked: true,
            hp: activeBossHp,
            maxHp: activeBossMaxHp,
            phase,
            status,
            remainingIntroSteps: 0,
            staggerGauge: activeBossStagger,
            staggered: activeBossStaggered,
            remainingStaggerSteps: activeBossStaggered
              ? Math.max(0, ENEMY.staggerSteps - activeBossStateSteps)
              : 0,
            vulnerabilityMultiplier: activeBossStaggered ? SECTOR1_BOSS_VULNERABILITY_MULT : 1,
            enraged,
            hazardZonesActive: false,
            hazardZones: EMPTY_HAZARD_ZONES,
            currentTelegraph: null,
          };
        }
      }

      if (run.scene === 'hub') {
        if (cachedClearance !== null) {
          cachedClearance = null;
          levelInitialHostiles = 0;
          lastClearanceScene = 'hub';
          lastClearanceInitial = -1;
          lastClearanceRemaining = -1;
          lastClearanceExitOpen = false;
          lastClearanceBossState = null;
        }

        const simProving = sim as unknown as SimWithProving;
        const bay = simProving.provingBay ?? null;
        if (bay !== null) {
          lastProvingSource = null;
          const inBay = bay.safety.inBay || isInsideProvingBay(bay, focus.x, focus.z);
          if (!inBay) {
            if (cachedProving !== null) resetProvingCache();
          } else {
            const mayTimeDecay =
              (bay.damageSamples.length > 0 || lastProvingActiveAilments.length > 0) &&
              lastProvingTick !== bay.tick;
            if (
              cachedProving === null ||
              lastProvingBay !== bay ||
              lastProvingMode !== bay.mode ||
              lastProvingHits !== bay.totalHits ||
              lastProvingDamage !== bay.totalDamage ||
              lastProvingPeakCrit !== bay.peakCrit ||
              lastProvingAilmentProcs !== bay.totalAilmentProcs ||
              mayTimeDecay
            ) {
              const tel = getProvingTelemetry(bay);
              const sameValues =
                cachedProving !== null &&
                lastProvingBay === bay &&
                lastProvingMode === bay.mode &&
                lastProvingHits === tel.totalHits &&
                lastProvingDamage === tel.totalDamage &&
                lastProvingPeakCrit === tel.peakCrit &&
                lastProvingAilmentProcs === tel.totalAilmentProcs &&
                lastProvingDps === tel.rollingDps &&
                sameProvingAilments(lastProvingActiveAilments, tel.activeAilments);
              lastProvingBay = bay;
              lastProvingTick = bay.tick;
              lastProvingMode = bay.mode;
              lastProvingHits = tel.totalHits;
              lastProvingDamage = tel.totalDamage;
              lastProvingPeakCrit = tel.peakCrit;
              lastProvingAilmentProcs = tel.totalAilmentProcs;
              lastProvingDps = tel.rollingDps;
              lastProvingActiveAilments = tel.activeAilments;
              if (!sameValues) {
                cachedProving = Object.freeze({ ...tel, mode: bay.mode });
              }
            }
          }
        } else {
          const direct = simProving.proving ?? null;
          if (direct === null || ('safety' in direct && !direct.safety.inBay)) {
            if (cachedProving !== null || lastProvingSource !== null) resetProvingCache();
          } else if (direct !== lastProvingSource) {
            lastProvingSource = direct;
            cachedProving = direct;
          }
        }

        const activeOutpostHud = outpostHud !== undefined ? outpostHud : boundOutpostHud;
        if (activeOutpostHud) {
          const openPanel = activeOutpostHud.getActiveOutpostPanel?.();
          if (openPanel === undefined || openPanel === 'stash') {
            const nextKey = computeStashDirtyKey(sim, defaultStash, defaultPresets, ailmentState);
            if (nextKey !== lastStashKey) {
              lastStashKey = nextKey;
              activeOutpostHud.updateStash(buildStashPanelViewModel(sim, defaultStash, defaultPresets));
            }
          }
          if (openPanel === undefined || openPanel === 'bounty') {
            const nextKey = computeBountiesDirtyKey(sim);
            if (nextKey !== lastBountyKey) {
              lastBountyKey = nextKey;
              const snap = buildHubBountiesSnapshot(sim);
              activeOutpostHud.updateBounties(
                snap.state,
                snap.dossier,
                snap.wings,
                snap.outpost2,
                snap.hubDepth,
              );
            }
          }
          if (openPanel === undefined || openPanel === 'telemetry') {
            const nextKey = computeTelemetryDirtyKey(sim, optionSeenBeatIds);
            if (nextKey !== lastTelemetryKey) {
              lastTelemetryKey = nextKey;
              const snap = buildTelemetryWallSnapshot(sim, optionSeenBeatIds);
              activeOutpostHud.updateTelemetryWall(snap.wall, snap.debriefs, snap.outpost2, snap.hubDepth);
            }
          }
        }
      } else {
        lastStashKey = null;
        lastBountyKey = null;
        lastTelemetryKey = null;
        if (cachedProving !== null || lastProvingSource !== null) resetProvingCache();
        if (levelChanged || lastClearanceScene !== run.scene) {
          levelInitialHostiles = Math.max(aliveHostiles, sim.level.spawns.length);
        } else if (aliveHostiles > levelInitialHostiles) {
          levelInitialHostiles = aliveHostiles;
        }
        const initialHostiles = levelInitialHostiles;
        const remainingHostiles = aliveHostiles;
        const exitGateUnlocked = run.exitOpen;
        const descent = readDescent(sim, activeBossId !== -1);
        const telegraph = descent.telegraph;
        const bossState: LocalBossState =
          activeBossId !== -1
            ? 'boss_active'
            : telegraph
              ? 'telegraphing'
              : remainingHostiles === 0 && exitGateUnlocked
                ? 'defeated'
                : 'dormant';

        if (
          !cachedClearance ||
          levelChanged ||
          lastClearanceScene !== run.scene ||
          lastClearanceInitial !== initialHostiles ||
          lastClearanceRemaining !== remainingHostiles ||
          lastClearanceExitOpen !== exitGateUnlocked ||
          lastClearanceBossState !== bossState ||
          lastDescentSig !== descent.sig
        ) {
          lastDescentSig = descent.sig;
          lastClearanceScene = run.scene;
          lastClearanceInitial = initialHostiles;
          lastClearanceRemaining = remainingHostiles;
          lastClearanceExitOpen = exitGateUnlocked;
          lastClearanceBossState = bossState;

          const defeatedHostiles = Math.max(0, initialHostiles - remainingHostiles);
          const clearancePct = computeClearancePct(initialHostiles, defeatedHostiles);
          const stragglerPingsActive = shouldRevealStragglerPings(remainingHostiles);
          const hudMode: ClearanceHudMode =
            bossState === 'boss_active'
              ? 'boss_banner'
              : telegraph
                ? 'telegraph'
                : exitGateUnlocked
                  ? 'exit_unlocked'
                  : 'clearance';
          const stragglerPings: StragglerPing[] = stragglerPingsActive
            ? stragglerPool.slice(0, stragglerCount).map((s) => ({ id: s.id, x: s.x, z: s.z }))
            : (EMPTY_STRAGGLER_PINGS as StragglerPing[]);

          cachedClearance = {
            hudMode,
            clearanceLabel: `CLEARANCE ${Math.round(clearancePct)}%`,
            clearancePct,
            initialHostiles,
            defeatedHostiles,
            remainingHostiles,
            stragglerPingsActive,
            stragglerPings,
            bossState,
            bossSummonTelegraph: telegraph?.bossSummonTelegraph ?? 0,
            telegraphAlert: telegraph?.hudAlert ?? null,
            telegraphBeacon: telegraph?.telegraphBeacon ? { ...telegraph.telegraphBeacon } : null,
            bossSpawnTile: telegraph?.bossSpawnTile ? { ...telegraph.bossSpawnTile } : null,
            exitGateUnlocked,
            guaranteedBossLootAwarded: false,
            floorDescent: descent.floorDescent(),
          };
        }
      }

      meObj.x = focus.x;
      meObj.z = focus.z;
      meObj.angle = angle;

      minimapObj.rooms = minimapRooms;
      minimapObj.crates = crates;
      minimapObj.threats = cachedThreats;
      minimapObj.packs = cachedPacks;

      patchObj.scene = run.scene;
      patchObj.place = place;
      patchObj.depth = run.depth;
      patchObj.hp = hp;
      patchObj.hpMax = hpMax;
      patchObj.energy = energy;
      patchObj.energyMax = energyMax;
      patchObj.compliance = run.compliance;
      patchObj.friction = run.friction;
      patchObj.streak = run.streak;
      patchObj.stims = inv.stims;
      patchObj.currencies = cachedCurrencies;
      patchObj.kills = run.kills;
      patchObj.items = inv.items;
      patchObj.equipped = inv.equipped;
      patchObj.sheet = cachedSheet;
      patchObj.character = cachedCharacter;
      patchObj.prompt = prompt;
      patchObj.stock = cachedStock;
      patchObj.telemetry = cachedTelemetry;
      patchObj.map = cachedMap ?? { w: sim.level.w, h: sim.level.h, tiles: sim.level.tiles, rev: mapRev };
      patchObj.me = meObj;
      patchObj.azimuth = rig.azimuth;
      patchObj.dots = dots;
      patchObj.minimap = minimapObj;
      patchObj.barks = barks;
      patchObj.floats = floatOut;
      patchObj.enemyBars = enemyBars;
      patchObj.loot = loot;
      patchObj.ailments = cachedAilments;
      patchObj.passives = passivesFeed.read(sim);
      patchObj.skills = cachedSkills;
      patchObj.boss = cachedBoss;
      patchObj.sectorClearance = inPrologueZone0 ? null : cachedClearance;
      const rawSector2 =
        (run.scene === 'foundry' && !isGalleryZoneId(sim.level.tilesetId)) ||
        (run.scene === 'hub' && run.depth === 1)
          ? (getSectorOps<Sector2ProgressionOps>('sector2')?.getAct2HazardHudState(sim) ?? null)
          : null;
      if (rawSector2 === null) {
        cachedSector2 = null;
      } else if (
        !cachedSector2 ||
        cachedSector2.zoneId !== rawSector2.zoneId ||
        cachedSector2.thermalMeter !== rawSector2.thermalMeter ||
        cachedSector2.overheated !== rawSector2.overheated ||
        cachedSector2.heatShieldTier !== rawSector2.heatShieldTier ||
        cachedSector2.heatShieldCharge !== rawSector2.heatShieldCharge ||
        cachedSector2.heatShieldMaxCharge !== rawSector2.heatShieldMaxCharge ||
        cachedSector2.heatShieldRemainingTicks !== rawSector2.heatShieldRemainingTicks ||
        cachedSector2.ferrofluidSurgePhase !== rawSector2.ferrofluidSurgePhase ||
        cachedSector2.ferrofluidSurgeLevel !== rawSector2.ferrofluidSurgeLevel ||
        cachedSector2.speedMultiplier !== rawSector2.speedMultiplier ||
        cachedSector2.inLandmarkShield !== rawSector2.inLandmarkShield ||
        cachedSector2.landmarkShieldPct !== rawSector2.landmarkShieldPct ||
        cachedSector2.resonanceIntensity !== rawSector2.resonanceIntensity
      ) {
        cachedSector2 = rawSector2;
      }

      const rawOutpost2 =
        run.scene === 'hub' && run.depth === 1
          ? (getSectorOps<Sector2ProgressionOps>('sector2')?.getOutpost2HubHudState(sim) ?? null)
          : null;
      if (rawOutpost2 === null) {
        cachedOutpost2 = null;
      } else if (
        !cachedOutpost2 ||
        cachedOutpost2.unlocked !== rawOutpost2.unlocked ||
        cachedOutpost2.restockTier !== rawOutpost2.restockTier ||
        cachedOutpost2.restockCostScrip !== rawOutpost2.restockCostScrip ||
        cachedOutpost2.repairCostScrip !== rawOutpost2.repairCostScrip ||
        cachedOutpost2.standingPoints !== rawOutpost2.standingPoints ||
        cachedOutpost2.standingTier !== rawOutpost2.standingTier ||
        cachedOutpost2.maxCalibrationPip !== rawOutpost2.maxCalibrationPip ||
        cachedOutpost2.capstoneDefeated !== rawOutpost2.capstoneDefeated ||
        cachedOutpost2.restockCycle !== rawOutpost2.restockCycle ||
        cachedOutpost2.zoneClearances.sodium_lightbox !== rawOutpost2.zoneClearances.sodium_lightbox ||
        cachedOutpost2.zoneClearances.ferrofluid_forge !== rawOutpost2.zoneClearances.ferrofluid_forge ||
        cachedOutpost2.zoneClearances.amber_dew !== rawOutpost2.zoneClearances.amber_dew ||
        cachedOutpost2.unlockedConsumableIds.length !== rawOutpost2.unlockedConsumableIds.length ||
        Object.keys(cachedOutpost2.consumableInventory).length !==
          Object.keys(rawOutpost2.consumableInventory).length ||
        Object.entries(rawOutpost2.consumableInventory).some(
          ([k, v]) => cachedOutpost2?.consumableInventory[k] !== v,
        )
      ) {
        cachedOutpost2 = rawOutpost2;
      }

      const rawGate = run.scene === 'hub' && run.depth === 0 ? buildSector1GateState(sim) : null;
      if (!sameSector1Gate(cachedSector1Gate, rawGate)) cachedSector1Gate = rawGate;
      patchObj.sector1Gate = cachedSector1Gate;
      patchObj.sector2 = cachedSector2;
      patchObj.outpost2 = cachedOutpost2;
      patchObj.proving = cachedProving;
      const pr = sim.prologue;
      patchObj.prologue =
        pr && !pr.prologueCompleted && pr.step !== 'complete'
          ? {
              active: true,
              step: pr.step,
              distanceMovedMeters: pr.distanceMovedMeters,
              dashesTriggered: pr.dashesTriggered,
              hostilesDefeated: pr.hostilesDefeated,
              sampleItemSpawned: pr.sampleItemSpawned,
              sampleItemPickedUp: pr.sampleItemPickedUp,
              sampleItemEquipped: pr.sampleItemEquipped,
              outpostGateOpen: pr.outpostGateOpen,
              prologueCompleted: pr.prologueCompleted,
            }
          : null;
      return patchObj;
    },
  };
}

import { z } from 'zod';
import type {
  Outpost2HubStateContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
  Sector3ProgressContract,
} from './content/contracts';
import './content/registerBuiltInSectors';
import {
  ensureDefaultSectorsRegistered,
  getSectorModule,
  getSectorOps,
  listSectorModules,
} from './content/registry';
import type { LoadoutPreset } from './economy/loadouts';
import {
  createOutpostServicesState,
  type OutpostServicesState,
  OutpostServicesStateSchema,
  parseOutpostServicesState,
} from './economy/outpostServices';
import type { StashState } from './economy/stash';
import { INVENTORY_CAPACITY, type InventoryState, ITEM_SLOTS, type Item, MAX_STIMS } from './items';
import {
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  ItemSchema,
  type ResolvedSavedItem,
  type SavedItem,
  SavedItemWithDefaultsSchema,
} from './items/itemSchema';
import { createRarityPacingState, RarityPacingSchema, type RarityPacingState } from './items/rarityPacing';
import { createWeaponRackState, WeaponRackSchema, type WeaponRackState } from './items/weaponRack';
import { aggregateTelemetryWall, type HubTelemetryWall, HubTelemetryWallSchema } from './npc/hubProgression';
import type { SaveData, Sim } from './sim';
import { applyPaidEnemies, type PaidEnemies, paidEnemiesToSave } from './systems/campaignXp';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  ChassisProfileIdSchema,
  DEFAULT_CHASSIS_PROFILE_ID,
  getActiveChassisProfile,
  setActiveChassisProfile,
} from './systems/chassisProfiles';
import { createHubBountiesState, HubBountiesSchema, type HubBountiesState } from './systems/hubBounties';
import { createPrologueState, PROLOGUE_STEPS, type PrologueState } from './systems/prologueOnboarding';
import { xpForLevel } from './systems/rating';
import {
  createSectorProgressState,
  type Outpost2GateState as ProgressGateState,
  SECTOR1_ZONE_IDS,
  SectorProgressSchema,
  type SectorProgressState,
} from './systems/sectorProgress';
import {
  applySkillLoadoutSave as applySkillLoadoutSlots,
  type SkillLoadoutSaveSlots,
  serializeSkillLoadout,
} from './systems/skills';
import { Clock, Inventory, Run } from './traits';

export {
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  ItemSchema,
  type ResolvedSavedItem,
  type SavedItem,
  SavedItemWithDefaultsSchema,
};

const STASH_TABS = 3;
const STASH_SLOTS_PER_TAB = 40;
const LOADOUT_PRESET_COUNT = 3;

export interface ResolvedInventoryState extends Omit<InventoryState, 'items' | 'equipped'> {
  items: ResolvedSavedItem[];
  equipped: Record<(typeof ITEM_SLOTS)[number], ResolvedSavedItem | null>;
}

export const OUTPOST2_GATE_STATES = ['locked_zones', 'awaiting_exit_lore', 'authorized_open'] as const;
export type Outpost2GateState = (typeof OUTPOST2_GATE_STATES)[number];

export interface SectorProgressSave {
  clearedZones: string[];
  floorCheckpoints: Record<string, number>;
  outpost2GateState: Outpost2GateState;
  krollTransitAuthorized: boolean;
  telemetrySealSigned: boolean;
}

export interface ExtendedSaveData extends SaveData {
  stash?: StashState;
  loadouts?: (LoadoutPreset | null)[];
  weaponRack?: WeaponRackState;
  hubBounties?: HubBountiesState;
  telemetryWall?: HubTelemetryWall;
  rarityPacing?: RarityPacingState;
  sectorProgress?: SectorProgressSave;
  sector1Progress?: SectorProgressSave;
  sector2Progress?: Sector2ProgressContract;
  sector3Progress?: Sector3ProgressContract;
  sectorProgressById?: Record<string, Record<string, unknown>>;
  sectorTransientStateById?: Record<string, Record<string, unknown>>;
  prologue?: PrologueState;
  seenBeatIds?: string[];
  unlockedLoreIds?: string[];
  chassisProfile?: ChassisProfileId;
  skillLoadout?: SkillLoadoutSaveSlots;
  finaleBossDefeated?: boolean;
  /** Enemies that already paid XP in unfinished Zone runs. */
  paidEnemies?: PaidEnemies;
  outpostServices?: OutpostServicesState;
  outpost2Hub?: Outpost2HubStateContract;
}

export interface ResolvedSaveData extends SaveData {
  inventory: ResolvedInventoryState;
  stash: StashState;
  loadouts: (LoadoutPreset | null)[];
  weaponRack: WeaponRackState;
  hubBounties: HubBountiesState;
  telemetryWall: HubTelemetryWall;
  rarityPacing: RarityPacingState;
  sectorProgress: SectorProgressSave;
  sector1Progress: SectorProgressSave;
  sector2Progress: Sector2ProgressContract;
  sector3Progress: Sector3ProgressContract;
  sectorProgressById: Record<string, Record<string, unknown>>;
  sectorTransientStateById: Record<string, Record<string, unknown>>;
  prologue: PrologueState;
  seenBeatIds: string[];
  unlockedLoreIds: string[];
  chassisProfile: ChassisProfileId;
  skillLoadout: SkillLoadoutSaveSlots;
  finaleBossDefeated: boolean;
  paidEnemies?: PaidEnemies;
  outpostServices: OutpostServicesState;
  outpost2Hub: Outpost2HubStateContract;
}

export type SaveExtras = Pick<
  ExtendedSaveData,
  | 'stash'
  | 'loadouts'
  | 'weaponRack'
  | 'hubBounties'
  | 'telemetryWall'
  | 'rarityPacing'
  | 'sectorProgress'
  | 'sector1Progress'
  | 'sector2Progress'
  | 'sector3Progress'
  | 'sectorProgressById'
  | 'sectorTransientStateById'
  | 'prologue'
  | 'seenBeatIds'
  | 'unlockedLoreIds'
  | 'chassisProfile'
  | 'skillLoadout'
  | 'finaleBossDefeated'
  | 'outpostServices'
  | 'outpost2Hub'
>;

export interface LiveSector1SaveSnapshot {
  sectorProgress: SectorProgressSave;
  unlockedLoreIds: string[];
  seenBeatIds: string[];
  dirty: boolean;
}

export interface LiveSector2SaveSnapshot {
  sector2Progress: Sector2ProgressContract;
  dirty: boolean;
}

export interface LiveSector3SaveSnapshot {
  sector3Progress: Sector3ProgressContract;
  dirty: boolean;
}

const liveSector1Readers = new WeakMap<object, () => LiveSector1SaveSnapshot>();
const liveSector1Restorers = new WeakMap<object, (save: ExtendedSaveData) => SectorProgressState>();
const liveSector2Readers = new WeakMap<object, () => LiveSector2SaveSnapshot>();
const liveSector2Restorers = new WeakMap<object, (save: ExtendedSaveData) => Sector2ProgressContract>();
const liveSector3Readers = new WeakMap<object, () => LiveSector3SaveSnapshot>();
const liveSector3Restorers = new WeakMap<object, (save: ExtendedSaveData) => Sector3ProgressContract>();

/** Registers live Sector 1 state accessors for a simulation world without introducing import cycles. */
export function registerSector1SaveBridge(
  world: object,
  reader: () => LiveSector1SaveSnapshot,
  restorer: (save: ExtendedSaveData) => SectorProgressState,
): void {
  liveSector1Readers.set(world, reader);
  liveSector1Restorers.set(world, restorer);
}

/** Registers live Sector 2 state accessors for a simulation world without introducing import cycles. */
export function registerSector2SaveBridge(
  world: object,
  reader: () => LiveSector2SaveSnapshot,
  restorer: (save: ExtendedSaveData) => Sector2ProgressContract,
): void {
  liveSector2Readers.set(world, reader);
  liveSector2Restorers.set(world, restorer);
}

/** Registers live Sector 3 state accessors for a simulation world without introducing import cycles. */
export function registerSector3SaveBridge(
  world: object,
  reader: () => LiveSector3SaveSnapshot,
  restorer: (save: ExtendedSaveData) => Sector3ProgressContract,
): void {
  liveSector3Readers.set(world, reader);
  liveSector3Restorers.set(world, restorer);
}

const Count = z.number().int().min(0);

function allIds(inv: InventoryState): number[] {
  const ids: number[] = [];
  const add = (it: Item | null) => {
    if (!it) return;
    ids.push(it.id);
    add(it.sockets?.lens ?? null);
    add(it.sockets?.cue ?? null);
  };
  for (const it of inv.items) add(it);
  for (const slot of ITEM_SLOTS) add(inv.equipped[slot]);
  return ids;
}

export const InventorySchema: z.ZodType<InventoryState> = z
  .object({
    items: z.array(ItemSchema).max(INVENTORY_CAPACITY),
    equipped: z.object({
      weapon: ItemSchema.nullable(),
      head: ItemSchema.nullable(),
      chest: ItemSchema.nullable(),
      gloves: ItemSchema.nullable(),
      boots: ItemSchema.nullable(),
      lanyard: ItemSchema.nullable(),
    }),
    stims: Count.max(MAX_STIMS),
    currencies: z.object({ scrip: Count, tape: Count, redactions: Count }),
    nextId: z.number().int().positive(),
  })
  .refine(
    (inv) => {
      const ids = allIds(inv);
      return new Set(ids).size === ids.length && ids.every((id) => id < inv.nextId);
    },
    { message: 'item ids must be unique and below nextId' },
  )
  .refine((inv) => ITEM_SLOTS.every((s) => !inv.equipped[s] || inv.equipped[s]?.kind === s), {
    message: 'equipped items must sit in their own slot',
  });

function createEmptyStashTabs(): (SavedItem | null)[][] {
  return Array.from({ length: STASH_TABS }, () => Array.from({ length: STASH_SLOTS_PER_TAB }, () => null));
}

export function createDefaultStash(): StashState {
  return { activeTab: 0, tabs: createEmptyStashTabs() };
}

export function createDefaultLoadouts(): (LoadoutPreset | null)[] {
  return Array.from({ length: LOADOUT_PRESET_COUNT }, () => null);
}

function collectStashIds(tabs: readonly (readonly (SavedItem | null)[])[]): number[] {
  const ids: number[] = [];
  for (const tab of tabs) {
    for (const slot of tab) {
      if (slot) ids.push(slot.id);
    }
  }
  return ids;
}

const StashTabSaveSchema = z.array(ItemSchema.nullable()).length(STASH_SLOTS_PER_TAB);

// Mirrors StashDataSchema without a runtime import cycle back through economy/stash.ts.
const StashSaveSchema: z.ZodType<StashState> = z
  .object({
    activeTab: z
      .number()
      .int()
      .min(0)
      .max(STASH_TABS - 1)
      .default(0),
    tabs: z.array(StashTabSaveSchema).length(STASH_TABS).default(createEmptyStashTabs),
  })
  .refine(
    (s) => {
      const ids = collectStashIds(s.tabs);
      return new Set(ids).size === ids.length;
    },
    { message: 'stashed item ids must be unique across all tabs' },
  );

const SkillSlotBindingsSaveSchema = z.tuple([
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
  z.string().min(1).nullable(),
]);

const EquippedItemIdsSaveSchema = z.object({
  weapon: z.number().int().positive().nullable(),
  head: z.number().int().positive().nullable(),
  chest: z.number().int().positive().nullable(),
  gloves: z.number().int().positive().nullable(),
  boots: z.number().int().positive().nullable(),
  lanyard: z.number().int().positive().nullable(),
});

const LoadoutPresetSaveSchema: z.ZodType<LoadoutPreset> = z.object({
  slot: z
    .number()
    .int()
    .min(0)
    .max(LOADOUT_PRESET_COUNT - 1),
  name: z.string().trim().min(1).max(32),
  equipped: EquippedItemIdsSaveSchema,
  skills: SkillSlotBindingsSaveSchema,
});

// Mirrors LoadoutPresetsSchema without importing economy/loadouts.ts -> economy/stash.ts -> save.ts.
const LoadoutsSaveSchema: z.ZodType<(LoadoutPreset | null)[]> = z
  .array(LoadoutPresetSaveSchema.nullable())
  .length(LOADOUT_PRESET_COUNT);

// Wraps WeaponRackSchema so an omitted `weaponRack` key stays absent while provided objects still prefault.
const WeaponRackSaveSchema: z.ZodType<WeaponRackState> = z.unknown().transform((v, ctx) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected weaponRack object' });
    return z.NEVER;
  }
  const parsed = WeaponRackSchema.safeParse(v);
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
    return z.NEVER;
  }
  return parsed.data;
});

export function createDefaultSectorProgressSave(): SectorProgressSave {
  return {
    clearedZones: [],
    floorCheckpoints: {},
    outpost2GateState: 'locked_zones',
    krollTransitAuthorized: false,
    telemetrySealSigned: false,
  };
}

/** Converts a runtime `SectorProgressState` into compact persisted `SectorProgressSave` JSON. */
export function sectorProgressToSave(state: SectorProgressState): SectorProgressSave {
  const clearedZones: string[] = [];
  for (const zoneId of SECTOR1_ZONE_IDS) {
    if (state.zones[zoneId].status === 'cleared') {
      clearedZones.push(zoneId);
    }
  }
  const floorCheckpoints: Record<string, number> = {};
  for (const zoneId of SECTOR1_ZONE_IDS) {
    const cp = state.floorCheckpoints[zoneId];
    if (cp !== undefined) {
      floorCheckpoints[zoneId] = cp;
    }
  }
  return {
    clearedZones,
    floorCheckpoints,
    outpost2GateState: state.outpost2GateState,
    krollTransitAuthorized: state.krollTransitAuthorized,
    telemetrySealSigned: state.telemetrySealSigned,
  };
}

/** Hydrates a runtime `SectorProgressState` from compact or full early-dev save payloads. */
export function sectorProgressFromSave(
  saved: Partial<SectorProgressSave> | SectorProgressState | undefined,
): SectorProgressState {
  if (!saved) return createSectorProgressState();
  if ('zones' in saved && typeof saved.zones === 'object' && saved.zones !== null) {
    const parsed = SectorProgressSchema.safeParse(saved);
    return parsed.success ? parsed.data : createSectorProgressState();
  }
  const compact = saved as Partial<SectorProgressSave>;
  const clearedSet = new Set(compact.clearedZones ?? []);
  const zones: Record<
    string,
    { status: 'cleared' | 'uncleared'; bossDefeated: boolean; mapEmptied: boolean }
  > = {};
  for (const zoneId of SECTOR1_ZONE_IDS) {
    const cleared = clearedSet.has(zoneId);
    zones[zoneId] = {
      status: cleared ? 'cleared' : 'uncleared',
      bossDefeated: cleared,
      mapEmptied: cleared,
    };
  }
  const allCleared = SECTOR1_ZONE_IDS.every((id) => clearedSet.has(id));
  const legacyAuthorized =
    allCleared &&
    compact.outpost2GateState === 'authorized_open' &&
    compact.krollTransitAuthorized === undefined &&
    compact.telemetrySealSigned === undefined;
  const parsed = SectorProgressSchema.safeParse({
    zones,
    outpost2GateState: compact.outpost2GateState as ProgressGateState | undefined,
    krollTransitAuthorized: legacyAuthorized ? true : compact.krollTransitAuthorized,
    telemetrySealSigned: legacyAuthorized ? true : compact.telemetrySealSigned,
    floorCheckpoints: compact.floorCheckpoints ?? {},
  });
  return parsed.success ? parsed.data : createSectorProgressState();
}

const CompactSectorProgressSaveSchema = z.object({
  clearedZones: z.array(z.string().min(1)).default(() => []),
  floorCheckpoints: z.record(z.string().min(1), z.number().int().min(0)).default(() => ({})),
  outpost2GateState: z.enum(OUTPOST2_GATE_STATES).default('locked_zones'),
  krollTransitAuthorized: z.boolean().default(false),
  telemetrySealSigned: z.boolean().default(false),
});

export const SectorProgressSaveSchema: z.ZodType<SectorProgressSave> = z.unknown().transform((v, ctx) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected sectorProgress object' });
    return z.NEVER;
  }
  const obj = v as Record<string, unknown>;
  if ('zones' in obj && obj.zones !== undefined) {
    if (
      obj.outpost2GateState !== undefined &&
      !OUTPOST2_GATE_STATES.includes(obj.outpost2GateState as Outpost2GateState)
    ) {
      ctx.addIssue({ code: 'custom', message: 'Invalid outpost2GateState', path: ['outpost2GateState'] });
      return z.NEVER;
    }
    if (obj.floorCheckpoints !== undefined) {
      const cpCheck = z.record(z.string().min(1), z.number().int().min(0)).safeParse(obj.floorCheckpoints);
      if (!cpCheck.success) {
        for (const issue of cpCheck.error.issues) {
          ctx.addIssue({ code: 'custom', message: issue.message, path: ['floorCheckpoints', ...issue.path] });
        }
        return z.NEVER;
      }
    }
    const parsedState = SectorProgressSchema.safeParse(obj);
    if (!parsedState.success) {
      for (const issue of parsedState.error.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
      }
      return z.NEVER;
    }
    return sectorProgressToSave(parsedState.data);
  }
  const parsedCompact = CompactSectorProgressSaveSchema.safeParse(obj);
  if (!parsedCompact.success) {
    for (const issue of parsedCompact.error.issues) {
      ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
    }
    return z.NEVER;
  }
  return parsedCompact.data;
});

const SaveIdListSchema = z.array(z.string().min(1));

export const PrologueSaveSchema: z.ZodType<PrologueState> = z.object({
  step: z.enum(PROLOGUE_STEPS),
  distanceMovedMeters: z.number().finite().min(0),
  dashesTriggered: z.number().int().min(0),
  hostilesDefeated: z.number().int().min(0),
  sampleItemSpawned: z.boolean(),
  sampleItemPickedUp: z.boolean(),
  sampleItemEquipped: z.boolean(),
  outpostGateOpen: z.boolean(),
  prologueCompleted: z.boolean(),
  firstHubBriefingComplete: z.boolean(),
  guaranteedItemId: z.number().int().nullable().default(null),
});

function parseRegisteredSectorOrDefault<T>(sectorId: string, raw: unknown): T {
  ensureDefaultSectorsRegistered();
  const mod = getSectorModule(sectorId);
  if (!mod) {
    throw new Error(`Sector module '${sectorId}' is not registered.`);
  }
  return (raw !== undefined ? mod.parseProgress(raw) : mod.createInitialProgress()) as T;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Wraps Sector 2 module strict validation so an omitted `sector2Progress` key stays absent while provided objects validate.
const Sector2ProgressSaveSchema: z.ZodType<Sector2ProgressContract> = z.unknown().transform((v, ctx) => {
  if (!isPlainRecord(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected sector2Progress object' });
    return z.NEVER;
  }
  ensureDefaultSectorsRegistered();
  const mod = getSectorModule('sector2');
  if (mod?.parseProgressStrict) {
    const parsed = mod.parseProgressStrict(v);
    if (!parsed.success) {
      for (const issue of parsed.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
      }
      return z.NEVER;
    }
    return parsed.data as Sector2ProgressContract;
  }
  return parseRegisteredSectorOrDefault<Sector2ProgressContract>('sector2', v);
});

// Wraps Sector 3 module strict validation so an omitted `sector3Progress` key stays absent while provided objects validate.
export const Sector3ProgressSaveSchema: z.ZodType<Sector3ProgressContract> = z
  .unknown()
  .transform((v, ctx) => {
    if (!isPlainRecord(v)) {
      ctx.addIssue({ code: 'custom', message: 'Expected sector3Progress object' });
      return z.NEVER;
    }
    ensureDefaultSectorsRegistered();
    const mod = getSectorModule('sector3');
    if (mod?.parseProgressStrict) {
      const parsed = mod.parseProgressStrict(v);
      if (!parsed.success) {
        for (const issue of parsed.issues) {
          ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
        }
        return z.NEVER;
      }
      return parsed.data as Sector3ProgressContract;
    }
    return parseRegisteredSectorOrDefault<Sector3ProgressContract>('sector3', v);
  });

const SectorProgressByIdSchema = z.record(z.string().min(1), z.record(z.string(), z.unknown()));
const SectorTransientStateByIdSchema = z.record(z.string().min(1), z.record(z.string(), z.unknown()));

const Outpost2HubSaveSchema: z.ZodType<Outpost2HubStateContract> = z.unknown().transform((v, ctx) => {
  if (!isPlainRecord(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected outpost2Hub object' });
    return z.NEVER;
  }
  ensureDefaultSectorsRegistered();
  const ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (ops) {
    const parsed = ops.parseOutpost2HubStateStrict(v);
    if (!parsed.success) {
      for (const issue of parsed.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
      }
      return z.NEVER;
    }
    return parsed.data;
  }
  ctx.addIssue({ code: 'custom', message: 'Sector 2 ops are not registered' });
  return z.NEVER;
});

/** Save format 2 adds character level and XP. Format 1 saves load as level 1 with 0 XP. */
export const SAVE_VERSION = 2;
const MAX_LEVEL = 30;

const Rating = z.number().finite().min(0).max(100);

export const SaveSchema: z.ZodType<ExtendedSaveData> = z
  .object({
    v: z.literal(SAVE_VERSION),
    seed: z.number().int(),
    inventory: InventorySchema,
    run: z.object({
      kills: Count,
      deaths: Count,
      sectorsCleared: Count,
      bestDepth: Count,
      outpost: z.number().int().min(0).max(4).optional(),
      compliance: Rating,
      friction: Rating,
      fellFor: Count,
      level: z.number().int().min(1).max(MAX_LEVEL),
      xp: z.number().finite().min(0),
    }),
    stash: StashSaveSchema.optional(),
    loadouts: LoadoutsSaveSchema.optional(),
    weaponRack: WeaponRackSaveSchema.optional(),
    hubBounties: HubBountiesSchema.optional(),
    telemetryWall: HubTelemetryWallSchema.optional(),
    rarityPacing: RarityPacingSchema.optional(),
    sectorProgress: SectorProgressSaveSchema.optional(),
    sector1Progress: SectorProgressSaveSchema.optional(),
    sector2Progress: Sector2ProgressSaveSchema.optional(),
    sector3Progress: Sector3ProgressSaveSchema.optional(),
    sectorProgressById: SectorProgressByIdSchema.optional(),
    sectorTransientStateById: SectorTransientStateByIdSchema.optional(),
    prologue: PrologueSaveSchema.optional(),
    seenBeatIds: SaveIdListSchema.optional(),
    unlockedLoreIds: SaveIdListSchema.optional(),
    chassisProfile: ChassisProfileIdSchema.optional(),
    skillLoadout: SkillSlotBindingsSaveSchema.optional(),
    finaleBossDefeated: z.boolean().optional(),
    // Damaged records are dropped: they only guard against paying twice.
    paidEnemies: z
      .record(z.string(), z.record(z.string(), z.array(z.number().int()).max(2000)))
      .optional()
      .catch(undefined),
    outpostServices: OutpostServicesStateSchema.optional(),
    outpost2Hub: Outpost2HubSaveSchema.optional(),
  })
  .refine((s) => s.run.xp < xpForLevel(s.run.level) || s.run.level === MAX_LEVEL, {
    message: 'xp must be below the XP needed for the level',
  });

/** Hydrates optional `locked` and `grantedSkills` fields on a saved item and any socketed gems. */
export function resolveItemDefaults(item: SavedItem): ResolvedSavedItem {
  return {
    ...structuredClone(item),
    sockets: item.sockets
      ? {
          lens: item.sockets.lens ? resolveItemDefaults(item.sockets.lens) : null,
          cue: item.sockets.cue ? resolveItemDefaults(item.sockets.cue) : null,
        }
      : null,
    locked: item.locked ?? DEFAULT_ITEM_LOCKED,
    grantedSkills: [...(item.grantedSkills ?? DEFAULT_ITEM_GRANTED_SKILLS)],
  };
}

/** Hydrates all optional Section/Hub extension fields with deterministic safe defaults. */
export function resolveSaveDefaults(save: ExtendedSaveData): ResolvedSaveData {
  const inventory: ResolvedInventoryState = {
    items: save.inventory.items.map((it) => resolveItemDefaults(it)),
    equipped: {
      weapon: save.inventory.equipped.weapon ? resolveItemDefaults(save.inventory.equipped.weapon) : null,
      head: save.inventory.equipped.head ? resolveItemDefaults(save.inventory.equipped.head) : null,
      chest: save.inventory.equipped.chest ? resolveItemDefaults(save.inventory.equipped.chest) : null,
      gloves: save.inventory.equipped.gloves ? resolveItemDefaults(save.inventory.equipped.gloves) : null,
      boots: save.inventory.equipped.boots ? resolveItemDefaults(save.inventory.equipped.boots) : null,
      lanyard: save.inventory.equipped.lanyard ? resolveItemDefaults(save.inventory.equipped.lanyard) : null,
    },
    stims: save.inventory.stims,
    currencies: { ...save.inventory.currencies },
    nextId: save.inventory.nextId,
  };

  const stash: StashState = save.stash
    ? {
        activeTab: save.stash.activeTab,
        tabs: save.stash.tabs.map((tab) => tab.map((slot) => (slot ? resolveItemDefaults(slot) : null))),
      }
    : createDefaultStash();

  const loadouts = save.loadouts ? structuredClone(save.loadouts) : createDefaultLoadouts();
  const weaponRack = save.weaponRack ? structuredClone(save.weaponRack) : createWeaponRackState();
  const hubBounties = save.hubBounties
    ? structuredClone(save.hubBounties)
    : createHubBountiesState(save.seed, 0);
  const telemetryWall = save.telemetryWall ? structuredClone(save.telemetryWall) : aggregateTelemetryWall({});
  const rarityPacing = save.rarityPacing ? structuredClone(save.rarityPacing) : createRarityPacingState();
  ensureDefaultSectorsRegistered();
  const rawSectorProgress = save.sectorProgress ?? save.sector1Progress;
  const sectorProgress: SectorProgressSave = rawSectorProgress
    ? {
        clearedZones: [...rawSectorProgress.clearedZones],
        floorCheckpoints: { ...rawSectorProgress.floorCheckpoints },
        outpost2GateState: rawSectorProgress.outpost2GateState,
        krollTransitAuthorized: rawSectorProgress.krollTransitAuthorized,
        telemetrySealSigned: rawSectorProgress.telemetrySealSigned,
      }
    : createDefaultSectorProgressSave();
  const sector1Progress: SectorProgressSave = {
    clearedZones: [...sectorProgress.clearedZones],
    floorCheckpoints: { ...sectorProgress.floorCheckpoints },
    outpost2GateState: sectorProgress.outpost2GateState,
    krollTransitAuthorized: sectorProgress.krollTransitAuthorized,
    telemetrySealSigned: sectorProgress.telemetrySealSigned,
  };
  const sector2Progress = parseRegisteredSectorOrDefault<Sector2ProgressContract>(
    'sector2',
    save.sector2Progress ?? save.sectorProgressById?.sector2,
  );
  const sector3Progress = parseRegisteredSectorOrDefault<Sector3ProgressContract>(
    'sector3',
    save.sector3Progress ?? save.sectorProgressById?.sector3,
  );
  const sectorProgressById: Record<string, Record<string, unknown>> = {};
  if (save.sectorProgressById) {
    for (const [id, entry] of Object.entries(save.sectorProgressById)) {
      sectorProgressById[id] = structuredClone(entry);
    }
  }
  const saveRecord = save as unknown as Record<string, unknown>;
  for (const mod of listSectorModules()) {
    if (sectorProgressById[mod.id] !== undefined) continue;
    if (mod.id === 'sector1') {
      sectorProgressById.sector1 = structuredClone(sectorProgress) as unknown as Record<string, unknown>;
    } else if (mod.id === 'sector2') {
      sectorProgressById.sector2 = structuredClone(sector2Progress) as unknown as Record<string, unknown>;
    } else if (mod.id === 'sector3') {
      sectorProgressById.sector3 = structuredClone(sector3Progress) as unknown as Record<string, unknown>;
    } else {
      const raw = mod.legacySaveKey ? saveRecord[mod.legacySaveKey] : undefined;
      const hydrated = raw !== undefined ? mod.parseProgress(raw) : mod.createInitialProgress();
      if (isPlainRecord(hydrated)) {
        sectorProgressById[mod.id] = structuredClone(hydrated);
      }
    }
  }
  const prologue: PrologueState = save.prologue
    ? { ...save.prologue }
    : createPrologueState({ skipPrologue: true });
  const seenBeatIds = save.seenBeatIds ? [...new Set(save.seenBeatIds)] : [];
  const unlockedLoreIds = save.unlockedLoreIds ? [...save.unlockedLoreIds] : [];
  const chassisProfile: ChassisProfileId = save.chassisProfile ?? DEFAULT_CHASSIS_PROFILE_ID;
  const skillLoadout: SkillLoadoutSaveSlots = save.skillLoadout
    ? [save.skillLoadout[0], save.skillLoadout[1], save.skillLoadout[2], save.skillLoadout[3]]
    : [null, null, null, null];
  const finaleBossDefeated = Boolean(save.finaleBossDefeated);
  const outpostServices = save.outpostServices
    ? parseOutpostServicesState(save.outpostServices, save.seed)
    : createOutpostServicesState(save.seed, 1);
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (!s2Ops) {
    throw new Error("Sector ops 'sector2' are not registered.");
  }
  const rawOutpost2Hub = save.outpost2Hub ?? save.sectorTransientStateById?.sector2?.outpost2Hub;
  const outpost2Hub = rawOutpost2Hub
    ? s2Ops.parseOutpost2HubStateOrDefault(rawOutpost2Hub)
    : s2Ops.createOutpost2HubState();
  const sectorTransientStateById: Record<string, Record<string, unknown>> = {};
  if (save.sectorTransientStateById) {
    for (const [id, entry] of Object.entries(save.sectorTransientStateById)) {
      sectorTransientStateById[id] = structuredClone(entry);
    }
  }

  return {
    v: save.v,
    seed: save.seed,
    inventory,
    run: { ...save.run },
    stash,
    loadouts,
    weaponRack,
    hubBounties,
    telemetryWall,
    rarityPacing,
    sectorProgress,
    sector1Progress,
    sector2Progress,
    sector3Progress,
    sectorProgressById,
    sectorTransientStateById,
    prologue,
    seenBeatIds,
    unlockedLoreIds,
    chassisProfile,
    skillLoadout,
    finaleBossDefeated,
    outpostServices,
    outpost2Hub,
  };
}

function dedupeIds(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Owned things and run counters, as plain JSON. */
export function toSave(sim: Sim): SaveData;
export function toSave(sim: Sim, extras: SaveExtras): ExtendedSaveData;
export function toSave(sim: Sim, extras?: SaveExtras): ExtendedSaveData {
  const clock = sim.world.get(Clock);
  const inv = sim.world.get(Inventory);
  const run = sim.world.get(Run);
  if (!clock || !inv || !run) throw new Error('simulation has no world traits');
  ensureDefaultSectorsRegistered();
  const live = liveSector1Readers.get(sim.world)?.();
  const liveS2 = liveSector2Readers.get(sim.world)?.();
  const liveS3 = liveSector3Readers.get(sim.world)?.();
  const simWithExtensions = sim as Sim & {
    prologue?: PrologueState;
    sector1Progress?: SectorProgressState;
    sector2Progress?: Sector2ProgressContract;
    sector3Progress?: Sector3ProgressContract;
    finaleBossDefeated?: boolean;
    outpostServices?: OutpostServicesState;
  };
  const clampedLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(run.level)));
  const clampedXp =
    clampedLevel >= MAX_LEVEL
      ? 0
      : run.xp < xpForLevel(clampedLevel)
        ? Math.max(0, run.xp)
        : xpForLevel(clampedLevel) - 1;
  const base: ExtendedSaveData = {
    v: SAVE_VERSION,
    seed: clock.seed,
    inventory: structuredClone(inv),
    run: {
      kills: run.kills,
      deaths: run.deaths,
      sectorsCleared: run.sectorsCleared,
      bestDepth: run.bestDepth,
      outpost: run.outpost,
      compliance: run.compliance,
      friction: run.friction,
      fellFor: run.fellFor,
      level: clampedLevel,
      xp: clampedXp,
    },
    chassisProfile: getActiveChassisProfile(sim),
    skillLoadout: serializeSkillLoadout(sim),
  };
  const paidEnemies = paidEnemiesToSave(sim);
  if (paidEnemies) base.paidEnemies = paidEnemies;
  if (sim.stash) base.stash = structuredClone(sim.stash);
  if (sim.loadouts) base.loadouts = structuredClone(sim.loadouts);
  if (sim.hubBounties) base.hubBounties = structuredClone(sim.hubBounties);
  const resolvedFinaleBossDefeated = extras?.finaleBossDefeated ?? simWithExtensions.finaleBossDefeated;
  if (extras?.finaleBossDefeated !== undefined) {
    base.finaleBossDefeated = Boolean(extras.finaleBossDefeated);
  } else if (resolvedFinaleBossDefeated === true) {
    base.finaleBossDefeated = true;
  }
  const resolvedPrologue = extras?.prologue ?? simWithExtensions.prologue;
  if (resolvedPrologue !== undefined) {
    base.prologue = { ...resolvedPrologue };
  }
  const resolvedSector2 =
    extras?.sector2Progress ?? (liveS2?.dirty ? liveS2.sector2Progress : simWithExtensions.sector2Progress);
  if (resolvedSector2 !== undefined) {
    base.sector2Progress = structuredClone(resolvedSector2);
  }
  const resolvedSector3 =
    extras?.sector3Progress ?? (liveS3?.dirty ? liveS3.sector3Progress : simWithExtensions.sector3Progress);
  if (resolvedSector3 !== undefined) {
    base.sector3Progress = structuredClone(resolvedSector3);
  }
  const resolvedOutpostServices = extras?.outpostServices ?? simWithExtensions.outpostServices;
  if (resolvedOutpostServices !== undefined) {
    base.outpostServices = structuredClone(resolvedOutpostServices);
  }

  const sectorTransientStateById: Record<string, Record<string, unknown>> = {};
  if (extras?.sectorTransientStateById) {
    for (const [id, entry] of Object.entries(extras.sectorTransientStateById)) {
      sectorTransientStateById[id] = structuredClone(entry);
    }
  }
  for (const mod of listSectorModules()) {
    if (sectorTransientStateById[mod.id] !== undefined) continue;
    const transient = mod.serializeTransientState?.(sim);
    if (isPlainRecord(transient)) {
      sectorTransientStateById[mod.id] = structuredClone(transient);
    }
  }
  if (Object.keys(sectorTransientStateById).length > 0) {
    base.sectorTransientStateById = sectorTransientStateById;
  }

  const resolvedOutpost2Hub =
    extras?.outpost2Hub ??
    (sectorTransientStateById.sector2?.outpost2Hub as Outpost2HubStateContract | undefined);
  if (resolvedOutpost2Hub !== undefined) {
    base.outpost2Hub = structuredClone(resolvedOutpost2Hub);
  }

  const sectorProgressById: Record<string, Record<string, unknown>> = {};
  if (extras?.sectorProgressById) {
    for (const [id, entry] of Object.entries(extras.sectorProgressById)) {
      sectorProgressById[id] = structuredClone(entry);
    }
  }
  for (const mod of listSectorModules()) {
    if (sectorProgressById[mod.id] !== undefined) continue;
    if (mod.id === 'sector1' || mod.id === 'sector2' || mod.id === 'sector3') continue;
    const state = mod.readFromSim?.(sim);
    if (isPlainRecord(state)) {
      sectorProgressById[mod.id] = structuredClone(state);
    }
  }
  if (Object.keys(sectorProgressById).length > 0) {
    base.sectorProgressById = sectorProgressById;
  }

  // Like Sectors II and III: an unplayed Sector keeps the progress that the save brought.
  const loadedSector1 = simWithExtensions.sector1Progress;
  const resolvedSector1 = live?.dirty
    ? live.sectorProgress
    : loadedSector1 && sectorProgressToSave(loadedSector1);
  if (!extras) {
    if (resolvedSector1) {
      base.sectorProgress = structuredClone(resolvedSector1);
      base.sector1Progress = structuredClone(resolvedSector1);
    }
    if (live && live.unlockedLoreIds.length > 0) base.unlockedLoreIds = dedupeIds(live.unlockedLoreIds);
    if (live && live.seenBeatIds.length > 0) base.seenBeatIds = dedupeIds(live.seenBeatIds);
    return base;
  }
  if (extras.stash !== undefined) base.stash = structuredClone(extras.stash);
  if (extras.loadouts !== undefined) base.loadouts = structuredClone(extras.loadouts);
  if (extras.weaponRack !== undefined) base.weaponRack = structuredClone(extras.weaponRack);
  if (extras.hubBounties !== undefined) base.hubBounties = structuredClone(extras.hubBounties);
  if (extras.telemetryWall !== undefined) base.telemetryWall = structuredClone(extras.telemetryWall);
  if (extras.rarityPacing !== undefined) base.rarityPacing = structuredClone(extras.rarityPacing);
  if (extras.sectorProgress !== undefined) base.sectorProgress = structuredClone(extras.sectorProgress);
  if (extras.sector1Progress !== undefined) base.sector1Progress = structuredClone(extras.sector1Progress);
  if (extras.sectorProgress === undefined && extras.sector1Progress === undefined && resolvedSector1) {
    base.sectorProgress = structuredClone(resolvedSector1);
    base.sector1Progress = structuredClone(resolvedSector1);
  }
  if (extras.seenBeatIds !== undefined) base.seenBeatIds = dedupeIds(extras.seenBeatIds);
  else if (live && live.seenBeatIds.length > 0) base.seenBeatIds = dedupeIds(live.seenBeatIds);
  if (extras.unlockedLoreIds !== undefined) base.unlockedLoreIds = dedupeIds(extras.unlockedLoreIds);
  else if (live && live.unlockedLoreIds.length > 0) base.unlockedLoreIds = dedupeIds(live.unlockedLoreIds);
  if (extras.chassisProfile !== undefined) base.chassisProfile = extras.chassisProfile;
  if (extras.skillLoadout !== undefined) {
    base.skillLoadout = [
      extras.skillLoadout[0],
      extras.skillLoadout[1],
      extras.skillLoadout[2],
      extras.skillLoadout[3],
    ];
  }
  return base;
}

/** Restores persisted `sectorProgress` / `sector1Progress`, floor checkpoints, `outpost2GateState`, and lore into a live `Sim`. */
export function applySector1Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): SectorProgressState {
  if (!save) return createSectorProgressState();
  const restorer = liveSector1Restorers.get(sim.world);
  if (restorer) {
    return restorer(save);
  }
  return sectorProgressFromSave(save.sectorProgress ?? save.sector1Progress);
}

/** Restores persisted `prologue` onboarding state into a live `Sim` (defaults to completed for older saves). */
export function applyPrologueSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): PrologueState {
  const next: PrologueState = save?.prologue
    ? { ...save.prologue }
    : createPrologueState({ skipPrologue: true });
  (sim as Sim & { prologue?: PrologueState }).prologue = next;
  return next;
}

/** Restores persisted `sector2Progress` state into a live `Sim` (defaults to fresh Sector 2 progress for older saves). */
export function applySector2Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector2ProgressContract {
  const restorer = liveSector2Restorers.get(sim.world);
  if (restorer && save) {
    const restored = restorer(save);
    (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = restored;
    return restored;
  }
  const raw = save?.sector2Progress ?? save?.sectorProgressById?.sector2;
  const next = parseRegisteredSectorOrDefault<Sector2ProgressContract>('sector2', raw);
  (sim as Sim & { sector2Progress?: Sector2ProgressContract }).sector2Progress = next;
  return next;
}

/** Restores persisted `sector3Progress` state into a live `Sim` (defaults to fresh Sector 3 progress for older saves). */
export function applySector3Save(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): Sector3ProgressContract {
  const restorer = liveSector3Restorers.get(sim.world);
  if (restorer && save) {
    const restored = restorer(save);
    (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = restored;
    return restored;
  }
  const raw = save?.sector3Progress ?? save?.sectorProgressById?.sector3;
  const next = parseRegisteredSectorOrDefault<Sector3ProgressContract>('sector3', raw);
  (sim as Sim & { sector3Progress?: Sector3ProgressContract }).sector3Progress = next;
  return next;
}

/** Restores persisted `finaleBossDefeated` state into a live `Sim` (defaults to false). */
export function applyFinaleProgressSave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): boolean {
  const defeated = Boolean(save?.finaleBossDefeated);
  (sim as Sim & { finaleBossDefeated?: boolean }).finaleBossDefeated = defeated;
  return defeated;
}

/** Restores persisted `skillLoadout` bindings into a live `Sim`, re-validating against gear and chassis unlocks. */
export function applySkillLoadoutSave(
  sim: Sim,
  saveOrSlots: ExtendedSaveData | ResolvedSaveData | readonly (string | null)[] | null | undefined,
): SkillLoadoutSaveSlots {
  if (Array.isArray(saveOrSlots)) {
    return applySkillLoadoutSlots(sim, saveOrSlots);
  }
  const save = saveOrSlots as ExtendedSaveData | ResolvedSaveData | null | undefined;
  return applySkillLoadoutSlots(sim, save?.skillLoadout);
}

/** Restores persisted progression extensions (`sector1Progress`, `sector2Progress`, `sector3Progress`, `sectorProgressById`, `prologue`, `skillLoadout`, `finaleBossDefeated`) into a live `Sim`. */
export function applySave(
  sim: Sim,
  save: ExtendedSaveData | ResolvedSaveData | null | undefined,
): {
  readonly sector1Progress: SectorProgressState;
  readonly sector2Progress: Sector2ProgressContract;
  readonly sector3Progress: Sector3ProgressContract;
  readonly prologue: PrologueState;
  readonly skillLoadout: SkillLoadoutSaveSlots;
  readonly finaleBossDefeated: boolean;
} {
  ensureDefaultSectorsRegistered();
  applyPaidEnemies(sim, save?.paidEnemies);
  if (save?.chassisProfile && Object.hasOwn(CHASSIS_PROFILES, save.chassisProfile)) {
    setActiveChassisProfile(sim, save.chassisProfile);
  }
  const sector1Progress = applySector1Save(sim, save);
  const sector2Progress = applySector2Save(sim, save);
  const sector3Progress = applySector3Save(sim, save);
  const saveRecord = save as Record<string, unknown> | null | undefined;
  for (const mod of listSectorModules()) {
    if (mod.id === 'sector1' || mod.id === 'sector2' || mod.id === 'sector3') continue;
    const raw =
      save?.sectorProgressById?.[mod.id] ??
      (mod.legacySaveKey && saveRecord ? saveRecord[mod.legacySaveKey] : undefined);
    const parsed = raw !== undefined ? mod.parseProgress(raw) : mod.createInitialProgress();
    mod.writeToSim?.(sim, parsed);
  }
  const simExt = sim as Sim & {
    outpostServices?: OutpostServicesState;
  };
  if (save?.outpostServices) {
    const clockSeed = sim.world.get(Clock)?.seed ?? save.seed;
    simExt.outpostServices = parseOutpostServicesState(save.outpostServices, clockSeed);
  }
  for (const mod of listSectorModules()) {
    if (!mod.restoreTransientState) continue;
    const rawTransient =
      save?.sectorTransientStateById?.[mod.id] ??
      (mod.id === 'sector2' && save?.outpost2Hub ? { outpost2Hub: save.outpost2Hub } : undefined);
    if (rawTransient !== undefined) {
      mod.restoreTransientState(sim, rawTransient);
    }
  }
  return {
    sector1Progress,
    sector2Progress,
    sector3Progress,
    prologue: applyPrologueSave(sim, save),
    skillLoadout: applySkillLoadoutSave(sim, save),
    finaleBossDefeated: applyFinaleProgressSave(sim, save),
  };
}

/** Upgrades an older save to the current format and clamps legacy levels above MAX_LEVEL (30). */
function migrate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const s = raw as { v?: unknown; run?: unknown };
  if (s.v === 1 && typeof s.run === 'object' && s.run !== null) {
    return { ...s, v: 2, run: { level: 1, xp: 0, ...s.run } };
  }
  if (s.v === SAVE_VERSION && typeof s.run === 'object' && s.run !== null) {
    const runObj = s.run as { level?: unknown; xp?: unknown };
    if (typeof runObj.level === 'number' && Number.isInteger(runObj.level) && runObj.level > MAX_LEVEL) {
      return {
        ...s,
        run: {
          ...runObj,
          level: MAX_LEVEL,
          xp: typeof runObj.xp === 'number' && Number.isInteger(runObj.xp) && runObj.xp >= 0 ? 0 : runObj.xp,
        },
      };
    }
  }
  return raw;
}

/** Validates a save. Null when invalid: the caller starts a fresh run. */
export function parseSave(raw: unknown): ExtendedSaveData | null {
  const r = SaveSchema.safeParse(migrate(raw));
  return r.success ? r.data : null;
}

/** Validates a save and hydrates all optional fields with backward-compatible defaults. */
export function parseSaveWithDefaults(raw: unknown): ResolvedSaveData | null {
  const parsed = parseSave(raw);
  return parsed ? resolveSaveDefaults(parsed) : null;
}

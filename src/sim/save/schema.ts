/** The save format. Every field after `run` came later and is optional, so older files stay valid. */
import { z } from 'zod';
import { OutpostServicesStateSchema } from '../economy';
import { RarityPacingSchema } from '../items';
import { HubTelemetryWallSchema } from '../npc/hubProgression';
import {
  ChassisProfileIdSchema,
  HubBountiesSchema,
  ProvingTrialsSchema,
  xpForLevel,
  zoneSaveShape,
} from '../systems';
import type { ExtendedSaveData } from '../systems/saveBridges/types';
import { XP } from '../tuning';
import { Count, collectInventoryIds, InventorySchema } from './schemas/inventory';
import { PrologueSaveSchema } from './schemas/prologue';
import { SectorProgressSaveSchema } from './schemas/sector1';
import {
  Outpost2HubSaveSchema,
  Sector2ProgressSaveSchema,
  Sector3ProgressSaveSchema,
  SectorProgressByIdSchema,
  SectorTransientStateByIdSchema,
} from './schemas/sectors';
import {
  collectStashIds,
  LoadoutsSaveSchema,
  SkillSlotBindingsSaveSchema,
  StashSaveSchema,
  WeaponRackSaveSchema,
} from './schemas/storage';

/** Save format 2 adds character level and XP. Format 1 saves load as level 1 with 0 XP. */
export const SAVE_VERSION = 2;
export const MAX_LEVEL = XP.maxLevel;
export const MAX_SAVE_ID_LENGTH = 128;
export const MAX_SAVE_ID_LIST_LENGTH = 512;

const Rating = z.number().finite().min(0).max(100);
const SaveIdListSchema = z.array(z.string().min(1).max(MAX_SAVE_ID_LENGTH)).max(MAX_SAVE_ID_LIST_LENGTH);

export const SaveSchema: z.ZodType<ExtendedSaveData> = z
  .object({
    v: z.literal(SAVE_VERSION),
    seed: z.number().int(),
    inventory: InventorySchema,
    run: z.object({
      kills: Count,
      deaths: Count,
      sectorsCleared: Count,
      bestDepth: Count.optional(),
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
    comboHintSeen: z.boolean().optional().catch(undefined),
    finaleBossDefeated: z.boolean().optional(),
    ...zoneSaveShape,
    outpostServices: OutpostServicesStateSchema.optional(),
    outpost2Hub: Outpost2HubSaveSchema.optional(),
    provingTrials: ProvingTrialsSchema.optional(),
  })
  .refine((s) => (s.run.level === MAX_LEVEL ? s.run.xp === 0 : s.run.xp < xpForLevel(s.run.level)), {
    message: 'xp must be below the XP needed for the level',
  })
  .refine(
    (s) => {
      if (!s.stash) return true;
      const seen = new Set(collectInventoryIds(s.inventory));
      for (const id of collectStashIds(s.stash.tabs)) {
        if (id >= s.inventory.nextId || seen.has(id)) return false;
        seen.add(id);
      }
      return true;
    },
    { message: 'stashed item ids must be unique across inventory and stash and below nextId' },
  );

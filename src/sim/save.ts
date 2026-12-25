/**
 * The save of a character. The parts are in `save/`: `schema` (the format), `write`, `parse` (with older
 * versions), `restore` and `defaults`, and in `systems/saveBridges/`: `types` (the format) and `liveBridges`,
 * where the running Sector states register.
 *
 * A new optional field needs a line in `systems/saveBridges/types.ts` and `save/schema.ts`, then in `save/write.ts` and
 * `save/restore.ts`. Never rename or remove a field: old files must stay readable.
 */
import './sectors/registerBuiltInSectors';

export {
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  ItemSchema,
  type ResolvedSavedItem,
  type SavedItem,
  SavedItemWithDefaultsSchema,
} from './items';
export { resolveItemDefaults, resolveSaveDefaults } from './save/defaults';
export { parseSave, parseSaveWithDefaults, salvageSave } from './save/parse';
export {
  applyFinaleProgressSave,
  applyPrologueSave,
  applySave,
  applySector1Save,
  applySector2Save,
  applySector3Save,
  applySkillLoadoutSave,
  type RestoreSaveOptions,
  type RestoreSavePostEnterResult,
  type RestoreSavePreEnterResult,
  type RestoreSaveResult,
  restoreSave,
  restoreSavePostEnter,
  restoreSavePreEnter,
} from './save/restore';
export { SAVE_VERSION, SaveSchema } from './save/schema';
export { InventorySchema } from './save/schemas/inventory';
export { PrologueSaveSchema } from './save/schemas/prologue';
export { SectorProgressSaveSchema } from './save/schemas/sector1';
export { Sector3ProgressSaveSchema } from './save/schemas/sectors';
export { createDefaultLoadouts, createDefaultStash } from './save/schemas/storage';
export { toSave } from './save/write';
export {
  createDefaultSectorProgressSave,
  type LiveSector1SaveSnapshot,
  type LiveSector2SaveSnapshot,
  type LiveSector3SaveSnapshot,
  registerSector1SaveBridge,
  registerSector2SaveBridge,
  registerSector3SaveBridge,
  sectorProgressFromSave,
  sectorProgressToSave,
} from './systems';
export {
  type ExtendedSaveData,
  OUTPOST2_GATE_STATES,
  type Outpost2GateState,
  type ResolvedInventoryState,
  type ResolvedSaveData,
  type SaveExtras,
  type SectorProgressSave,
} from './systems/saveBridges/types';

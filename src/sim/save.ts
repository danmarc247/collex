/**
 * The save of a character. The parts are in `save/`: `types` and `schema` (the format), `write`, `parse` (with
 * older versions), `restore`, `defaults`, and `liveBridges`, where the running Sector states register.
 *
 * A new optional field needs a line in `save/types.ts` and `save/schema.ts`, then in `save/write.ts` and
 * `save/restore.ts`. Never rename or remove a field: old files must stay readable.
 */
import './content/registerBuiltInSectors';

export {
  DEFAULT_ITEM_GRANTED_SKILLS,
  DEFAULT_ITEM_LOCKED,
  ItemSchema,
  type ResolvedSavedItem,
  type SavedItem,
  SavedItemWithDefaultsSchema,
} from './items/itemSchema';
export { resolveItemDefaults, resolveSaveDefaults } from './save/defaults';
export {
  type LiveSector1SaveSnapshot,
  type LiveSector2SaveSnapshot,
  type LiveSector3SaveSnapshot,
  registerSector1SaveBridge,
  registerSector2SaveBridge,
  registerSector3SaveBridge,
} from './save/liveBridges';
export { parseSave, parseSaveWithDefaults } from './save/parse';
export {
  applyFinaleProgressSave,
  applyPrologueSave,
  applySave,
  applySector1Save,
  applySector2Save,
  applySector3Save,
  applySkillLoadoutSave,
} from './save/restore';
export { SAVE_VERSION, SaveSchema } from './save/schema';
export { InventorySchema } from './save/schemas/inventory';
export { PrologueSaveSchema } from './save/schemas/prologue';
export { SectorProgressSaveSchema } from './save/schemas/sector1';
export { Sector3ProgressSaveSchema } from './save/schemas/sectors';
export { createDefaultLoadouts, createDefaultStash } from './save/schemas/storage';
export {
  createDefaultSectorProgressSave,
  sectorProgressFromSave,
  sectorProgressToSave,
} from './save/sector1Progress';
export {
  type ExtendedSaveData,
  OUTPOST2_GATE_STATES,
  type Outpost2GateState,
  type ResolvedInventoryState,
  type ResolvedSaveData,
  type SaveExtras,
  type SectorProgressSave,
} from './save/types';
export { toSave } from './save/write';

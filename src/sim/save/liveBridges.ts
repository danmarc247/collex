/**
 * How a save reads and restores the running Sector states. They live in `systems/flowState.ts`, which imports
 * the save; so it registers its readers and restorers here, one set per world.
 */
import type { Sector2ProgressContract } from '../content/contracts';
import type { Sector3ProgressContract } from '../content/sector3Contracts';
import type { SectorProgressState } from '../systems/sectorProgress';
import type { ExtendedSaveData, SectorProgressSave } from './types';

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

export const liveSector1Readers = new WeakMap<object, () => LiveSector1SaveSnapshot>();
export const liveSector1Restorers = new WeakMap<object, (save: ExtendedSaveData) => SectorProgressState>();
export const liveSector2Readers = new WeakMap<object, () => LiveSector2SaveSnapshot>();
export const liveSector2Restorers = new WeakMap<
  object,
  (save: ExtendedSaveData) => Sector2ProgressContract
>();
export const liveSector3Readers = new WeakMap<object, () => LiveSector3SaveSnapshot>();
export const liveSector3Restorers = new WeakMap<
  object,
  (save: ExtendedSaveData) => Sector3ProgressContract
>();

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

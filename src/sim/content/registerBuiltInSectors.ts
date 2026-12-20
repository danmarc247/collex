import { sector1Adapter } from './adapters/sector1Adapter';
import { sector2Adapter, sector2ProgressionOps } from './adapters/sector2Adapter';
import { sector3Adapter, sector3ProgressionOps } from './adapters/sector3Adapter';
import { sector4Adapter } from './adapters/sector4Adapter';
import { sector5Adapter } from './adapters/sector5Adapter';
import type { SectorModule } from './contracts';
import {
  getSectorModule,
  registerSectorModule,
  registerSectorOps,
  setDefaultSectorRegistrar,
} from './registry';

const BUILT_IN_SECTOR_MODULES: readonly SectorModule[] = [
  sector1Adapter,
  sector2Adapter,
  sector3Adapter,
  sector4Adapter,
  sector5Adapter,
];

/**
 * Idempotently registers all built-in campaign sectors (Sectors I through V) into the content registry.
 * Safe to call multiple times or after `resetContentRegistry()`.
 */
export function ensureBuiltInSectorsRegistered(): void {
  for (const mod of BUILT_IN_SECTOR_MODULES) {
    if (!getSectorModule(mod.id)) {
      registerSectorModule(mod);
    }
  }
  registerSectorOps('sector2', sector2ProgressionOps);
  registerSectorOps('sector3', sector3ProgressionOps);
}

setDefaultSectorRegistrar(ensureBuiltInSectorsRegistered);

import type { SectorModule } from '../content/contracts';
import {
  getSectorModule,
  registerSectorModule,
  registerSectorOps,
  setDefaultSectorRegistrar,
} from '../content/registry';
import { sector1Adapter } from './sector1Adapter';
import { sector2Adapter, sector2ProgressionOps } from './sector2Adapter';
import { sector3Adapter, sector3ProgressionOps } from './sector3Adapter';
import { sector4Adapter } from './sector4Adapter';
import { sector5Adapter } from './sector5Adapter';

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

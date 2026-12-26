/** Fills the open outpost panel (stash, bounties, telemetry wall), and only when it has something new to show. */
import { createEmptyLoadouts, createEmptyStash } from '../../sim/economy';
import type { AilmentState } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
} from '../contracts/outpostSnapshots';
import { createBountiesDirtyCheck, createStashDirtyCheck, createTelemetryDirtyCheck } from './panelKeys';
import type { HudSyncOptions, OutpostHudTarget } from './types';

export function createOutpostPanels(seenBeatIds: HudSyncOptions['seenBeatIds']) {
  const defaultStash = createEmptyStash();
  const defaultPresets = createEmptyLoadouts();
  const stashDirty = createStashDirtyCheck();
  const bountiesDirty = createBountiesDirtyCheck();
  const telemetryDirty = createTelemetryDirtyCheck();

  return {
    /** A HUD that does not tell which panel is open gets all three. */
    update(hud: OutpostHudTarget, sim: Sim, ailments: AilmentState): void {
      const open = hud.getActiveOutpostPanel?.();
      if (open === undefined || open === 'stash') {
        if (stashDirty.changed(sim, defaultStash, defaultPresets, ailments)) {
          hud.updateStash(buildStashPanelViewModel(sim, defaultStash, defaultPresets));
        }
      }
      if (open === undefined || open === 'bounty') {
        if (bountiesDirty.changed(sim)) {
          const s = buildHubBountiesSnapshot(sim);
          hud.updateBounties(s.state, s.dossier, s.wings, s.outpost2, s.hubDepth);
        }
      }
      if (open === undefined || open === 'telemetry') {
        if (telemetryDirty.changed(sim, seenBeatIds)) {
          const s = buildTelemetryWallSnapshot(sim, seenBeatIds);
          hud.updateTelemetryWall(s.wall, s.debriefs, s.outpost2, s.hubDepth);
        }
      }
    },
    /** The next `update` fills every open panel again. */
    forget(): void {
      stashDirty.reset();
      bountiesDirty.reset();
      telemetryDirty.reset();
    },
  };
}

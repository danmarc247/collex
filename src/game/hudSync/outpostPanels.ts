/** Fills the open outpost panel (stash, bounties, telemetry wall), and only when it has something new to show. */
import { createEmptyLoadouts } from '../../sim/economy/loadouts';
import { createEmptyStash } from '../../sim/economy/stash';
import type { Sim } from '../../sim/sim';
import type { AilmentState } from '../../sim/systems/ailments';
import {
  buildHubBountiesSnapshot,
  buildStashPanelViewModel,
  buildTelemetryWallSnapshot,
} from '../contracts/outpostSnapshots';
import { bountiesKey, stashKey, telemetryKey } from './panelKeys';
import type { HudSyncOptions, OutpostHudTarget } from './types';

export function createOutpostPanels(seenBeatIds: HudSyncOptions['seenBeatIds']) {
  const defaultStash = createEmptyStash();
  const defaultPresets = createEmptyLoadouts();
  let lastStash: string | null = null;
  let lastBounties: string | null = null;
  let lastTelemetry: string | null = null;

  return {
    /** A HUD that does not tell which panel is open gets all three. */
    update(hud: OutpostHudTarget, sim: Sim, ailments: AilmentState): void {
      const open = hud.getActiveOutpostPanel?.();
      if (open === undefined || open === 'stash') {
        const key = stashKey(sim, defaultStash, defaultPresets, ailments);
        if (key !== lastStash) {
          lastStash = key;
          hud.updateStash(buildStashPanelViewModel(sim, defaultStash, defaultPresets));
        }
      }
      if (open === undefined || open === 'bounty') {
        const key = bountiesKey(sim);
        if (key !== lastBounties) {
          lastBounties = key;
          const s = buildHubBountiesSnapshot(sim);
          hud.updateBounties(s.state, s.dossier, s.wings, s.outpost2, s.hubDepth);
        }
      }
      if (open === undefined || open === 'telemetry') {
        const key = telemetryKey(sim, seenBeatIds);
        if (key !== lastTelemetry) {
          lastTelemetry = key;
          const s = buildTelemetryWallSnapshot(sim, seenBeatIds);
          hud.updateTelemetryWall(s.wall, s.debriefs, s.outpost2, s.hubDepth);
        }
      }
    },
    /** The next `update` fills every open panel again. */
    forget(): void {
      lastStash = null;
      lastBounties = null;
      lastTelemetry = null;
    },
  };
}

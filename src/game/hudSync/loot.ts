import type { WorldObservation } from '../../sim/observations';
/** Name labels of dropped items near the player. The same pass tells the minimap about the drops. */

import { PICKUP } from '../../sim/tuning';
import type { CameraRig } from '../camera';
import type { LootLabel } from '../contracts/hudState';
import { compactLabel } from '../lootFilter';
import type { LootDecisions } from '../lootPresentation';
import { createGearPreview, type GearPreview } from './gearPreview';
import type { MinimapSource } from './minimap';
import type { Project } from './project';
import { HUD_SYNC } from './tuning.data';
import type { Viewport } from './types';

const LABEL_RANGE2 = HUD_SYNC.lootLabelRange ** 2;

export function createLootLabels(
  project: Project,
  minimap: Pick<MinimapSource, 'drop'>,
  loot?: LootDecisions,
) {
  const preview = createGearPreview();
  const priorities = new Uint8Array(HUD_SYNC.maxLootLabels);
  const pool: LootLabel[] = [];
  const labels: LootLabel[] = [];

  const add = (
    id: number,
    x: number,
    y: number,
    name: string,
    tier: number,
    compact: boolean,
    at: { x: number; z: number },
    comparison?: GearPreview,
  ) => {
    const priority = tier >= 4 ? tier : (comparison?.priority ?? 0);
    let index = labels.length;
    if (index >= priorities.length) {
      // Stable ties keep the pickup target under the cursor as the player moves.
      index = priorities.length - 1;
      for (let i = index - 1; i >= 0; i--)
        if ((priorities[i] as number) < (priorities[index] as number)) index = i;
      if (priority <= (priorities[index] as number)) return;
    }
    priorities[index] = priority;
    let l = pool[index];
    if (!l) {
      l = { id, x, y, name, tier, worldX: at.x, worldZ: at.z };
      pool[index] = l;
    } else {
      l.id = id;
      l.x = x;
      l.y = y;
      l.name = name;
      l.tier = tier;
      l.worldX = at.x;
      l.worldZ = at.z;
    }
    l.compact = compact;
    l.cue = comparison?.cue;
    l.detail = comparison?.detail;
    labels[index] = l;
  };

  return {
    /** Same array every frame. */
    labels,
    nearbyScrip: 0,
    /** `scripReach`: how far the hero collects Scrip now, in metres. */
    read(
      world: WorldObservation,
      rig: CameraRig,
      player: { x: number; z: number },
      vp: Viewport,
      scripReach: number,
      compare = false,
    ): void {
      labels.length = 0;
      this.nearbyScrip = 0;
      const reach2 = scripReach * scripReach;
      const drops = world.drops;
      for (let i = 0; i < drops.length; i++) {
        const row = drops[i];
        if (!row) continue;
        const { id: e, drop: d, position: p } = row;
        const d2 = (p.x - player.x) ** 2 + (p.z - player.z) ** 2;
        minimap.drop(p, d2, d.item?.tier);
        if (d.what === 'scrip' && d.age >= PICKUP.minAge && d2 <= reach2) this.nearbyScrip += d.amount;
        if (d.item && d2 <= LABEL_RANGE2) {
          const label = loot?.get(e)?.label;
          if (label === 'hidden') continue;
          const compact = label === 'compact';
          const s = project(rig, p.x, 0.9, p.z, vp);
          if (s.ok && (!compare || (s.x >= 0 && s.y >= 0 && s.x <= vp.w && s.y <= vp.h)))
            add(
              e as number,
              s.x,
              s.y,
              compact ? compactLabel(d.item.name) : d.item.name,
              d.item.tier,
              compact,
              p,
              compare && !compact ? preview(world, d.item) : undefined,
            );
        }
      }
    },
  };
}

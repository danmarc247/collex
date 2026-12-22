/** Name labels of dropped items near the player. The same pass tells the minimap about the drops. */

import type { Sim } from '../../sim/sim';
import { CURRENCY_VACUUM_RADIUS } from '../../sim/systems/loot';
import { Drop, Position } from '../../sim/traits';
import { PICKUP } from '../../sim/tuning';
import type { CameraRig } from '../camera';
import type { LootLabel } from '../hud/state';
import { compactLabel } from '../lootFilter';
import type { LootDecisions } from '../lootPresentation';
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
  ) => {
    let l = pool[labels.length];
    if (!l) {
      l = { id, x, y, name, tier, worldX: at.x, worldZ: at.z };
      pool[labels.length] = l;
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
    labels.push(l);
  };

  return {
    /** Same array every frame. */
    labels,
    nearbyScrip: 0,
    read(world: Sim['world'], rig: CameraRig, player: { x: number; z: number }, vp: Viewport): void {
      labels.length = 0;
      this.nearbyScrip = 0;
      world.query(Drop, Position).forEach((e) => {
        const d = e.get(Drop);
        const p = e.get(Position);
        if (!d || !p) return;
        const d2 = (p.x - player.x) ** 2 + (p.z - player.z) ** 2;
        minimap.drop(p, d2);
        if (d.what === 'scrip' && d.age >= PICKUP.minAge && d2 <= CURRENCY_VACUUM_RADIUS ** 2)
          this.nearbyScrip += d.amount;
        if (d.item && d2 <= LABEL_RANGE2 && labels.length < HUD_SYNC.maxLootLabels) {
          const label = loot?.get(e)?.label;
          if (label === 'hidden') return;
          const compact = label === 'compact';
          const s = project(rig, p.x, 0.9, p.z, vp);
          if (s.ok)
            add(
              e as number,
              s.x,
              s.y,
              compact ? compactLabel(d.item.name) : d.item.name,
              d.item.tier,
              compact,
              p,
            );
        }
      });
    },
  };
}

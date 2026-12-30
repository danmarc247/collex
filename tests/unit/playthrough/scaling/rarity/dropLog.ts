/** Every item one character finds in the campaign, and the zone bosses it meets, from the real floors. */
import { createSim, destroySim } from '../../../../../src/sim/create';
import type { Item, WeaponClass } from '../../../../../src/sim/items';
import { CAMPAIGN_ZONES } from '../../../../../src/sim/systems/campaignXp';
import { authorizeSector3Outpost3 } from '../../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../../src/sim/systems/internal';
import { Drop, Enemy, Health, Inventory } from '../../../../../src/sim/world/traits';
import { clearZone, enemiesOf, levelOf } from '../../../fixtures/campaignRun';
import { isBetter, isGear } from '../../campaign/gear';

const MAX_LEVEL = 30;
/** The last Sector is played again until the character may enter the finale. */
const LAST_SECTOR = 12;
const MAX_REPEATS = 9;

const ALL_ZONES: readonly string[] = CAMPAIGN_ZONES.map((z) => z.id);

export interface LoggedBoss {
  readonly playerLevel: number;
  readonly bossLevel: number;
  readonly bossHealth: number;
  /** Damage factor of its floor. */
  readonly floorDamage: number;
}

export interface LoggedZone {
  readonly zone: string;
  readonly drops: readonly { readonly level: number; readonly item: Item }[];
  readonly boss: LoggedBoss;
}

export interface DropLog {
  readonly seed: number;
  readonly weapon: WeaponClass;
  readonly starter: Item;
  /** The 15 zones in order, then the repeats up to level 30. */
  readonly zones: readonly LoggedZone[];
}

/** Plays with the game's own kills, rewards and level-ups. The kills are free, so no gear number matters. */
export function logDrops(
  seed: number,
  weapon: WeaponClass,
  campaign: readonly string[] = ALL_ZONES,
): DropLog {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  try {
    authorizeSector3Outpost3(sim);
    const inv = sim.world.get(Inventory);
    const starter = structuredClone(inv?.equipped.weapon);
    if (!inv || !starter) throw new Error('no starter weapon');
    const play = (zone: string): LoggedZone => {
      const drops: { level: number; item: Item }[] = [];
      let boss: LoggedBoss | undefined;
      clearZone(sim, zone, () => {
        const met = enemiesOf(sim).find((e) => e.get(Enemy)?.kind === 'understudy');
        if (met)
          boss = {
            playerLevel: levelOf(sim),
            bossLevel: met.get(Enemy)?.level ?? 1,
            bossHealth: met.get(Health)?.max ?? 1,
            floorDamage: sim.enemyExtra.get(met)?.floorDamage ?? 1,
          };
        for (const e of [...sim.world.query(Drop)]) {
          const item = e.get(Drop)?.item;
          e.destroy();
          if (!item) continue;
          drops.push({ level: levelOf(sim), item: structuredClone(item) });
          // The boss reward looks at the weakest slot, so the character has to wear something.
          if (isGear(item) && isBetter(sim, item, weapon)) inv.equipped[item.kind] = item;
        }
      });
      if (!boss) throw new Error(`no boss in ${zone}`);
      return { zone, drops, boss };
    };
    const zones = campaign.map(play);
    if (campaign === ALL_ZONES)
      for (let i = 0; i < MAX_REPEATS && zones.at(-1)?.boss.playerLevel !== MAX_LEVEL; i++)
        zones.push(play(ALL_ZONES[LAST_SECTOR + (i % 3)] ?? ''));
    return { seed, weapon, starter, zones };
  } finally {
    destroySim(sim);
  }
}

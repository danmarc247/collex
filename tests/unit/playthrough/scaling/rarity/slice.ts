/** One slice of the rarity measurement: a weapon and a seed, over every arm, calibration and boss. */
import type { WeaponClass } from '../../../../../src/sim/items';
import { previewLoadout } from '../../../../../src/sim/systems/loadoutPreview';
import { PLAYER } from '../../../../../src/sim/tuning';
import { ARMS, type Arm, CALIBRATIONS, type Equipped, type Loadout, wearFinds } from './arms';
import { bossTrial, type TrialResult } from './bossTrial';
import { type DropLog, logDrops } from './dropLog';

/** The bosses that are fought: one or two per Sector, then the last repeat at level 30. */
const FIGHTS = [
  'subdeck_media',
  'cyanotype_vault',
  'amber_dew',
  'triptych_monolith',
  'white_void',
  'frost_monolith',
  'synaptic_cortex',
] as const;

export interface FightRow {
  readonly arm: Arm['id'];
  readonly calibration: number;
  readonly zone: string;
  readonly level: number;
  readonly timed: TrialResult;
  readonly mortal: TrialResult;
}

export interface GearRow {
  readonly arm: Arm['id'];
  readonly calibration: number;
  readonly zone: string;
  readonly level: number;
  readonly drops: number;
  readonly upgrades: number;
  readonly byTier: Loadout['byTier'];
  /** At the boss: damage per second and the health an attacker has to remove, both from the sheet. */
  readonly dps: number;
  readonly toughness: number;
}

export interface Slice {
  readonly weapon: WeaponClass;
  readonly seed: number;
  readonly gear: GearRow[];
  readonly fights: FightRow[];
}

function sheetOf(equipped: Equipped, level: number) {
  const p = previewLoadout(equipped, level, 'vanguard_breacher');
  return { dps: p.dps, toughness: p.maxHp * (1 + p.armor / PLAYER.armorScale) };
}

function fightsOf(log: DropLog): number[] {
  const firsts = FIGHTS.map((zone) => log.zones.findIndex((z) => z.zone === zone)).filter((i) => i >= 0);
  const last = log.zones.length - 1;
  return log.zones[last]?.boss.playerLevel === 30 ? [...firsts, last] : firsts;
}

/** Without `fight` only the finds and the character sheets are compared, which takes seconds. */
export function measureSlice(
  weapon: WeaponClass,
  seed: number,
  arms: readonly Arm['id'][],
  fight = true,
): Slice {
  const log = logDrops(seed, weapon);
  const gear: GearRow[] = [];
  const fights: FightRow[] = [];
  const at = fightsOf(log);
  for (const arm of ARMS.filter((a) => arms.includes(a.id)))
    for (const calibration of CALIBRATIONS) {
      const row = { arm: arm.id, calibration };
      wearFinds(log, arm.table, calibration).forEach(({ equipped, ...found }, i) => {
        const boss = log.zones[i]?.boss;
        if (!boss) return;
        const level = boss.playerLevel;
        gear.push({ ...row, level, ...found, ...sheetOf(equipped, level) });
        if (!fight || !at.includes(i)) return;
        const setup = { seed, weapon, zone: found.zone, boss, equipped, enemies: arm.enemies(level) };
        fights.push({
          ...row,
          zone: found.zone,
          level,
          timed: bossTrial({ ...setup, mortal: false }),
          mortal: bossTrial({ ...setup, mortal: true }),
        });
      });
    }
  return { weapon, seed, gear, fights };
}

/** The player for the HUD: health and energy each frame, and the figures of the run, copied only on a change. */
import type { TraitRecord } from 'koota';
import type { InventoryState, WeaponClass } from '../../sim/items';
import type { Sim } from '../../sim/sim';
import type { ChassisProfileId } from '../../sim/systems/chassisProfiles';
import { Facing, Health, Player, Position, type Run } from '../../sim/traits';
import type { HudState } from '../hud/state';

type RunValues = TraitRecord<typeof Run>;

export interface Vitals {
  hp: number;
  hpMax: number;
  energy: number;
  energyMax: number;
  dodgeCooling: boolean;
  /** Heading for the minimap: atan2(dz, dx). */
  angle: number;
  weaponClass: WeaponClass;
}

export function createCharacterFeed() {
  const vitals: Vitals = {
    hp: 0,
    hpMax: 1,
    energy: 0,
    energyMax: 1,
    dodgeCooling: false,
    angle: 0,
    weaponClass: 'baton',
  };
  let character: NonNullable<HudState['character']> | null = null;
  let record: HudState['telemetry'] | null = null;

  return {
    /** The result is reused. Without a player it holds the values of an empty body. */
    vitals(world: Sim['world']): Vitals {
      vitals.hp = 0;
      vitals.hpMax = 1;
      vitals.energy = 0;
      vitals.energyMax = 1;
      vitals.dodgeCooling = false;
      vitals.angle = 0;
      vitals.weaponClass = 'baton';
      const player = world.queryFirst(Player, Position);
      if (player === undefined) return vitals;
      const h = player.get(Health);
      const P = player.get(Player);
      const f = player.get(Facing);
      if (h) {
        vitals.hp = h.hp;
        vitals.hpMax = h.max;
      }
      if (P) {
        vitals.energy = P.energy;
        vitals.energyMax = P.energyMax;
        vitals.dodgeCooling = P.dodgeCooldown > 0 || P.state === 'dodge';
        vitals.weaponClass = P.weaponClass;
      }
      // The simulation's heading is atan2(dx, dz); the minimap wants atan2(dz, dx).
      if (f) vitals.angle = Math.PI / 2 - f.angle;
      return vitals;
    },
    character(
      run: RunValues,
      weaponClass: WeaponClass,
      hasWeapon: boolean,
      chassisProfileId: ChassisProfileId,
      sovereignCatalysts?: InventoryState['sovereignCatalysts'],
    ): NonNullable<HudState['character']> {
      if (
        !character ||
        character.level !== run.level ||
        character.xp !== Math.floor(run.xp) ||
        character.xpNext !== run.xpNext ||
        character.weaponClass !== weaponClass ||
        character.hasWeapon !== hasWeapon ||
        character.chassisProfileId !== chassisProfileId ||
        character.sovereignCatalysts !== sovereignCatalysts
      ) {
        character = {
          level: run.level,
          xp: Math.floor(run.xp),
          xpNext: run.xpNext,
          weaponClass,
          hasWeapon,
          chassisProfileId,
          ...(sovereignCatalysts ? { sovereignCatalysts } : {}),
        };
      }
      return character;
    },
    /** Deaths, cleared sectors and depth, for the telemetry panel. */
    record(run: RunValues): HudState['telemetry'] {
      if (
        !record ||
        record.deaths !== run.deaths ||
        record.fellFor !== run.fellFor ||
        record.sectorsCleared !== run.sectorsCleared ||
        record.bestDepth !== run.bestDepth
      ) {
        record = {
          deaths: run.deaths,
          fellFor: run.fellFor,
          sectorsCleared: run.sectorsCleared,
          bestDepth: run.bestDepth,
        };
      }
      return record;
    },
  };
}

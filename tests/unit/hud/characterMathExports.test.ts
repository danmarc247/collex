/**
 * Values of `characterMath.ts` that no other test names. Pinned before the module was split
 * (change `long-term-architecture-modularity-and-dereferencing`, task 4.2).
 */
import { describe, expect, test } from 'vitest';
import * as math from '../../../src/game/hud/character/characterMath';
import type { Item } from '../../../src/sim/items';
import { xpForLevel } from '../../../src/sim/systems/rating';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../../src/sim/systems/sheetNumbers';
import { readModuleSource } from '../fixtures/moduleSource';

describe('character screen values', () => {
  test('profile names and the character of a new game', () => {
    expect(math.CHASSIS_PROFILE_LABELS).toEqual({
      vanguard_breacher: 'VANGUARD BREACHER',
      arc_technician: 'ARC TECHNICIAN',
      optic_marksman: 'OPTIC MARKSMAN',
    });
    expect(math.DEFAULT_CHARACTER).toEqual({
      level: 1,
      xp: 0,
      xpNext: xpForLevel(1),
      weaponClass: 'baton',
      hasWeapon: false,
      chassisProfileId: 'vanguard_breacher',
    });
  });

  test('characterMath.ts contains zero three or DOM references', () => {
    const src = readModuleSource('src/game/hud/character/characterMath.ts');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/\b(window|document|HTMLElement|localStorage)\b/);
  });

  test('radar axes', () => {
    expect(math.RADAR_AXES).toEqual(['HIT', 'CRIT', 'ATK SPD', 'MITIG.', 'HEALTH', 'MOVE']);
  });

  test('damage and crit come from the simulation', () => {
    const stats = { critPct: 20, critDamagePct: 30 };
    expect(math.simWeaponDamage).toBe(sheetWeaponDamage);
    expect(math.critOf(stats)).toEqual({ chance: sheetCritChance(stats), mult: sheetCritMult(stats) });
  });

  test('gear has a slot, gems do not', () => {
    const kinds = ['weapon', 'lens', 'cue'].map((kind) => math.slotOf({ kind } as Item));
    expect(kinds).toEqual(['weapon', null, null]);
  });

  test('stat differences leave out zero and keep the stat order', () => {
    expect(
      math.sheetDeltas({ damage: 5, armor: 3, critPct: 2 }, { armor: 9, damage: 1, critPct: 2 }),
    ).toMatchInlineSnapshot(`
      [
        {
          "delta": -4,
          "stat": "damage",
        },
        {
          "delta": 6,
          "stat": "armor",
        },
      ]
    `);
  });
});

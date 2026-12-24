/** Support enemies in Zones 1 to 5, on 100 seeds each. Spec: openspec/changes/enemy-support-roles. */
import { expect, test } from 'vitest';
import { SUPPORT_ROLES } from '../../../src/sim/enemies/supportRoles';
import { expectPackLimit, floorsOf, rolesOn, SEEDS, ZONES } from './supportRoleFloors';

test.each(ZONES.slice(0, 5).map((zone, n) => ({ n, id: zone.id, zone })))(
  'Zone 1 stays simple, then one new role per Zone, and the pack limit: $id',
  ({ n, zone }) => {
    const floors = floorsOf(zone);
    expect([...rolesOn(floors)].sort()).toEqual(SUPPORT_ROLES.slice(0, n).sort());
    expectPackLimit(floors);
    if (n === 0) return;
    // Wherever there is a support enemy, one of them is the new role of this Zone.
    const having = floors.filter((spawns) => spawns.some((s) => s.support));
    expect(having.length).toBeGreaterThan(SEEDS / 2);
    expect(having.every((spawns) => spawns.some((s) => s.support === SUPPORT_ROLES[n - 1]))).toBe(true);
  },
  120_000,
);

/** Support enemies in Zones 6 to 15, on 100 seeds each. Spec: openspec/changes/enemy-support-roles. */
import { expect, test } from 'vitest';
import { expectPackLimit, floorsOf, rolesOn, ZONES } from './supportRoleFloors';

test.each(ZONES.slice(5).map((zone) => ({ id: zone.id, zone })))(
  'all four roles and the pack limit: $id',
  ({ zone }) => {
    const floors = floorsOf(zone);
    expect(rolesOn(floors).size).toBe(4);
    expectPackLimit(floors);
  },
  120_000,
);

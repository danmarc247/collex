import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import type { SupportAction, SupportRole } from '../../../src/shared/supportRoles';

const HEARD: Record<SupportRole, readonly SupportAction[]> = {
  carrier: ['block', 'drop', 'raise'],
  turret: ['aim', 'fire'],
  repairer: ['mend', 'cut'],
  caller: ['call', 'arrive', 'cut'],
};

test('every action of a support enemy has a sound of its own', () => {
  const names = Object.entries(HEARD).flatMap(([role, actions]) =>
    actions.map((action) =>
      resolveSound({ type: 'support', role: role as SupportRole, action, entity: 1, x: 0, z: 0 }),
    ),
  );
  expect(names).toHaveLength(10);
  expect(new Set(names).size).toBe(10);
  for (const name of names) expect(SOUNDS[name ?? ''], name).toBeDefined();
});

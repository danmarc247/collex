import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import type { SimEvent } from '../../../src/shared/protocol';

type Action = Extract<SimEvent, { type: 'inspector' }>['action'];
const ACTIONS: Record<Action, true> = { warn: true, beaten: true, met: true };

test('the warning of a rogue inspector and both endings each have a sound of their own', () => {
  const names = (Object.keys(ACTIONS) as Action[]).map((action) =>
    resolveSound({ type: 'inspector', action, x: 0, z: 0 }),
  );
  for (const name of names) expect(SOUNDS[name ?? '']).toBeDefined();
  expect(new Set(names).size).toBe(names.length);
});

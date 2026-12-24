import { afterEach, expect, test } from 'vitest';
import { createSim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { getPassiveSkillsState, isNearCover } from '../../../src/sim/systems/survivalPassives';
import { noActions } from '../../../src/sim/world/actions';
import { walkable } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';
import { Position, PrevPosition } from '../../../src/sim/world/traits';

let sim: Sim | undefined;
afterEach(() => sim?.world.destroy());

/** A walkable spot whose only cover is one solid prop. */
function spotBesideProp(s: Sim): { index: number; x: number; z: number } {
  for (const [index, prop] of s.level.props.entries()) {
    if (!prop.solid) continue;
    const bare = { ...s.level, props: s.level.props.filter((_, i) => i !== index) };
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = prop.x + Math.sin(a) * 1.1;
      const z = prop.z + Math.cos(a) * 1.1;
      if (walkable(s.nav, x, z) && isNearCover(s.level, x, z) && !isNearCover(bare, x, z))
        return { index, x, z };
    }
  }
  throw new Error('no prop stands free');
}

function shieldAfterSteps(broken: boolean): number {
  sim?.world.destroy();
  sim = createSim({ seed: 7, scene: 'tenement' });
  const s = sim as SimInternal;
  const spot = spotBesideProp(sim);
  if (broken) s.brokenProps.add(spot.index);
  const passives = getPassiveSkillsState(sim);
  passives.unlocked.reinforced_bulkhead = true;
  passives.overShield = 0;
  s.player?.set(Position, { x: spot.x, z: spot.z });
  s.player?.set(PrevPosition, { x: spot.x, z: spot.z });
  // Fewer steps than standing still needs, so only cover can build the shield.
  for (let i = 0; i < 5; i++) step(sim, noActions());
  return passives.overShield;
}

test('Reinforced Bulkhead: a solid prop gives cover until it is destroyed', () => {
  expect(shieldAfterSteps(false)).toBeGreaterThan(0);
  expect(shieldAfterSteps(true)).toBe(0);
});

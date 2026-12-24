import { strict as assert } from 'node:assert';
import { setImmediate } from 'node:timers/promises';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { separationFor } from '../../../src/sim/systems/enemies/separation';
import { markedAttacksFor } from '../../../src/sim/systems/markedAttacks';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { tacticsBegin } from '../../../src/sim/systems/tactics';
import { noActions } from '../../../src/sim/world/actions';
import { registerSimPhase } from '../../../src/sim/world/phases';

function cycle(seed: number, handles: { dispose(): void }[]) {
  const sim = createSim({ seed, scene: 'tenement' }) as SimInternal;
  try {
    handles.push(
      registerSimPhase(sim, {
        id: 'retain-control',
        after: 'world',
        order: 0,
        run: () => {
          assert(sim.world);
        },
      }),
    );
    step(sim, noActions());
    return {
      world: new WeakRef(sim.world),
      tactics: new WeakRef(tacticsBegin(sim, [], 0)),
      attacks: new WeakRef(markedAttacksFor(sim.world)),
      separation: new WeakRef(separationFor(sim.world, 1)),
      skills: new WeakRef(getSkillLoadout(sim)),
    };
  } finally {
    destroySim(sim);
  }
}

export async function checkWorldCollection() {
  const gc = globalThis.gc;
  assert(gc, 'GC must be exposed in the isolated probe');
  const live = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
  try {
    const control = new WeakRef(tacticsBegin(live, [], 0));
    const handles: { dispose(): void }[] = [];
    const refs = Array.from({ length: 20 }, (_, i) => cycle(i + 1, handles));
    for (let attempt = 0; attempt < 5; attempt++) {
      // WeakRef targets stay alive through the turn that created or dereferenced them.
      await setImmediate();
      gc();
      const retained = refs.flatMap((row, i) =>
        Object.entries(row)
          .filter(([, ref]) => ref.deref())
          .map(([name]) => `${i}:${name}`),
      );
      if (retained.length === 0) break;
      if (attempt === 4) assert.deepEqual(retained, [], 'destroyed worlds or sidecars are retained');
    }
    for (const handle of handles) handle.dispose();
    assert.equal(control.deref(), tacticsBegin(live, [], 0));
  } finally {
    destroySim(live);
  }
}

/** Who waits where in a run. Its own stream of the run's seed, so no layout and no drop moves. */
import { createRng, deriveSeed } from '../../core';
import { INSPECTOR, INSPECTOR_NAMES } from './inspectors.data';
import type { InspectorRoll, InspectorTechnique } from './types';

export function rollInspector(
  runSeed: number,
  totalFloors: number,
  techniques: readonly InspectorTechnique[],
): InspectorRoll | null {
  const rng = createRng(deriveSeed(runSeed, 'rogue-inspector'));
  if (!rng.chance(INSPECTOR.chance)) return null;
  const technique = rng.pick(techniques);
  return {
    floor: rng.int(1, totalFloors),
    technique,
    name: rng.pick(INSPECTOR_NAMES[technique]),
    place: rng.next(),
  };
}

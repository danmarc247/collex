/** The floor marks of a rogue inspector: a double ring round the feet, and lanes that warn before a barrage. */
import { afterEach, expect, test } from 'vitest';
import { DECAL, type DecalBatch, type DecalSpec } from '../../../src/game/view/fx/decals';
import { inspectorMarks } from '../../../src/game/view/fx/sectors/inspector';
import { Marks } from '../../../src/game/view/fx/sectors/marks';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { readInspector } from '../../../src/sim/systems/rogueInspectors';
import { closeAll, duel, replay, run, wake } from '../sim/rogueInspectors/kit';

afterEach(closeAll);

type Mark = Omit<DecalSpec, 'color'> & { readonly hex: number };
function draw(sim: SimInternal, calm: boolean, time = 0, white = false): Mark[] {
  const seen: Mark[] = [];
  const push = (d: DecalSpec) => seen.push({ ...d, hex: d.color.getHex() });
  const marks = new Marks({ push } as unknown as DecalBatch);
  inspectorMarks({ sim, tick: 0, time, alpha: 1, calm, marks, player: null }, white);
  return seen;
}
const lanes = (seen: Mark[]) => seen.filter((d) => d.shape === DECAL.line);

test('two rings round the feet once announced, dark on a white floor, and nothing before', () => {
  const sim = replay(5, 'white_void', { technique: 'volley', floor: 1 });
  expect(draw(sim, false)).toEqual([]);
  wake(duel(sim, 8));
  run(sim, 2);
  const [inner, outer, ...rest] = draw(sim, false);
  expect(rest).toEqual([]);
  expect(outer?.sx).toBeGreaterThan(inner?.sx ?? 99);
  // Rings of a figure, not the filled and striped marks of an attack.
  expect([inner?.stripes, outer?.stripes]).toEqual([0, 0]);
  expect(draw(sim, false, 0, true)[0]?.hex).not.toBe(inner?.hex);
});

test('a barrage shows every lane before it fires, with reduced motion too', () => {
  const sim = replay(5, 'splintered_web', { technique: 'barrage', floor: 1 });
  sim.god = true;
  wake(duel(sim, 6));
  let warned = 0;
  run(sim, 600, (events) => {
    const { barrage } = readInspector(sim) ?? { barrage: null };
    if (barrage) {
      warned++;
      const shown = lanes(draw(sim, false));
      expect(shown.length).toBeGreaterThan(4);
      expect(lanes(draw(sim, true, 0.3))).toHaveLength(shown.length);
    } else if (!events.some((ev) => ev.type === 'enemy_ability')) {
      expect(lanes(draw(sim, false))).toHaveLength(0);
    }
  });
  expect(warned).toBeGreaterThanOrEqual(39);
});

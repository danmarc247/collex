/** Spec combat-fairness: the markers of death explosions and burn auras in the view. */
import { afterEach, expect, test } from 'vitest';
import { AURA_NEAR, AuraMarks, auraVisibility } from '../../../src/game/view/fx/auraMarks';
import type { DecalBatch, DecalSpec } from '../../../src/game/view/fx/decals';
import { Telegraphs } from '../../../src/game/view/fx/telegraphs';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { ACT2_ENEMY_ROSTER } from '../../../src/sim/enemies/act2FoundryRoster';
import { type EnemyLiveState, setEnemyLiveState, spawnEnemy } from '../../../src/sim/systems/combat';
import { DEATH_BLAST_WARN_STEPS, UNOWNED_MARK } from '../../../src/sim/systems/deathBlasts';
import { SMELTER_AURA_RADIUS } from '../../../src/sim/systems/enemyAuras';
import { Position } from '../../../src/sim/world/traits';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

function recorder(): { batch: DecalBatch; marks: DecalSpec[] } {
  const marks: DecalSpec[] = [];
  return { batch: { push: (d: DecalSpec) => marks.push({ ...d }) } as unknown as DecalBatch, marks };
}

test('the marker of a death explosion has no attacker that could cancel it', () => {
  const t = new Telegraphs();
  const base = { type: 'telegraph', kind: 'standin', x: 1, z: 2, angle: 0, arc: Math.PI * 2 } as const;
  t.add({ ...base, entity: UNOWNED_MARK, range: 4.2, steps: DEATH_BLAST_WARN_STEPS }, 0);
  t.add({ ...base, entity: 7, range: 1, steps: 30 }, 0);
  const asked: number[] = [];
  t.forEachLive((e) => asked.push(e), 0.1);
  expect(asked).toEqual([7]);
  const { batch, marks } = recorder();
  t.update(0.4, batch, () => {});
  expect(marks[0]).toMatchObject({ x: 1, z: 2, sx: 4.2, sz: 4.2 });
});

test('a burn aura near the player is drawn at the radius that burns', () => {
  const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
  sims.push(sim);
  const e = spawnEnemy(sim, 'heretic', 5, 6, { pack: 1, elite: false, level: 8, awake: true });
  setEnemyLiveState(sim.world, e, {
    archetypeId: ACT2_ENEMY_ROSTER.foundry_smelter.id,
    act2Affixes: [],
    affixes: [],
  } as unknown as EnemyLiveState);
  const standAt = (x: number) => sim.player?.set(Position, { x, z: 6 });
  standAt(5 + SMELTER_AURA_RADIUS + AURA_NEAR);
  const { batch, marks } = recorder();
  new AuraMarks().update(sim, 1, batch);
  expect(marks).toHaveLength(1);
  expect(marks[0]).toMatchObject({ x: 5, z: 6, sx: SMELTER_AURA_RADIUS, sz: SMELTER_AURA_RADIUS });
  const near = marks[0]?.alpha;
  standAt(5);
  new AuraMarks().update(sim, 1, batch);
  expect(marks[1]?.alpha).toBe(near);

  standAt(5 + SMELTER_AURA_RADIUS + AURA_NEAR + 1);
  new AuraMarks().update(sim, 1, batch);
  expect(marks).toHaveLength(2);
  expect(auraVisibility(AURA_NEAR + 0.5)).toBeCloseTo(0.5);
});

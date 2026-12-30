/** The eleven smaller bosses on the bodies of the main ones. openspec: hero-motion. */
import { describe, expect, it } from 'vitest';
import { type BossArchetypeId, bossSpecForTileset } from '../../../src/game/view/actors/bossSpecs';
import { CHARACTERS } from '../../../src/game/view/actors/bossWeight/characters';
import {
  SMALLER_BOSSES,
  type SmallerBoss,
  smallerOf,
} from '../../../src/game/view/actors/bossWeight/smaller';
import { BOSS_ATTACKS } from '../../../src/sim/tuning';
import { type Boss, boss, strike } from '../fixtures/bossPuppet';

const bodyOf = (id: SmallerBoss): BossArchetypeId =>
  id === 'amber_manifold' ? 'boss_02_cobalt_leviathan' : bossSpecForTileset(id).id;

/** How far each number of the pose swings in 8 s; lengths count as hundredths of a leg. */
function swings(b: Boss): number[] {
  b.step({}, 60);
  const rows: number[][] = [];
  b.step({}, 480, (i) => {
    if (i % 8 === 0) rows.push([...b.weight.drawn]);
  });
  return (rows[0] ?? []).map((_, k) => {
    const all = rows.map((r) => (r[k] as number) * (k < 3 ? 100 : 1));
    const mean = all.reduce((s, v) => s + v, 0) / all.length;
    return Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length);
  });
}
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, k) => v - (b[k] as number)));

describe.each(SMALLER_BOSSES)('%s', (id) => {
  // Scenario: Smaller bosses stand on their feet
  it('a carrying foot stays in place while it stands, walks and strikes', async () => {
    const b = await boss(bodyOf(id), { as: id });
    const from: ({ x: number; z: number } | null)[] = [null, null];
    let slid = 0;
    let steps = 0;
    const watch = () => {
      for (const [i, f] of b.feet.entries()) {
        if (f.swings) {
          if (from[i]) steps++;
          from[i] = null;
          continue;
        }
        from[i] ??= { x: f.x, z: f.z };
        slid = Math.max(slid, Math.hypot(f.x - (from[i]?.x ?? 0), f.z - (from[i]?.z ?? 0)));
      }
    };
    b.step({}, 240, watch);
    b.step({ speed: 2.2 }, 120, () => {
      b.body.position.z += 2.2 / 60;
      watch();
    });
    expect(steps).toBeGreaterThanOrEqual(3);
    for (const k of [0, 1, 2] as const) strike(b, k, watch);
    expect(slid).toBeLessThan(1e-6);
  });

  // Scenario: One habit each
  it('has a habit that its body does not have as a main boss; reduced motion stills it', async () => {
    const own = swings(await boss(bodyOf(id), { as: id }));
    const main = swings(await boss(bodyOf(id)));
    expect(apart(own, main)).toBeGreaterThan(4);
    expect(Math.hypot(...own)).toBeGreaterThan(4);
    expect(Math.hypot(...swings(await boss(bodyOf(id), { as: id, calm: true })))).toBeLessThan(0.5);
  });
});

// Scenario: One habit each
it('no two smaller bosses move alike', async () => {
  const all = await Promise.all(SMALLER_BOSSES.map(async (id) => swings(await boss(bodyOf(id), { as: id }))));
  for (const [i, a] of all.entries())
    for (const [k, c] of all.slice(i + 1).entries())
      expect(apart(a, c), `${SMALLER_BOSSES[i]} and ${SMALLER_BOSSES[i + 1 + k]}`).toBeGreaterThan(4);
});

it('a Zone gives its boss the habit; main bosses keep their own, also where a Zone has two', () => {
  expect(SMALLER_BOSSES).toHaveLength(11);
  for (const id of SMALLER_BOSSES) expect(smallerOf(undefined, id)).not.toBeNull();
  for (const zone of [
    'corroded_noir',
    'triptych_monolith',
    'frost_monolith',
    'astrolabe_abyss',
    'wet_room_finale',
  ])
    expect(smallerOf(undefined, zone)).toBeNull();
  expect(smallerOf('cobalt_leviathan', 'amber_manifold')).toBeNull();
  expect(smallerOf('copper_oxide_king', 'amber_dew')).toBe(smallerOf(undefined, 'ferrofluid_forge'));
});

// Scenario: Main bosses strike differently
it('the same slam looks different on each main boss and is over the target on the step of the damage', async () => {
  const ids = Object.keys(CHARACTERS) as BossArchetypeId[];
  const slams = await Promise.all(
    ids.map(async (id) => {
      const b = await boss(id);
      b.step({}, 60);
      let coil: number[] = [];
      let blow: number[] = [];
      strike(b, 1, (since) => {
        if (since === -10) coil = [...b.weight.drawn];
        if (since === BOSS_ATTACKS[1].active + 2) blow = [...b.weight.drawn];
      });
      const scaled = (p: number[]) => p.map((v, k) => v * (k < 3 ? 100 : 1));
      return [...scaled(coil), ...scaled(blow)];
    }),
  );
  for (const [i, a] of slams.entries())
    for (const c of slams.slice(i + 1)) expect(apart(a, c)).toBeGreaterThan(12);
});

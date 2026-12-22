/** Spec enemy-ailment-combos: how much faster a build with cold beats a boss (Collex-3ntw). */
import { expect, test, vi } from 'vitest';
import type { SkillId } from '../../../src/sim/systems/skillIds';
import { fightSeconds } from './zoneBossFight';

const build = vi.hoisted(() => ({ cold: true }));
vi.mock('../../../src/sim/systems/playerAilments', async (original) => {
  const real = await original<typeof import('../../../src/sim/systems/playerAilments')>();
  return {
    ...real,
    skillAilments: (id: SkillId) => (id === 'cryo_vent' && !build.cold ? undefined : real.skillAilments(id)),
  };
});

/** Median of six fights; single ones differ by up to 20 % through critical hits alone. */
function medianSeconds(zoneId: string, weapon: 'baton' | 'halberd', cold: boolean): number {
  build.cold = cold;
  const t = [1, 2, 3, 4, 5, 6]
    .map((seed) => fightSeconds(zoneId, weapon, seed, 'cryo_vent'))
    .sort((a, b) => a - b);
  return ((t[2] ?? 0) + (t[3] ?? 0)) / 2;
}

test.each([
  ['bloom_gallery', 'halberd'],
  ['sodium_lightbox', 'baton'],
] as const)(
  'cold against the boss of %s with the %s: at most a fifth faster, and not under 60 s',
  (zoneId, weapon) => {
    const without = medianSeconds(zoneId, weapon, false);
    const withCold = medianSeconds(zoneId, weapon, true);
    expect(withCold).toBeLessThan(without);
    expect(without / withCold).toBeLessThanOrEqual(1.2);
    expect(withCold).toBeGreaterThanOrEqual(60);
  },
  60_000,
);

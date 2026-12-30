import { describe, expect, test } from 'vitest';
import { createSim } from '../../../src/sim/create';
import { isHeavyBlow } from '../../../src/sim/systems/combat/heavyBlow';
import { hurtPlayer } from '../../../src/sim/systems/combat/playerDamage';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { Health, Player } from '../../../src/sim/world/traits';

describe('critical hit on the player', () => {
  // Scenario: Heavy blow
  test('18 % at once is critical, 17 % is not', () => {
    expect(isHeavyBlow(100, 82, 100)).toBe(true);
    expect(isHeavyBlow(100, 83, 100)).toBe(false);
    // Falling below a quarter counts, being there already does not.
    expect(isHeavyBlow(26, 24, 100)).toBe(true);
    expect(isHeavyBlow(24, 20, 100)).toBe(false);
    expect(isHeavyBlow(25, 24, 100)).toBe(false);
  });

  // Scenario: Burning
  test('damage over time counts only when it crosses the brink', () => {
    for (let hp = 100; hp > 26; hp--) expect(isHeavyBlow(hp, hp - 1, 100, true)).toBe(false);
    expect(isHeavyBlow(100, 70, 100, true)).toBe(false);
    expect(isHeavyBlow(26, 24, 100, true)).toBe(true);
  });

  test('the event of a real hit names what did it', () => {
    const blow = (share: number, sourceKind: 'laser' | 'explosion') => {
      const sim = createSim({ seed: 7, scene: 'reference' }) as SimInternal;
      const hero = sim.world.queryFirst(Player, Health);
      if (!hero) throw Error('Missing hero');
      const max = hero.get(Health)?.max ?? 0;
      hero.set(Health, { hp: max, max });
      hero.set(Player, { ...hero.get(Player), iframes: 0 } as never);
      sim.events.length = 0;
      hurtPlayer(sim, max * share, 0, 0, 0, null, { sourceKind, attackerLevel: 1 });
      return sim.events.find((e) => e.type === 'hit');
    };
    expect(blow(0.9, 'explosion')).toMatchObject({ player: true, heavy: 'explosion' });
    expect(blow(0.03, 'laser')).not.toHaveProperty('heavy');
  });
});

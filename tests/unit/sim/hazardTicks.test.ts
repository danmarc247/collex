import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { type Act2FoundryHazardState, transitionAct2Zone } from '../../../src/sim/systems/act2FoundryHazards';
import { deploySector2Zone, loadLevel } from '../../../src/sim/systems/flow';
import { hazardDamageStep } from '../../../src/sim/systems/hazardTicks';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Player } from '../../../src/sim/world/traits';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

/** An empty foundry floor, player with plenty of health and no armour. */
function foundry(): SimInternal {
  const s = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
  sim = s;
  const result = deploySector2Zone(s, 'sodium_lightbox');
  if (!result.ok) throw new Error(result.reason);
  for (const e of [...s.world.query(Enemy)]) e.destroy();
  s.player?.set(Health, { hp: 100_000, max: 100_000 });
  return s;
}

const hits = (s: SimInternal) => s.events.filter((ev) => ev.type === 'hit' && ev.player);

describe('hazard damage', () => {
  test('ten seconds of overheating cost the configured rate, in at most two hits per second', () => {
    const s = foundry();
    const hazards = s.act2Hazards as Act2FoundryHazardState;
    transitionAct2Zone(hazards, 'sodium_lightbox', 13, { pools: [], vents: [], landmarks: [] });
    let owed = 0;
    let taken = 0;
    const at: number[] = [];
    for (let i = 0; i < 600; i++) {
      // Keeps the meter at its end, so every step overheats.
      hazards.thermalMeter = 100;
      hazards.overheated = true;
      step(s, noActions());
      owed += hazards.lastDamageTaken;
      for (const ev of hits(s)) {
        at.push(i);
        if (ev.type === 'hit') taken += ev.amount;
      }
    }
    expect(owed).toBeCloseTo(600 * 0.45, 3);
    expect(Math.abs(taken / owed - 1)).toBeLessThan(0.05);
    expect(at.length).toBeGreaterThan(10);
    expect(at.length).toBeLessThanOrEqual(20);
    for (let i = 1; i < at.length; i++) expect((at[i] ?? 0) - (at[i - 1] ?? 0)).toBeGreaterThanOrEqual(30);
  });

  test('steps the player dodges through cost nothing and delay the hit', () => {
    const s = foundry();
    const setIframes = (iframes: number) => {
      const P = s.player?.get(Player);
      if (P) s.player?.set(Player, { ...P, iframes });
    };
    s.events.length = 0;
    for (let i = 0; i < 20; i++) hazardDamageStep(s, 1, 0, 0);
    setIframes(5);
    for (let i = 0; i < 15; i++) hazardDamageStep(s, 1, 0, 0);
    expect(hits(s)).toHaveLength(0);
    setIframes(0);
    hazardDamageStep(s, 1, 0, 0);
    expect(hits(s)).toMatchObject([{ amount: 21 }]);
  });

  test('damage still owed is gone after leaving the level', () => {
    const s = foundry();
    for (let i = 0; i < 29; i++) hazardDamageStep(s, 1, 0, 0);
    loadLevel(s, 'foundry', 0);
    s.events.length = 0;
    for (let i = 0; i < 10; i++) hazardDamageStep(s, 0, 0, 0);
    expect(hits(s)).toHaveLength(0);
  });
});

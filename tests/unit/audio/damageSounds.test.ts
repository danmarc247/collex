/** Spec tactical-combat: each damage type has a hit sound of its own, also in a crowd. */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { pitchFor } from '../../../src/engine/audio/sounds/routing';
import type { SimEvent } from '../../../src/shared/protocol';
import type { SimInternal } from '../../../src/sim/create';
import { applyEnemyAilmentBuildup } from '../../../src/sim/systems/ailmentCombos';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { Health } from '../../../src/sim/world/traits';
import { actions, equipWeapon, invulnerable, ofType, placePlayer, refSim, run, spawn } from '../sim/helpers';

const TYPES = ['burn', 'poison', 'shock', 'cryo'] as const;
type Hit = Extract<SimEvent, { type: 'hit' }>;

function target(sim: SimInternal, x = 5, z = 5): Entity {
  const e = spawn(sim, 'standin', x, z, { awake: true });
  e.set(Health, { hp: 1e6, max: 1e6 });
  return e;
}
const hitsIn = (sim: SimInternal, steps: number, attack = false): Hit[] =>
  ofType(run(sim, actions({ attack, aimX: 5, aimZ: 9 }), steps), 'hit')
    .map(({ ev }) => ev)
    .filter((ev) => !ev.player);

function strikeWith(
  sim: SimInternal,
  e: Entity,
  ailments: Partial<Record<(typeof TYPES)[number], number>>,
): Hit {
  sim.events.length = 0;
  damageEnemy(sim, e, 10, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0, ailments });
  const hit = sim.events.find((ev) => ev.type === 'hit');
  if (hit?.type !== 'hit') throw new Error('no hit');
  return hit;
}

// Scenario: Damage type by ear
test('a plain hit and the four elements sound five different ways', () => {
  const sim = refSim();
  const e = target(sim);
  const names = [{}, ...TYPES.map((id) => ({ [id]: 5 }))].map((a) => resolveSound(strikeWith(sim, e, a)));
  expect(names).toEqual(['hit', 'hit_burn', 'hit_poison', 'hit_shock', 'hit_cryo']);
});

test('a hit with two elements sounds like the stronger one', () => {
  const sim = refSim();
  expect(strikeWith(sim, target(sim), { burn: 5, cryo: 30 }).element).toBe('cryo');
});

test.each(['burn', 'poison'] as const)('the damage over time of %s keeps its sound', (id) => {
  const sim = refSim();
  invulnerable(sim, 400);
  placePlayer(sim, 20, 20);
  const e = target(sim);
  applyEnemyAilmentBuildup(sim, e, id, 200);
  const heard = hitsIn(sim, 200).map((ev) => resolveSound(ev));
  expect(heard.length).toBeGreaterThan(2);
  expect(new Set(heard)).toEqual(new Set([`hit_${id}`]));
});

test('through the real attack a baton cracks and a halberd thuds', () => {
  const heard = (weapon: 'baton' | 'halberd') => {
    const sim = refSim();
    invulnerable(sim, 400);
    placePlayer(sim, 5, 5);
    equipWeapon(sim, weapon);
    target(sim, 5, 6);
    return new Set(hitsIn(sim, 60, true).map((ev) => resolveSound(ev)));
  };
  expect([...heard('baton')]).toEqual(['hit_shock']);
  expect([...heard('halberd')].filter((name) => name !== 'hit_crit')).toEqual(['hit']);
});

test('a critical hit keeps its element and is pitched up', () => {
  const base: Hit = {
    type: 'hit',
    target: 1,
    x: 0,
    z: 0,
    amount: 1,
    crit: true,
    player: false,
    killed: false,
  };
  expect(resolveSound({ ...base, element: 'burn' })).toBe('hit_burn');
  expect(pitchFor({ ...base, element: 'burn' })).toBeGreaterThan(1.1);
  expect(pitchFor({ ...base, crit: false, element: 'burn' })).toBe(1);
  expect(resolveSound(base)).toBe('hit_crit');
  expect(pitchFor(base)).toBe(1);
});

test('a hit on the hero never takes the sound of an element', () => {
  const hit: Hit = {
    type: 'hit',
    target: 1,
    x: 0,
    z: 0,
    amount: 1,
    crit: false,
    player: true,
    killed: false,
  };
  expect(resolveSound({ ...hit, element: 'burn' })).toBe('hit_player');
});

test('the sounds are short and a crowd plays at most two of a kind per frame', () => {
  for (const id of TYPES) {
    const def = SOUNDS[`hit_${id}`];
    if (!def) throw new Error(`no sound for ${id}`);
    expect(def.maxPerFrame).toBeLessThanOrEqual(2);
    expect(def.minGapTicks).toBeGreaterThan(0);
    for (const layer of def.layers) {
      const length =
        'noise' in layer
          ? layer.noise.dur
          : (layer.zzfx.attack ?? 0) + (layer.zzfx.sustain ?? 0) + (layer.zzfx.release ?? 0);
      expect((layer.at ?? 0) + length).toBeLessThan(0.35);
    }
  }
});

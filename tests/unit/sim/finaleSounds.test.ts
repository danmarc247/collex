/** The Pale Sovereign is heard: each phase and each special attack of the last fight has its sound. */
import { expect, test } from 'vitest';
import { type AudioRoutingEvent, resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { levels, renderSound } from '../../../src/engine/audio/synth';
import { SILENCE_BEATS } from '../../../src/shared/worldVocab';
import type { SimInternal } from '../../../src/sim/create';
import { FINALE_CHAIR } from '../../../src/sim/level/wetRoomFinale';
import { damageEnemy, killEnemy } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import { Health, Run } from '../../../src/sim/world/traits';
import { actions, makeSim, must, placePlayer, player, run, runState } from './helpers';

type Heard = { tick: number; sound: string }[];

function fight(): SimInternal {
  const sim = makeSim({ scene: 'reference' });
  sim.god = true;
  runState(sim);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
  run(sim, actions({ attack: true }), 1);
  return sim;
}
/** The boss sounds of `steps` steps with the player out of reach and `each` before every step. */
function listen(sim: SimInternal, steps: number, each: () => void = () => {}): Heard {
  const heard: Heard = [];
  for (let tick = 0; tick < steps; tick++) {
    each();
    placePlayer(sim, FINALE_CHAIR.x, FINALE_CHAIR.z + 15);
    const h = must(player(sim).get(Health));
    player(sim).set(Health, { hp: h.max, max: h.max });
    for (const { ev } of run(sim, actions(), 1)) {
      const sound = resolveSound(ev as AudioRoutingEvent);
      // A blow that lands on the player is an `attack` event of its own, as with every enemy.
      if (ev.type !== 'attack' && sound?.includes('sovereign_')) heard.push({ tick, sound });
    }
  }
  return heard;
}
function sovereignAt(share: number, steps: number): Heard {
  const sim = fight();
  const boss = must(must(finaleRuntime(sim)).boss);
  const { max } = must(boss.get(Health));
  return listen(sim, steps, () => boss.set(Health, { hp: max * share, max }));
}
const count = (heard: { sound: string }[], sound: string) => heard.filter((h) => h.sound === sound).length;

test.each([0.74, 0.39])('the phase at %s of its health sounds once', (share) => {
  const heard = sovereignAt(share, 60);
  expect(count(heard, 'sovereign_phase')).toBe(1);
  expect(count(heard, 'sovereign_collapse')).toBe(0);
});

test('Pale Sovereign initiates singularity collapse', () => {
  const sim = fight();
  const hit = { crit: false, dirX: 0, dirZ: 1, knockback: 0, stagger: 0, leech: false };
  damageEnemy(sim, must(must(finaleRuntime(sim)).boss), 1e6, hit);
  const heard = listen(sim, 200).map(({ sound }) => sound);
  expect(heard).toEqual(['sovereign_collapse']);
});

test('it dies with its own sound, not with that of the Ochre Sovereign', () => {
  const sim = fight();
  const boss = must(must(finaleRuntime(sim)).boss);
  sim.events.length = 0;
  killEnemy(sim, boss, false);
  const heard = sim.events.map((ev) => resolveSound(ev as AudioRoutingEvent));
  expect(heard).toContain('sovereign_death');
  expect(heard).not.toContain('death_ochre_sovereign');
});

test('every ring, laser and fissure is announced before it strikes', () => {
  const heard = sovereignAt(0.39, 2400).filter(({ sound }) => sound !== 'sovereign_phase');
  // laser, ring, laser, ring, fissure: each a warning, then the strike.
  expect(heard.length).toBeGreaterThanOrEqual(10);
  for (const [i, { sound, tick }] of heard.slice(0, 10).entries()) {
    expect(sound).toBe(i % 2 === 0 ? 'sovereign_telegraph' : 'sovereign_attack');
    if (i % 2 === 1) expect(tick - (heard[i - 1]?.tick ?? 0)).toBeGreaterThanOrEqual(20);
  }
});

test('every Silence beat resolves to its dedicated sound and renders deterministically', () => {
  const expected = {
    chimes_stutter: 'silence_chimes',
    radio_ping: 'silence_radio_ping',
    emitter_off: 'silence_emitter_off',
    water_still: 'silence_water_still',
  } as const;

  for (const beat of SILENCE_BEATS) {
    const soundName = resolveSound({ type: 'finaleBeat', beat } as AudioRoutingEvent);
    expect(soundName).toBe(expected[beat]);
    const def = soundName ? SOUNDS[soundName] : undefined;
    expect(def, beat).toBeDefined();
    if (!def) continue;
    const samples = renderSound(def, 44100, 11);
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(levels(samples).peak).toBeLessThanOrEqual(1.0001);
  }
});

test('standing still in the finale emits all four Silence beat sounds in sequence', () => {
  const sim = makeSim({ scene: 'reference' });
  sim.god = true;
  const r = runState(sim);
  r.friction = 40;
  sim.world.set(Run, r);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
  const heard: { step: number; sound: string }[] = [];
  for (let step = 0; step < 960; step++) {
    for (const { ev } of run(sim, actions(), 1)) {
      if (ev.type !== 'finaleBeat') continue;
      const sound = resolveSound(ev as AudioRoutingEvent);
      if (sound) heard.push({ step, sound });
    }
  }
  expect(heard).toEqual([
    { step: 479, sound: 'silence_chimes' },
    { step: 719, sound: 'silence_radio_ping' },
    { step: 839, sound: 'silence_emitter_off' },
    { step: 959, sound: 'silence_water_still' },
  ]);
});

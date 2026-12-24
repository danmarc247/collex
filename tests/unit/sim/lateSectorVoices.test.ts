/**
 * The named enemies of Sectors III to V in the running game sound like themselves: every event of theirs
 * names the archetype and resolves to a sound of its own set, not to the one of the plain body.
 */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { type AudioRoutingEvent, resolveSound } from '../../../src/engine/audio/sounds';
import { destroySim } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer, killEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { must, refSim } from './helpers';

const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

const CAST = [
  ['bloom_gallery', 'heretic', 'refractive_sentinel', 'refractive_suppressor'],
  ['bloom_gallery', 'drone', 'prism_caster', 'prism_optic_projector'],
  ['bloom_gallery', 'runner', 'optic_stalker', 'optic_flanker'],
  ['bloom_gallery', 'enforcer', 'monolith_warden', 'monolith_melee_warden'],
  ['white_void', 'drone', 'drafting_drone', 'drafting'],
  ['white_void', 'enforcer', 'cryo_lock_warden', 'warden'],
  ['white_void', 'runner', 'vellum_phantom', 'vellum'],
  ['white_void', 'heretic', 'monochrome_auditor', 'auditor'],
  ['splintered_web', 'drone', 'synaptic_weaver', 'weaver'],
  ['splintered_web', 'enforcer', 'astrolabe_arbiter', 'arbiter'],
  ['splintered_web', 'runner', 'void_fracture_hound', 'hound'],
] as const;

/** The flat reference level as a zone of that sector, with one enemy of the kind beside the player. */
function scene(zone: string, kind: EnemyKind, awake: boolean): { sim: SimInternal; e: Entity } {
  const sim = refSim(7) as SimInternal;
  sims.push(sim);
  (sim.level as { tilesetId?: string }).tilesetId = zone;
  for (const old of [...sim.world.query(Enemy)]) old.destroy();
  const p = must(sim.player?.get(Position));
  const e = spawnEnemy(sim, kind, p.x + 5, p.z, {
    pack: 500,
    elite: false,
    level: 20,
    awake,
    angle: -Math.PI / 2,
  });
  return { sim, e };
}
function play(sim: SimInternal, e: Entity, steps: number, heard: AudioRoutingEvent[]): void {
  for (let i = 0; i < steps; i++) {
    sim.player?.set(Health, { hp: 90_000, max: 90_000 });
    if (e.has(Health)) e.set(Health, { hp: 90_000, max: 90_000 });
    step(sim, noActions());
    heard.push(...(sim.events as AudioRoutingEvent[]));
  }
}

describe('named enemies of the late sectors', () => {
  test.each(CAST)('%s: the %s is heard as a %s', (zone, kind, archetype, set) => {
    const { sim, e } = scene(zone, kind, false);
    const heard: AudioRoutingEvent[] = [];
    // Its zone gets to know it before it notices the player, as on a floor of the campaign.
    play(sim, e, 2, []);
    e.set(Enemy, { ...must(e.get(Enemy)), awake: false, state: 'idle', stateSteps: 0 });
    const from = sim.events.length;
    // One hit that wakes and hurts it, one attack of its own, then its death.
    damageEnemy(sim, e, 1, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0, crit: false });
    hurtPlayer(sim, 5, 0, 0, 0, e);
    heard.push(...(sim.events.slice(from) as AudioRoutingEvent[]));
    play(sim, e, 600, heard);
    sim.events.length = 0;
    killEnemy(sim, e, false);
    heard.push(...(sim.events as AudioRoutingEvent[]));

    for (const type of ['aggro', 'telegraph', 'attack', 'hurt', 'move', 'death'] as const) {
      const own = heard.filter((ev) => ev.type === type);
      expect(own.length, `${archetype} has a ${type} event`).toBeGreaterThan(0);
      for (const ev of own) {
        expect((ev as { archetype?: string }).archetype, type).toBe(archetype);
        expect(resolveSound(ev), type).toContain(set);
      }
    }
  });

  test('a stand-in has no name of its own and keeps the plain sounds', () => {
    const { sim, e } = scene('white_void', 'standin', false);
    play(sim, e, 2, []);
    sim.events.length = 0;
    killEnemy(sim, e, false);
    const death = sim.events.find((ev) => ev.type === 'death') as AudioRoutingEvent;
    expect(death).not.toHaveProperty('archetype');
    expect(resolveSound(death)).toBe('death_standin');
  });
});

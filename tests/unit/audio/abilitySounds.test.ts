/**
 * Every registered ability sound is heard in the running game: each named enemy fights in its own zone, and a
 * key of the sound table that no step ever sends fails here.
 */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { type AudioRoutingEvent, EVENT_SOUNDS, eventKeys } from '../../../src/engine/audio/sounds';
import { destroySim } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import {
  damageEnemy,
  type EnemyLiveState,
  getEnemyLiveState,
  setEnemyLiveState,
  spawnEnemy,
} from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import {
  Enemy,
  Facing,
  Health,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../../src/sim/world/traits';
import { makeSim, must, refSim, runState } from '../sim/helpers';

/** A bolt of the player that starts just before the enemy and flies at its front. */
function shoot(sim: SimInternal, e: Entity, damage = 5): void {
  const at = must(e.get(Position));
  const p = must(sim.player?.get(Position));
  const angle = Math.atan2(at.x - p.x, at.z - p.z);
  const pos = { x: at.x - Math.sin(angle) * 1.2, z: at.z - Math.cos(angle) * 1.2 };
  const bolt = sim.world.spawn(
    Projectile({ kind: 'zap', fromPlayer: true, damage, ttl: 60, radius: 0.2, crit: false }),
    Position(pos),
    PrevPosition(pos),
    Velocity({ x: Math.sin(angle) * 18, z: Math.cos(angle) * 18 }),
    Facing({ angle, prev: angle }),
  );
  sim.projExtra.set(bolt, {
    pierce: 0,
    hits: [],
    knockback: 0,
    stagger: 0,
    sx: 0,
    sz: 0,
    tx: 0,
    tz: 0,
    total: 60,
    source: 0,
  });
}

type Scene = readonly [
  zone: string,
  kind: EnemyKind,
  archetype: string,
  distance: number,
  provoke?: (sim: SimInternal, e: Entity) => void,
];
const wound = (_: SimInternal, e: Entity) => e.set(Health, { hp: 40_000, max: 100_000 });
const CAST: readonly Scene[] = [
  ['foundry', 'heretic', 'foundry_smelter', 6],
  ['foundry', 'runner', 'ferrofluid_hound', 3],
  ['foundry', 'drone', 'sodium_arc_drone', 6],
  ['foundry', 'enforcer', 'slag_brute', 2],
  ['bloom_gallery', 'heretic', 'refractive_sentinel', 6, shoot],
  ['bloom_gallery', 'drone', 'prism_caster', 6, shoot],
  ['bloom_gallery', 'runner', 'optic_stalker', 1.5],
  ['bloom_gallery', 'enforcer', 'monolith_warden', 7, wound],
  ['white_void', 'drone', 'drafting_drone', 7],
  ['white_void', 'enforcer', 'cryo_lock_warden', 3],
  ['white_void', 'runner', 'vellum_phantom', 3],
  ['white_void', 'heretic', 'monochrome_auditor', 4],
  ['splintered_web', 'drone', 'synaptic_weaver', 6],
  ['splintered_web', 'drone', 'synaptic_weaver', 12],
  ['splintered_web', 'enforcer', 'astrolabe_arbiter', 10, (sim, e) => shoot(sim, e, 60_000)],
  ['splintered_web', 'runner', 'void_fracture_hound', 5],
];

/** The ability events of one enemy that starts at that distance from a player who holds the spot. */
function fight([zone, kind, archetype, distance, provoke]: Scene): AudioRoutingEvent[] {
  const sim = refSim(7) as SimInternal;
  (sim.level as { tilesetId?: string }).tilesetId = zone;
  for (const old of [...sim.world.query(Enemy)]) old.destroy();
  const p = { ...must(sim.player?.get(Position)) };
  const e = spawnEnemy(sim, kind, p.x + distance, p.z, {
    pack: 500,
    elite: false,
    level: 20,
    awake: true,
    angle: -Math.PI / 2,
  });
  if (zone === 'foundry')
    setEnemyLiveState(sim.world, e, {
      spawnLevel: 20,
      frozenAtSpawn: true,
      role: 'trash',
      category: 'trash',
      affixes: [],
      strippedByAntiClump: false,
      affixHpMult: 1,
      affixDamageMult: 1,
      affixSpeedMult: 1,
      affixArmorBonus: 0,
      baseHpMult: 1,
      ...getEnemyLiveState(sim.world, e),
      archetypeId: archetype,
    } as EnemyLiveState);
  const heard: AudioRoutingEvent[] = [];
  for (let i = 0; i < 600; i++) {
    sim.player?.set(Health, { hp: 90_000, max: 90_000 });
    sim.player?.set(Position, p);
    e.set(Health, { hp: 100_000, max: 100_000 });
    if (i % 60 === 30) provoke?.(sim, e);
    step(sim, noActions());
    heard.push(...(sim.events as AudioRoutingEvent[]).filter((ev) => ev.type === 'enemy_ability'));
  }
  destroySim(sim);
  return heard;
}

function finale(): AudioRoutingEvent[] {
  const sim = makeSim({ scene: 'reference' }) as SimInternal;
  sim.god = true;
  runState(sim);
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
  step(sim, { ...noActions(), attack: true });
  damageEnemy(sim, must(must(finaleRuntime(sim)).boss), 1e6, {
    dirX: 1,
    dirZ: 0,
    knockback: 0,
    stagger: 0,
  });
  const heard: AudioRoutingEvent[] = [];
  for (let i = 0; i < 200; i++) {
    step(sim, noActions());
    heard.push(...(sim.events as AudioRoutingEvent[]).filter((ev) => ev.type === 'enemy_ability'));
  }
  destroySim(sim);
  return heard;
}

test('the running game sends an event for every registered ability sound', () => {
  const heard = [...CAST.flatMap(fight), ...finale()];
  const sent = new Set(heard.flatMap(eventKeys));
  const registered = Object.keys(EVENT_SOUNDS).filter((key) => key.startsWith('enemy_ability:'));
  expect(registered.length).toBeGreaterThan(20);
  expect(registered.filter((key) => !sent.has(key))).toEqual([]);
  // The other way round: no ability falls through to the sound of a plain attack.
  for (const ev of heard) expect(registered).toContain(eventKeys(ev)[0]);
});

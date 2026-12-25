import { describe, expect, test } from 'vitest';
import { deathHint } from '../../../src/game/game/deathHint';
import { createSim, type SimInternal } from '../../../src/sim/create';
import { type Act2FoundryHazardState, transitionAct2Zone } from '../../../src/sim/systems/act2FoundryHazards';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { type DamageCause, type DamageKind, hazardCause } from '../../../src/sim/systems/damageCause';
import { deploySector2Zone } from '../../../src/sim/systems/flow';
import { explosionStep } from '../../../src/sim/systems/props';
import { DODGE, PROPS } from '../../../src/sim/tuning';
import { Enemy, Health, Position, Projectile, Velocity } from '../../../src/sim/world/traits';
import {
  actions,
  hpOf,
  inv,
  invulnerable,
  must,
  placePlayer,
  player,
  refSim,
  run,
  spawn,
} from '../sim/helpers';

/* "Hints are true": each hint of the death screen against the rule of the simulation it names. */

const PROTECTS = 'The first 0.2 seconds of a dodge protect you.';
const hint = (kind: DamageKind, id = 'x') => deathHint({ kind, source: { id } });

function calm(): SimInternal {
  const sim = refSim(7);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  player(sim).set(Health, { hp: 1000, max: 1000 });
  invulnerable(sim, 0);
  placePlayer(sim, 12, 12);
  return sim;
}

/** Steps after the start of a dodge in which a hit of this kind does nothing. */
function protectedSteps(hit: (sim: SimInternal) => void): number {
  const sim = calm();
  run(sim, actions({ dodge: true, moveX: 1 }), 1);
  for (let n = 0; n < 60; n++) {
    const before = hpOf(player(sim));
    hit(sim);
    if (hpOf(player(sim)) < before) return n;
    run(sim, actions(), 1);
  }
  return 60;
}
const direct = (cause: DamageCause) => (sim: SimInternal) => {
  hurtPlayer(sim, 20, 12, 12, 0, null, { cause });
};

describe('Hints are true', () => {
  test('the protection of a dodge lasts 0.2 seconds, less than the dodge', () => {
    expect(DODGE.iframes / 60).toBeCloseTo(0.2, 5);
    expect(DODGE.iframes).toBeLessThan(DODGE.steps);
  });

  test('melee: the start of a dodge lets no blow through', () => {
    expect(hint('melee')).toContain(PROTECTS);
    const blow = (sim: SimInternal) => {
      const e = spawn(sim, 'enforcer', 13, 12);
      hurtPlayer(sim, 20, 13, 12, 0, e);
      e.destroy();
    };
    expect(protectedSteps(blow)).toBe(DODGE.iframes);
  });

  test('projectile: a shot flies straight past a player who stepped aside, and a dodge protects', () => {
    expect(hint('projectile')).toContain('Shots do not turn');
    expect(hint('projectile')).toContain(PROTECTS);
    const shoot = (aside: number) => {
      const sim = calm();
      const shot = sim.world.spawn(
        Projectile({ kind: 'zap', fromPlayer: false, damage: 20, ttl: 60, radius: 0.25, crit: false }),
        Position({ x: 9, z: 12 }),
        Velocity({ x: 9, z: 0 }),
      );
      const lines = new Set<number>();
      run(sim, actions(), 60, (i) => {
        if (i === 5) placePlayer(sim, 12, 12 + aside);
        if (sim.world.has(shot)) lines.add(must(shot.get(Position)).z);
      });
      return { lost: 1000 - hpOf(player(sim)), lines: [...lines] };
    };
    expect(shoot(0).lost).toBeGreaterThan(0);
    expect(shoot(1.5)).toEqual({ lost: 0, lines: [12] });
    expect(protectedSteps(direct({ kind: 'projectile', source: { id: 'x' } }))).toBe(DODGE.iframes);
  });

  test('explosion: nothing happens out of its reach, and a dodge protects', () => {
    expect(hint('explosion')).toContain('Get out of its reach');
    expect(hint('explosion')).toContain(PROTECTS);
    const blast = (distance: number) => (sim: SimInternal) => {
      const at = must(player(sim).get(Position));
      sim.pendingExplosions.push({ x: at.x + distance, z: at.z });
      explosionStep(sim);
    };
    const lost = (distance: number) => {
      const sim = calm();
      blast(distance)(sim);
      return 1000 - hpOf(player(sim));
    };
    expect(lost(PROPS.explosionRadius - 0.1)).toBeGreaterThan(0);
    expect(lost(PROPS.explosionRadius + 0.1)).toBe(0);
    expect(protectedSteps(blast(1))).toBe(DODGE.iframes);
  });

  test('hazard: a dodge protects from the ground too', () => {
    for (const id of ['slag', 'vent', 'arc', 'laser_prism']) {
      expect(hint('hazard', id)).toBe(`Get out of its area. ${PROTECTS}`);
      expect(protectedSteps(direct(hazardCause(id)))).toBe(DODGE.iframes);
    }
  });

  test('overheating: distance from pools and vents helps, a protective ring helps most', () => {
    expect(hint('hazard', 'overheating')).toMatch(/pools and vents.*protective ring/);
    const heatAfter = (place: 'ring' | 'clear' | 'pool') => {
      const sim = createSim({ seed: 7, scene: 'hub' }) as SimInternal;
      const gone = deploySector2Zone(sim, 'sodium_lightbox');
      if (!gone.ok) throw new Error(gone.reason);
      for (const e of [...sim.world.query(Enemy)]) e.destroy();
      player(sim).set(Health, { hp: 1e5, max: 1e5 });
      const hazards = sim.act2Hazards as Act2FoundryHazardState;
      const ring = must(hazards.landmarks[0]);
      const from = ring.x + ring.shieldRadius + 2;
      const pools = place === 'pool' ? [{ ...must(hazards.pools[0]), x: from, z: ring.z }] : [];
      transitionAct2Zone(hazards, 'sodium_lightbox', 13, { pools, vents: [], landmarks: [ring] });
      placePlayer(sim, place === 'ring' ? ring.x : from, ring.z);
      hazards.thermalMeter = 100;
      hazards.overheated = true;
      const { x, z } = must(player(sim).get(Position));
      run(sim, actions(), 300, () => placePlayer(sim, x, z));
      return { heat: hazards.thermalMeter, overheated: hazards.overheated };
    };
    const [ring, clear, pool] = [heatAfter('ring'), heatAfter('clear'), heatAfter('pool')];
    expect([ring.overheated, clear.overheated, pool.overheated]).toEqual([false, false, true]);
    expect(ring.heat).toBeLessThan(clear.heat);
  });

  test('burn: a dodge puts out part of the fire', () => {
    expect(hint('ailment', 'burn')).toContain('every dodge puts out part of the fire');
    const sim = calm();
    for (let i = 0; i < 3; i++) applyAilmentBuildup(sim, 'burn', 100);
    const stacks = getAilmentState(sim).burn.stacks;
    run(sim, actions({ dodge: true, moveX: 1 }), 1);
    expect(getAilmentState(sim).burn.stacks).toBe(stacks - 1);
  });

  test('poison: a stim cures it at once', () => {
    expect(hint('ailment', 'poison')).toContain('cures poison at once');
    const sim = calm();
    applyAilmentBuildup(sim, 'poison', 100);
    expect(getAilmentState(sim).poison.active).toBe(true);
    inv(sim).stims = 1;
    run(sim, actions({ commands: [{ type: 'useStim' }] }), 1);
    expect(getAilmentState(sim).poison.active).toBe(false);
  });

  test('any other ailment: it goes on hurting, also during a dodge', () => {
    expect(hint('ailment')).toBe('It keeps hurting after the hit, even during a dodge.');
    const sim = calm();
    applyAilmentBuildup(sim, 'poison', 100);
    getAilmentState(sim).poison.tickTimer = 3;
    run(sim, actions({ dodge: true, moveX: 1 }), 5);
    expect(hpOf(player(sim))).toBeLessThan(1000);
  });
});

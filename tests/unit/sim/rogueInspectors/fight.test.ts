import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { hurtPlayer, killEnemy } from '../../../../src/sim/systems/combat';
import { HIT_LIMITS } from '../../../../src/sim/systems/hitLimits';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { stimInjected } from '../../../../src/sim/systems/playerRecovery';
import {
  INSPECTOR,
  INSPECTOR_TECHNIQUES,
  type InspectorTechnique,
  readInspector,
} from '../../../../src/sim/systems/rogueInspectors';
import type { SimEvent } from '../../../../src/sim/world/events';
import { Enemy, Health, Player } from '../../../../src/sim/world/traits';
import { closeAll, duel, putHero, replay, rivalOf, run, spotNear, wake } from './kit';

afterEach(closeAll);

const ZONE = 'schematic_vellum';
const meet = (technique: InspectorTechnique, zoneId = ZONE) => replay(5, zoneId, { technique, floor: 1 });
const heal = (sim: SimInternal) => {
  const h = sim.player?.get(Health);
  if (h) sim.player?.set(Health, { hp: h.max, max: h.max });
};
const ofType = <T extends SimEvent['type']>(events: readonly SimEvent[], type: T) =>
  events.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

describe('the warning', () => {
  test('comes once, before contact, and says where the rival stands', () => {
    const sim = meet('volley');
    const rival = rivalOf(sim);
    run(sim, 30);
    expect(readInspector(sim)?.phase).toBe('ahead');
    duel(sim, 12);
    const warned: SimEvent[] = [];
    run(sim, 240, (events) => {
      warned.push(...ofType(events, 'inspector'));
    });
    expect(warned).toHaveLength(1);
    expect(warned[0]).toMatchObject({ action: 'warn' });
    const [first] = ofType(warned, 'inspector');
    const home = sim.level.spawns
      .filter((s) => s.elite)
      .map((s) => Math.hypot(s.x - (first?.x ?? 0), s.z - (first?.z ?? 0)));
    expect(Math.min(...home)).toBeLessThan(2);
    expect(sim.world.has(rival)).toBe(true);
  });

  test('a rival woken from afar is announced in the same step, long before its technique', () => {
    const sim = meet('volley');
    const rival = rivalOf(sim);
    wake(rival);
    let warnedAt = -1;
    run(sim, 2, (events, i) => {
      if (ofType(events, 'inspector').length > 0) warnedAt = i;
    });
    expect(warnedAt).toBe(0);
    expect(readInspector(sim)?.phase).toBe('fight');
  });
});

describe('the techniques', () => {
  const ARCHETYPE = { volley: 'drafting_drone', barrage: 'astrolabe_arbiter', leap: 'void_fracture_hound' };
  const METRES = { volley: 8, barrage: 7, leap: 4 };

  test.each(
    INSPECTOR_TECHNIQUES.flatMap((t) =>
      ['corroded_noir', 'amber_dew', 'polarized_prism', ZONE].map((z) => [t, z] as const),
    ),
  )('%s in %s: marked for 39 steps or more before anything flies or lands', (technique, zoneId) => {
    const sim = meet(technique, zoneId);
    const rival = duel(sim, METRES[technique]);
    wake(rival);
    const marks: { tick: number; steps: number }[] = [];
    const used: number[] = [];
    let first = -1;
    run(sim, 1400, (events, i) => {
      heal(sim);
      if (ofType(events, 'inspector').length > 0) first = i;
      for (const e of ofType(events, 'telegraph'))
        if (e.archetype === ARCHETYPE[technique] && e.entity === (rival as number))
          marks.push({ tick: i, steps: e.steps });
      for (const e of ofType(events, 'enemy_ability')) if (e.archetype === ARCHETYPE[technique]) used.push(i);
      // Stay in range: the leap needs some distance.
      if (technique === 'leap' && i % 60 === 0)
        putHero(sim, spotNear(sim, rival, METRES.leap, METRES.leap + 3));
    });
    expect(marks.length).toBeGreaterThan(1);
    expect(used.length).toBeGreaterThan(0);
    expect((marks[0]?.tick ?? 0) - first).toBeGreaterThanOrEqual(INSPECTOR.graceSteps - 1);
    for (const m of marks) expect(m.steps).toBeGreaterThanOrEqual(HIT_LIMITS.eliteWarnSteps);
    for (const tick of used) {
      const mark = marks.findLast((m) => m.tick < tick);
      expect(tick - (mark?.tick ?? tick)).toBe(mark?.steps);
    }
    for (let i = 1; i < marks.length; i++)
      expect((marks[i]?.tick ?? 0) - (marks[i - 1]?.tick ?? 0)).toBeGreaterThanOrEqual(
        INSPECTOR.restSteps - 1,
      );
  });

  test('a stagger breaks off an announced barrage', () => {
    const sim = meet('barrage');
    const rival = duel(sim, 7);
    wake(rival);
    for (let i = 0; i < 900 && !readInspector(sim)?.barrage; i++) {
      heal(sim);
      run(sim, 1);
    }
    expect(readInspector(sim)?.barrage).not.toBeNull();
    const E = rival.get(Enemy);
    if (E) rival.set(Enemy, { ...E, state: 'stagger', stateSteps: 0 });
    run(sim, 1);
    expect(readInspector(sim)?.barrage).toBeNull();
    let fired = 0;
    run(sim, 60, (events) => {
      fired += ofType(events, 'enemy_ability').length;
    });
    expect(fired).toBe(0);
  });

  test('the hero can stand between the lanes of a barrage and take nothing', () => {
    const sim = meet('barrage');
    const rival = duel(sim, 7);
    wake(rival);
    for (let i = 0; i < 900 && !readInspector(sim)?.barrage; i++) run(sim, 1);
    const aim = readInspector(sim)?.barrage?.aim;
    if (!aim) throw new Error('no barrage');
    const angle = aim.angle + Math.PI / 8;
    putHero(sim, { x: aim.x + Math.sin(angle) * 5, z: aim.z + Math.cos(angle) * 5 });
    heal(sim);
    const before = sim.player?.get(Health)?.hp;
    let bolts = 0;
    run(sim, 90, (events) => {
      bolts += ofType(events, 'enemy_ability').filter((e) => e.action === 'barrage').length;
      // Its own blow is not what this test is about.
      const E = rival.get(Enemy);
      if (E) rival.set(Enemy, { ...E, attackCooldown: 100 });
    });
    expect(bolts).toBe(1);
    expect(sim.player?.get(Health)?.hp).toBe(before);
  });
});

describe('the challenge', () => {
  const beat = (sim: SimInternal, rival: Entity) => {
    killEnemy(sim, rival, false);
    let action = '';
    run(sim, 1, (events) => {
      action = ofType(events, 'inspector')[0]?.action ?? '';
    });
    return action;
  };

  test('volley: a hit of the rival fails it, a hit of somebody else does not', () => {
    const sim = meet('volley');
    const rival = duel(sim, 9);
    run(sim, 1);
    hurtPlayer(sim, 5, 0, 0, 0, null);
    expect(readInspector(sim)?.missed).toBe(false);
    hurtPlayer(sim, 5, 0, 0, 0, rival);
    expect(readInspector(sim)?.missed).toBe(true);
    expect(beat(sim, rival)).toBe('beaten');
    expect(readInspector(sim)?.tally).toEqual({ beaten: 1, challenges: 0 });
  });

  test('barrage: runs out 45 seconds after contact, not after the warning', () => {
    const sim = meet('barrage');
    const rival = duel(sim, 12);
    run(sim, 1);
    expect(readInspector(sim)).toMatchObject({ quickLeft: INSPECTOR.quickSteps });
    wake(rival);
    const P = sim.player?.get(Player);
    expect(P).toBeDefined();
    run(sim, INSPECTOR.quickSteps, () => heal(sim));
    expect(readInspector(sim)?.missed).toBe(false);
    run(sim, 3, () => heal(sim));
    expect(readInspector(sim)?.missed).toBe(true);
    expect(beat(sim, rival)).toBe('beaten');
  });

  test('leap: a stim before contact is free, one after it fails the challenge', () => {
    const sim = meet('leap');
    const rival = duel(sim, 12);
    run(sim, 1);
    stimInjected(sim);
    wake(rival);
    run(sim, 2);
    expect(readInspector(sim)).toMatchObject({ phase: 'fight', missed: false });
    expect(beat(sim, rival)).toBe('met');
    expect(readInspector(sim)).toMatchObject({ phase: 'beaten', tally: { beaten: 1, challenges: 1 } });
  });
});

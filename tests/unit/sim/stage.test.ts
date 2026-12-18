import { describe, expect, test } from 'vitest';
import { buildLevel, validateLevel } from '../../../src/sim/level';
import { HANGAR, HANGAR_ACTORS } from '../../../src/sim/level/hangar';
import { Surface } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import { Enemy } from '../../../src/sim/traits';
import { STAGE } from '../../../src/sim/tuning';
import { actions, invulnerable, makeSim, must, ofType, placePlayer, run, runState } from './helpers';

const hangar = (seed = 7) => {
  const sim = makeSim({ seed, scene: 'hangar' });
  invulnerable(sim);
  return sim;
};
const enemies = (sim: ReturnType<typeof makeSim>) => sim.world.query(Enemy).map((e) => must(e.get(Enemy)));

/** Tick of the step on which the collapse fires for a player who never attacks. */
const QUIET_TICK = STAGE.cueSteps + STAGE.quietSteps;

describe('Hangar-00 stage', () => {
  test('Hangar-00 is a valid hand-built flooded hall with a chair on a dais and twelve actors', () => {
    const level = buildLevel('hangar', 7, 0);
    expect(validateLevel(level)).toEqual({ ok: true, errors: [] });
    expect(level.theme).toBe('hangar');
    expect(level.spawns).toHaveLength(12);
    expect(level.spawns.length).toBe(HANGAR_ACTORS.length);
    const chair = level.props.find((p) => p.kind === 'office_chair');
    expect(chair).toMatchObject({ x: HANGAR.chair.x + 0.5, z: HANGAR.chair.y + 0.5 });
    const at = (x: number, y: number) => level.surface[y * level.w + x];
    expect(at(HANGAR.chair.x, HANGAR.chair.y)).toBe(Surface.PLYWOOD);
    expect(at(3, 25)).toBe(Surface.FLOODED);
    expect(level.rooms.every((r) => r.zone === 'flooded')).toBe(true);
    expect(level.stations).toEqual([]);
    // Same layout for every seed: it is hand-built.
    expect(buildLevel('hangar', 99, 0).tiles).toEqual(level.tiles);
  });

  test('The scene starts with the actors asleep and no exit', () => {
    const sim = hangar();
    expect(runState(sim).scene).toBe('hangar');
    expect(runState(sim).exitOpen).toBe(false);
    expect(enemies(sim)).toHaveLength(12);
    expect(enemies(sim).every((e) => !e.awake)).toBe(true);
  });

  test('Phase 1: on the cue all twelve actors wake and attack', () => {
    const sim = hangar();
    const log = run(sim, actions(), STAGE.cueSteps + 60);
    const wakes = ofType(log, 'wake');
    expect(wakes.length).toBeGreaterThanOrEqual(1);
    expect(wakes.some((w) => w.tick === STAGE.cueSteps)).toBe(true);
    expect(ofType(log, 'bark').some((b) => b.ev.line === 'Roll the tape!')).toBe(true);
    expect(enemies(sim).every((e) => e.awake)).toBe(true);
    expect(enemies(sim).some((e) => e.state === 'chase' || e.state === 'windup')).toBe(true);
  });

  test('Phase 2: eight quiet seconds emit the collapse event exactly once', () => {
    const sim = hangar();
    const log = run(sim, actions(), QUIET_TICK + 900);
    const fired = ofType(log, 'collapse');
    expect(fired).toHaveLength(1);
    expect(fired[0]?.tick).toBe(QUIET_TICK);
    expect(fired[0]?.ev.tick).toBe(QUIET_TICK);
    expect(sim.stage.collapsed).toBe(true);
  });

  test('Waiting actors lower their props while the player stays quiet', () => {
    const sim = hangar();
    run(sim, actions(), STAGE.cueSteps + STAGE.holdSteps + 90);
    expect(enemies(sim).every((e) => e.state === 'idle')).toBe(true);
    // After the collapse they stay put for good.
    run(sim, actions(), STAGE.quietSteps + 600);
    expect(enemies(sim).every((e) => e.state === 'idle')).toBe(true);
  });

  test('An attack resets the quiet count and delays the collapse', () => {
    const sim = hangar();
    const swingAt = STAGE.cueSteps + 300;
    run(sim, actions(), swingAt - 1);
    const log = run(sim, actions({ attack: true, aimX: 17.5, aimZ: 15.5 }), 1);
    expect(sim.stage.quiet).toBe(0);
    log.push(...run(sim, actions(), STAGE.quietSteps + 120));
    const fired = ofType(log, 'collapse');
    expect(fired).toHaveLength(1);
    expect(fired[0]?.tick ?? 0).toBeGreaterThanOrEqual(swingAt + STAGE.quietSteps);
  });

  test('No collapse while the player keeps attacking', () => {
    const sim = hangar();
    placePlayer(sim, 17.5, 26.5);
    const log = run(sim, actions({ attack: true, aimX: 17.5, aimZ: 20 }), QUIET_TICK + 300);
    expect(ofType(log, 'collapse')).toHaveLength(0);
    expect(sim.stage.quiet).toBe(0);
  });

  test('A dead player does not count toward the quiet window', () => {
    const sim = makeSim({ seed: 7, scene: 'hangar' });
    run(sim, actions(), STAGE.cueSteps + 10);
    hurtPlayer(sim, 1_000_000, 0, 0, 0, null);
    expect(runState(sim).flow).toBe('dead');
    const log = run(sim, actions(), STAGE.quietSteps + 60);
    expect(ofType(log, 'collapse')).toHaveLength(0);
    expect(sim.stage.quiet).toBe(0);
  });

  test('The collapse trigger is deterministic per seed and input list', () => {
    const logs = [3, 3].map((seed) => {
      const sim = hangar(seed);
      return run(sim, actions({ moveX: 0.2, moveZ: -1 }), QUIET_TICK + 30).map((l) => [l.tick, l.ev.type]);
    });
    expect(logs[0]).toEqual(logs[1]);
  });

  test('The hub gate leads to the hangar; elsewhere the travel is refused', () => {
    const sim = makeSim({ seed: 7 });
    const gate = must(sim.level.stations.find((s) => s.kind === 'gate'));
    placePlayer(sim, 2, 2);
    step(sim, actions({ commands: [{ type: 'travel', to: 'hangar' }] }));
    expect(runState(sim).scene).toBe('hub');
    placePlayer(sim, gate.x - 1, gate.z);
    step(sim, actions({ commands: [{ type: 'travel', to: 'hangar' }] }));
    expect(runState(sim).scene).toBe('hangar');
    expect(sim.stage).toMatchObject({ quiet: 0, cued: false, collapsed: false });
    // The pause menu's way back still works from the stage.
    step(sim, actions({ commands: [{ type: 'travel', to: 'hub' }] }));
    expect(runState(sim).scene).toBe('hub');
  });
});

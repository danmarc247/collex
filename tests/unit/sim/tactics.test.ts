/**
 * Live enemy tactics (openspec/changes/enemy-tactics-live): Sutra intents, cadence, Yuka steering,
 * determinism and budget. One test (or more) per spec scenario, named after it.
 */
import type { Entity } from 'koota';
import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { TACTICS, tacticsBegin } from '../../../src/sim/systems/tactics';
import { Enemy, Health, Position, PrevPosition, Tactic, Velocity } from '../../../src/sim/traits';
import { ENEMY_STATS } from '../../../src/sim/tuning';
import { actions, invulnerable, makeSim, must, placePlayer, refSim, run, spawn, tick } from './helpers';

const PX = 12;
const PZ = 12;
const idle = actions();

/** Reference arena with an invulnerable, standing player at (12, 12). */
function arena(seed = 7): SimInternal {
  const sim = refSim(seed);
  placePlayer(sim, PX, PZ);
  invulnerable(sim);
  return sim;
}

const tactic = (e: Entity) => must(e.get(Tactic));
const intent = (e: Entity) => tactic(e).intent;
const pos = (e: Entity) => must(e.get(Position));
const distTo = (e: Entity, x: number, z: number) => Math.hypot(pos(e).x - x, pos(e).z - z);

function setHp(e: Entity, share: number): void {
  const h = must(e.get(Health));
  e.set(Health, { hp: Math.round(h.max * share), max: h.max });
}

function cooldown(e: Entity, steps = 10_000): void {
  const E = must(e.get(Enemy));
  e.set(Enemy, { ...E, attackCooldown: steps });
}

const aligned = (e: Entity, t: number) => (t + ((e as number) & 0xfffff)) % TACTICS.cadence === 0;

describe('Tactical intent from the Sutra rule tree', () => {
  test('Boss surge below 45 % health', () => {
    const sim = arena();
    const boss = spawn(sim, 'understudy', PX + 4.5, PZ, { awake: true });
    setHp(boss, 0.4);
    step(sim, idle);
    expect(intent(boss)).toBe('boss_surge');
  });

  test('Elite rallies its pack after waking, and the rally window closes after 60 steps', () => {
    const sim = arena();
    const elite = spawn(sim, 'enforcer', PX + 8.5, PZ, { awake: true, elite: true, pack: 5 });
    step(sim, idle);
    const T0 = tactic(elite);
    expect(T0.intent).toBe('rally_pack');
    let checkedEarly = false;
    let checkedLate = false;
    let last = T0.evalTick;
    for (let i = 0; i < 80; i++) {
      step(sim, idle);
      const T = tactic(elite);
      if (T.evalTick === last) continue;
      last = T.evalTick;
      const age = T.evalTick - T.wakeTick;
      if (age >= 10 && age < TACTICS.rallySteps) {
        expect(T.intent).toBe('rally_pack');
        checkedEarly = true;
      } else if (age >= TACTICS.rallySteps && !checkedLate) {
        expect(T.intent).toBe('advance');
        checkedLate = true;
      }
    }
    expect(checkedEarly).toBe(true);
    expect(checkedLate).toBe(true);
  });

  test('Pack members join a rallying elite', () => {
    const sim = arena();
    spawn(sim, 'enforcer', PX + 8.5, PZ, { awake: true, elite: true, pack: 5 });
    const member = spawn(sim, 'standin', PX + 8.5, PZ + 4, { awake: true, pack: 5 });
    expect(distTo(member, PX, PZ)).toBeGreaterThan(9);
    run(sim, idle, TACTICS.cadence + 1);
    expect(intent(member)).toBe('rally_pack');
  });

  test('preparing another world cannot replace the first pack rally or neighbour grid', () => {
    const first = arena();
    const second = arena();
    const elite = spawn(first, 'enforcer', 19, 12, { awake: true, elite: true, pack: 5 });
    const member = spawn(first, 'standin', 19, 13, { awake: true, pack: 5 });
    elite.set(Tactic, { ...tactic(elite), intent: 'rally_pack' });
    const frame = tacticsBegin(first, [elite, member], 2);
    tacticsBegin(second, [], 0);
    const result = frame.tacticsIntent(member, 1, must(member.get(Enemy)), pos(member), 7, 1, 0);
    expect(result).toMatchObject({ intent: 'rally_pack', allies: 1, ax: 19, az: 12 });
  });

  test('Wounded heretic retreats', () => {
    const sim = arena();
    const h = spawn(sim, 'heretic', PX + 5, PZ, { awake: true });
    setHp(h, 0.2);
    step(sim, idle);
    expect(intent(h)).toBe('retreat');
  });

  test('Drone kites when the player closes in', () => {
    const sim = arena();
    const d = spawn(sim, 'drone', PX + 3, PZ, { awake: true });
    step(sim, idle);
    expect(intent(d)).toBe('kite');
  });

  test('Melee strike inside attack range', () => {
    const sim = arena();
    const s = spawn(sim, 'standin', PX + 1.6, PZ, { awake: true });
    step(sim, idle);
    expect(intent(s)).toBe('strike');
  });

  test('Runner flanks with pack support', () => {
    const sim = arena();
    const r = spawn(sim, 'runner', PX + 5, PZ, { awake: true });
    spawn(sim, 'standin', PX + 7, PZ, { awake: true });
    spawn(sim, 'standin', PX + 5, PZ + 2, { awake: true });
    spawn(sim, 'standin', PX + 5, PZ - 2, { awake: true });
    step(sim, idle);
    expect(tactic(r).allies).toBe(3);
    expect(intent(r)).toBe('flank');
  });

  test('Lone runner advances', () => {
    const sim = arena();
    const r = spawn(sim, 'runner', PX + 5, PZ, { awake: true });
    step(sim, idle);
    expect(tactic(r).allies).toBe(0);
    expect(intent(r)).toBe('advance');
  });
});

describe('Evaluation cadence', () => {
  test('Intent is held between evaluations', () => {
    const sim = arena();
    const s = spawn(sim, 'standin', PX + 8, PZ, { awake: true });
    step(sim, idle);
    expect(intent(s)).toBe('advance');
    // Advance to a step whose successor is not an evaluation step, then move it into range.
    while (aligned(s, tick(sim) + 1)) step(sim, idle);
    s.set(Position, { x: PX + 1.6, z: PZ });
    s.set(PrevPosition, { x: PX + 1.6, z: PZ });
    let waited = 0;
    for (;;) {
      step(sim, idle);
      waited++;
      const t = tick(sim);
      if (!aligned(s, t)) {
        expect(intent(s)).toBe('advance');
        continue;
      }
      expect(intent(s)).toBe('strike');
      break;
    }
    expect(waited).toBeLessThanOrEqual(TACTICS.cadence);
  });

  test('At most one evaluation per 8 steps', () => {
    const sim = arena();
    const s = spawn(sim, 'standin', PX + 8, PZ + 6, { awake: true });
    step(sim, idle);
    const first = tactic(s);
    expect(first.evals).toBe(1);
    expect(first.wakeTick).toBe(tick(sim));
    for (let i = 0; i < 80; i++) {
      step(sim, idle);
      const T = tactic(s);
      if (T.evalTick === tick(sim)) expect(aligned(s, T.evalTick)).toBe(true);
    }
    expect(tactic(s).evals - 1).toBe(10);
  });

  test('Sleeping enemies are not evaluated', () => {
    const sim = arena();
    const e = spawn(sim, 'enforcer', PX + 10, PZ + 10, { awake: false });
    expect(distTo(e, PX, PZ)).toBeCloseTo(14.14, 1);
    run(sim, idle, 30);
    expect(must(e.get(Enemy)).awake).toBe(false);
    expect(tactic(e).evals).toBe(0);
    expect(tactic(e).evalTick).toBe(-1);
  });
});

describe('Movement through Yuka steering', () => {
  test('Retreating heretic gains distance', () => {
    const sim = arena();
    const h = spawn(sim, 'heretic', PX + 5, PZ, { awake: true });
    setHp(h, 0.2);
    cooldown(h);
    run(sim, idle, 30);
    expect(intent(h)).toBe('retreat');
    expect(distTo(h, PX, PZ)).toBeGreaterThan(5.5);
  });

  test('Kiting drone backs away', () => {
    const sim = arena();
    const d = spawn(sim, 'drone', PX + 3, PZ, { awake: true });
    cooldown(d);
    run(sim, idle, 20);
    expect(distTo(d, PX, PZ)).toBeGreaterThan(3.5);
  });

  test('Flanking runner swings to its side', () => {
    const sim = arena();
    const r = spawn(sim, 'runner', PX + 5, PZ, { awake: true });
    cooldown(r);
    for (const [x, z] of [
      [PX + 7, PZ],
      [PX + 5, PZ + 2],
      [PX + 5, PZ - 2],
    ] as const) {
      cooldown(spawn(sim, 'standin', x, z, { awake: true }));
    }
    const side = must(sim.enemyExtra.get(r)).side;
    run(sim, idle, 15);
    // The flank point lies 2.4 m to the side: z = 12 - 2.4 * side for a runner east of the player.
    const dz = pos(r).z - PZ;
    expect(Math.sign(dz)).toBe(-side);
    expect(Math.abs(dz)).toBeGreaterThan(0.3);
  });

  test('Rallying elite holds position', () => {
    const sim = arena();
    const elite = spawn(sim, 'enforcer', PX + 8.5, PZ, { awake: true, elite: true, pack: 5 });
    run(sim, idle, 30);
    expect(intent(elite)).toBe('rally_pack');
    expect(distTo(elite, PX + 8.5, PZ)).toBeLessThan(0.3);
  });

  test('Pack member closes on the rally point', () => {
    const sim = arena();
    const elite = spawn(sim, 'enforcer', PX + 8.5, PZ, { awake: true, elite: true, pack: 5 });
    const member = spawn(sim, 'standin', PX + 8.5, PZ + 4, { awake: true, pack: 5 });
    run(sim, idle, 30);
    const e = pos(elite);
    expect(distTo(member, e.x, e.z)).toBeLessThan(4);
  });

  test('Boss surges faster', () => {
    const sim = arena();
    const boss = spawn(sim, 'understudy', PX + 10, PZ, { awake: true });
    setHp(boss, 0.4);
    run(sim, idle, 30);
    expect(intent(boss)).toBe('boss_surge');
    const base = ENEMY_STATS.understudy.speed;
    expect(base).toBe(2.6);
    const speed = must(boss.get(Enemy)).speed;
    expect(speed).toBeGreaterThan(base * TACTICS.surgeSpeed * 0.95);
    expect(speed).toBeLessThan(base * TACTICS.surgeSpeed * 1.05);
  });

  test('Healthy boss keeps its base speed (control)', () => {
    const sim = arena();
    const boss = spawn(sim, 'understudy', PX + 10, PZ, { awake: true });
    run(sim, idle, 30);
    expect(intent(boss)).toBe('advance');
    expect(must(boss.get(Enemy)).speed).toBeLessThan(ENEMY_STATS.understudy.speed * 1.05);
  });

  test('Strike timing is unchanged', () => {
    const sim = arena();
    const s = spawn(sim, 'standin', PX + 1.2, PZ, { awake: true });
    const states: string[] = [];
    for (let i = 0; i < 22; i++) {
      step(sim, idle);
      states.push(must(s.get(Enemy)).state);
    }
    expect(states[0]).toBe('windup');
    const strikeAt = states.indexOf('strike');
    expect(strikeAt).toBe(ENEMY_STATS.standin.windup);
  });
});

describe('Deterministic and within budget', () => {
  const KINDS = ['standin', 'runner', 'enforcer', 'heretic', 'drone', 'standin'] as const;

  function packRun(): string {
    const sim = arena(7);
    const out: Entity[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const d = 4 + (i % 4) * 1.5;
      out.push(
        spawn(
          sim,
          KINDS[i % KINDS.length] as (typeof KINDS)[number],
          PX + Math.sin(a) * d,
          PZ + Math.cos(a) * d,
          {
            awake: true,
            pack: 1 + (i % 2),
            elite: i === 2,
          },
        ),
      );
    }
    const a = actions({ attack: true });
    for (let t = 0; t < 300; t++) {
      a.moveX = Math.sin(t / 30);
      a.moveZ = Math.cos(t / 45);
      a.aimX = PX + Math.sin(t / 10) * 4;
      a.aimZ = PZ + Math.cos(t / 10) * 4;
      step(sim, a);
    }
    return out
      .map((e) => {
        if (!e.has(Enemy)) return 'gone';
        const p = pos(e);
        const v = must(e.get(Velocity));
        return `${intent(e)}:${p.x}:${p.z}:${v.x}:${v.z}:${tactic(e).evals}`;
      })
      .join('|');
  }

  test('Same seed, same tactics', () => {
    const a = packRun();
    const b = packRun();
    expect(a).toBe(b);
    expect(a).toMatch(/advance|strike|flank|kite|retreat|rally_pack/);
  });

  test('Full sector awake stays stable over 300 steps', () => {
    const sim = makeSim({ seed: 11, scene: 'stacks', depth: 5 });
    let n = 0;
    for (const e of sim.world.query(Enemy)) {
      const E = must(e.get(Enemy));
      e.set(Enemy, { ...E, awake: true, state: 'chase' });
      n++;
    }
    expect(n).toBeGreaterThan(100);
    invulnerable(sim);
    const a = actions();
    for (let t = 0; t < 60; t++) step(sim, a);
    const checkBudget = process.env.TACTICS_BUDGET === '1';
    const start = checkBudget ? performance.now() : 0;
    for (let t = 0; t < 300; t++) {
      a.moveX = Math.sin(t / 40);
      a.moveZ = Math.cos(t / 40);
      step(sim, a);
    }
    if (checkBudget) {
      const meanMs = (performance.now() - start) / 300;
      console.info('Full sector tactics', { enemies: n, meanMs });
      expect(meanMs).toBeLessThan(4);
    }
    let alive = 0;
    for (const e of sim.world.query(Enemy, Position)) {
      const p = must(e.get(Position));
      expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
      alive++;
    }
    expect(alive).toBeGreaterThan(100);
  });
});

import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../../src/sim/create';
import { parseSave, toSave } from '../../../../src/sim/save';
import {
  CHASSIS_PROFILE_IDS,
  type ChassisProfileId,
  setActiveChassisProfile,
} from '../../../../src/sim/systems/chassisProfiles';
import { grantXp } from '../../../../src/sim/systems/rating';
import {
  assignSkillToSlot,
  getSkillLoadout,
  resolveSkillEligibility,
  type SkillId,
} from '../../../../src/sim/systems/skills';
import { readComboHint } from '../../../../src/sim/systems/skills/starterPair';
import type { SimEvent } from '../../../../src/sim/world/events';
import { Enemy, Health, Position, Run } from '../../../../src/sim/world/traits';
import {
  actions,
  inv,
  invulnerable,
  makeSim,
  must,
  placePlayer,
  playerPos,
  playerRec,
  refSim,
  run,
  runState,
  spawn,
} from '../helpers';

const PAIR = ['slurry_trench', 'blood_orbit'] as const;
const IDLE = actions();
const bar = (sim: SimInternal) => getSkillLoadout(sim).slots.map((s) => s.skillId);

/** A new character with starter gear and empty bags in the arena, one XP short of `level`. */
function nearly(profile: ChassisProfileId, level = 3): SimInternal {
  const sim = refSim();
  setActiveChassisProfile(sim, profile);
  const r = runState(sim);
  sim.world.set(Run, { ...r, level: level - 1 });
  run(sim, IDLE, 1);
  inv(sim).items = [];
  return sim;
}

function levelUp(sim: SimInternal): void {
  grantXp(sim, runState(sim).xpNext);
}

/** An awake enemy near the player, sturdy enough to stay. */
function foe(sim: SimInternal): void {
  spawn(sim, 'enforcer', 12, 17, { awake: true, level: 3 }).set(Health, { hp: 9000, max: 9000 });
}

// Scenario: Starter combination in play
describe.each(CHASSIS_PROFILE_IDS)('%s', (profile) => {
  test('level 3 binds the pair to empty keys and leaves the others alone', () => {
    const sim = nearly(profile);
    expect(bar(sim)).toEqual(['rebar_sweep', null, null, null]);
    levelUp(sim);
    run(sim, IDLE, 1);
    expect(bar(sim)).toEqual(['rebar_sweep', ...PAIR, null]);
    for (const id of PAIR)
      expect(resolveSkillEligibility(sim, id)).toMatchObject({
        eligible: true,
        source: 'chassis',
        unlockLevel: 3,
        sourceLabel: 'Every chassis',
      });
  });

  test('two real casts on a walking pack set off Volatile Slag for 56 energy', () => {
    const sim = nearly(profile);
    levelUp(sim);
    run(sim, IDLE, 1);
    invulnerable(sim);
    placePlayer(sim, 12, 12);
    const pack = [0, 1, 2].map((i) => spawn(sim, 'enforcer', 10.5 + i * 1.5, 17, { awake: true, level: 3 }));
    const startZ = pack.map((e) => must(e.get(Position)).z);
    const seen: string[] = [];
    let spent = 0;
    for (let i = 0; i < 300 && !seen.includes('volatile_slag'); i++) {
      const at = playerPos(sim);
      const near = pack
        .filter((e) => sim.world.has(e) && e.has(Enemy))
        .map((e) => must(e.get(Position)))
        .sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
      if (!near) break;
      const poisoned = seen.includes('poison');
      const log = run(
        sim,
        actions({
          aimX: near.x,
          aimZ: near.z,
          skill2: spent === 0 && Math.hypot(near.x - at.x, near.z - at.z) < 4,
          skill3: poisoned,
        }),
        1,
      );
      for (const { ev } of log as unknown as { ev: { type: string } & Record<string, unknown> }[]) {
        if (ev.type === 'skillCast') spent += ev.energySpent as number;
        if (ev.type === 'enemyAilmentApply') seen.push(ev.ailment as string);
        if (ev.type === 'ailmentCombo') seen.push(ev.combo as string);
      }
    }
    expect(pack.some((e, i) => !e.has(Enemy) || must(e.get(Position)).z < must(startZ[i]) - 1)).toBe(true);
    expect(seen).toContain('volatile_slag');
    expect(spent).toBe(56);
    expect(playerRec(sim).energy).toBeGreaterThan(0);
  });
});

test('below level 3 nothing is granted and nothing is told', () => {
  const sim = nearly('arc_technician', 3);
  foe(sim);
  run(sim, IDLE, 5);
  expect(bar(sim)).toEqual(['rebar_sweep', null, null, null]);
  expect(readComboHint(sim)).toBeNull();
  expect(assignSkillToSlot(sim, 1, 'slurry_trench')).toBe(false);
});

test('the level-up names both skills once', () => {
  const sim = nearly('optic_marksman');
  sim.events.length = 0;
  levelUp(sim);
  const ups = sim.events.filter((e): e is Extract<SimEvent, { type: 'levelUp' }> => e.type === 'levelUp');
  expect(ups).toHaveLength(1);
  expect(must(ups[0]).unlocks).toEqual(expect.arrayContaining([...PAIR]));
});

describe('bindings stay with the player', () => {
  /** Binds four skills the equipped weapon grants. */
  function fullBar(sim: SimInternal, ids: readonly SkillId[]): void {
    const weapon = must(inv(sim).equipped.weapon);
    weapon.grantedSkills = [...ids];
    sim.statsDirty = true;
    run(sim, IDLE, 1);
    ids.forEach((id, i) => {
      expect(assignSkillToSlot(sim, i, id)).toBe(true);
    });
  }

  const OWN = ['rebar_sweep', 'sodium_flare', 'cryo_vent', 'telemetry_ping'] as const;

  // Scenario: No free key
  test('a bar that gear filled is untouched, and the prompt says where the pair waits', () => {
    const sim = nearly('vanguard_breacher');
    must(inv(sim).equipped.weapon).grantedSkills = [...OWN];
    sim.statsDirty = true;
    run(sim, IDLE, 1);
    const before = bar(sim);
    expect(before).not.toContain(null);
    levelUp(sim);
    foe(sim);
    run(sim, IDLE, 2);
    expect(bar(sim)).toEqual(before);
    expect(readComboHint(sim)).toEqual({ poisonSlot: -1, burnSlot: -1 });
    // Doing what the prompt says keeps it until both skills lie on keys.
    run(sim, actions({ commands: [{ type: 'assign_skill', slot: 0, skillId: 'slurry_trench' }] }), 1);
    expect(readComboHint(sim)).toEqual({ poisonSlot: 0, burnSlot: -1 });
    run(sim, actions({ commands: [{ type: 'assign_skill', slot: 1, skillId: 'blood_orbit' }] }), 1);
    expect(readComboHint(sim)).toEqual({ poisonSlot: 0, burnSlot: 1 });
  });

  // Scenario: No prompt for a player who chose
  test('a bar the player filled is untouched and gets no prompt, now or later', () => {
    const sim = nearly('vanguard_breacher');
    fullBar(sim, OWN);
    levelUp(sim);
    foe(sim);
    run(sim, IDLE, 30);
    expect(bar(sim)).toEqual([...OWN]);
    expect(readComboHint(sim)).toBeNull();
    expect(toSave(sim)).toMatchObject({ comboHintSeen: true });
  });

  test('taking a skill of the pair off its key ends the prompt', () => {
    const sim = nearly('vanguard_breacher');
    levelUp(sim);
    foe(sim);
    run(sim, IDLE, 1);
    expect(readComboHint(sim)).not.toBeNull();
    run(sim, actions({ commands: [{ type: 'assign_skill', slot: 2, skillId: null }] }), 1);
    expect(readComboHint(sim)).toBeNull();
  });

  test('one free key takes one skill of the pair', () => {
    const sim = nearly('vanguard_breacher');
    fullBar(sim, ['rebar_sweep', 'sodium_flare', 'cryo_vent']);
    levelUp(sim);
    foe(sim);
    run(sim, IDLE, 2);
    expect(bar(sim)).toEqual(['rebar_sweep', 'sodium_flare', 'cryo_vent', 'slurry_trench']);
    expect(readComboHint(sim)).toBeNull();
  });

  test('a key the player empties stays empty, also after new gear', () => {
    const sim = nearly('arc_technician');
    levelUp(sim);
    run(sim, IDLE, 1);
    run(sim, actions({ commands: [{ type: 'assign_skill', slot: 1, skillId: null }] }), 1);
    sim.statsDirty = true;
    run(sim, IDLE, 30);
    expect(bar(sim)).toEqual(['rebar_sweep', null, 'blood_orbit', null]);
  });

  test('the pair survives a change of chassis', () => {
    const sim = makeSim({ scene: 'hub' });
    sim.world.set(Run, { ...runState(sim), level: 3 });
    run(sim, IDLE, 1);
    run(sim, actions({ commands: [{ type: 'respec_chassis', profileId: 'optic_marksman' }] }), 2);
    expect(bar(sim)).toEqual(['rebar_sweep', ...PAIR, null]);
  });
});

describe('the prompt', () => {
  test('waits for a fight, shows once and ends with the first Volatile Slag', () => {
    const sim = nearly('vanguard_breacher');
    levelUp(sim);
    run(sim, IDLE, 60);
    expect(readComboHint(sim)).toBeNull();
    foe(sim);
    run(sim, IDLE, 1);
    expect(readComboHint(sim)).toEqual({ poisonSlot: 1, burnSlot: 2 });
    invulnerable(sim);
    // The enemy walks up to the player, who floods the ground between them and then burns it.
    run(sim, actions({ skill2: true, aimX: 12, aimZ: 13.5 }), 1);
    let combo = false;
    for (let i = 0; i < 400 && !combo; i++) {
      const burn = i > 200;
      combo = run(sim, actions({ skill3: burn, aimX: 12, aimZ: 14 }), 1).some(
        ({ ev }) => (ev as { type: string }).type === 'ailmentCombo',
      );
    }
    expect(combo).toBe(true);
    expect(readComboHint(sim)).toBeNull();
    run(sim, IDLE, 120);
    expect(readComboHint(sim)).toBeNull();
  });

  test('ends by itself after 20 seconds', () => {
    const sim = nearly('vanguard_breacher');
    levelUp(sim);
    foe(sim);
    invulnerable(sim);
    run(sim, IDLE, 1);
    expect(readComboHint(sim)).not.toBeNull();
    run(sim, IDLE, 1200);
    expect(readComboHint(sim)).toBeNull();
    run(sim, IDLE, 60);
    expect(readComboHint(sim)).toBeNull();
  });

  test('stays away in an outpost', () => {
    const sim = makeSim({ scene: 'hub' });
    sim.world.set(Run, { ...runState(sim), level: 5 });
    const at = playerPos(sim);
    spawn(sim, 'standin', at.x + 3, at.z, { awake: true });
    run(sim, IDLE, 5);
    expect(readComboHint(sim)).toBeNull();
  });
});

describe('saves', () => {
  const reload = (save: unknown) =>
    makeSim({ scene: 'reference', save: must(parseSave(JSON.parse(JSON.stringify(save)))) });

  // Scenario: Only while the pair is new
  test.each([
    [3, true],
    [5, true],
    [6, false],
    [24, false],
  ])('an old character at level %i gets the pair without a migration; prompt: %s', (level, prompt) => {
    const before = nearly('arc_technician');
    before.world.set(Run, { ...runState(before), level });
    const old = toSave(before) as unknown as Record<string, unknown>;
    old.skillLoadout = ['rebar_sweep', null, null, null];
    expect(old).not.toHaveProperty('comboHintSeen');

    const sim = reload(old);
    foe(sim);
    run(sim, IDLE, 2);
    expect(bar(sim)).toEqual(['rebar_sweep', ...PAIR, null]);
    expect(readComboHint(sim) !== null).toBe(prompt);
    // Without a prompt the keys are the player's from now on, also after another load.
    expect(toSave(sim)).toMatchObject({ comboHintSeen: true });
  });

  test('a prompt that was shown never comes back, and an emptied key stays empty', () => {
    const sim = nearly('arc_technician');
    levelUp(sim);
    foe(sim);
    run(sim, IDLE, 2);
    expect(assignSkillToSlot(sim, 2, null)).toBe(true);
    const save = toSave(sim);
    expect(save).toMatchObject({ comboHintSeen: true });

    const again = reload(save);
    foe(again);
    run(again, IDLE, 30);
    expect(readComboHint(again)).toBeNull();
    expect(bar(again)).toEqual(['rebar_sweep', 'slurry_trench', null, null]);
  });

  test.each([['yes'], [7], [null], [{}]])('a damaged mark %j counts as not seen', (mark) => {
    const sim = nearly('arc_technician');
    levelUp(sim);
    const save = { ...toSave(sim), comboHintSeen: mark };
    const again = reload(save);
    foe(again);
    run(again, IDLE, 2);
    expect(readComboHint(again)).not.toBeNull();
  });
});

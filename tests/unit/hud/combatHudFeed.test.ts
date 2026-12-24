import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test } from 'vitest';
import { createCameraRig } from '../../../src/game/camera';
import { createAudioMix } from '../../../src/game/game/audioMix';
import { createHudStore } from '../../../src/game/hud';
import { createHudSync } from '../../../src/game/hudSync';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { applyAilmentBuildup, getAilmentState } from '../../../src/sim/systems/ailments';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { deploySector1Zone, deploySector2Zone, deploySector3Zone } from '../../../src/sim/systems/flow';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';
import { getPassiveSkillsState } from '../../../src/sim/systems/survivalPassives';
import { DODGE } from '../../../src/sim/tuning';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Player, Run } from '../../../src/sim/world/traits';

/* Collex-mum9: passives, floor counter and boss summon warning never reached the HUD. */

const sims: SimInternal[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function hubSim(): SimInternal {
  const sim = createSim({ seed: 101, scene: 'hub', skipPrologue: true }) as SimInternal;
  sims.push(sim);
  return sim;
}

function feed(sim: SimInternal) {
  const rig = createCameraRig(1);
  const sync = createHudSync(new THREE.Vector3());
  const focus = { x: sim.level.start.x, z: sim.level.start.z };
  return () => sync.build(sim, [], rig, focus, { w: 1280, h: 720 }, 1 / 60);
}

describe('live combat state reaches the HUD', () => {
  test('dodge spends energy and reports the remaining cooldown through the last step', () => {
    const sim = hubSim();
    const build = feed(sim);
    const store = createHudStore();
    const hero = sim.player;
    if (!hero) throw new Error('Missing K-04');
    expect(hero.get(Player)).toMatchObject({ energy: 100, dodgeCooldown: 0 });
    step(sim, { ...noActions(), dodge: true });
    const after = hero.get(Player);
    expect(after).toMatchObject({ energy: 100 - DODGE.cost, iframes: DODGE.iframes });
    const total = after?.dodgeCooldown ?? 0;
    expect(total).toBeGreaterThan(0);
    for (let remaining = total; remaining >= 0; remaining--) {
      store.setState(build());
      expect(store.getState().dodgeCooldownPct).toBeCloseTo((100 * remaining) / total);
      expect(store.getState().dodgeCooling).toBe(remaining > 0);
      if (remaining > 0) step(sim, noActions());
    }
  });

  test('Presentation reads the store at half Compliance', () => {
    const sim = hubSim();
    const run = sim.world.get(Run);
    if (!run) throw new Error('No run');
    sim.world.set(Run, { ...run, compliance: 50 });
    const store = createHudStore();
    store.setState(feed(sim)());
    expect(store.getState().compliance).toBe(50);
    const mix = createAudioMix({ sim, rumble: () => 0, inMenu: () => false });
    expect(mix(sim.level.start).compliance).toBe(0.5);
  });

  test('two burn stacks reach the store and clear on expiry', () => {
    const sim = hubSim(),
      build = feed(sim),
      store = createHudStore();
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    for (let i = 0; i < 2; i++) expect(applyAilmentBuildup(sim, 'burn', 150, 'test')).toBe(true);
    step(sim, noActions());
    store.setState(build());
    expect(store.getState().ailments?.burn).toMatchObject({ active: true, stacks: 2 });
    expect(store.getState().ailments?.burn.remainingSteps).toBeGreaterThan(0);
    getAilmentState(sim).burn.remainingSteps = 1;
    step(sim, noActions());
    store.setState(build());
    expect(store.getState().ailments?.burn).toMatchObject({ active: false, stacks: 0, remainingSteps: 0 });
  });
  test('survival passives follow unlocks, cooldowns and shields, and keep one object while idle', () => {
    const sim = hubSim();
    const build = feed(sim);
    expect(build().passives?.unlocked.reinforced_bulkhead).toBe(false);

    const run = sim.world.get(Run);
    if (!run) throw new Error('no run');
    run.level = 18;
    sim.world.set(Run, run);
    step(sim, noActions());
    const unlocked = build().passives;
    expect(unlocked?.unlocked.reinforced_bulkhead).toBe(true);
    expect(unlocked?.unlocked.emergency_capacitor).toBe(true);
    expect(build().passives).toBe(unlocked);

    const live = getPassiveSkillsState(sim);
    live.cooldowns.emergency_capacitor = 600;
    live.carapaceStacks = 2;
    const next = build().passives;
    expect(next).not.toBe(unlocked);
    expect(next?.cooldowns.emergency_capacitor).toBe(600);
    expect(next?.carapaceStacks).toBe(2);
    // The HUD holds a copy: what it was handed earlier does not change behind its back.
    expect(unlocked?.carapaceStacks).toBe(0);
  });

  test('floor counter and gate state show in a zone and are absent outside one', () => {
    const sim = hubSim();
    const build = feed(sim);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    expect(build().sectorClearance?.floorDescent).toMatchObject({
      currentFloor: 1,
      totalFloors: 3,
      isFinalFloor: false,
      descentGateOpen: false,
    });
    for (const e of [...sim.world.query(Enemy)]) {
      damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    }
    step(sim, noActions());
    expect(build().sectorClearance?.floorDescent?.descentGateOpen).toBe(true);

    const plain = createSim({ seed: 7, scene: 'tenement', skipPrologue: true }) as SimInternal;
    sims.push(plain);
    expect(feed(plain)().sectorClearance?.floorDescent).toBeUndefined();
  });

  test.each([
    ['sector 1', (s: SimInternal) => deploySector1Zone(s, 'corroded_noir', { floorIndex: 3 }).ok],
    ['sector 2', (s: SimInternal) => deploySector2Zone(s, 'sodium_lightbox', { floorIndex: 9 }).ok],
    [
      'sector 3',
      (s: SimInternal) => deploySector3Zone(s, 'bloom_gallery', { floorIndex: 9, ignoreZoneLocks: true }).ok,
    ],
  ])('%s final floor: the boss summon warning counts down, then yields to the boss', (_name, deploy) => {
    const sim = hubSim();
    expect(deploy(sim)).toBe(true);
    const build = feed(sim);
    expect(build().sectorClearance?.floorDescent?.isFinalFloor).toBe(true);
    for (const e of [...sim.world.query(Enemy)]) {
      damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    }
    step(sim, noActions());
    const first = build().sectorClearance;
    expect(first).toMatchObject({
      bossState: 'telegraphing',
      hudMode: 'telegraph',
      bossSummonTelegraph: BOSS_SUMMON_TELEGRAPH_STEPS,
      exitGateUnlocked: false,
    });
    expect(first?.telegraphAlert).toBeTruthy();
    step(sim, noActions());
    expect(build().sectorClearance?.bossSummonTelegraph).toBe(BOSS_SUMMON_TELEGRAPH_STEPS - 1);
    for (let i = 1; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) step(sim, noActions());
    expect(build().sectorClearance).toMatchObject({ bossState: 'boss_active', bossSummonTelegraph: 0 });
  });
});

test('character feed carries level, XP, weapon and chassis from the live simulation', async () => {
  const { getActiveChassisProfile } = await import('../../../src/sim/systems/chassisProfiles');
  const { Inventory } = await import('../../../src/sim/world/traits');
  const sim = hubSim(),
    build = feed(sim);
  const run = sim.world.get(Run),
    weapon = sim.world.get(Inventory)?.equipped.weapon;
  if (!run || !weapon) throw new Error('Missing starting kit');
  expect(build().character).toMatchObject({
    level: run.level,
    xp: run.xp,
    xpNext: run.xpNext,
    weaponClass: weapon.weaponClass,
    hasWeapon: true,
    chassisProfileId: getActiveChassisProfile(sim),
  });
});

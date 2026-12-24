import { describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import {
  type ChassisProfileId,
  computeReconfigureCost,
  getActiveChassisProfile,
  getChassisRespecCost,
  setActiveChassisProfile,
} from '../../../src/sim/systems/chassisProfiles';
import { damageEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { inventory, type SimInternal } from '../../../src/sim/systems/internal';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Player, Position, Run } from '../../../src/sim/world/traits';
import { hpOf, must, player, playerPos, playerRec, refSim } from './helpers';

function setupCombatSim(profileId: ChassisProfileId, level: number): SimInternal {
  const sim = refSim() as SimInternal;
  const r = sim.world.get(Run);
  if (r) {
    sim.world.set(Run, { ...r, level });
  }
  setActiveChassisProfile(sim, profileId);
  // Clear pre-spawned enemies so tests control exact positions and counts.
  for (const e of [...sim.world.query(Enemy)]) {
    e.destroy();
  }
  sim.events.length = 0;
  return sim;
}

function respec(scene: 'hub' | 'reference', level: number, scrip: number) {
  const sim = createSim({ seed: 7, scene, skipPrologue: true }) as SimInternal;
  const r = must(sim.world.get(Run));
  sim.world.set(Run, { ...r, level });
  inventory(sim.world).currencies.scrip = scrip;
  step(sim, { ...noActions(), commands: [{ type: 'respec_chassis', profileId: 'arc_technician' }] });
  const result = { profile: getActiveChassisProfile(sim), scrip: inventory(sim.world).currencies.scrip };
  destroySim(sim);
  return result;
}

describe('chassis respec cost alignment', () => {
  it('aligns computeReconfigureCost and the respec_chassis command with getChassisRespecCost (FREE <= Lv 10, 0 tape)', () => {
    for (let lv = 1; lv <= 10; lv++) {
      expect(getChassisRespecCost(lv)).toBe(0);
      expect(computeReconfigureCost(lv)).toEqual({ scrip: 0, tape: 0, free: true });
    }

    expect(computeReconfigureCost(11)).toEqual({ scrip: 55, tape: 0, free: false });
    expect(computeReconfigureCost(20)).toEqual({ scrip: 190, tape: 0, free: false });
    expect(computeReconfigureCost(30)).toEqual({ scrip: 340, tape: 0, free: false });

    expect(respec('hub', 10, 0)).toEqual({ profile: 'arc_technician', scrip: 0 });
    expect(respec('hub', 11, 55)).toEqual({ profile: 'arc_technician', scrip: 0 });
    expect(respec('hub', 11, 54)).toEqual({ profile: 'vanguard_breacher', scrip: 54 });
    expect(respec('reference', 3, 0)).toEqual({ profile: 'vanguard_breacher', scrip: 0 });
  });
});

describe('Vanguard Breacher live combat mechanics', () => {
  it('triggers Seismic Overdrive shockwave on stagger at Lv 16+ and NOT below Lv 16', () => {
    // Below Lv 16 (Lv 15): staggering primary target must NOT trigger seismic shockwave on neighbor.
    const sim15 = setupCombatSim('vanguard_breacher', 15);
    const p15 = playerPos(sim15);
    const primary15 = spawnEnemy(sim15, 'enforcer', p15.x + 2, p15.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const neighbor15 = spawnEnemy(sim15, 'enforcer', p15.x + 4, p15.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const neighborHpBefore15 = hpOf(neighbor15);

    damageEnemy(sim15, primary15, 10, {
      crit: false,
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 400,
    });
    expect(must(primary15.get(Enemy)).state).toBe('stagger');
    expect(hpOf(neighbor15)).toBe(neighborHpBefore15);
    expect(sim15.events.some((ev) => ev.type === 'explosion')).toBe(false);

    // At Lv 16: staggering primary target triggers 4.5m seismic shockwave hitting neighbor.
    const sim16 = setupCombatSim('vanguard_breacher', 16);
    const p16 = playerPos(sim16);
    const primary16 = spawnEnemy(sim16, 'enforcer', p16.x + 2, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const neighbor16 = spawnEnemy(sim16, 'enforcer', p16.x + 4.5, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const neighborHpBefore16 = hpOf(neighbor16);

    damageEnemy(sim16, primary16, 15, {
      crit: false,
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 400,
    });
    expect(must(primary16.get(Enemy)).state).toBe('stagger');
    expect(hpOf(neighbor16)).toBeLessThan(neighborHpBefore16);
    expect(sim16.events.some((ev) => ev.type === 'explosion' && ev.radius === 4.5)).toBe(true);
  });

  it('applies close-range impact bonus at Lv 6+ and stagger vulnerability at Lv 16+', () => {
    const sim5 = setupCombatSim('vanguard_breacher', 5);
    const p5 = playerPos(sim5);
    const e5 = spawnEnemy(sim5, 'standin', p5.x + 1.5, p5.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const dmg5 = damageEnemy(sim5, e5, 10, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });

    const sim6 = setupCombatSim('vanguard_breacher', 6);
    const p6 = playerPos(sim6);
    const e6 = spawnEnemy(sim6, 'standin', p6.x + 1.5, p6.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const dmg6 = damageEnemy(sim6, e6, 10, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(dmg6).toBeGreaterThan(dmg5);

    // Stagger vulnerability (+25%) at Lv 16+
    const sim16 = setupCombatSim('vanguard_breacher', 16);
    const p16 = playerPos(sim16);
    const e16 = spawnEnemy(sim16, 'enforcer', p16.x + 6, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const normalDmg = damageEnemy(sim16, e16, 20, {
      crit: false,
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
    });
    e16.set(Enemy, { ...must(e16.get(Enemy)), state: 'stagger' });
    const staggeredDmg = damageEnemy(sim16, e16, 20, {
      crit: false,
      dirX: 1,
      dirZ: 0,
      knockback: 0,
      stagger: 0,
    });
    expect(staggeredDmg).toBeGreaterThan(normalDmg);
  });
});

describe('Arc Technician live combat mechanics', () => {
  it('chains arc damage to 2 nearby targets at Lv 6+, 4 targets at Lv 16+, and 0 targets below Lv 6', () => {
    // Lv 5: no arc chain
    const sim5 = setupCombatSim('arc_technician', 5);
    const p5 = playerPos(sim5);
    const primary5 = spawnEnemy(sim5, 'enforcer', p5.x + 2, p5.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const nearby5 = spawnEnemy(sim5, 'enforcer', p5.x + 4, p5.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const hp5Before = hpOf(nearby5);
    damageEnemy(sim5, primary5, 20, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 10 });
    expect(hpOf(nearby5)).toBe(hp5Before);

    // Lv 6: chains to 2 nearest targets (3rd untouched)
    const sim6 = setupCombatSim('arc_technician', 6);
    const p6 = playerPos(sim6);
    const primary6 = spawnEnemy(sim6, 'enforcer', p6.x + 2, p6.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const nearA6 = spawnEnemy(sim6, 'enforcer', p6.x + 3.2, p6.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const nearB6 = spawnEnemy(sim6, 'enforcer', p6.x + 4.2, p6.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const nearC6 = spawnEnemy(sim6, 'enforcer', p6.x + 5.2, p6.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const hpA6 = hpOf(nearA6);
    const hpB6 = hpOf(nearB6);
    const hpC6 = hpOf(nearC6);
    damageEnemy(sim6, primary6, 20, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 10 });
    expect(hpOf(nearA6)).toBeLessThan(hpA6);
    expect(hpOf(nearB6)).toBeLessThan(hpB6);
    expect(hpOf(nearC6)).toBe(hpC6);

    // Lv 16: chains to 4 nearest targets (2 base + 2 extra)
    const sim16 = setupCombatSim('arc_technician', 16);
    const p16 = playerPos(sim16);
    const primary16 = spawnEnemy(sim16, 'enforcer', p16.x + 2, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const targets16 = [3.0, 3.6, 4.2, 4.8, 5.4].map((offset) =>
      spawnEnemy(sim16, 'enforcer', p16.x + offset, p16.z, {
        pack: 1,
        elite: false,
        level: 1,
        awake: true,
      }),
    );
    const before16 = targets16.map((t) => hpOf(t));
    damageEnemy(sim16, primary16, 20, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 10 });
    for (let i = 0; i < 4; i++) {
      expect(hpOf(must(targets16[i]))).toBeLessThan(must(before16[i]));
    }
    expect(hpOf(must(targets16[4]))).toBe(must(before16[4]));
  });

  it('refunds energy on stagger ailment at Lv 6+ and triggers Harmonic Overload detonation at Lv 16+', () => {
    const sim16 = setupCombatSim('arc_technician', 16);
    const pe16 = player(sim16);
    pe16.set(Player, { ...playerRec(sim16), energy: 40 });
    const pos = must(pe16.get(Position));
    const target = spawnEnemy(sim16, 'enforcer', pos.x + 2, pos.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    const bystander = spawnEnemy(sim16, 'enforcer', pos.x + 4, pos.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });

    // Hit 1 triggers stagger -> refunds 8 energy
    damageEnemy(sim16, target, 10, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 400 });
    expect(playerRec(sim16).energy).toBe(48);

    // 3 more hits reach 4 capacitor stacks -> Harmonic Overload detonation emits 'static' event
    sim16.events.length = 0;
    const hpBeforeDetonation = hpOf(bystander);
    for (let i = 0; i < 3; i++) {
      damageEnemy(sim16, target, 10, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    }
    expect(sim16.events.some((ev) => ev.type === 'static' && ev.radius === 4.5)).toBe(true);
    expect(hpOf(bystander)).toBeLessThan(hpBeforeDetonation);
  });
});

describe('Optic Marksman live combat mechanics', () => {
  it('executes non-boss targets below 20% HP at Lv 16+ and NOT below Lv 16', () => {
    // Lv 15: does NOT execute a low-HP target
    const sim15 = setupCombatSim('optic_marksman', 15);
    const p15 = playerPos(sim15);
    const e15 = spawnEnemy(sim15, 'enforcer', p15.x + 5, p15.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    e15.set(Health, { hp: 18, max: 100 });
    damageEnemy(sim15, e15, 6, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(e15.has(Enemy)).toBe(true);
    expect(hpOf(e15)).toBeGreaterThan(0);

    // Lv 16: executes non-boss target at <= 20% HP
    const sim16 = setupCombatSim('optic_marksman', 16);
    const p16 = playerPos(sim16);
    const e16 = spawnEnemy(sim16, 'enforcer', p16.x + 5, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    e16.set(Health, { hp: 18, max: 100 });
    damageEnemy(sim16, e16, 6, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(e16.has(Enemy)).toBe(false);

    // Lv 16: does NOT instant-execute a boss ('understudy') below 20% HP
    const boss = spawnEnemy(sim16, 'understudy', p16.x + 5, p16.z, {
      pack: 2,
      elite: false,
      level: 1,
      awake: true,
    });
    boss.set(Health, { hp: 100, max: 1400 });
    damageEnemy(sim16, boss, 12, { crit: false, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(boss.has(Enemy)).toBe(true);
    expect(hpOf(boss)).toBeGreaterThan(0);
  });

  it('resets dodge cooldown on crit kill at Lv 16+ and NOT below Lv 16', () => {
    // Lv 15: crit kill does NOT reset dodge cooldown
    const sim15 = setupCombatSim('optic_marksman', 15);
    player(sim15).set(Player, { ...playerRec(sim15), dodgeCooldown: 30 });
    const p15 = playerPos(sim15);
    const e15 = spawnEnemy(sim15, 'standin', p15.x + 5, p15.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    e15.set(Health, { hp: 5, max: 22 });
    damageEnemy(sim15, e15, 25, { forceCrit: true, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(playerRec(sim15).dodgeCooldown).toBe(30);

    // Lv 16: crit kill resets dodge cooldown to 0
    const sim16 = setupCombatSim('optic_marksman', 16);
    player(sim16).set(Player, { ...playerRec(sim16), dodgeCooldown: 30 });
    const p16 = playerPos(sim16);
    const e16 = spawnEnemy(sim16, 'standin', p16.x + 5, p16.z, {
      pack: 1,
      elite: false,
      level: 1,
      awake: true,
    });
    e16.set(Health, { hp: 5, max: 22 });
    damageEnemy(sim16, e16, 25, { forceCrit: true, dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    expect(playerRec(sim16).dodgeCooldown).toBe(0);
  });
});

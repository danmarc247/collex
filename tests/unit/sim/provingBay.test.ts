import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { SimEvent } from '../../../src/sim/events';
import { deployToSector, step } from '../../../src/sim/step';
import { must } from '../../../src/sim/systems/internal';
import {
  applyPlayerDamageInBay,
  createProvingBay,
  damageProvingTarget,
  getProvingTelemetry,
  isInsideProvingBay,
  PROVING_BAY_CONSTANTS,
  PROVING_MODE_SPECS,
  PROVING_MODES,
  type ProvingPlayerState,
  resetProvingBay,
  selectProvingMode,
  snapshotProvingBay,
  stepProvingBay,
  tryUseStimInBay,
} from '../../../src/sim/systems/provingBay';
import { Position } from '../../../src/sim/traits';
import { actions, equipWeapon, makeSim, ofType, placePlayer, run } from './helpers';

function makePlayer(overrides?: Partial<ProvingPlayerState>): ProvingPlayerState {
  return {
    x: PROVING_BAY_CONSTANTS.defaultCenter.x,
    z: PROVING_BAY_CONSTANTS.defaultCenter.z,
    hp: 100,
    maxHp: 100,
    energy: 100,
    energyMax: 100,
    scrip: 450,
    stims: 3,
    dead: false,
    ...overrides,
  };
}

describe('Ballistics & Calibration Proving Bay (src/sim/systems/provingBay.ts)', () => {
  it('contains zero three/DOM/Math.random/Date.now references and runs deterministically at 60 Hz', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/sim/systems/provingBay.ts'), 'utf8');
    const codeOnly = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(codeOnly).not.toMatch(/\bfrom\s+['"]three\b/);
    expect(codeOnly).not.toMatch(/\bdocument\s*[.[]|\bwindow\s*[.[]|\bMath\.random\b|\bDate\.now\b/);
    expect(PROVING_BAY_CONSTANTS.fixedStepS).toBe(1 / 60);
    expect(PROVING_BAY_CONSTANTS.idleResetSteps).toBe(180);
    expect(PROVING_BAY_CONSTANTS.dpsWindowSteps).toBe(300);

    const runSequence = () => {
      const bay = createProvingBay({ seed: 7 });
      selectProvingMode(bay, 'three_pack_cluster');
      const targetId = bay.targets[0]?.id ?? '';
      damageProvingTarget(bay, targetId, {
        amount: 140,
        crit: true,
        ailments: { shock: 65, burn: 50 },
      });
      for (let i = 0; i < 45; i++) {
        stepProvingBay(bay, {
          hits: i === 20 ? [{ targetId, hit: { amount: 80, ailments: { shock: 65 } } }] : undefined,
        });
      }
      return snapshotProvingBay(bay);
    };

    expect(runSequence()).toEqual(runSequence());
  });

  it('supports all 3 selectable configurations with expected target counts and defense profiles', () => {
    const bay = createProvingBay();
    expect(PROVING_MODES).toEqual(['single_standin', 'three_pack_cluster', 'armored_elite']);

    // Default / single_standin
    selectProvingMode(bay, 'single_standin');
    expect(bay.targets).toHaveLength(1);
    const single = bay.targets[0];
    expect(single?.elite).toBe(false);
    expect(single?.armor).toBe(0);
    expect(single?.damageReduction).toBe(0);
    expect(single?.maxShield).toBe(0);
    expect(single?.maxHp).toBe(PROVING_MODE_SPECS.single_standin.maxHp);

    // three_pack_cluster
    selectProvingMode(bay, 'three_pack_cluster');
    expect(bay.targets).toHaveLength(3);
    for (const target of bay.targets) {
      expect(target.maxHp).toBe(PROVING_MODE_SPECS.three_pack_cluster.maxHp);
      expect(target.maxShield).toBe(PROVING_MODE_SPECS.three_pack_cluster.maxShield);
      expect(target.armor).toBeGreaterThan(0);
    }

    // armored_elite
    const simEvents: SimEvent[] = [];
    const modeEvents = selectProvingMode(bay, 'armored_elite', simEvents);
    expect(modeEvents.some((e) => e.type === 'provingModeChanged' && e.mode === 'armored_elite')).toBe(true);
    expect(simEvents.some((e) => e.type === 'bark')).toBe(true);
    expect(bay.targets).toHaveLength(1);
    const elite = bay.targets[0];
    expect(elite?.elite).toBe(true);
    expect(elite?.armor).toBe(PROVING_MODE_SPECS.armored_elite.armor);
    expect(elite?.damageReduction).toBe(PROVING_MODE_SPECS.armored_elite.damageReduction);
    expect(elite?.ailmentResistance).toBe(PROVING_MODE_SPECS.armored_elite.ailmentResistance);
    expect(elite?.maxShield).toBe(PROVING_MODE_SPECS.armored_elite.maxShield);
  });

  it('applies armor/damage reduction, shield-first absorption, and 6-tick hit-flash', () => {
    const unarmoredBay = createProvingBay({ initialMode: 'single_standin' });
    const eliteBay = createProvingBay({ initialMode: 'armored_elite' });

    const singleId = unarmoredBay.targets[0]?.id ?? '';
    const eliteId = eliteBay.targets[0]?.id ?? '';

    const hitSingle = damageProvingTarget(unarmoredBay, singleId, { amount: 200 });
    const hitElite = damageProvingTarget(eliteBay, eliteId, { amount: 200 });

    expect(hitSingle.effectiveDamage).toBe(200);
    expect(hitSingle.shieldAbsorbed).toBe(0);
    expect(hitSingle.hpDamage).toBe(200);

    // Armored elite mitigates damage and absorbs into shield before HP
    expect(hitElite.effectiveDamage).toBeLessThan(hitSingle.effectiveDamage);
    expect(hitElite.shieldAbsorbed).toBe(hitElite.effectiveDamage);
    expect(hitElite.hpDamage).toBe(0);
    expect(eliteBay.targets[0]?.hp).toBe(eliteBay.targets[0]?.maxHp);
    expect(eliteBay.targets[0]?.shield).toBe((eliteBay.targets[0]?.maxShield ?? 0) - hitElite.shieldAbsorbed);

    // Hit-flash lasts 6 simulation steps
    expect(unarmoredBay.targets[0]?.hitFlashSteps).toBe(6);
    for (let i = 0; i < 5; i++) {
      stepProvingBay(unarmoredBay);
      expect(unarmoredBay.targets[0]?.hitFlashSteps).toBe(5 - i);
    }
    stepProvingBay(unarmoredBay);
    expect(unarmoredBay.targets[0]?.hitFlashSteps).toBe(0);
  });

  it('auto-resets dummy HP, shield, and lingering ailments after 180 idle steps, and resets immediately via console', () => {
    const bay = createProvingBay({ initialMode: 'armored_elite' });
    const targetId = bay.targets[0]?.id ?? '';

    // Deal enough damage to break shield and chip HP, plus build/proc an ailment
    damageProvingTarget(bay, targetId, {
      amount: 2000,
      ailments: { burn: 240, corrosive: 80 },
    });
    const target = bay.targets[0];
    expect(target?.shield).toBe(0);
    expect(target?.hp).toBeLessThan(target?.maxHp ?? 0);
    expect(target?.ailmentActiveSteps.burn).toBeGreaterThan(0);
    expect(target?.ailmentBuildup.corrosive).toBe(40); // 80 * (1 - 0.5 resist)

    // Advance 179 idle steps -> must NOT have reset yet
    for (let i = 0; i < 179; i++) {
      const res = stepProvingBay(bay);
      expect(res.resetTriggered).toBe(false);
    }
    expect(bay.idleSteps).toBe(179);
    expect(target?.hp).toBeLessThan(target?.maxHp ?? 0);
    expect(target?.ailmentBuildup.corrosive).toBe(40);

    // 180th idle step triggers automatic reset
    const simEvents: SimEvent[] = [];
    const resetStep = stepProvingBay(bay, undefined, simEvents);
    expect(resetStep.resetTriggered).toBe(true);
    expect(resetStep.events.some((e) => e.type === 'provingReset' && e.reason === 'idle_timeout')).toBe(true);
    expect(simEvents.some((e) => e.type === 'bark')).toBe(true);
    expect(target?.hp).toBe(target?.maxHp);
    expect(target?.shield).toBe(target?.maxShield);
    expect(target?.ailmentBuildup.corrosive).toBe(0);
    expect(target?.ailmentActiveSteps.burn).toBe(0);
    expect(bay.idleSteps).toBe(0);

    // Instant reset via console trigger
    damageProvingTarget(bay, targetId, { amount: 500, ailments: { shock: 100 } });
    expect(target?.shield).toBeLessThan(target?.maxShield ?? 0);
    const consoleReset = resetProvingBay(bay);
    expect(consoleReset.some((e) => e.type === 'provingReset' && e.reason === 'console_reset')).toBe(true);
    expect(target?.hp).toBe(target?.maxHp);
    expect(target?.shield).toBe(target?.maxShield);
    expect(target?.ailmentBuildup.shock).toBe(0);
    expect(getProvingTelemetry(bay).totalHits).toBe(0);
  });

  it('tracks rolling 5-second (300-step) DPS, peak crit, total hits, and ailment procs with SimEvent emission', () => {
    const bay = createProvingBay({ initialMode: 'single_standin' });
    const targetId = bay.targets[0]?.id ?? '';
    const simEvents: SimEvent[] = [];

    // Hit 1 at tick 0: 150 non-crit + 60 shock buildup
    const h1 = damageProvingTarget(bay, targetId, { amount: 150, ailments: { shock: 60 } }, simEvents);
    expect(h1.telemetry.totalHits).toBe(1);
    expect(h1.telemetry.peakCrit).toBe(0);
    expect(h1.telemetry.rollingDps).toBe(30); // 150 / 5s = 30 DPS
    expect(simEvents).toHaveLength(1);
    expect(simEvents[0]).toMatchObject({ type: 'hit', amount: 150, crit: false, player: false });

    // Hit 2 at tick 60: 250 crit + 60 shock buildup -> procs shock (total 120 >= 100)
    for (let i = 0; i < 60; i++) stepProvingBay(bay);
    const h2 = damageProvingTarget(
      bay,
      targetId,
      { amount: 250, crit: true, ailments: { shock: 60 } },
      simEvents,
    );
    expect(h2.proccedAilments).toEqual(['shock']);
    expect(h2.telemetry.totalHits).toBe(2);
    expect(h2.telemetry.totalCritHits).toBe(1);
    expect(h2.telemetry.peakCrit).toBe(250);
    expect(h2.telemetry.rollingDps).toBe(80); // (150 + 250) / 5s = 80 DPS
    expect(h2.telemetry.activeAilments).toContain('shock');
    expect(h2.telemetry.ailmentProcs.shock).toBe(1);
    expect(h2.telemetry.totalAilmentProcs).toBe(1);
    expect(h2.events.some((e) => e.type === 'provingTelemetry')).toBe(true);
    expect(simEvents.some((e) => e.type === 'static')).toBe(true);

    // Hit 3 at tick 120: smaller crit (180) must NOT overwrite peakCrit (250)
    for (let i = 0; i < 60; i++) stepProvingBay(bay);
    const h3 = damageProvingTarget(bay, targetId, { amount: 180, crit: true });
    expect(h3.telemetry.peakCrit).toBe(250);
    expect(h3.telemetry.totalHits).toBe(3);
    expect(h3.telemetry.rollingDps).toBe(116); // (150 + 250 + 180) / 5s = 116 DPS

    // Step to tick 300 (300 steps after hit 1): hit 1 drops out of rolling window
    for (let i = 0; i < 180; i++) stepProvingBay(bay);
    expect(getProvingTelemetry(bay).rollingDps).toBe(86); // (250 + 180) / 5s = 86 DPS

    // Step 120 more ticks to tick 420: all hits aged out -> rollingDps is 0
    for (let i = 0; i < 120; i++) stepProvingBay(bay);
    const finalTel = getProvingTelemetry(bay);
    expect(finalTel.rollingDps).toBe(0);
    expect(finalTel.peakCrit).toBe(250);
    expect(finalTel.totalHits).toBe(3);
  });

  it('enforces zero-penalty bay flags: no stim consumption, prevents death/scrip loss, and rapidly restores energy on exit', () => {
    const bay = createProvingBay();
    const insideX = PROVING_BAY_CONSTANTS.defaultCenter.x;
    const insideZ = PROVING_BAY_CONSTANTS.defaultCenter.z;
    const outsideX = PROVING_BAY_CONSTANTS.defaultEntrance.x - 3;
    const outsideZ = PROVING_BAY_CONSTANTS.defaultEntrance.z;

    expect(isInsideProvingBay(bay, insideX, insideZ)).toBe(true);
    expect(isInsideProvingBay(bay, outsideX, outsideZ)).toBe(false);

    // Step inside bay -> safety flags active
    const inStep = stepProvingBay(bay, {
      player: { x: insideX, z: insideZ, energy: 20, energyMax: 100 },
    });
    expect(inStep.safety).toEqual({
      inBay: true,
      noStimConsumption: true,
      noDeathPenalty: true,
      noScripLoss: true,
      rapidEnergyRestore: false,
    });
    expect(inStep.playerEnergy).toBe(20);

    // Stim usage inside bay heals without decrementing stims
    const woundedPlayer = makePlayer({ x: insideX, z: insideZ, hp: 40, stims: 3 });
    const simEvents: SimEvent[] = [];
    const stimInBay = tryUseStimInBay(bay, woundedPlayer, 0.45, simEvents);
    expect(stimInBay.used).toBe(true);
    expect(stimInBay.consumed).toBe(false);
    expect(stimInBay.player.stims).toBe(3);
    expect(stimInBay.player.hp).toBe(85);
    expect(simEvents.some((e) => e.type === 'stim')).toBe(true);

    // Fatal damage inside bay prevents death & scrip loss, restores full HP, and resets player to bay entrance
    const fatalInside = applyPlayerDamageInBay(
      bay,
      makePlayer({ x: insideX, z: insideZ, hp: 30, maxHp: 100, scrip: 900 }),
      250,
      simEvents,
    );
    expect(fatalInside.deathPrevented).toBe(true);
    expect(fatalInside.scripLost).toBe(0);
    expect(fatalInside.teleportedToEntrance).toBe(true);
    expect(fatalInside.player.dead).toBe(false);
    expect(fatalInside.player.hp).toBe(100);
    expect(fatalInside.player.scrip).toBe(900);
    expect(fatalInside.player.x).toBe(bay.entrance.x);
    expect(fatalInside.player.z).toBe(bay.entrance.z);
    expect(simEvents.some((e) => e.type === 'bark')).toBe(true);

    // Stepping outside bay activates rapid energy restoration (2/step = 120/s)
    let energy = 20;
    const exitStep1 = stepProvingBay(bay, {
      player: { x: outsideX, z: outsideZ, energy, energyMax: 100 },
    });
    expect(exitStep1.safety.inBay).toBe(false);
    expect(exitStep1.safety.noStimConsumption).toBe(false);
    expect(exitStep1.safety.rapidEnergyRestore).toBe(true);
    energy = exitStep1.playerEnergy ?? energy;
    expect(energy).toBe(22);

    // Remaining 39 steps restore energy to 100 in 40 steps (< 0.7s)
    let restoredEventSeen = false;
    for (let i = 0; i < 39; i++) {
      const s = stepProvingBay(bay, {
        player: { x: outsideX, z: outsideZ, energy, energyMax: 100 },
      });
      energy = s.playerEnergy ?? energy;
      if (s.events.some((e) => e.type === 'provingSafetyTrigger' && e.reason === 'energy_restored')) {
        restoredEventSeen = true;
      }
    }
    expect(energy).toBe(100);
    expect(restoredEventSeen).toBe(true);
    expect(bay.safety.rapidEnergyRestore).toBe(false);

    // Outside bay: stim consumes 1 and fatal damage kills normally
    const stimOutside = tryUseStimInBay(bay, makePlayer({ x: outsideX, z: outsideZ, hp: 50, stims: 3 }));
    expect(stimOutside.consumed).toBe(true);
    expect(stimOutside.player.stims).toBe(2);

    const fatalOutside = applyPlayerDamageInBay(bay, makePlayer({ x: outsideX, z: outsideZ, hp: 25 }), 100);
    expect(fatalOutside.deathPrevented).toBe(false);
    expect(fatalOutside.player.dead).toBe(true);
    expect(fatalOutside.player.hp).toBe(0);
  });

  it('produces deeply frozen, timestamp-free snapshots', () => {
    const bay = createProvingBay({ seed: 19, initialMode: 'three_pack_cluster' });
    const snap = snapshotProvingBay(bay);

    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.targets)).toBe(true);
    expect(Object.isFrozen(snap.telemetry)).toBe(true);
    expect(Object.isFrozen(snap.safety)).toBe(true);
    for (const t of snap.targets) {
      expect(Object.isFrozen(t)).toBe(true);
      expect(Object.isFrozen(t.ailmentBuildup)).toBe(true);
      expect(Object.isFrozen(t.ailmentActiveSteps)).toBe(true);
      expect(Object.isFrozen(t.ailmentProcs)).toBe(true);
    }
  });

  it('attaches live provingBay on Sim in hub, steps deterministically, and clears to null on deployToSector', () => {
    const runHubSequence = () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        expect(sim.provingBay).toBeTruthy();
        expect(sim.provingBay?.seed).toBe(7);
        expect(sim.provingBay?.tick).toBe(0);
        expect(sim.provingBay?.targets.length).toBeGreaterThanOrEqual(1);

        const pe = must((sim as SimInternal).player);
        pe.set(Position, {
          x: PROVING_BAY_CONSTANTS.defaultCenter.x,
          z: PROVING_BAY_CONSTANTS.defaultCenter.z,
        });

        const bay = must(sim.provingBay);
        const targetId = bay.targets[0]?.id ?? 'proving-single_standin-0';
        damageProvingTarget(bay, targetId, { amount: 250, crit: true }, sim.events);

        const actions = noActions();
        for (let i = 0; i < 10; i++) {
          step(sim, actions);
        }

        expect(bay.tick).toBe(10);
        expect(bay.safety.inBay).toBe(true);
        expect(getProvingTelemetry(bay).rollingDps).toBe(50);

        const snap = snapshotProvingBay(bay);

        deployToSector(sim, 'tenement');
        expect(sim.provingBay).toBeNull();
        return snap;
      } finally {
        destroySim(sim);
      }
    };

    const a = runHubSequence();
    const b = runHubSequence();
    expect(a).toEqual(b);

    const sectorSim = createSim({ seed: 7, scene: 'tenement' });
    try {
      expect(sectorSim.provingBay).toBeNull();
    } finally {
      destroySim(sectorSim);
    }
  });

  it('switches target presets via live proving_mode commands in step()', () => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    const bay = must(sim.provingBay);
    expect(bay.mode).toBe('single_standin');
    expect(bay.targets).toHaveLength(1);

    const switchCluster = actions({ commands: [{ type: 'proving_mode', mode: 'three_pack_cluster' }] });
    step(sim, switchCluster);
    expect(switchCluster.commands).toHaveLength(0);
    expect(bay.mode).toBe('three_pack_cluster');
    expect(bay.targets).toHaveLength(3);
    expect(bay.targets.every((t) => t.maxShield > 0 && t.armor > 0)).toBe(true);
    expect(sim.events.some((ev) => ev.type === 'bark' && ev.line.includes('Three-Pack Cluster'))).toBe(true);

    const switchElite = actions({ commands: [{ type: 'proving_mode', mode: 'armored_elite' }] });
    step(sim, switchElite);
    expect(bay.mode).toBe('armored_elite');
    expect(bay.targets).toHaveLength(1);
    expect(bay.targets[0]?.elite).toBe(true);
    expect(bay.targets[0]?.maxShield).toBe(PROVING_MODE_SPECS.armored_elite.maxShield);

    const switchSingle = actions({ commands: [{ type: 'proving_mode', mode: 'single_standin' }] });
    step(sim, switchSingle);
    expect(bay.mode).toBe('single_standin');
    expect(bay.targets).toHaveLength(1);
    expect(bay.targets[0]?.elite).toBe(false);
  });

  it('resolves live player melee swings against provingBay targets and climbs rolling 5s DPS', () => {
    const sim = makeSim({ seed: 7, scene: 'hub' });
    equipWeapon(sim, 'halberd');
    const bay = must(sim.provingBay);
    const target = must(bay.targets[0]);

    // Stand within halberd melee reach (~1.4m west of target) and aim directly at the dummy.
    placePlayer(sim, target.x - 1.4, target.z);
    const log = run(sim, actions({ attack: true, aimX: target.x, aimZ: target.z }), 30);

    const hits = ofType(log, 'hit').filter((h) => !h.ev.player && h.ev.target === target.entityId);
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(target.hp).toBeLessThan(target.maxHp);
    const tel = getProvingTelemetry(bay);
    expect(tel.totalHits).toBeGreaterThanOrEqual(1);
    expect(tel.totalDamage).toBeGreaterThan(0);
    expect(tel.rollingDps).toBeGreaterThan(0);
  });

  it('resolves live player projectiles and skills against provingBay targets across presets', () => {
    const sim = makeSim({ seed: 13, scene: 'hub' });
    equipWeapon(sim, 'rifle');
    const bay = must(sim.provingBay);

    // Switch to 3-pack cluster and fire a rifle round directly at target 0.
    step(sim, actions({ commands: [{ type: 'proving_mode', mode: 'three_pack_cluster' }] }));
    const target = must(bay.targets[0]);
    placePlayer(sim, target.x - 2.6, target.z);
    const projLog = run(sim, actions({ attack: true, aimX: target.x, aimZ: target.z }), 20);

    const projHits = ofType(projLog, 'hit').filter((h) => !h.ev.player);
    expect(projHits.length).toBeGreaterThanOrEqual(1);
    expect(getProvingTelemetry(bay).totalHits).toBeGreaterThanOrEqual(1);
    expect(getProvingTelemetry(bay).rollingDps).toBeGreaterThan(0);
    expect(target.shield).toBeLessThan(target.maxShield);

    // Switch to Arc Technician chassis so arc_discharge is eligible, then assign and cast it inside range of the cluster.
    step(
      sim,
      actions({
        commands: [
          { type: 'respec_chassis', profileId: 'arc_technician' },
          { type: 'assign_skill', slot: 0, skillId: 'arc_discharge' },
        ],
      }),
    );
    const preSkillHits = getProvingTelemetry(bay).totalHits;
    const castLog = run(sim, actions({ skill1: true, aimX: target.x, aimZ: target.z }), 1);
    const activeLog = run(sim, actions({ aimX: target.x, aimZ: target.z }), 12);
    const skillHits = [...castLog, ...activeLog].filter(
      (entry) => (entry.ev as { type: string }).type === 'skillHit',
    );
    expect(skillHits.length).toBeGreaterThanOrEqual(1);
    expect(getProvingTelemetry(bay).totalHits).toBeGreaterThan(preSkillHits);
  });
});

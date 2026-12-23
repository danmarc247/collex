import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMusicHookController,
  type MusicIntensityState,
  type MusicLoopDriver,
  type MusicState,
  type MusicStateTransition,
  resolveMusicState,
} from '../../../src/engine/audio/musicHook';
import { type Actions, noActions } from '../../../src/sim/actions';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { deployToSector, step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { BOSS_PHASE_SHIFT_INVULN_TICKS, getLiveBossState } from '../../../src/sim/systems/bossChoreography';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { deploySector1Zone, getSector1FloorDescent } from '../../../src/sim/systems/flow';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';
import type { Sector1ZoneId } from '../../../src/sim/systems/sectorProgress';
import {
  createZoneTensionInput,
  createZoneTensionState,
  sampleLiveZoneTension,
} from '../../../src/sim/systems/zoneTension';
import { Enemy, Health, Position } from '../../../src/sim/traits';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 101): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function killAllLiveEnemies(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy)]) {
    damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

function standAtExitAndInteract(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) throw new Error('missing player');
  pe.set(Position, { x: sim.level.exit.x, z: sim.level.exit.z });
  const a: Actions = noActions();
  a.interact = true;
  step(sim, a);
}

function clearZoneCompletely(sim: SimInternal, zoneId: Sector1ZoneId): void {
  const deployed = deploySector1Zone(sim, zoneId);
  expect(deployed.ok).toBe(true);
  const descent = getSector1FloorDescent(sim);
  if (!descent) throw new Error(`missing descent for ${zoneId}`);

  while (descent.currentFloor < descent.totalFloors) {
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent.descentGateOpen).toBe(true);
    standAtExitAndInteract(sim);
  }

  killAllLiveEnemies(sim);
  step(sim, noActions());
  for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) {
    step(sim, noActions());
  }
  expect(descent.floorStatus).toBe('boss_active');
  killAllLiveEnemies(sim);
  step(sim, noActions());
  expect(descent.floorStatus).toBe('zone_cleared');
  standAtExitAndInteract(sim);
}

function findBossEntity(sim: SimInternal) {
  for (const e of sim.world.query(Enemy, Health)) {
    const E = e.get(Enemy);
    const h = e.get(Health);
    if (!E || !h || h.hp <= 0 || E.state === 'dead') continue;
    if (E.kind === 'understudy' || E.pack === 9999) {
      return e;
    }
  }
  return null;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) {
    destroySim(sim);
  }
});

describe('Live Zone Tension & MusicHook State Transitions', () => {
  it('ramps tension across Floors 1 -> 5, peaks in Boss Climax phases, and transitions musicHook ambient -> tension -> boss_climax -> victory', () => {
    const sim = makeTestSim(101);
    const inputBuf = createZoneTensionInput();
    const stateBuf = createZoneTensionState();
    const initialVisualHintsRef = stateBuf.visualHints;
    const initialAudioHintsRef = stateBuf.audioHints;

    const observedStates: MusicIntensityState[] = [];
    const observedTransitions: MusicStateTransition[] = [];
    const driver: MusicLoopDriver = {
      update: vi.fn((s: MusicIntensityState) => {
        observedStates.push({ ...s });
      }),
      onTransition: vi.fn((t: MusicStateTransition) => {
        observedTransitions.push(t);
      }),
      dispose: vi.fn(),
    };
    const musicHook = createMusicHookController(driver);

    let prevSyncKey = '';
    const syncLive = (): { inCombat: boolean; musicState: MusicState } => {
      const beforeSummary = summarize(sim);
      const inCombat = sampleLiveZoneTension(sim, inputBuf, stateBuf);
      // Verify sampling never mutates simulation state and performs zero nested object allocations.
      expect(summarize(sim)).toEqual(beforeSummary);
      expect(stateBuf.visualHints).toBe(initialVisualHintsRef);
      expect(stateBuf.audioHints).toBe(initialAudioHintsRef);

      const musicState = resolveMusicState(stateBuf.band, inCombat);
      const bossActive = stateBuf.band === 'boss_climax';
      const syncKey = `${stateBuf.band}|${stateBuf.tension}|${inputBuf.floorIndex}|${inputBuf.totalFloors}|${bossActive}|${inputBuf.bossPhase}|${musicState}`;
      if (syncKey !== prevSyncKey) {
        prevSyncKey = syncKey;
        musicHook.update({
          band: stateBuf.band,
          tension: stateBuf.tension,
          floorIndex: inputBuf.floorIndex,
          totalFloors: inputBuf.totalFloors,
          bossActive,
          bossPhase: inputBuf.bossPhase,
          musicState,
        });
      }
      return { inCombat, musicState };
    };

    // 1. Hub starts calm in ambient.
    const hubSync = syncLive();
    expect(hubSync.inCombat).toBe(false);
    expect(hubSync.musicState).toBe('ambient');
    expect(stateBuf.tension).toBe(0);
    expect(stateBuf.band).toBe('recon');

    // Unlock 5-floor cyanotype_vault by clearing Zone 1 (3 floors) and Zone 2 (4 floors).
    clearZoneCompletely(sim, 'corroded_noir');
    clearZoneCompletely(sim, 'subdeck_media');

    // Reset musicHook back to clean hub ambient before testing the 5-floor cyanotype_vault ramp.
    musicHook.dispose();
    observedStates.length = 0;
    observedTransitions.length = 0;
    prevSyncKey = '';
    musicHook.setDriver(driver);
    syncLive();
    expect(musicHook.getMusicState()).toBe('ambient');

    // 2. Deploy into cyanotype_vault (fixed 5 floors) and verify Floors 1 -> 5 ramp.
    const z3 = deploySector1Zone(sim, 'cyanotype_vault');
    expect(z3.ok).toBe(true);
    expect(z3.totalFloors).toBe(5);
    expect(z3.currentFloor).toBe(1);

    const floorBaselines: Array<{
      floor: number;
      tension: number;
      band: string;
      musicState: MusicState;
      fogDensityMult: number;
      subBassRumble: number;
    }> = [];

    const descent = getSector1FloorDescent(sim);
    if (!descent) throw new Error('missing cyanotype_vault descent');

    for (let floor = 1; floor <= 5; floor++) {
      expect(descent.currentFloor).toBe(floor);
      const res = syncLive();
      expect(res.inCombat).toBe(true);
      floorBaselines.push({
        floor,
        tension: stateBuf.tension,
        band: stateBuf.band,
        musicState: res.musicState,
        fogDensityMult: stateBuf.visualHints.fogDensityMult,
        subBassRumble: stateBuf.audioHints.subBassRumble,
      });

      if (floor < 5) {
        killAllLiveEnemies(sim);
        step(sim, noActions());
        expect(descent.descentGateOpen).toBe(true);
        standAtExitAndInteract(sim);
      }
    }

    expect(floorBaselines.map((b) => b.band)).toEqual([
      'recon',
      'escalating',
      'compressed',
      'compressed',
      'compressed',
    ]);
    expect(floorBaselines.map((b) => b.musicState)).toEqual([
      'ambient',
      'tension',
      'tension',
      'tension',
      'tension',
    ]);

    for (let i = 1; i < floorBaselines.length; i++) {
      const prev = floorBaselines[i - 1];
      const curr = floorBaselines[i];
      if (!prev || !curr) throw new Error('missing floor baseline');
      expect(curr.tension).toBeGreaterThan(prev.tension);
      expect(curr.fogDensityMult).toBeGreaterThan(prev.fogDensityMult);
      expect(curr.subBassRumble).toBeGreaterThan(prev.subBassRumble);
    }

    // 3. Clear Floor 5 hostiles -> enters Boss Telegraph (climaxPowerDip + alarmActive).
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent.floorStatus).toBe('boss_telegraphing');
    syncLive();
    expect(stateBuf.band).toBe('boss_telegraph');
    expect(stateBuf.tension).toBe(0.95);
    expect(stateBuf.visualHints.climaxPowerDip).toBe(true);
    expect(stateBuf.audioHints.alarmActive).toBe(true);
    expect(musicHook.getMusicState()).toBe('tension');

    // 4. Advance 120-step boss telegraph -> Zone Boss spawns -> Boss Climax Phase 1 -> 2 -> 3.
    for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) {
      step(sim, noActions());
    }
    expect(descent.floorStatus).toBe('boss_active');

    const boss = findBossEntity(sim);
    expect(boss).not.toBeNull();
    if (!boss) throw new Error('expected live Zone Boss entity');

    syncLive();
    expect(stateBuf.band).toBe('boss_climax');
    expect(musicHook.getMusicState()).toBe('boss_climax');
    expect(inputBuf.bossPhase).toBe(1);
    const phase1Tension = stateBuf.tension;
    expect(phase1Tension).toBe(0.96);

    const max = boss.get(Health)?.max;
    if (!max) throw new Error('expected boss Health');
    // A real hit, because the phase belongs to the fight and not to the health value.
    const hitTo = (share: number): void => {
      const live = getLiveBossState(sim.world, boss);
      if (live) live.invulnTicks = 0;
      boss.set(Health, { hp: Math.floor(max * share) + 1, max });
      damageEnemy(sim, boss, 1, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    };

    // The fight changes at 66 percent; the tension follows in the same step.
    hitTo(0.655);
    syncLive();
    expect(inputBuf.bossPhase).toBe(2);
    const phase2Tension = stateBuf.tension;
    expect(phase2Tension).toBe(0.98);
    expect(phase2Tension).toBeGreaterThan(phase1Tension);

    // Phase 3 from 33 percent: the highest tension
    hitTo(0.32);
    syncLive();
    expect(inputBuf.bossPhase).toBe(3);
    const phase3Tension = stateBuf.tension;
    expect(phase3Tension).toBe(1);
    expect(phase3Tension).toBeGreaterThan(phase2Tension);

    // 5. Defeat Zone Boss -> Extraction Relief & musicHook Victory transition.
    for (let i = 0; i < BOSS_PHASE_SHIFT_INVULN_TICKS; i++) step(sim, noActions());
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent.floorStatus).toBe('zone_cleared');
    syncLive();
    expect(stateBuf.band).toBe('extraction_relief');
    expect(stateBuf.tension).toBe(0.2);
    expect(stateBuf.visualHints.climaxPowerDip).toBe(false);
    expect(musicHook.getMusicState()).toBe('victory');

    // Verify exact MusicHook transition sequence: ambient -> tension -> boss_climax -> victory.
    expect(observedTransitions.map((t) => `${t.from}->${t.to}`)).toEqual([
      'ambient->tension',
      'tension->boss_climax',
      'boss_climax->victory',
    ]);
    expect(musicHook.getTransitionHistory()).toHaveLength(3);
    expect(observedStates.some((s) => s.bossActive && s.bossPhase === 3 && s.tension === 1)).toBe(true);

    musicHook.dispose();
  });

  it('ramps tension monotonically across Floors 1 -> 5 in endless stacks mode when Sector 1 descent is absent', () => {
    const sim = makeTestSim(202);
    const inputBuf = createZoneTensionInput();
    const stateBuf = createZoneTensionState();

    const tensions: number[] = [];
    const bands: string[] = [];

    for (let depth = 1; depth <= 5; depth++) {
      deployToSector(sim, 'stacks', depth);
      const inCombat = sampleLiveZoneTension(sim, inputBuf, stateBuf);
      expect(inCombat).toBe(true);
      expect(inputBuf.floorIndex).toBe(depth);
      expect(inputBuf.totalFloors).toBe(5);
      tensions.push(stateBuf.tension);
      bands.push(stateBuf.band);
    }

    expect(bands).toEqual(['recon', 'escalating', 'compressed', 'compressed', 'compressed']);
    for (let i = 1; i < tensions.length; i++) {
      const prev = tensions[i - 1];
      const curr = tensions[i];
      if (prev === undefined || curr === undefined) throw new Error('missing stack tension');
      expect(curr).toBeGreaterThan(prev);
    }
  });
});

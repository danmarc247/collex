/** The boss bar: a new object only when one of the shown values has changed. */
import {
  resolveSector1BossPhase,
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_VULNERABILITY_MULT,
  type Sector1BossPhase,
  type Sector1BossStatus,
} from '../../sim/ai/bossChoreography';
import { ENEMY } from '../../sim/tuning';
import { bossDisplayName } from '../hud/bossName';
import type { BossHudState } from '../hud/state';
import type { ActiveBoss } from './enemies';

const NO_HAZARD_ZONES = Object.freeze([]);

function bossStatus(state: string, staggered: boolean): Sector1BossStatus {
  if (staggered) return 'staggered';
  switch (state) {
    case 'windup':
      return 'windup';
    case 'strike':
      return 'active';
    case 'recover':
      return 'recovery';
    default:
      return 'idle';
  }
}

export function createBossFeed() {
  let shown: BossHudState | null = null;
  let lastId = -1;
  let lastHp = -1;
  let lastMaxHp = -1;
  let lastStagger = -1;
  let lastStaggered = false;
  let lastPhase: Sector1BossPhase = 0;
  let lastStatus: Sector1BossStatus = 'dormant';
  let lastArchetype = '';

  const reset = (): void => {
    shown = null;
    lastId = -1;
    lastHp = -1;
    lastMaxHp = -1;
    lastStagger = -1;
    lastStaggered = false;
    lastPhase = 0;
    lastStatus = 'dormant';
    lastArchetype = '';
  };

  return {
    read(boss: ActiveBoss, tilesetId: string | undefined): BossHudState | null {
      if (boss.id === -1) {
        if (shown !== null) reset();
        return shown;
      }
      const phase = resolveSector1BossPhase(boss.hp, boss.maxHp);
      const status = bossStatus(boss.state, boss.staggered);
      const archetype = boss.archetypeId ?? '';
      if (
        shown &&
        lastId === boss.id &&
        lastHp === boss.hp &&
        lastMaxHp === boss.maxHp &&
        lastStagger === boss.stagger &&
        lastStaggered === boss.staggered &&
        lastPhase === phase &&
        lastStatus === status &&
        lastArchetype === archetype
      ) {
        return shown;
      }
      lastId = boss.id;
      lastHp = boss.hp;
      lastMaxHp = boss.maxHp;
      lastStagger = boss.stagger;
      lastStaggered = boss.staggered;
      lastPhase = phase;
      lastStatus = status;
      lastArchetype = archetype;
      const id = boss.archetypeId && boss.archetypeId !== 'understudy' ? boss.archetypeId : SECTOR1_BOSS_ID;
      shown = {
        id: id as typeof SECTOR1_BOSS_ID,
        name: bossDisplayName(boss.archetypeId, tilesetId, SECTOR1_BOSS_NAME) as typeof SECTOR1_BOSS_NAME,
        active: true,
        defeated: false,
        gateLocked: true,
        hp: boss.hp,
        maxHp: boss.maxHp,
        phase,
        status,
        remainingIntroSteps: 0,
        staggerGauge: boss.stagger,
        staggered: boss.staggered,
        remainingStaggerSteps: boss.staggered ? Math.max(0, ENEMY.staggerSteps - boss.stateSteps) : 0,
        vulnerabilityMultiplier: boss.staggered ? SECTOR1_BOSS_VULNERABILITY_MULT : 1,
        enraged: phase === 3,
        hazardZonesActive: false,
        hazardZones: NO_HAZARD_ZONES,
        currentTelegraph: null,
      };
      return shown;
    },
    reset,
  };
}

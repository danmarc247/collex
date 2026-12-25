/** The boss bar: a new object only when one of the shown values has changed. */

import {
  type BossHudState,
  type BossHudStatus,
  UNNAMED_BOSS_ID,
  UNNAMED_BOSS_NAME,
} from '../contracts/bossHudState';
import { bossDisplayName } from '../contracts/bossName';
import type { ActiveBoss } from './enemies';

function bossStatus(state: string, staggered: boolean): BossHudStatus {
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
  let lastPhase: BossHudState['phase'] = 0;
  let lastStatus: BossHudStatus = 'dormant';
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
      const phase = boss.phase;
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
      const id = boss.archetypeId && boss.archetypeId !== 'understudy' ? boss.archetypeId : UNNAMED_BOSS_ID;
      shown = {
        id,
        name: bossDisplayName(boss.archetypeId, tilesetId, UNNAMED_BOSS_NAME),
        level: boss.level,
        active: true,
        defeated: false,
        hp: boss.hp,
        maxHp: boss.maxHp,
        phase,
        status,
        staggerGauge: boss.stagger,
        staggered: boss.staggered,
        enraged: phase === 3,
      };
      return shown;
    },
    reset,
  };
}

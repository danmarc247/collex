/** Inside the bay the player cannot die and stims are not used up. */

import type { SimEvent } from '../../events';
import { isInsideProvingBay } from './bay';
import { pushEvent } from './telemetry';
import type {
  ProvingBayEvent,
  ProvingBayState,
  ProvingPlayerDamageResult,
  ProvingPlayerState,
  ProvingStimResult,
} from './types';
import { round1 } from './values';

/**
 * Applies incoming damage to the player while evaluating Proving Bay safety protections.
 * Inside the bay, fatal HP loss (`<= 0`) is intercepted: death and scrip loss are prevented,
 * HP is instantly restored to `maxHp`, and the player is safely reset to `bay.entrance`.
 */
export function applyPlayerDamageInBay(
  bay: ProvingBayState,
  player: ProvingPlayerState,
  incomingDamage: number,
  simEvents?: SimEvent[],
): ProvingPlayerDamageResult {
  const dmg = Math.max(0, round1(incomingDamage));
  const inBay = isInsideProvingBay(bay, player.x, player.z);

  if (inBay) {
    const projectedHp = round1(player.hp - dmg);
    if (projectedHp <= 0) {
      const safePlayer: ProvingPlayerState = {
        ...player,
        hp: player.maxHp,
        dead: false,
        x: bay.entrance.x,
        z: bay.entrance.z,
      };
      const safetyEv: ProvingBayEvent = {
        type: 'provingSafetyTrigger',
        tick: bay.tick,
        reason: 'fatal_hp_prevented',
      };
      pushEvent(bay, safetyEv);
      if (simEvents) {
        simEvents.push({
          type: 'hit',
          target: 0,
          x: player.x,
          z: player.z,
          amount: dmg,
          crit: false,
          player: true,
          killed: false,
        });
        simEvents.push({
          type: 'bark',
          speaker: 'PROVING-04',
          line: 'FATAL LOAD INTERCEPTED // INTEGRITY RESTORED AT BAY THRESHOLD.',
        });
      }
      return {
        player: safePlayer,
        damageTaken: dmg,
        deathPrevented: true,
        scripLost: 0,
        teleportedToEntrance: true,
        events: [safetyEv],
      };
    }

    if (simEvents && dmg > 0) {
      simEvents.push({
        type: 'hit',
        target: 0,
        x: player.x,
        z: player.z,
        amount: dmg,
        crit: false,
        player: true,
        killed: false,
      });
    }

    return {
      player: { ...player, hp: projectedHp, dead: false },
      damageTaken: dmg,
      deathPrevented: false,
      scripLost: 0,
      teleportedToEntrance: false,
      events: [],
    };
  }

  const nextHp = round1(Math.max(0, player.hp - dmg));
  const dead = nextHp <= 0;
  if (simEvents && dmg > 0) {
    simEvents.push({
      type: 'hit',
      target: 0,
      x: player.x,
      z: player.z,
      amount: dmg,
      crit: false,
      player: true,
      killed: dead,
    });
    if (dead) {
      simEvents.push({ type: 'playerDeath', x: player.x, z: player.z });
    }
  }

  return {
    player: { ...player, hp: nextHp, dead },
    damageTaken: dmg,
    deathPrevented: false,
    scripLost: 0,
    teleportedToEntrance: false,
    events: [],
  };
}

/**
 * Uses a stimpack with zero-consumption protection inside the Proving Bay.
 * Inside the bay, HP is healed without decrementing `player.stims`.
 */
export function tryUseStimInBay(
  bay: ProvingBayState,
  player: ProvingPlayerState,
  healShare = 0.45,
  simEvents?: SimEvent[],
): ProvingStimResult {
  const inBay = isInsideProvingBay(bay, player.x, player.z);
  if (player.dead || player.hp >= player.maxHp || player.stims <= 0) {
    return {
      player,
      used: false,
      consumed: false,
      healed: 0,
      events: [],
    };
  }

  const healAmount = round1(player.maxHp * Math.max(0, healShare));
  const nextHp = round1(Math.min(player.maxHp, player.hp + healAmount));
  const actualHeal = round1(nextHp - player.hp);

  const nextPlayer: ProvingPlayerState = {
    ...player,
    hp: nextHp,
    stims: inBay ? player.stims : player.stims - 1,
  };

  const events: ProvingBayEvent[] = [];
  if (inBay) {
    const safetyEv: ProvingBayEvent = {
      type: 'provingSafetyTrigger',
      tick: bay.tick,
      reason: 'stim_preserved',
    };
    events.push(safetyEv);
    pushEvent(bay, safetyEv);
  }

  if (simEvents) {
    simEvents.push({ type: 'stim' });
  }

  return {
    player: nextPlayer,
    used: true,
    consumed: !inBay,
    healed: actualHeal,
    events,
  };
}

/**
 * The first combination. At the level that opens combos the pair moves onto empty keys, and the first
 * fight after it shows one prompt to a beginner. Then the keys belong to the player alone: only this mark
 * is saved, everything else follows from the level. Spec: tactical-combat.
 */
import type { Sim } from '../../world/sim';
import { Position } from '../../world/traits';
import { AILMENT_COMBO_UNLOCK_LEVEL } from '../ailmentCombos/definitions.data';
import { isStarterPairSkill, STARTER_PAIR } from '../chassisSkillGrants';
import { awakeNear } from '../enemies/columns';
import { must, run, type SimInternal } from '../internal';
import { assignSkill, getSkillLoadout } from './loadout';
import type { SkillSlotIndex } from './types';

/** Steps the prompt stays when no Volatile Slag ends it before. */
const HINT_STEPS = 1200;
/** Above this level the player knows the skill panel, and the pair is no longer new. */
const LAST_HINT_LEVEL = AILMENT_COMBO_UNLOCK_LEVEL + 2;
/** An awake enemy this close, in metres, is a fight. */
const FIGHT_RANGE = 12;

interface StarterPairState {
  /** The prompt has shown, or is not for this player. */
  seen: boolean;
  /** The player decided against the pair: put another skill on a key, or took one of the pair off. */
  declined: boolean;
  /** The pair was offered to the keys since this game was loaded. */
  offered: boolean;
  left: number;
}

const worlds = new WeakMap<object, StarterPairState>();

function stateOf(sim: Sim): StarterPairState {
  let state = worlds.get(sim.world);
  if (!state) {
    state = { seen: false, declined: false, offered: false, left: 0 };
    worlds.set(sim.world, state);
  }
  return state;
}

export const comboHintSeen = (sim: Sim): boolean => stateOf(sim).seen;

export function restoreComboHint(sim: Sim, seen: unknown): void {
  worlds.set(sim.world, { seen: seen === true, declined: false, offered: false, left: 0 });
}

/** Call when the player, not gear or a save, puts `next` on a key that held `last`. */
export function noteKeyChoice(sim: Sim, last: string | null, next: string | null): void {
  if (next !== null) stateOf(sim).declined = !isStarterPairSkill(next);
  else if (last !== null && isStarterPairSkill(last)) stateOf(sim).declined = true;
}

/** Keys 0 to 3 of the two skills while the prompt shows, -1 for one that lies on no key. */
export interface ComboHint {
  readonly poisonSlot: number;
  readonly burnSlot: number;
}

export function readComboHint(sim: Sim): ComboHint | null {
  return stateOf(sim).left > 0 ? pairKeys(sim) : null;
}

function pairKeys(sim: Sim): ComboHint {
  const { slots } = getSkillLoadout(sim);
  const [poison, burn] = STARTER_PAIR;
  return {
    poisonSlot: slots.findIndex((s) => s.skillId === poison),
    burnSlot: slots.findIndex((s) => s.skillId === burn),
  };
}

/** The player left a skill of the pair off the keys on purpose. */
function unwanted(sim: Sim): boolean {
  const { poisonSlot, burnSlot } = pairKeys(sim);
  return stateOf(sim).declined && Math.min(poisonSlot, burnSlot) < 0;
}

/** Puts each skill of the pair on the first empty key. A bound key is never touched. */
function offerPair(sim: SimInternal): void {
  const loadout = getSkillLoadout(sim);
  for (const id of STARTER_PAIR) {
    if (loadout.slots.some((s) => s.skillId === id)) continue;
    const free = loadout.slots.findIndex((s) => s.skillId === null);
    if (free < 0) return;
    assignSkill(loadout, free as SkillSlotIndex, id);
  }
}

const sawSlag = (sim: SimInternal): boolean =>
  sim.events.some((e) => e.type === 'ailmentCombo' && e.combo === 'volatile_slag');

/** Runs at the end of a step, after XP and combos. */
export function starterPairStep(sim: SimInternal): void {
  const state = stateOf(sim);
  if (state.left > 0) state.left = sawSlag(sim) || unwanted(sim) ? 0 : state.left - 1;
  if (state.seen) return;
  const r = run(sim.world);
  if (r.level < AILMENT_COMBO_UNLOCK_LEVEL || r.flow !== 'playing' || !sim.player) return;
  if (!state.offered) {
    state.offered = true;
    offerPair(sim);
  }
  if (r.level > LAST_HINT_LEVEL) {
    state.seen = true;
    return;
  }
  if (r.scene === 'hub') return;
  const { x, z } = must(sim.player.get(Position));
  if (!awakeNear(sim, x, z, FIGHT_RANGE)) return;
  state.seen = true;
  if (!unwanted(sim)) state.left = HINT_STEPS;
}

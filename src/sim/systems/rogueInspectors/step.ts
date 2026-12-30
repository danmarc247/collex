/** The rival in play: one warning before contact, its technique, its challenge and its end. */
import { HEX_W } from '../../core';
import { NAV } from '../../tuning';
import { cellAt, UNREACHABLE } from '../../world/nav';
import { Clock, Enemy, Health, Position } from '../../world/traits';
import { isPaidEnemy } from '../campaignXp';
import { registerCombatHooks } from '../combatHooks';
import { emit, must, run, type SimInternal } from '../internal';
import { holdAttack } from '../supportRoles/state';
import { CHALLENGE_OF, INSPECTOR } from './inspectors.data';
import { countInspector, type InspectorState, inspectorState, setInspectorState } from './state';
import { breakOff, isUsing, stepTechnique } from './techniques';

/** Call once per step, after the enemies moved. */
export function rogueInspectorStep(sim: SimInternal): void {
  const st = inspectorState(sim);
  if (!st || st.beatenAt >= 0) return;
  const { tick } = must(sim.world.get(Clock));
  const e = st.entity;
  const E = sim.world.has(e) ? e.get(Enemy) : undefined;
  if (!E || E.state === 'dead' || (e.get(Health)?.hp ?? 0) <= 0) {
    end(sim, st, tick);
    return;
  }
  const at = must(e.get(Position));
  st.x = at.x;
  st.z = at.z;
  const player = sim.player?.get(Position);
  if (!player || run(sim.world).flow !== 'playing') return;
  if (st.warnedAt < 0 && (E.awake || isClose(sim, at))) {
    st.warnedAt = tick;
    emit(sim, { type: 'inspector', action: 'warn', x: at.x, z: at.z });
  }
  if (E.awake && st.contactAt < 0) st.contactAt = tick;
  watchChallenge(sim, st, tick);

  const t = st.technique;
  if (st.warnedAt >= 0 && t.cooldown > 0) t.cooldown--;
  if (!E.awake || E.state === 'stagger' || E.state === 'frozen') {
    breakOff(sim, e, t);
    return;
  }
  const ready = t.cooldown <= 0 && E.state !== 'windup' && E.state !== 'strike';
  const floorDamage = sim.enemyExtra.get(e)?.floorDamage ?? 1;
  const who = { entity: e, kind: E.kind, level: E.level, floorDamage, x: at.x, z: at.z };
  stepTechnique(sim, t, who, player, ready, tick);
  // One announced attack at a time: its own blow waits until the technique is over.
  if (isUsing(t) && sim.world.has(e)) {
    const now = must(e.get(Enemy));
    holdAttack(now);
    e.set(Enemy, now);
  }
}

/** By the way a player would walk, so that nobody is announced through a wall. */
function isClose(sim: SimInternal, at: { x: number; z: number }): boolean {
  const cost = sim.nav.dist[cellAt(sim.nav, at.x, at.z)] ?? UNREACHABLE;
  return cost !== UNREACHABLE && (cost / NAV.straight) * HEX_W <= INSPECTOR.warnWalk;
}

function watchChallenge(sim: SimInternal, st: InspectorState, tick: number): void {
  if (st.missed || st.contactAt < 0) return;
  const challenge = CHALLENGE_OF[st.roll.technique];
  if (challenge === 'quick') st.missed = tick - st.contactAt > INSPECTOR.quickSteps;
  else if (challenge === 'dry') st.missed = sim.events.some((ev) => ev.type === 'stim');
}

/** It counts when the floor paid for it. A rival that a debug command removed was not beaten. */
function end(sim: SimInternal, st: InspectorState, tick: number): void {
  if (!isPaidEnemy(sim, st.entity)) {
    setInspectorState(sim, undefined);
    return;
  }
  st.beatenAt = tick;
  countInspector(sim, !st.missed);
  emit(sim, { type: 'inspector', action: st.missed ? 'beaten' : 'met', x: st.x, z: st.z });
}

registerCombatHooks({
  /** Changes nothing: it is told of every hit of the rival that lands. */
  playerDamageMult(sim, source) {
    if (source === null) return 1;
    const st = inspectorState(sim);
    if (st?.entity === source && CHALLENGE_OF[st.roll.technique] === 'untouched') st.missed = true;
    return 1;
  },
});

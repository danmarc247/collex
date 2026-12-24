/** One zone, tried until it is clear: every try starts at the gate of the outpost. */

import { finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import type { Actions, Command } from '../../../../src/sim/world/actions';
import { cellAt } from '../../../../src/sim/world/nav';
import { Clock, Enemy, Health, Position, Run } from '../../../../src/sim/world/traits';
import { FINALE_ZONE } from '../../fixtures/campaignRoute';
import { descentOf } from '../../fixtures/campaignRun';
import { FinaleClock } from '../../fixtures/finaleClock';
import { arenaSeconds } from './bossGear';
import { visitOutpost } from './outpost';
import { Recorder, type VisitRecord } from './record';
import type { ScriptedPlayer } from './scriptedPlayer';

export const MAX_TRIES = 5;
const STEP_LIMIT = 60 * 60 * 60;
/** No enemy hit and no new floor for this long: the script is lost, or the way is shut. */
const LOST_STEPS = 60 * 180;

export interface Try extends VisitRecord {
  end: 'clear' | 'dead' | 'lost' | 'refused';
  /** Where a lost player stands and what it wants. */
  lostAt?: string;
  /** Operatives, opening, rings and fold. Excludes speech and the exposed core. */
  finaleTicks?: FinaleClock['ticks'];
}

export interface ZoneRow {
  zone: string;
  levelIn: number;
  levelOut: number;
  tries: Try[];
  /** The last boss fight again in an empty arena, in seconds; null when there was none or no end. */
  arena: { skills: number | null; weaponOnly: number | null };
}

export const levelOf = (p: ScriptedPlayer): number => p.sim.world.get(Run)?.level ?? 0;
const sceneOf = (p: ScriptedPlayer) => p.sim.world.get(Run)?.scene;

function finaleWords(p: ScriptedPlayer): Command[] {
  const phase = finaleRuntime(p.sim)?.finale.phase;
  if (phase === 'address') return [{ type: 'finale', say: 'address_done' }];
  return phase === 'pivot' ? [{ type: 'finale', say: 'raise' }] : [];
}

// Only retain six seconds, sampled twice per second. A final position alone
// cannot distinguish firing into cover from alternating between two paths.
function decision(p: ScriptedPlayer, step: number, a: Actions) {
  const { x, z } = p.position();
  return {
    step,
    at: [x, z],
    target: p.bot.target?.label,
    waypoint: p.bot.cachedPath[0],
    attack: a.attack,
    move: [a.moveX, a.moveZ],
    dodge: a.dodge,
  };
}

function whereabouts(p: ScriptedPlayer, decisions: ReturnType<typeof decision>[]): string {
  const { mode, target, stallTicks, cachedPath, blacklistedCells } = p.bot;
  const at = p.position();
  const nearby = [...p.sim.world.query(Enemy, Position)].map((e) => {
    const pos = e.get(Position);
    if (!pos) throw new Error('enemy lost its position during timeout capture');
    return { e, pos, distance: Math.hypot(pos.x - at.x, pos.z - at.z) };
  });
  nearby.sort((a, b) => a.distance - b.distance);
  return JSON.stringify({
    decisions,
    at: [at.x, at.z],
    mode,
    target,
    stallTicks,
    path: cachedPath.length,
    avoided: blacklistedCells.size,
    marked: p.strikesIn(),
    enemies: nearby.slice(0, 5).map(({ e, pos }) => ({
      id: Number(e),
      ...pos,
      kind: e.get(Enemy)?.kind,
      state: e.get(Enemy)?.state,
      health: e.get(Health)?.hp,
      way: p.sim.nav.dist[cellAt(p.sim.nav, pos.x, pos.z)],
    })),
    exitOpen: p.sim.world.get(Run)?.exitOpen,
  });
}

/** Enters through `gate` and plays until the outpost is reached again, the player dies or gets lost. */
export function tryZone(p: ScriptedPlayer, gate: Command, maxSteps = STEP_LIMIT): Try {
  p.play((a) => a.commands.push(gate));
  const recorder = new Recorder(p.sim);
  const finale = finaleRuntime(p.sim);
  const clock = finale ? new FinaleClock() : null;
  const done = (end: Try['end']): Try => ({
    ...recorder.record,
    end,
    ...(clock && { finaleTicks: clock.ticks }),
  });
  if (sceneOf(p) === 'hub') return done('refused');
  const decisions: ReturnType<typeof decision>[] = [];
  while (recorder.record.steps < maxSteps && recorder.idle < LOST_STEPS) {
    if (clock && finale) clock.count(finale);
    p.play((a) => {
      const words = finaleWords(p);
      if (words.length > 0) a.commands.push(...words);
      // The open core of the Pale Sovereign waits for an attack.
      if (finaleRuntime(p.sim)?.finale.core != null) a.attack = true;
      const step = recorder.record.steps + 1;
      if (step % 30 === 0) {
        if (decisions.length === 12) decisions.shift();
        decisions.push(decision(p, step, a));
      }
    });
    recorder.afterStep();
    if (p.sim.world.get(Run)?.flow === 'dead') return done('dead');
    if (sceneOf(p) === 'hub') return done('clear');
    recorder.record.floor = descentOf(p.sim)?.currentFloor ?? 1;
  }
  return { ...done('lost'), lostAt: whereabouts(p, decisions) };
}

function backToOutpost(p: ScriptedPlayer, end: Try['end']): void {
  p.play((a) => a.commands.push(end === 'dead' ? { type: 'respawn' } : { type: 'travel', to: 'hub' }));
}

/** A failed zone ends the measurement. Later zones must never inherit gear from an assisted clear. */
export function playZone(p: ScriptedPlayer, zone: string, gate: () => Command): ZoneRow {
  const row: ZoneRow = {
    zone,
    levelIn: levelOf(p),
    levelOut: 0,
    tries: [],
    arena: { skills: null, weaponOnly: null },
  };
  while (row.tries.at(-1)?.end !== 'clear' && row.tries.length < MAX_TRIES) {
    visitOutpost(p);
    const attempt = tryZone(p, gate());
    row.tries.push(attempt);
    if (attempt.end === 'refused') break;
    if (attempt.end !== 'clear') backToOutpost(p, attempt.end);
  }
  row.levelOut = levelOf(p);
  const meeting = row.tries.at(-1)?.bosses.findLast((fight) => fight.zoneBoss)?.meeting;
  // The Pale Sovereign follows its own rules and only exists in the finale.
  if (meeting && zone !== FINALE_ZONE) {
    const seed = p.sim.world.get(Clock)?.seed ?? 0;
    row.arena.skills = arenaSeconds(meeting, seed, p.weapon, true);
    row.arena.weaponOnly = arenaSeconds(meeting, seed, p.weapon, false);
  }
  return row;
}

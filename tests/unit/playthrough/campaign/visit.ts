/** One zone, tried until it is clear: every try starts at the gate of the outpost. */
import type { Command } from '../../../../src/sim/actions';
import { finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import { Clock, Run } from '../../../../src/sim/traits';
import { FINALE_ZONE } from '../../fixtures/campaignRoute';
import { descentOf } from '../../fixtures/campaignRun';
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
}

export interface ZoneRow {
  zone: string;
  levelIn: number;
  levelOut: number;
  tries: Try[];
  /** The player could not die in the last try, because the five before it failed. */
  helped: boolean;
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

/** Enters through `gate` and plays until the outpost is reached again, the player dies or gets lost. */
export function tryZone(p: ScriptedPlayer, gate: Command, maxSteps = STEP_LIMIT): Try {
  p.play((a) => a.commands.push(gate));
  const recorder = new Recorder(p.sim);
  const done = (end: Try['end']): Try => ({ ...recorder.record, end });
  if (sceneOf(p) === 'hub') return done('refused');
  while (recorder.record.steps < maxSteps && recorder.idle < LOST_STEPS) {
    p.play((a) => {
      const words = finaleWords(p);
      if (words.length > 0) a.commands.push(...words);
      // The open core of the Pale Sovereign waits for an attack.
      if (finaleRuntime(p.sim)?.finale.core != null) a.attack = true;
    });
    recorder.afterStep();
    if (p.sim.world.get(Run)?.flow === 'dead') return done('dead');
    if (sceneOf(p) === 'hub') return done('clear');
    recorder.record.floor = descentOf(p.sim)?.currentFloor ?? 1;
  }
  return done('lost');
}

function backToOutpost(p: ScriptedPlayer, end: Try['end']): void {
  p.play((a) => a.commands.push(end === 'dead' ? { type: 'respawn' } : { type: 'travel', to: 'hub' }));
}

/** Up to five tries. If all fail, a sixth with a player who cannot die, so that the campaign goes on. */
export function playZone(p: ScriptedPlayer, zone: string, gate: () => Command): ZoneRow {
  const row: ZoneRow = {
    zone,
    levelIn: levelOf(p),
    levelOut: 0,
    tries: [],
    helped: false,
    arena: { skills: null, weaponOnly: null },
  };
  while (row.tries.at(-1)?.end !== 'clear' && row.tries.length <= MAX_TRIES) {
    visitOutpost(p);
    row.helped = row.tries.length === MAX_TRIES;
    if (row.helped) p.play((a) => a.commands.push({ type: 'god_mode', on: true }));
    const attempt = tryZone(p, gate());
    row.tries.push(attempt);
    p.play((a) => a.commands.push({ type: 'god_mode', on: false }));
    if (attempt.end === 'refused') break;
    if (attempt.end !== 'clear') backToOutpost(p, attempt.end);
  }
  row.levelOut = levelOf(p);
  const meeting = row.tries.at(-1)?.meeting;
  // The Pale Sovereign follows its own rules and only exists in the finale.
  if (meeting && zone !== FINALE_ZONE) {
    const seed = p.sim.world.get(Clock)?.seed ?? 0;
    row.arena.skills = arenaSeconds(meeting, seed, p.weapon, true);
    row.arena.weaponOnly = arenaSeconds(meeting, seed, p.weapon, false);
  }
  return row;
}

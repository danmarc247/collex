/** Where the player is: the name of the place, the prompt of the station in reach and the tutorial. */
import type { TraitRecord } from 'koota';
import { placeName } from '../../sim/level';
import type { Sim } from '../../sim/world/sim';
import type { Run } from '../../sim/world/traits';
import type { HudState } from '../contracts/hudState';
import { onInspectionPad } from '../contracts/inspectionPad';
import { nearTelemetryWall } from '../contracts/telemetryWall';
import {
  EXIT_LOCKED_PROMPT,
  INSPECTION_PAD_PROMPT,
  PROMPTS,
  PROMPTS_OUTPOST2,
  type StationPrompt,
  TELEMETRY_WALL_PROMPT,
} from './prompts.data';

type RunValues = TraitRecord<typeof Run>;

/** The corridor a new campaign starts in. */
export function inPrologueCorridor(sim: Sim, run: RunValues): boolean {
  return Boolean(sim.prologue && !sim.prologue.prologueCompleted && run.scene !== 'hub');
}

export function placeText(sim: Sim, run: RunValues): string {
  if (run.scene === 'reference' && sim.level.tilesetId === 'corroded_noir') return 'DIALOGUE ROOM';
  return inPrologueCorridor(sim, run)
    ? 'ZONE 0 // PROLOGUE CORRIDOR'
    : placeName(run.scene, run.depth, sim.level.tilesetId);
}

/** What the interact key does here, or null when no station, wall or pad is in reach. */
export function stationPrompt(
  run: RunValues,
  at: { readonly x: number; readonly z: number },
): StationPrompt | null {
  if (onInspectionPad(run, at)) return INSPECTION_PAD_PROMPT;
  const near = run.nearStation;
  if (near === '') return nearTelemetryWall(run, at) ? TELEMETRY_WALL_PROMPT : null;
  if (near === 'exit' && !run.exitOpen) return EXIT_LOCKED_PROMPT;
  return (run.scene === 'hub' && run.depth === 1 ? PROMPTS_OUTPOST2 : PROMPTS)[near];
}

/** The tutorial's steps while it runs, else null. */
export function prologueProgress(sim: Sim): HudState['prologue'] {
  const pr = sim.prologue;
  if (!pr || pr.prologueCompleted || pr.step === 'complete') return null;
  return {
    active: true,
    step: pr.step,
    distanceMovedMeters: pr.distanceMovedMeters,
    dashesTriggered: pr.dashesTriggered,
    hostilesDefeated: pr.hostilesDefeated,
    sampleItemSpawned: pr.sampleItemSpawned,
    sampleItemPickedUp: pr.sampleItemPickedUp,
    sampleItemEquipped: pr.sampleItemEquipped,
    outpostGateOpen: pr.outpostGateOpen,
    prologueCompleted: pr.prologueCompleted,
    placesReached: pr.placesReached,
  };
}

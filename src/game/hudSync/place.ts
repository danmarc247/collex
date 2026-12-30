/** Where the player is: the name of the place, the prompt of the station in reach and the tutorial. */
import type { TraitRecord } from 'koota';
import { placeName, type StationKind } from '../../sim/level';
import { stationAvailable } from '../../sim/systems';
import type { Sim } from '../../sim/world/sim';
import type { Run } from '../../sim/world/traits';
import type { HudState } from '../contracts/hudState';
import { onInspectionPad } from '../contracts/inspectionPad';
import { stationName } from '../contracts/strings';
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

const HUB_DISPLAY_BY_TILESET: Readonly<Record<string, string>> = {
  projection_sanctuary: 'OUTPOST-04 // SUB-DECK ROTUNDA',
  hub_foundry: 'OUTPOST II // KILN YARD',
  hub_gallery: 'OUTPOST III // THE GLASS WALK',
  hub_bleach: 'OUTPOST IV // WHITE ANNEX',
  hub_collapse: 'OUTPOST V // SUMP 5',
};

const HUB_DISPLAY_BY_DEPTH = [
  HUB_DISPLAY_BY_TILESET.projection_sanctuary,
  HUB_DISPLAY_BY_TILESET.hub_foundry,
  HUB_DISPLAY_BY_TILESET.hub_gallery,
  HUB_DISPLAY_BY_TILESET.hub_bleach,
  HUB_DISPLAY_BY_TILESET.hub_collapse,
] as const;

function makeOutpostPrompts(depth: number): Record<StationKind, StationPrompt> {
  return {
    merchant: { station: 'merchant', text: `F  Use ${stationName('merchant', depth)}` },
    gaffer: { station: 'gaffer', text: `F  Use ${stationName('gaffer', depth)}` },
    supervisor: { station: 'supervisor', text: `F  Read ${stationName('supervisor', depth)}` },
    vending: { station: 'vending', text: `F  Use ${stationName('vending', depth)}` },
    proptable: { station: 'proptable', text: `F  Use ${stationName('proptable', depth)}` },
    dubbing: { station: 'dubbing', text: `F  Enter ${stationName('dubbing', depth)}` },
    gate: { station: 'gate', text: 'F  Open the gate schedule' },
    exit: { station: 'exit', text: 'F  Leave the sector' },
  };
}

let cachedLaterPrompts: Readonly<Record<number, Record<StationKind, StationPrompt>>> | null = null;
function promptsForHubDepth(depth: number): Record<StationKind, StationPrompt> {
  if (depth <= 0) return PROMPTS;
  if (depth === 1) return PROMPTS_OUTPOST2;
  cachedLaterPrompts ??= {
    2: makeOutpostPrompts(2),
    3: makeOutpostPrompts(3),
    4: makeOutpostPrompts(4),
  };
  return cachedLaterPrompts[Math.min(4, depth)] ?? PROMPTS;
}

/** The corridor a new campaign starts in. */
export function inPrologueCorridor(sim: Sim, run: RunValues): boolean {
  return Boolean(sim.prologue && !sim.prologue.prologueCompleted && run.scene !== 'hub');
}

export function placeText(sim: Sim, run: RunValues): string {
  if (run.scene === 'reference' && sim.level.tilesetId === 'corroded_noir') return 'DIALOGUE ROOM';
  if (inPrologueCorridor(sim, run)) return 'ZONE 0 // PROLOGUE CORRIDOR';
  if (run.scene === 'hub') {
    const byTileset = sim.level.tilesetId ? HUB_DISPLAY_BY_TILESET[sim.level.tilesetId] : undefined;
    if (byTileset) return byTileset;
    return (
      HUB_DISPLAY_BY_DEPTH[Math.abs(run.depth) % HUB_DISPLAY_BY_DEPTH.length] ?? placeName('hub', run.depth)
    );
  }
  return placeName(run.scene, run.depth, sim.level.tilesetId);
}

/** What the interact key does here, or null when no station, wall or pad is in reach. */
export function stationPrompt(
  run: RunValues,
  at: { readonly x: number; readonly z: number },
  training = 30,
): StationPrompt | null {
  if (run.scene === 'hub' && !stationAvailable(run.nearStation, run.depth, training)) return null;
  if (onInspectionPad(run, at)) return INSPECTION_PAD_PROMPT;
  const near = run.nearStation;
  if (near === '') return training >= 9 && nearTelemetryWall(run, at) ? TELEMETRY_WALL_PROMPT : null;
  if (near === 'exit' && !run.exitOpen) return EXIT_LOCKED_PROMPT;
  return (run.scene === 'hub' ? promptsForHubDepth(run.depth) : PROMPTS)[near];
}

let cachedPrologue: NonNullable<HudState['prologue']> | null = null;

/** The tutorial's steps while it runs, else null. Reuses the cached reference while all 11 fields match. */
export function prologueProgress(sim: Sim): HudState['prologue'] {
  const pr = sim.prologue;
  if (!pr || pr.prologueCompleted || pr.step === 'complete') {
    cachedPrologue = null;
    return null;
  }
  if (
    cachedPrologue !== null &&
    cachedPrologue.active === true &&
    cachedPrologue.step === pr.step &&
    cachedPrologue.distanceMovedMeters === pr.distanceMovedMeters &&
    cachedPrologue.dashesTriggered === pr.dashesTriggered &&
    cachedPrologue.hostilesDefeated === pr.hostilesDefeated &&
    cachedPrologue.sampleItemSpawned === pr.sampleItemSpawned &&
    cachedPrologue.sampleItemPickedUp === pr.sampleItemPickedUp &&
    cachedPrologue.sampleItemEquipped === pr.sampleItemEquipped &&
    cachedPrologue.outpostGateOpen === pr.outpostGateOpen &&
    cachedPrologue.prologueCompleted === pr.prologueCompleted &&
    cachedPrologue.placesReached === pr.placesReached
  ) {
    return cachedPrologue;
  }
  cachedPrologue = {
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
  return cachedPrologue;
}

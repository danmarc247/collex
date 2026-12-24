/** The whole campaign in order: prologue, five Sectors, the levels up to the last gate, the finale. */
import {
  destroyLocalSession,
  localSession,
  startLocalSession,
} from '../../../../src/game/contracts/simTransport';
import { runAutoplayZone } from '../../../../src/sim/autoplayBot';
import type { WeaponClass } from '../../../../src/sim/items';
import { parseSave } from '../../../../src/sim/save';
import { finaleMissing } from '../../../../src/sim/systems/campaignGate';
import { advancePrologueEvent, deployPrologueZone0 } from '../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import type { Command } from '../../../../src/sim/world/actions';
import { Run } from '../../../../src/sim/world/traits';
import { FINALE_ZONE, ROUTE, type RouteStop } from '../../fixtures/campaignRoute';
import { ScriptedPlayer } from './scriptedPlayer';
import { levelOf, playZone, tryZone, type ZoneRow } from './visit';

const MAX_REPEATS = 15;
const PROLOGUE_STEPS = 3600 * 5;
/** What only the story knows: this character has heard everything. */
const TOLD = { chapter15Told: true, knowledge: 90 };
const SIGNATURES: readonly (readonly string[])[] = [
  ['supervisor_outpost2_authorization', 'supervisor_outpost2_telemetry_seal'],
  ['hub2_gate_all_zones_clear'],
  ['hub3_gate_all_zones_clear'],
  ['hub4_gate_all_zones_clear'],
];

export interface CampaignResult {
  seed: number;
  weapon: WeaponClass;
  rows: ZoneRow[];
  /** What stopped the run before the end, if anything did. */
  stopped: string | null;
}

export function gateTo(zoneId: string): Command {
  const stop = ROUTE.find((s) => s.zones.some((z) => z.id === zoneId));
  if (stop?.depth === 0) return { type: 'deploy_sector1_zone', zoneId: zoneId as 'corroded_noir' };
  if (stop?.depth === 1) return { type: 'deploy_sector2_zone', zoneId: zoneId as 'amber_dew' };
  return { type: 'deploy_zone', zoneId };
}

/** A new character that has walked through the prologue. */
export function newCharacter(seed: number, weapon: WeaponClass): ScriptedPlayer {
  const sim = startLocalSession({ seed, scene: 'hub', skipPrologue: false }) as SimInternal;
  deployPrologueZone0(sim, seed);
  const transport = localSession(sim);
  if (!runAutoplayZone(sim, { maxSteps: PROLOGUE_STEPS, advance: (a) => transport.stepFrame(a) }).cleared)
    throw new Error('the prologue has no end');
  // The first talk in Outpost-04 opens the gate to Sector I.
  advancePrologueEvent(sim, { type: 'complete_hub_briefing' });
  return new ScriptedPlayer(sim, weapon);
}

/** The operator signs, and the gate takes the player to the next outpost. */
function travelOn(p: ScriptedPlayer, stop: RouteStop): boolean {
  if (!stop.next) return true;
  for (const beat of SIGNATURES[stop.depth] ?? []) localSession(p.sim).storyBeat(beat);
  const hubId = stop.next as 'hub_foundry';
  p.play((a) => a.commands.push({ type: 'travel_hub', hubId }));
  return p.sim.world.get(Run)?.depth === stop.depth + 1;
}

function playFinale(p: ScriptedPlayer): ZoneRow {
  let visits = 0;
  // After the first visit the story has told chapter 16; it goes on with the fight.
  return playZone(p, FINALE_ZONE, () => ({ type: 'deploy_finale', ...TOLD, chapterTold: visits++ > 0 }));
}

export function playCampaign(
  seed: number,
  weapon: WeaponClass,
  tell: (row: ZoneRow) => void = () => {},
  replay?: { onTick: NonNullable<ScriptedPlayer['onTick']>; reloadAfter: number },
): CampaignResult {
  let p = newCharacter(seed, weapon);
  p.onTick = replay?.onTick;
  const rows: ZoneRow[] = [];
  const stop = (stopped: string | null): CampaignResult => {
    destroyLocalSession(p.sim);
    return { seed, weapon, rows, stopped };
  };
  const play = (zone: string, name = zone): boolean => {
    const row = { ...playZone(p, zone, () => gateTo(zone)), zone: name };
    rows.push(row);
    tell(row);
    return row.tries.at(-1)?.end === 'clear';
  };
  for (const outpost of ROUTE) {
    for (const { id } of outpost.zones) if (!play(id)) return stop(`${id} could not be cleared`);
    if (!travelOn(p, outpost)) return stop(`the gate of ${outpost.name} stayed shut`);
    if (replay && outpost.depth === replay.reloadAfter) {
      const save = parseSave(JSON.parse(JSON.stringify(localSession(p.sim).save())));
      if (!save) return stop('invalid campaign save');
      const depth = p.sim.world.get(Run)?.depth;
      destroyLocalSession(p.sim);
      p = new ScriptedPlayer(startLocalSession({ seed, scene: 'hub', depth, save }) as SimInternal, weapon);
      p.onTick = replay.onTick;
    }
  }
  const last = ROUTE.at(-1)?.zones ?? [];
  for (let i = 0; i < MAX_REPEATS && finaleMissing(p.sim, TOLD).includes('level'); i++) {
    const zone = last[i % last.length]?.id ?? '';
    if (!play(zone, `${zone} again`)) return stop(`${zone} could not be cleared again`);
  }
  const missing = finaleMissing(p.sim, TOLD);
  if (missing.length > 0)
    return stop(`the last gate still asks for ${missing.join(', ')} at level ${levelOf(p)}`);
  const finale = playFinale(p);
  rows.push(finale);
  tell(finale);
  return stop(finale.tries.at(-1)?.end === 'clear' ? null : 'the finale could not be finished');
}

export { tryZone };

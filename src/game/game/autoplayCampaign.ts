/** The live debug player follows the same gate, conversations and retry flow as a player. */
import type { StationKind } from '../../shared/worldVocab';
import { observeRun } from '../../sim/observations';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { HudIntents } from '../contracts/hudState';
import type { Narrator } from '../contracts/narrator';
import { buildOutpostGateState, finaleStory } from '../contracts/outpostGate';
import { buildSector1GateState } from '../contracts/sector1Gate';
import type { Flow } from '../flow';

type Story = Pick<Narrator, 'finaleFacts' | 'conversation' | 'readyStation' | 'ending'>;
type Stop = Command | StationKind;
export function nextStop(
  sim: Sim,
  story: Story | null,
  repeat: number,
  skip?: ReadonlySet<StationKind>,
): Stop {
  if (!observeRun(sim)?.depth) {
    const first = buildSector1GateState(sim);
    const open = first.zones.find((z) => z.unlocked && z.status !== 'cleared');
    if (open) return { type: 'deploy_sector1_zone', zoneId: open.id };
    if (first.outpost2Open) return { type: 'travel_hub', hubId: 'hub_foundry' };
    return first.outpost2Reason === 'zones' ? 'gate' : 'supervisor';
  }
  const gate = buildOutpostGateState(sim, () => finaleStory(story));
  if (!gate) return 'gate';
  const zone = gate.zones.find((z) => z.unlocked && z.status !== 'cleared');
  if (zone)
    return gate.depth === 1
      ? { type: 'deploy_sector2_zone', zoneId: zone.id as 'amber_dew' }
      : { type: 'deploy_zone', zoneId: zone.id };
  if (gate.onward && !gate.onward.closed)
    return { type: 'travel_hub', hubId: gate.onward.hubId as 'hub_foundry' };
  if (gate.finale) {
    const { missing, story: facts } = gate.finale;
    if (!missing.length) return { type: 'deploy_finale', ...facts };
    const replay = gate.zones[repeat % gate.zones.length];
    if (replay && missing.includes('level')) return { type: 'deploy_zone', zoneId: replay.id };
    // Only the locked finale can require a previous story chapter.
    const due = story?.readyStation?.(sim, skip);
    if (due) return due;
  }
  return 'gate';
}
export interface CampaignControls {
  story(): Story | null | undefined;
  intents: Pick<HudIntents, 'flow' | 'chooseStory' | 'openStation' | 'command'>;
  interact(): boolean;
  panel(): boolean;
}
export function createCampaignPilot(sim: Sim, controls: CampaignControls) {
  let pause = 0,
    repeat = 0;
  const visited = new Set<StationKind>();
  let destination: StationKind | null = null;
  const { intents } = controls;
  let status = '';
  return {
    get status() {
      return status;
    },
    frame(dt: number, state: Flow['state']) {
      if (state !== 'playing' && state !== 'dead') return;
      pause -= dt;
      if (pause > 0) return;
      const story = controls.story();
      if (state === 'dead') {
        status = 'RETRY FLOOR';
        intents.flow('respawn');
        pause = 1;
        return;
      }
      const talk = story?.conversation?.();
      if (talk) {
        status = 'DIALOGUE';
        const fight = talk.choices.find((c) => /raise the pole-cannon/i.test(c.text));
        intents.chooseStory?.(fight?.index ?? talk.choices[0]?.index ?? 0);
        pause = 0.55;
        return;
      }
      if (story?.ending?.()) return 'done';
      const run = observeRun(sim);
      if (run?.scene !== 'hub') {
        status = '';
        visited.clear();
        destination = null;
        return;
      }
      if (controls.panel()) {
        intents.openStation(null);
        pause = 0.18;
        return;
      }
      const stop = nextStop(sim, story ?? null, repeat, visited);
      if (typeof stop === 'string') {
        status = stop.toUpperCase();
        destination = stop;
        if (run.nearStation === destination) {
          visited.add(destination);
          controls.interact();
          pause = 0.45;
        } else pause = 0.15;
      } else {
        destination = null;
        status = ('zoneId' in stop ? stop.zoneId : stop.type).toUpperCase();
        if (stop.type === 'deploy_zone') repeat++;
        intents.command(stop);
        pause = 0.7;
      }
      return;
    },
    actions() {
      if (observeRun(sim)?.scene !== 'hub') return;
      const actions = noActions();
      const target = sim.level.stations.find((s) => s.kind === destination);
      if (target && observeRun(sim)?.nearStation !== destination)
        actions.moveTo = { x: target.x, z: target.z };
      return actions;
    },
  };
}

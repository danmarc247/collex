/** Buttons that move between title, outpost and Sector: start, deploy, pause, respawn, tutorial. */
import type { AudioEngine } from '../../../engine/audio/api';
import type { Command } from '../../../sim/actions';
import type { Sim } from '../../../sim/sim';
import {
  deployPrologueZone0,
  dropResume,
  offeredResume,
  resumeFloor,
  travelToSectorHub,
} from '../../../sim/systems/flow';
import { createPrologueState } from '../../../sim/systems/prologueOnboarding';
import { Run } from '../../../sim/traits';
import type { CharacterSession } from '../../characterSession';
import { deployPastPrologue } from '../../deployPastPrologue';
import { nextDeployment, zoneLabel } from '../../deployZone';
import type { Flow } from '../../flow';
import type { OrbitalTransitionOverlay } from '../../hud/orbitalTransitionOverlay';
import type { HudIntents } from '../../hud/state';
import { placeLabel } from '../../placeLabel';
import type { LevelViews } from '../levelViews';
import type { Saving } from '../saving';

export type FlowIntents = Required<
  Pick<HudIntents, 'flow' | 'resumeOffer' | 'newTake' | 'startPrologue' | 'skipPrologue'>
>;

export function createFlowIntents(deps: {
  sim: Sim;
  /** Picks the look of the arrival effect. */
  seed: number;
  testMode: boolean;
  flow: Flow;
  session: Pick<CharacterSession, 'hasProgress' | 'holdsActive'>;
  saving: Pick<Saving, 'begin' | 'persist'>;
  audio: AudioEngine | null;
  command(cmd: Command): void;
  // Created after the HUD, which needs these intents.
  levels(): Pick<LevelViews, 'built' | 'travel'>;
  overlay(): OrbitalTransitionOverlay | null;
  disposed(): boolean;
}): FlowIntents {
  const { sim, testMode, flow, session, saving, audio } = deps;
  const run = () => sim.world.get(Run);
  const travel = (label: string, work?: () => void) => deps.levels().travel(label, work);

  /** The first level of this page is built behind the loading screen; then the arrival effect plays. */
  const enterOutpost = (): void => {
    const label = placeLabel('hub', run()?.depth ?? 0, sim.level.zoneId);
    const arrive = () => deps.overlay()?.play({ seed: deps.seed, label });
    if (deps.levels().built) arrive();
    else void travel(label).then(() => deps.disposed() || arrive());
  };

  const start = (action: 'start' | 'deploy' | 'resume_floor'): void => {
    const wasTitle = flow.state === 'title';
    if (!saving.begin(action === 'resume_floor' ? 'start' : action)) return;
    const floor = action === 'resume_floor' ? offeredResume(sim) : undefined;
    if (!floor) dropResume(sim);
    if (floor) void travel(zoneLabel(floor.zoneId), () => void resumeFloor(sim));
    else if (action === 'deploy' && wasTitle && sim.prologue && !sim.prologue.prologueCompleted) {
      void travel('SECTOR I // CORRODED NOIR', () => deployPastPrologue(sim));
    } else if (action === 'deploy' && run()?.scene === 'hub') {
      const next = nextDeployment(sim, run()?.depth ?? 0);
      void travel(next.label, next.deploy);
    } else if (wasTitle && run()?.scene === 'hub') enterOutpost();
    flow.send({ type: 'START' });
    void audio?.unlock();
  };

  const act: HudIntents['flow'] = (action) => {
    if (action === 'start' || action === 'deploy' || action === 'resume_floor') start(action);
    else if (action === 'pause') flow.send({ type: 'PAUSE' });
    else if (action === 'resume') flow.send({ type: 'RESUME' });
    else if (action === 'respawn') {
      deps.command({ type: 'respawn' });
      flow.send({ type: 'RESPAWN' });
    } else {
      void saving.persist();
      flow.send({ type: 'TITLE' });
    }
  };

  return {
    flow: act,
    resumeOffer() {
      const point = flow.state === 'title' && session.holdsActive() ? offeredResume(sim) : undefined;
      return point ? { zone: zoneLabel(point.zoneId).split(' // ').pop() ?? '', floor: point.floor } : null;
    },
    newTake() {
      if (!testMode) location.reload();
    },
    startPrologue() {
      const hadProgress = session.hasProgress();
      if (!saving.begin('prologue')) return;
      // Only a character without any progress gets the tutorial; everyone else continues.
      if (hadProgress && !testMode) {
        act('start');
        return;
      }
      deps.overlay()?.stop();
      flow.send({ type: 'START' });
      void audio?.unlock();
      void travel('SECTOR I // ZONE 0 PROLOGUE', () => void deployPrologueZone0(sim));
    },
    skipPrologue() {
      sim.prologue = createPrologueState({ skipPrologue: true });
      if (run()?.scene !== 'hub') {
        void travel('OUTPOST-04 // HUB', () => void travelToSectorHub(sim, 'projection_sanctuary'));
      } else void saving.persist();
    },
  };
}

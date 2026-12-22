/** Buttons that move between title, outpost and Sector: start, deploy, pause, respawn, tutorial. */
import type { AudioEngine } from '../../../engine/audio/api';
import type { Command } from '../../../sim/actions';
import type { Sim } from '../../../sim/sim';
import { setActiveChassisProfile } from '../../../sim/systems/chassisProfiles';
import {
  deployPrologueZone0,
  offeredResume,
  resumeFloor,
  travelToSectorHub,
} from '../../../sim/systems/flow';
import { createPrologueState } from '../../../sim/systems/prologueOnboarding';
import { Run } from '../../../sim/traits';
import type { CharacterSession } from '../../characterSession';
import { zoneLabel } from '../../deployZone';
import type { Flow } from '../../flow';
import type { OrbitalTransitionOverlay } from '../../hud/orbitalTransitionOverlay';
import type { HudIntents } from '../../hud/state';
import { placeLabel } from '../../placeLabel';
import { getActiveSlot, loadRoster } from '../../rosterStorage';
import type { LevelViews } from '../levelViews';
import type { Saving } from '../saving';

export type FlowIntents = Required<Pick<HudIntents, 'flow' | 'newTake' | 'skipPrologue'>>;

export function createFlowIntents(deps: {
  sim: Sim;
  /** Picks the look of the arrival effect. */
  seed: number;
  testMode: boolean;
  flow: Flow;
  session: Pick<CharacterSession, 'hasProgress'>;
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

  const playCharacter = (): void => {
    if (flow.state !== 'title') return;
    const resume = session.hasProgress();
    if (!saving.begin()) return;
    flow.send({ type: 'START' });
    void audio?.unlock();
    const point = resume && offeredResume(sim);
    if (point) {
      void travel(zoneLabel(point.zoneId), () => void resumeFloor(sim));
    } else if (!resume) {
      const chosen = getActiveSlot(loadRoster());
      if (chosen) setActiveChassisProfile(sim, chosen.chassisProfile);
      deps.overlay()?.stop();
      void travel('SECTOR I // ZONE 0 PROLOGUE', () => void deployPrologueZone0(sim));
    } else if (run()?.scene === 'hub') enterOutpost();
    else if (!deps.levels().built) {
      const saved = run();
      if (saved) void travel(placeLabel(saved.scene, saved.depth, sim.level.zoneId));
    }
  };

  const act: HudIntents['flow'] = (action) => {
    if (action === 'start') playCharacter();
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
    newTake() {
      if (!testMode) location.reload();
    },
    skipPrologue() {
      sim.prologue = createPrologueState({ skipPrologue: true });
      if (run()?.scene !== 'hub') {
        // The Projection Sanctuary is the outpost at depth 0.
        const label = placeLabel('hub', 0, undefined);
        void travel(label, () => void travelToSectorHub(sim, 'projection_sanctuary'));
      } else void saving.persist();
    },
  };
}

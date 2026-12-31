/** Buttons that move between title, outpost and Sector: start, deploy, pause, respawn, tutorial. */
import type { AudioEngine } from '../../../engine/audio/api';
import { observeRun } from '../../../sim/observations';
import {
  beginShiftGuide,
  deployPrologueZone0,
  offeredResume,
  resumeFloor,
  setActiveChassisProfile,
  skipTutorial,
  travelToSectorHub,
} from '../../../sim/systems';
import type { Command } from '../../../sim/world/actions';
import type { Sim } from '../../../sim/world/sim';
import { DEBUG_SLOT_ID } from '../../contracts/debugAccess';
import type { HudIntents } from '../../contracts/hudState';
import { activeReview } from '../../contracts/reviews';
import { getActiveSlot, loadRoster } from '../../contracts/rosterStorage';
import { zoneLabel } from '../../deployZone';
import type { Flow } from '../../flow';
import { placeLabel } from '../../placeLabel';
import { type CharacterSession, reloadAndStart } from '../characterSession';
import type { LevelViews } from '../levelViews';
import type { Saving } from '../saving';

export type FlowIntents = Required<Pick<HudIntents, 'flow' | 'newTake' | 'restart' | 'skipPrologue'>>;

export function createFlowIntents(deps: {
  sim: Sim;
  testMode: boolean;
  flow: Flow;
  session: Pick<CharacterSession, 'hasProgress'>;
  saving: Pick<Saving, 'begin' | 'persist'>;
  audio: AudioEngine | null;
  command(cmd: Command): void;
  // Created after the HUD, which needs these intents.
  openDebug?(): void;
  levels(): Pick<LevelViews, 'built' | 'travel'>;
}): FlowIntents {
  const { sim, testMode, flow, session, saving, audio } = deps;
  const run = () => observeRun(sim);
  const travel = (label: string, work?: () => void) => deps.levels().travel(label, work);

  const playCharacter = (): void => {
    if (flow.state !== 'title') return;
    const resume = session.hasProgress();
    if (!saving.begin()) return;
    flow.send({ type: 'START' });
    void audio?.unlock().catch(() => {});
    const point = resume && offeredResume(sim);
    if (point) {
      void travel(zoneLabel(point.zoneId), () => void resumeFloor(sim));
    } else if (!resume) {
      const chosen = getActiveSlot(loadRoster());
      if (chosen) setActiveChassisProfile(sim, chosen.chassisProfile);
      if (chosen?.id === DEBUG_SLOT_ID && chosen.fresh) {
        beginShiftGuide(sim, true);
        skipTutorial(sim);
        void travel('DEBUG // OUTPOST I', () => {
          travelToSectorHub(sim, 'projection_sanctuary');
          deps.command({ type: 'debug_build', profile: chosen.chassisProfile, level: 1 });
        }).then(() => deps.openDebug?.());
        return;
      }
      beginShiftGuide(sim, testMode);
      void travel('SECTOR I // ZONE 0 PROLOGUE', () => void deployPrologueZone0(sim));
    } else if (!deps.levels().built) {
      const saved = run();
      if (saved) void travel(placeLabel(saved.scene, saved.depth, sim.level.zoneId));
    }
  };

  const act: HudIntents['flow'] = (action) => {
    if (action === 'start') playCharacter();
    else if (action === 'pause') flow.send({ type: 'PAUSE' });
    else if (action === 'resume') flow.send({ type: 'RESUME' });
    else if (action === 'respawn' || action === 'respawnHub') {
      deps.command({ type: 'respawn', retryFloor: action === 'respawn' });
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
    restart() {
      if (testMode) return;
      // A review has no character to go on with; its address starts it again.
      if (activeReview) location.reload();
      else void reloadAndStart(saving.persist());
    },
    skipPrologue() {
      skipTutorial(sim);
      if (run()?.scene !== 'hub') {
        // The Projection Sanctuary is the outpost at depth 0.
        const label = placeLabel('hub', 0, undefined);
        void travel(label, () => void travelToSectorHub(sim, 'projection_sanctuary'));
      } else void saving.persist();
    },
  };
}

/** Buttons that move between title, outpost and Sector: start, deploy, pause, respawn, tutorial. */
import type { AudioEngine } from '../../../engine/audio/api';
import type { Command } from '../../../sim/actions';
import { createShiftIntro } from '../../../sim/npc/shiftIntro';
import { observeRun } from '../../../sim/observations';
import type { Sim } from '../../../sim/sim';
import { setActiveChassisProfile } from '../../../sim/systems/chassisProfiles';
import {
  deployPrologueZone0,
  offeredResume,
  resumeFloor,
  travelToSectorHub,
} from '../../../sim/systems/flow';
import { createPrologueState } from '../../../sim/systems/prologueOnboarding';
import { type CharacterSession, reloadAndStart } from '../../characterSession';
import { DEBUG_SLOT_ID } from '../../contracts/debugAccess';
import { activeReview } from '../../contracts/reviews';
import { zoneLabel } from '../../deployZone';
import type { Flow } from '../../flow';
import type { HudIntents } from '../../hud/state';
import { placeLabel } from '../../placeLabel';
import { getActiveSlot, loadRoster } from '../../rosterStorage';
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
    void audio?.unlock();
    const point = resume && offeredResume(sim);
    if (point) {
      void travel(zoneLabel(point.zoneId), () => void resumeFloor(sim));
    } else if (!resume) {
      const chosen = getActiveSlot(loadRoster());
      if (chosen) setActiveChassisProfile(sim, chosen.chassisProfile);
      if (chosen?.id === DEBUG_SLOT_ID && chosen.fresh) {
        sim.shiftIntro = createShiftIntro({ skipIntro: true });
        sim.prologue = createPrologueState({ skipPrologue: true });
        void travel('DEBUG // OUTPOST I', () => {
          travelToSectorHub(sim, 'projection_sanctuary');
          deps.command({ type: 'debug_build', profile: chosen.chassisProfile, level: 1 });
        }).then(() => deps.openDebug?.());
        return;
      }
      sim.shiftIntro = createShiftIntro({ skipIntro: testMode });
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
    restart() {
      if (testMode) return;
      // A review has no character to go on with; its address starts it again.
      if (activeReview) location.reload();
      else void reloadAndStart(saving.persist());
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

/** Outpost crew, progress landmarks, rack state and nearby shadow casters. */
import * as THREE from 'three/webgpu';
import type { WeaponClass } from '../../../sim/items';
import type { WeaponRackState } from '../../../sim/items/weaponRack';
import type { DebriefBeaconsSnapshot } from '../../../sim/npc/hubProgression';
import {
  createHubRoutinesSim,
  type HubRoutineBarkEvent,
  type HubRoutinesSnapshot,
  stepHubRoutines,
} from '../../../sim/npc/hubRoutines';
import { type Sim, STEP } from '../../../sim/sim';
import { Inventory, IsPlayer, Position, Run } from '../../../sim/traits';
import { createHubNpcView, type HubNpcView } from '../actors/hubNpcView';
import type { FrameInfo, ViewContext } from '../types';
import { crewLabels } from './crewLabels';
import { createDebriefFeed } from './hubDebriefs';
import { createHubLandmarksRig, type HubLandmarksRig, SECTOR_01_WING_COUNT } from './hubLandmarks';
import { createHubWeaponRackRig, type HubWeaponRackRig } from './hubWeaponRack';

interface SimHubBridge {
  readonly hubRoutines?: HubRoutinesSnapshot;
  readonly debriefs?: DebriefBeaconsSnapshot;
  readonly weaponRack?: WeaponRackState;
  readonly telemetryWall?: { readonly wingsCleared: number; readonly bossDefeated: boolean };
}

interface OutpostHubMount {
  update(s: Sim, frame: FrameInfo): void;
  dispose(): void;
}

const EMPTY_ROUTINE_BARKS: readonly HubRoutineBarkEvent[] = Object.freeze([]);
const HUB_SHADOW_RADIUS_SQ = 13 * 13;

function collectShadowCasters(root: THREE.Object3D): THREE.Mesh[] {
  const casters: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.castShadow) {
      casters.push(obj);
    }
  });
  return casters;
}

function setShadowCasters(casters: readonly THREE.Mesh[], enabled: boolean): void {
  for (let i = 0; i < casters.length; i++) {
    const m = casters[i];
    if (m) m.castShadow = enabled;
  }
}

export function createOutpostHubMount(ctx: ViewContext, group: THREE.Group, seed: number): OutpostHubMount {
  const landmarks: HubLandmarksRig = createHubLandmarksRig(group);
  const weaponRack: HubWeaponRackRig = createHubWeaponRackRig(group);
  const npcView: HubNpcView = createHubNpcView(group);

  const copyCrew = crewLabels(npcView, ctx);
  const rackShadowCasters = collectShadowCasters(weaponRack.rackGroup);
  let rackShadowsEnabled = true;
  const slotShadowCasters = npcView.slots.map((slot) => collectShadowCasters(slot.bodyGroup));
  const slotShadowsEnabled = npcView.slots.map(() => true);

  const routinesSim = createHubRoutinesSim(seed);
  const readDebriefs = createDebriefFeed();
  const scratchUnlocked: Record<WeaponClass, boolean> = {
    halberd: false,
    baton: false,
    shotgun: false,
    rifle: false,
    proptool: false,
  };
  const scratchCalibration: Record<WeaponClass, number> = {
    halberd: 0,
    baton: 0,
    shotgun: 0,
    rifle: 0,
    proptool: 0,
  };
  const scratchRackState: WeaponRackState = {
    unlocked: scratchUnlocked,
    calibration: scratchCalibration,
  };
  const scratchPlayerPos = { x: 0, z: 0 };
  const mutableRoutinesSnap = {
    seed: routinesSim.seed,
    tick: routinesSim.tick,
    elapsedS: 0,
    shiftCycle: routinesSim.shiftCycle,
    npcs: routinesSim.npcs as unknown as HubRoutinesSnapshot['npcs'],
    recentBarks: EMPTY_ROUTINE_BARKS,
  };
  let lastRoutineTick = -1;

  return {
    update(s: Sim, frame: FrameInfo) {
      const bridge = s as Sim & SimHubBridge;
      const run = s.world.get(Run);
      const sectorsCleared = run?.sectorsCleared ?? 0;
      const deaths = run?.deaths ?? 0;
      const know = run?.friction ?? 0;

      const wingsCleared =
        bridge.telemetryWall?.wingsCleared ?? Math.min(SECTOR_01_WING_COUNT, sectorsCleared);
      const bossDefeated = bridge.telemetryWall?.bossDefeated ?? sectorsCleared >= SECTOR_01_WING_COUNT;
      landmarks.syncDiorama(wingsCleared, bossDefeated, frame.dt, ctx.reduceFlashing);

      const playerEntity = s.world.queryFirst(IsPlayer, Position);
      const playerPosComp = playerEntity?.get(Position);
      scratchPlayerPos.x = playerPosComp ? playerPosComp.x : frame.focus.x;
      scratchPlayerPos.z = playerPosComp ? playerPosComp.z : frame.focus.z;

      let rackState = bridge.weaponRack;
      if (!rackState) {
        scratchUnlocked.halberd = false;
        scratchUnlocked.baton = false;
        scratchUnlocked.shotgun = false;
        scratchUnlocked.rifle = false;
        scratchUnlocked.proptool = false;
        scratchCalibration.halberd = 0;
        scratchCalibration.baton = 0;
        scratchCalibration.shotgun = 0;
        scratchCalibration.rifle = 0;
        scratchCalibration.proptool = 0;

        const inv = s.world.get(Inventory);
        if (inv) {
          const equipped = inv.equipped.weapon;
          if (equipped?.weaponClass) {
            const wc = equipped.weaponClass;
            scratchUnlocked[wc] = true;
            if (equipped.calibration > scratchCalibration[wc]) {
              scratchCalibration[wc] = equipped.calibration;
            }
          }
          for (let i = 0; i < inv.items.length; i++) {
            const item = inv.items[i];
            if (item?.kind !== 'weapon' || !item.weaponClass) continue;
            const wc = item.weaponClass;
            scratchUnlocked[wc] = true;
            if (item.calibration > scratchCalibration[wc]) {
              scratchCalibration[wc] = item.calibration;
            }
          }
        }
        rackState = scratchRackState;
      }
      weaponRack.sync(rackState, scratchPlayerPos, frame.time * 2.4);
      const rackDx = weaponRack.rackGroup.position.x - frame.focus.x;
      const rackDz = weaponRack.rackGroup.position.z - frame.focus.z;
      const wantRackShadows = rackDx * rackDx + rackDz * rackDz <= HUB_SHADOW_RADIUS_SQ;
      if (wantRackShadows !== rackShadowsEnabled) {
        rackShadowsEnabled = wantRackShadows;
        setShadowCasters(rackShadowCasters, wantRackShadows);
      }

      let routinesSnap = bridge.hubRoutines;
      if (!routinesSnap) {
        if (frame.tick !== lastRoutineTick) {
          lastRoutineTick = frame.tick;
          stepHubRoutines(routinesSim, {
            playerX: scratchPlayerPos.x,
            playerZ: scratchPlayerPos.z,
            dt: STEP,
            kband: 0, // Outpost-04 dialogue stays grounded even at high friction.
          });
          mutableRoutinesSnap.tick = routinesSim.tick;
          mutableRoutinesSnap.elapsedS = routinesSim.tick * STEP;
          mutableRoutinesSnap.shiftCycle = routinesSim.shiftCycle;
        }
        routinesSnap = mutableRoutinesSnap;
      }

      const debriefsSnap =
        bridge.debriefs ?? readDebriefs(s, sectorsCleared, deaths, know, wingsCleared, bossDefeated);
      npcView.sync(routinesSnap, debriefsSnap, frame.dt);
      copyCrew();
      for (let i = 0; i < npcView.slots.length; i++) {
        const slot = npcView.slots[i];
        const casters = slotShadowCasters[i];
        if (!slot || !casters) continue;
        const dx = slot.root.position.x - frame.focus.x;
        const dz = slot.root.position.z - frame.focus.z;
        const wantShadows = slot.root.visible && dx * dx + dz * dz <= HUB_SHADOW_RADIUS_SQ;
        if (wantShadows !== slotShadowsEnabled[i]) {
          slotShadowsEnabled[i] = wantShadows;
          setShadowCasters(casters, wantShadows);
        }
      }
    },
    dispose() {
      landmarks.dispose();
      weaponRack.dispose();
      npcView.dispose();
    },
  };
}

/** What the staged figures of a level play, and how the staff of a station turns to the player. */
import * as THREE from 'three/webgpu';
import { lerpAngle } from '../fx/shared';
import type { FrameInfo } from '../types';
import type { CastMember } from './castMember';
import type { CharacterRig } from './character';
import { VENDOR_NOTICE, VENDOR_TURN } from './tuning';

/** Seconds between work and rest. */
const CHANGE = 0.4;
const UP = new THREE.Vector3(0, 1, 0);
const _turn = new THREE.Quaternion();

export interface CastScene {
  readonly frame: Pick<FrameInfo, 'time' | 'dt'>;
  readonly player: { readonly x: number; readonly z: number; readonly ok: boolean };
  readonly reducedMotion: boolean;
  readonly onScreen: boolean;
}

/** The head follows the player while the body holds its pose. */
function turnHeadOnly(rig: CharacterRig, aim: number): void {
  if (rig.afterUpdate) {
    rig.root.userData.headAim = aim;
    return;
  }
  const head = rig.bones.find((b) => b.name.toLowerCase() === 'head');
  if (!head) return;
  let still: THREE.Quaternion | null = null;
  let yaw = 0;
  rig.root.userData.headAim = aim;
  rig.afterUpdate = (dt) => {
    // The mixer writes the still pose once and then leaves the bone alone.
    still ??= head.quaternion.clone();
    yaw += (Number(rig.root.userData.headAim) - yaw) * Math.min(1, dt * VENDOR_TURN.rate);
    head.quaternion.copy(still).premultiply(_turn.setFromAxisAngle(UP, yaw));
  };
}

export function moveCast(rig: CharacterRig, c: CastMember, scene: CastScene): void {
  const { frame, player, reducedMotion } = scene;
  const dx = player.x - c.x;
  const dz = player.z - c.z;
  const near = c.station !== '' && player.ok && dx * dx + dz * dz < VENDOR_NOTICE * VENDOR_NOTICE;
  const toPlayer = Math.atan2(dx, dz);

  if (c.station && reducedMotion) {
    rig.play(c.loop, 0);
    rig.speedNow = 0;
    rig.root.rotation.y = c.angle;
    const side = near ? lerpAngle(0, toPlayer - c.angle, 1) : 0;
    turnHeadOnly(rig, Math.max(-VENDOR_TURN.head, Math.min(VENDOR_TURN.head, side)));
    return;
  }
  if (c.station) rig.afterUpdate = null;
  // Staff out of view stands still. The clock runs on, so it is at the right place when seen again.
  rig.speedNow = c.station && !scene.onScreen ? 0 : 1;
  const busy =
    c.aside !== '' && !near && (frame.time + c.phase) % c.period < rig.duration(c.aside) * c.repeat;
  rig.play(busy ? c.aside : c.loop, CHANGE);
  if (!c.station || !player.ok) return;
  const target = near ? toPlayer : c.angle;
  rig.root.rotation.y = lerpAngle(rig.root.rotation.y, target, Math.min(1, frame.dt * VENDOR_TURN.rate));
}

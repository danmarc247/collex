/** Places the pieces of a person: legs at hip and knee, the trunk over the hips, then arms, head and gear on it. */
import * as THREE from 'three/webgpu';
import { solveArm } from '../people/arm';
import type { PersonArm } from '../people/personFile';
import { type CrewPivots, crewBody } from './crewBodies';
import type { HubNpcRuntimeSlot } from './types';

/** Numbers of the pieces in the order of crewBodies.ts. The arms have the right one first. */
const PIECE = { leg: 1, upperLeg: 2, arm: 5, forearm: 7, head: 9, gear: 10 } as const;
/** Radians an empty elbow bends while the arm swings ahead, and one that carries a tool. */
const ELBOW = { empty: 0.55, carries: 0.1 } as const;

const trunk = new THREE.Matrix4();
const turned = new THREE.Matrix4();
const frame = new THREE.Matrix4();
const euler = new THREE.Euler();
const upper = new THREE.Quaternion();
const lower = new THREE.Quaternion();
const workUpper = new THREE.Quaternion();
const workLower = new THREE.Quaternion();
const quat = new THREE.Quaternion();
const spot = new THREE.Vector3();
const shift = new THREE.Vector3();

/** `out` = `base` turned by `q` about `at`. */
function about(out: THREE.Matrix4, base: THREE.Matrix4, at: THREE.Vector3, q: THREE.Quaternion, lift = 0) {
  turned.makeRotationFromQuaternion(q);
  spot.copy(at).applyQuaternion(q);
  turned.setPosition(at.x - spot.x, at.y - spot.y + lift, at.z - spot.z);
  return out.multiplyMatrices(base, turned);
}

const turn = (q: THREE.Quaternion, x: number, y: number, z: number) =>
  q.setFromEuler(euler.set(x, y, z, 'YXZ'));
const joint = new THREE.Vector3();

/** The forward leg extends and the trailing knee folds during swing. Keep the heel down in stance. */
function legs(batch: THREE.BatchedMesh, slot: HubNpcRuntimeSlot, body: THREE.Matrix4, at: CrewPivots) {
  const swing = Math.sin(slot.animPhase) * slot.strideWeight;
  const lift = Math.cos(slot.animPhase) * slot.strideWeight;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const bend = 0.64 * Math.max(0, side * lift);
    about(
      frame,
      body,
      joint.set(0, at.hip, 0),
      turn(quat, -amplitude(slot) * side * swing - 0.54 * bend, 0, 0),
    );
    batch.setMatrixAt(slot.silhouetteInstanceId + PIECE.upperLeg + 2 * i, frame);
    about(frame, frame, joint.set(0, at.knee, 0), turn(quat, bend, 0, 0));
    batch.setMatrixAt(slot.silhouetteInstanceId + PIECE.leg + 2 * i, frame);
  }
}

const amplitude = (slot: HubNpcRuntimeSlot) =>
  slot.id === 'kroll' ? 0.13 : slot.id === 'crate_courier' ? 0.19 : 0.27;

/** Swing opposite the advancing thigh, idle or work. `loaded`: both hands hold the gear and go where it goes. */
function arm(slot: HubNpcRuntimeSlot, of: PersonArm, side: 1 | -1, at: CrewPivots) {
  const { work, pose, sway } = slot;
  const hand = side > 0 ? pose.left : pose.right;
  shift.set(hand.x, hand.y, hand.z).multiplyScalar(work);
  if (slot.id === 'crate_courier') {
    // `quat` is the turn of the gear.
    turn(quat, sway.back * slot.slack, 0, sway.side * slot.slack);
    spot.subVectors(of.hand, at.gear);
    shift.sub(spot).add(spot.applyQuaternion(quat));
    shift.y += pose.lift * work;
    solveArm(of, shift, upper, lower);
    return;
  }
  const swing = Math.sin(slot.animPhase) * slot.strideWeight * side;
  const gesture = Math.sin(slot.idlePhase + side * 0.9);
  const rest = (1 - slot.strideWeight) * (1 - work);
  const reach = amplitude(slot) * swing + rest * 0.055 * gesture;
  const carries = side < 0 && (slot.id === 'sump_sweeper' || slot.id === 'kroll');
  turn(upper, reach, 0, 0);
  turn(lower, -(carries ? ELBOW.carries : ELBOW.empty) * Math.max(0, -swing), 0, 0);
  if (work <= 0) return;
  solveArm(of, shift, workUpper, workLower);
  upper.slerp(workUpper, work);
  lower.slerp(workLower, work);
}

export function stride(batch: THREE.BatchedMesh, slot: HubNpcRuntimeSlot, body: THREE.Matrix4) {
  const at = crewBody(slot.id).pivots;
  const { silhouetteInstanceId: first, work, pose, sway } = slot;
  legs(batch, slot, body, at);
  about(trunk, body, joint.set(0, at.hip, 0), turn(quat, pose.bend * work, pose.twist * work, 0));
  batch.setMatrixAt(first, trunk);
  for (let i = 0; i < 2; i++) {
    const of = i === 0 ? at.right : at.left;
    arm(slot, of, i === 0 ? -1 : 1, at);
    about(frame, trunk, of.shoulder, upper);
    batch.setMatrixAt(first + PIECE.arm + i, frame);
    about(frame, frame, of.elbow, lower);
    batch.setMatrixAt(first + PIECE.forearm + i, frame);
  }
  about(frame, trunk, at.neck, turn(quat, slot.headNod, slot.headYaw, 0));
  batch.setMatrixAt(first + PIECE.head, frame);
  turn(quat, sway.back * slot.slack, 0, sway.side * slot.slack);
  batch.setMatrixAt(first + PIECE.gear, about(frame, trunk, at.gear, quat, pose.lift * work));
}

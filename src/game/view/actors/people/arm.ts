/** Bends an arm of two bones so that its hand moves by a given distance. Operators and the walking crew use it. */
import * as THREE from 'three/webgpu';
import type { PersonArm } from './personFile';

const _aim = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _back = new THREE.Quaternion();

/** Upper arm and forearm that bring the hand `shift` away from where the model holds it. */
export function solveArm(
  arm: PersonArm,
  shift: Readonly<{ x: number; y: number; z: number }>,
  upper: THREE.Quaternion,
  lower: THREE.Quaternion,
): void {
  // The upper arm goes a third of the way, the forearm points at the rest of it.
  _elbow.subVectors(arm.elbow, arm.shoulder);
  _aim.set(_elbow.x + shift.x * 0.2, _elbow.y + shift.y * 0.2, _elbow.z + shift.z * 0.4).normalize();
  const length = _elbow.length();
  upper.setFromUnitVectors(_elbow.divideScalar(length), _aim);
  _aim.multiplyScalar(length).add(arm.shoulder);
  _hand.subVectors(arm.hand, arm.elbow).normalize();
  _aim.set(arm.hand.x + shift.x - _aim.x, arm.hand.y + shift.y - _aim.y, arm.hand.z + shift.z - _aim.z);
  lower.setFromUnitVectors(_hand, _aim.normalize()).premultiply(_back.copy(upper).invert());
}

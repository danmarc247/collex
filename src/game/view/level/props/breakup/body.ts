/**
 * The flight of one piece: a box or a drum with real gravity, spin, loss at every contact and friction, in fixed
 * steps. When it is nearly still it tips onto the nearest face that can carry it. Nothing here is random.
 */
import * as THREE from 'three/webgpu';
import type { Piece, PieceMaterial } from './piece';
import type { Reach, Room } from './room';

export const FLIGHT = {
  step: 1 / 120,
  gravity: 9.81,
  /** Share of the speed kept at a hit, and friction. */
  bounce: { sheet: 0.3, block: 0.16, glass: 0.1 } satisfies Record<PieceMaterial, number>,
  friction: { sheet: 0.34, block: 0.62, glass: 0.45 } satisfies Record<PieceMaterial, number>,
  /** Air against the flat side of a sheet, per second. */
  air: 1.9,
  /** Slower than this it settles. */
  still: { speed: 0.32, spin: 1.1, for: 0.07 },
  /** Seconds after which it settles in any case. */
  longest: 3.8,
  calmLongest: 0.95,
  /** Farthest push out of a wall in one step, in metres. */
  push: 0.07,
} as const;

export type Phase = 'gone' | 'flying' | 'settling' | 'resting' | 'leaving';

export class Body {
  phase: Phase = 'gone';
  piece: Piece | null = null;
  /** Size of the object it came from, and its own half sizes with it. */
  scale = 1;
  /** Share of its colour an explosion leaves it. */
  soot = 1;
  readonly half = new THREE.Vector3();
  readonly at = new THREE.Vector3();
  readonly turn = new THREE.Quaternion();
  readonly speed = new THREE.Vector3();
  readonly spin = new THREE.Vector3();
  /** Seconds since the break, and since the phase began. */
  age = 0;
  since = 0;
  calm = false;
  /** Metres that keep flat pieces from lying in one plane. */
  lift = 0;
  /** Speed of the hardest floor contact since it was last read. */
  hit = 0;
  /** Has no place in the room: it has to go. */
  stuck = false;
  quiet = 0;
  lasts = 0.2;
  readonly from = new THREE.Vector3();
  readonly to = new THREE.Vector3();
  readonly fromTurn = new THREE.Quaternion();
  readonly toTurn = new THREE.Quaternion();
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const AXES = [X, Y, Z] as const;
const axis = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
const inverse = new THREE.Vector3();
const arm = new THREE.Vector3();
const moving = new THREE.Vector3();
const side = new THREE.Vector3();
const torque = new THREE.Vector3();
const spun = new THREE.Vector3();
const dq = new THREE.Quaternion();
const corners = Array.from({ length: 10 }, () => new THREE.Vector3());

function readAxes(turn: THREE.Quaternion): void {
  for (let i = 0; i < 3; i++) (axis[i] as THREE.Vector3).copy(AXES[i] as THREE.Vector3).applyQuaternion(turn);
}

/** How far the piece reaches from its middle along a direction, with the axes as last read. */
function support({ half, piece }: Body, x: number, y: number, z: number): number {
  const round = piece?.round ?? -1;
  if (round < 0) {
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const a = axis[i] as THREE.Vector3;
      sum += Math.abs(a.x * x + a.y * y + a.z * z) * half.getComponent(i);
    }
    return sum;
  }
  const a = axis[round as 0] as THREE.Vector3;
  const along = Math.min(1, Math.abs(a.x * x + a.y * y + a.z * z));
  return along * half.getComponent(round) + half.getComponent((round + 1) % 3) * Math.sqrt(1 - along * along);
}

let reaching: Body;
const reach: Reach = (nx, nz) => support(reaching, nx, 0, nz);

/** The points a piece can touch the floor with, from its middle. Returns how many. */
function touching({ half, piece }: Body): number {
  const round = piece?.round ?? -1;
  if (round < 0) {
    for (let k = 0; k < 8; k++)
      (corners[k] as THREE.Vector3)
        .set(0, 0, 0)
        .addScaledVector(axis[0], k & 1 ? half.x : -half.x)
        .addScaledVector(axis[1], k & 2 ? half.y : -half.y)
        .addScaledVector(axis[2], k & 4 ? half.z : -half.z);
    return 8;
  }
  const long = axis[round as 0] as THREE.Vector3;
  const [a, b] = [axis[(round + 1) % 3] as THREE.Vector3, axis[(round + 2) % 3] as THREE.Vector3];
  const r = half.getComponent((round + 1) % 3);
  let n = 0;
  for (const end of [-1, 1]) {
    const h = end * half.getComponent(round);
    // The lowest point of the rim lets it roll, four fixed ones let it stand.
    side.copy(Y).addScaledVector(long, -long.y);
    if (side.lengthSq() > 1e-6)
      (corners[n++] as THREE.Vector3).copy(side).setLength(-r).addScaledVector(long, h);
    for (const [u, v] of [
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ] as const)
      if (Math.abs(long.y) > 0.9)
        (corners[n++] as THREE.Vector3)
          .set(0, 0, 0)
          .addScaledVector(long, h)
          .addScaledVector(a, u)
          .addScaledVector(b, v);
  }
  return n;
}

/** Turns a push at `arm` into spin: the inverse inertia of the box in the axes of the piece. */
function addSpin(b: Body, impulse: THREE.Vector3): void {
  torque.crossVectors(arm, impulse);
  for (let i = 0; i < 3; i++) {
    const a = axis[i] as THREE.Vector3;
    b.spin.addScaledVector(a, torque.dot(a) * inverse.getComponent(i));
  }
}

/** How easily a point at `arm` moves along `n`, for a mass of one. */
function give(n: THREE.Vector3): number {
  torque.crossVectors(arm, n);
  let sum = 1;
  for (let i = 0; i < 3; i++) sum += torque.dot(axis[i] as THREE.Vector3) ** 2 * inverse.getComponent(i);
  return sum;
}

function inertia({ half }: Body): void {
  const [x, y, z] = [Math.max(half.x, 0.04), Math.max(half.y, 0.04), Math.max(half.z, 0.04)];
  inverse.set(3 / (y * y + z * z), 3 / (x * x + z * z), 3 / (x * x + y * y));
}

const pushed = new THREE.Vector3();
function hitFloor(b: Body, piece: Piece): boolean {
  const n = touching(b);
  let deepest = 0;
  const bounce = b.calm ? 0 : FLIGHT.bounce[piece.material];
  const friction = b.calm ? 0.8 : FLIGHT.friction[piece.material];
  let touched = false;
  for (let k = 0; k < n; k++) {
    arm.copy(corners[k] as THREE.Vector3);
    const deep = -(b.at.y + arm.y);
    if (deep < 0) continue;
    touched = true;
    deepest = Math.max(deepest, deep);
    moving.crossVectors(b.spin, arm).add(b.speed);
    const down = -moving.y;
    if (down <= 0) continue;
    b.hit = Math.max(b.hit, down);
    const up = (down * (1 + (down > 1 ? bounce : 0))) / give(Y);
    side.set(moving.x, 0, moving.z);
    const slide = side.length();
    pushed.set(0, up, 0);
    b.speed.y += up;
    addSpin(b, pushed);
    if (slide < 1e-4) continue;
    side.multiplyScalar(1 / slide);
    const against = Math.min(friction * up, slide / give(side));
    pushed.copy(side).multiplyScalar(-against);
    b.speed.add(pushed);
    addSpin(b, pushed);
  }
  b.at.y += deepest;
  return touched;
}

function hitWalls(b: Body, piece: Piece, room: Room, most: number): number {
  reaching = b;
  const { x, y, z } = b.at;
  const touch = room.touch(x, z, y - support(b, 0, 1, 0), b.half.length(), reach);
  if (touch.deep <= 0) return 0;
  const by = Math.min(touch.deep, most);
  b.at.x += touch.nx * by;
  b.at.z += touch.nz * by;
  const into = b.speed.x * touch.nx + b.speed.z * touch.nz;
  if (into < 0) {
    const back = -into * (1 + (b.calm ? 0 : FLIGHT.bounce[piece.material]));
    b.speed.x = (b.speed.x + touch.nx * back) * 0.8;
    b.speed.z = (b.speed.z + touch.nz * back) * 0.8;
    b.spin.multiplyScalar(0.7);
  }
  return touch.deep;
}

/** Whether a box can stay on the face across axis `i`. */
export function carries({ half, round }: Piece, i: number): boolean {
  const h = half.getComponent(i);
  if (round >= 0) return i === round && half.getComponent((round + 1) % 3) >= h * 0.7;
  return Math.min(half.getComponent((i + 1) % 3), half.getComponent((i + 2) % 3)) >= h * 0.55;
}

/** Lowest corner of the shape itself below its middle, in the given turn. */
function lowest(piece: Piece, turn: THREE.Quaternion): number {
  const at = piece.geometry.getAttribute('position').array;
  // Second row of the rotation matrix.
  const { x, y, z, w } = turn;
  const [a, b, c] = [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)];
  let low = 0;
  for (let i = 0; i < at.length; i += 3)
    low = Math.min(low, a * (at[i] as number) + b * (at[i + 1] as number) + c * (at[i + 2] as number));
  return -low;
}

/** Chooses the face to lie on, a place clear of the walls, and starts the tip. */
function settle(b: Body, piece: Piece, room: Room): void {
  readAxes(b.turn);
  let best = -1;
  let up = 0;
  for (let i = 0; i < 3; i++) {
    const a = Math.abs((axis[i] as THREE.Vector3).y);
    if (a > up && carries(piece, i)) [best, up] = [i, a];
  }
  const { round } = piece;
  if (round >= 0 && (best < 0 || up < 0.75)) {
    // A drum lies on its side whichever way it is turned about its axis.
    const long = axis[round as 0] as THREE.Vector3;
    side.set(long.x, 0, long.z);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    dq.setFromUnitVectors(long, side.normalize());
  } else {
    if (best < 0) best = 0;
    const a = axis[best] as THREE.Vector3;
    side.set(0, Math.sign(a.y) || 1, 0);
    dq.setFromUnitVectors(a, side);
  }
  b.from.copy(b.at);
  b.fromTurn.copy(b.turn);
  b.toTurn.copy(b.turn).premultiply(dq).normalize();
  const angle = b.fromTurn.angleTo(b.toTurn);
  b.lasts = 0.05 + 0.26 * Math.sqrt(angle);
  b.phase = 'settling';
  b.since = 0;
  b.speed.set(0, 0, 0);
  b.spin.set(0, 0, 0);
  readAxes(b.toTurn);
  b.at.y = lowest(piece, b.toTurn) * b.scale + b.lift;
  let deep = 1;
  for (let i = 0; i < 24 && deep > 0; i++) deep = hitWalls(b, piece, room, 1);
  b.stuck = deep > 0.015;
  b.to.copy(b.at);
  b.at.copy(b.from);
}

/** Moves a flying or settling piece by one step. */
export function stepBody(b: Body, room: Room): void {
  const { piece } = b;
  if (!piece) return;
  const dt = FLIGHT.step;
  b.age += dt;
  b.since += dt;
  if (b.phase === 'settling') {
    // It falls onto its face: slow at first.
    const t = Math.min(1, b.since / b.lasts);
    b.turn.slerpQuaternions(b.fromTurn, b.toTurn, t * t);
    b.at.lerpVectors(b.from, b.to, t);
    readAxes(b.turn);
    b.at.y = Math.max(support(b, 0, 1, 0) * (1 - t) + b.to.y * t, t < 1 ? 0 : b.to.y);
    if (t < 1) return;
    b.phase = 'resting';
    b.since = 0;
    return;
  }
  if (b.phase !== 'flying') return;
  readAxes(b.turn);
  inertia(b);
  b.speed.y -= FLIGHT.gravity * dt;
  if (piece.material === 'sheet' && piece.round < 0) {
    const { half } = b;
    const flat = half.x < half.y ? (half.x < half.z ? 0 : 2) : half.y < half.z ? 1 : 2;
    const n = axis[flat] as THREE.Vector3;
    const against = b.speed.dot(n);
    b.speed.addScaledVector(n, -against * FLIGHT.air * dt);
    // Air under a leading edge rocks a sheet.
    side.crossVectors(b.speed, n).multiplyScalar(against * 0.16 * dt);
    b.spin.add(side);
  }
  b.spin.multiplyScalar(1 - 0.25 * dt);
  b.at.addScaledVector(b.speed, dt);
  const rate = b.spin.length();
  if (rate > 24) b.spin.multiplyScalar(24 / rate);
  if (rate > 1e-5) {
    spun.copy(b.spin).normalize();
    b.turn.premultiply(dq.setFromAxisAngle(spun, Math.min(rate, 24) * dt)).normalize();
    readAxes(b.turn);
  }
  const touched = hitFloor(b, piece);
  hitWalls(b, piece, room, FLIGHT.push);
  if (touched) {
    // Rolling and scraping cost a little all the time.
    const loss = 1 - (piece.round >= 0 ? 0.9 : 2.4) * dt;
    b.spin.multiplyScalar(loss);
    b.speed.x *= loss;
    b.speed.z *= loss;
  }
  const { still } = FLIGHT;
  const slow = touched && b.speed.lengthSq() < still.speed ** 2 && b.spin.lengthSq() < still.spin ** 2;
  b.quiet = slow ? b.quiet + dt : Math.max(0, b.quiet - dt * 0.5);
  if (b.quiet > still.for || b.age > (b.calm ? FLIGHT.calmLongest : FLIGHT.longest)) settle(b, piece, room);
}

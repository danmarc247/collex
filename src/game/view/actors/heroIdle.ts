/**
 * How the standing K-04 of the character screen stays alive: a breath, a slow shift of weight, now and then a glance at
 * the left wrist. Body, equipment, plates and hands all follow the same few numbers, on the graphics card or here.
 */
import {
  attribute,
  cos,
  cross,
  dot,
  Fn,
  normalLocal,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { HeroBoneName } from './hero-rig';
import { DRAWN_BONES, standingAt } from './heroStance';

type V = THREE.Node<'vec3'>;

/** x: metres the chest rises. y: metres the hips go to one side. z: 0 to 1, how far the glance has come. */
export type IdleState = THREE.Vector3;

const BREATH = 0.0052;
const WEIGHT = { metres: 0.02, seconds: 13 } as const;
const GLANCE = { every: 17, first: 6, up: 1.1, hold: 2.1, down: 1.4 } as const;

const smooth = (from: number, to: number, x: number): number => THREE.MathUtils.smoothstep(x, from, to);

/** The figure at `time` seconds. At 0 it is the drawn pose, which is also how it stands with reduced motion. */
export function idleAt(time: number, out: IdleState): IdleState {
  const lean = Math.sin((time * 2 * Math.PI) / WEIGHT.seconds);
  const since = (time - GLANCE.first) % GLANCE.every;
  const { up, hold, down } = GLANCE;
  return out.set(
    BREATH * Math.sin(time * 1.79 + 0.16 * Math.sin(time * 0.61)),
    // Rests on each leg for a while and is quick in between.
    (WEIGHT.metres * Math.tanh(2.1 * lean)) / Math.tanh(2.1),
    time < GLANCE.first ? 0 : smooth(0, up, since) * (1 - smooth(up + hold, up + hold + down, since)),
  );
}

interface Turn {
  readonly at: THREE.Vector3;
  readonly axis: THREE.Vector3;
  readonly angle: number;
}

/** Looks down to the left. */
const look = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 0.42, 0, 'YXZ'));
const half = Math.acos(look.w);
const HEAD: Turn = {
  at: standingAt('head'),
  axis: new THREE.Vector3(look.x, look.y, look.z).divideScalar(Math.sin(half)),
  angle: half * 2,
};
/** Lifts the left forearm in front of the belly. */
const elbow = standingAt('lowerarml');
const hangs = standingAt('wristl').sub(elbow).normalize();
const lifted = new THREE.Vector3(-0.3, -0.02, 0.95).normalize();
const FOREARM: Turn = {
  at: elbow,
  axis: new THREE.Vector3().crossVectors(hangs, lifted).normalize(),
  angle: hangs.angleTo(lifted) * 0.92,
};

/** Share of the shift at a height: soles stay, hips go, the head follows less. */
const RISE = { soles: 0.1, hips: 0.98, neck: 1.6, back: 0.4 } as const;
const shareAt = (y: number): number =>
  smooth(RISE.soles, RISE.hips, y) - RISE.back * smooth(RISE.hips, RISE.neck, y);

const REST = new Map(DRAWN_BONES.map((name) => [name, standingAt(name)]));
const turned = new THREE.Matrix4();
const place = new THREE.Vector3();

/** Moves `matrix`, a joint of the standing pose seen from the figure, along with the figure. */
export function idleJoint(name: HeroBoneName, state: IdleState, matrix: THREE.Matrix4): THREE.Matrix4 {
  const lower = /^(root|hips|upperleg|lowerleg|foot|toes|coat)/.test(name);
  const turn = name === 'head' ? HEAD : /^(lowerarm|wrist|hand|handslot)l$/.test(name) ? FOREARM : null;
  const { x, y, z } = REST.get(name) as THREE.Vector3;
  if (turn && state.z > 0) {
    turned.makeRotationAxis(turn.axis, turn.angle * state.z);
    place.copy(turn.at).applyMatrix4(turned).negate().add(turn.at);
    matrix.premultiply(turned.setPosition(place));
    place
      .set(x, y, z)
      .sub(turn.at)
      .applyAxisAngle(turn.axis, turn.angle * state.z)
      .add(turn.at);
  } else place.set(x, y, z);
  const rise = name === 'spine' ? 0.45 : lower ? 0 : 1;
  return matrix.premultiply(turned.makeTranslation(state.y * shareAt(place.y), state.x * rise, 0));
}

/** `v` turned about `axis` by `angle`. */
function spun(v: V, { axis }: Turn, angle: THREE.Node<'float'>): V {
  const k = vec3(axis.x, axis.y, axis.z);
  const c = cos(angle);
  return v
    .mul(c)
    .add(cross(k, v).mul(sin(angle)))
    .add(k.mul(dot(k, v).mul(c.oneMinus()))) as unknown as V;
}

export interface HeroIdle {
  readonly state: IdleState;
  /** The place of a corner; also turns its normal. Needs the attribute `idle` of `stand`. */
  readonly place: V;
}

export function createHeroIdle(): HeroIdle {
  const state = uniform(new THREE.Vector3());
  const node = Fn(() => {
    const share = attribute<'vec3'>('idle', 'vec3');
    const at = positionLocal.toVar();
    const out = normalLocal.toVar();
    for (const [turn, part] of [
      [HEAD, share.y],
      [FOREARM, share.z],
    ] as const) {
      const pivot = vec3(turn.at.x, turn.at.y, turn.at.z);
      const angle = part.mul(state.z, turn.angle) as unknown as THREE.Node<'float'>;
      at.assign(spun(at.sub(pivot) as unknown as V, turn, angle).add(pivot));
      out.assign(spun(out as unknown as V, turn, angle));
    }
    normalLocal.assign(out);
    const { soles, hips, neck, back } = RISE;
    const aside = smoothstep(soles, hips, at.y).sub(smoothstep(hips, neck, at.y).mul(back));
    return at.add(vec3(aside.mul(state.y), share.x.mul(state.x), 0));
  });
  return { state: state.value, place: node() as unknown as V };
}

/** openspec: hero-motion, figure-motion "New bodies move by their build": waiting, hits and deaths told apart. */
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { KitPart } from '../../../src/game/view/actors/kits/motion';
import { Reactions } from '../../../src/game/view/actors/reactions';
import { type Crash, Wreck } from '../../../src/game/view/actors/reactions/deaths/wreck';
import { feelOf } from '../../../src/game/view/actors/reactions/feel';
import { Floating } from '../../../src/game/view/actors/reactions/floating';
import { layered } from '../../../src/game/view/actors/reactions/wiring';
import { casterStance, droneStance, flierStance } from '../../../src/game/view/actors/stance/droneStance';
import type { DroneTilt } from '../../../src/game/view/actors/stance/droneTilt';
import { FLIERS } from '../../../src/game/view/actors/stance/fliers';
import { tempoOf } from '../../../src/game/view/actors/stance/tempo';
import { FROM, HARD, reactor } from '../fixtures/reactionPuppet';
import { puppet } from '../fixtures/stancePuppet';

/** The two walkers and the usual soldier whose skeleton they wear. */
const WALKERS = ['foundry_hand', 'gallery_usher', undefined] as const;
const PAIRS = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;
const JOINTS = ['head', 'chest', 'hips', 'lowerarml', 'lowerarmr'] as const;
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, k) => v - (b[k] as number)));

/**
 * Where the joints go after a blow from the front, against the same body left alone. `as`: whose way of taking a
 * blow it has, while it stays the same body with the same stance.
 */
async function hitCourse(kit: string | undefined, as: string | undefined) {
  const make = async () => {
    const p = await puppet('standin', { kit });
    const r = new Reactions(p.rig, 'standin', 0.3, true, () => false, as);
    p.rig.afterUpdate = layered(p.rig, p.stance, r);
    r.follow('chase', true, 100);
    p.play('chase', 60);
    return { p, r };
  };
  const [a, still] = [await make(), await make()];
  a.r.struck({ ...HARD, ...FROM.front }, 0);
  const out: number[] = [];
  const at = (who: typeof a, n: string) => who.p.bone(n).getWorldPosition(new THREE.Vector3());
  a.p.play('chase', 30, {}, () => {
    still.p.play('chase', 1);
    for (const n of JOINTS) out.push(...at(a, n).sub(at(still, n)).divideScalar(a.p.height).toArray());
  });
  return out;
}

async function deathCourse(kit: string | undefined) {
  const a = await reactor('standin', { kit });
  const out: number[] = [];
  a.kill({ ...HARD, ...FROM.front }, 45, undefined, (i) => {
    if (i % 3 === 0) for (const n of JOINTS) out.push(...a.at(n).divideScalar(a.p.height).toArray());
  });
  return out;
}

describe('the walkers', () => {
  // Scenario: A movement for each build. Each against the usual soldier: castMotion.test.ts.
  it('wait otherwise than each other', async () => {
    const [hand, usher] = [
      await puppet('standin', { kit: WALKERS[0] }),
      await puppet('standin', { kit: WALKERS[1] }),
    ];
    for (const who of [hand, usher]) who.play('chase', 60);
    const far = JOINTS.reduce((sum, n) => sum + hand.at(n).distanceTo(usher.at(n)), 0);
    expect(far / hand.height).toBeGreaterThan(0.12);
  });

  // Scenario: A movement for each build
  it('give way to a blow each in its own way, and not as the usual soldier does', async () => {
    const courses = await Promise.all(WALKERS.map((kit) => hitCourse(kit, kit)));
    for (const [i, j] of PAIRS)
      expect(
        apart(courses[i] as number[], courses[j] as number[]),
        `${WALKERS[i]} ${WALKERS[j]}`,
      ).toBeGreaterThan(0.15);
    // The stance alone must not be what tells them apart: the same body with the usual way of taking it.
    for (const [i, kit] of WALKERS.slice(0, 2).entries())
      expect(apart(courses[i] as number[], await hitCourse(kit, undefined)), kit).toBeGreaterThan(0.15);
  });

  // Scenario: A movement for each build
  it('fall each in its own way, and not as the usual soldier does', async () => {
    const courses = await Promise.all(WALKERS.map(deathCourse));
    for (const [i, j] of PAIRS)
      expect(
        apart(courses[i] as number[], courses[j] as number[]),
        `${WALKERS[i]} ${WALKERS[j]}`,
      ).toBeGreaterThan(1);
  });
});

type Id = keyof typeof FLIERS;
const IDS = Object.keys(FLIERS) as Id[];
/** The astrolabe arbiter casts, the other three are drones. */
const caster = (id: Id) => id === 'astrolabe_arbiter';
const flat = (t: DroneTilt) => [t.pitch, t.roll, t.yaw ?? 0, t.lift];

/** Waiting, with its own way or with that of the usual body of its kind. */
function waits(id: Id, own: boolean): number[] {
  return Array.from({ length: 60 }, (_, i) => {
    const out: DroneTilt = { pitch: 0, roll: 0, lift: 0 };
    const tempo = tempoOf(id);
    if (own) flierStance(out, FLIERS[id], i / 6, 0.4, 'chase', 0, false, tempo);
    else if (caster(id)) casterStance(out, 'chase', 0, tempo, 0, null, i / 6, 0.4, false);
    else droneStance(out, i / 6, 0.4, 'chase', 0, false, tempo);
    return flat(out);
  }).flat();
}

/** A blow from ahead and to one side. */
function takes(kit: Id | null): number[] {
  const floating = new Floating(() => false);
  floating.feel = feelOf(kit);
  floating.struck({ amount: 40, crit: false, dirX: -0.6, dirZ: -0.8 }, 0);
  return Array.from({ length: 60 }, () => {
    const hang = { pitch: 0, roll: 0, lift: 0, yaw: 0 };
    floating.add(hang, 1 / 60, 0);
    return [hang.pitch, hang.roll, hang.yaw, hang.lift, floating.x, floating.z];
  }).flat();
}

const body = new THREE.BoxGeometry(0.5, 1.4, 0.4);
const part: KitPart = {
  key: 'body',
  bone: 'body',
  local: new THREE.Matrix4().makeTranslation(0, 1.4, 0),
  color: new THREE.Color(1, 1, 1),
  motion: null,
};
const CRASH: Crash = { left: 0.6, ahead: -0.8, seed: 0.37, calm: false };
/** The course of the whole body down to the floor. */
function falls(kit: Id | null): number[] {
  const wreck = new Wreck([part], () => body, 1.4, 0.6, feelOf(kit)?.fall);
  return Array.from({ length: 32 }, (_, step) =>
    wreck.body(step, CRASH, new THREE.Matrix4()).toArray(),
  ).flat();
}

describe.each(IDS)('%s', (id) => {
  // Scenario: A movement for each build
  it('waits, takes a hit and dies otherwise than the usual body of its kind', () => {
    expect(apart(waits(id, true), waits(id, false))).toBeGreaterThan(0.5);
    expect(apart(takes(id), takes(null))).toBeGreaterThan(0.3);
    expect(apart(falls(id), falls(null))).toBeGreaterThan(1);
  });

  // Scenario: A movement for each build
  it('takes a hit and dies otherwise than the other three', () => {
    for (const other of IDS.filter((o) => o !== id)) {
      expect(apart(takes(id), takes(other)), other).toBeGreaterThan(0.3);
      expect(apart(falls(id), falls(other)), other).toBeGreaterThan(1);
    }
  });
});

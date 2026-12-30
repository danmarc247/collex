/**
 * The floor of a chassis trial: strike marks, the rings to stand in, what to do at the target, and the
 * finished rooms. Everything is read from the trial each frame, so nothing is left when it ends.
 * Shapes tell the kinds apart without colour: striped area = strike, double ring = stand here,
 * one bar = weapon, crossed bars = skill.
 */

import type * as THREE from 'three/webgpu';
import { activeMarks, activeTrialOrder } from '../../../sim/systems';
import { PROVING_TRIALS, TRIAL_RULES, TRIAL_START_RING } from '../../../sim/world/provingTrials.data';
import type { Sim } from '../../../sim/world/sim';
import { DECAL, DecalBatch, type DecalSpec, decalSpec } from '../fx/decals';
import { TELEGRAPH } from '../fx/fx-tuning';

const MAX_MARKS = 24;
const LOOK = {
  /** The harmless first cycle: pale and without stripes. */
  shown: 0xcfc8b8,
  stand: 0x3f8cff,
  order: 0xffb347,
  room: 0xe9e4d8,
  /** Where the three room squares lie: open floor that no prop hides. */
  rooms: { x: 1.2, z: 3.4, apart: 0.5 },
} as const;

/** Reduced motion: the mark grows in three steps instead of a sweep. */
const inThirds = (fill: number): number => (Math.floor(fill * 3) + 1) / 3;

export function createTrialMarks(group: THREE.Group) {
  let batch: DecalBatch | null = null;
  const s = decalSpec();

  function put(to: DecalBatch, x: number, z: number, look: Partial<DecalSpec> & { hex: number }): void {
    const { hex, ...rest } = look;
    Object.assign(s, { y: TELEGRAPH.lift, angle: 0, arc: Math.PI * 2, alpha: 1, fill: 1, flash: 0 });
    Object.assign(s, { sides: 0, inner: 0.06, stripes: 0, gain: 1 }, rest, { x, z });
    s.color.setHex(hex);
    to.push(s);
  }

  function sync(sim: Sim, calm: boolean): void {
    const bay = sim.provingBay;
    const trial = bay?.trial;
    if (!bay || !trial) {
      if (batch?.count) {
        batch.begin();
        batch.end();
      }
      return;
    }
    if (!batch) {
      batch = new DecalBatch(MAX_MARKS, false, 'trial', TELEGRAPH.color, TELEGRAPH.stripe);
      group.add(batch.mesh);
    }
    const b = batch;
    const { center } = bay;
    b.still.value = calm ? 1 : 0;
    b.begin();

    const ring = (at: { x: number; z: number }, radius: number, share: number) => {
      const x = center.x + at.x;
      const z = center.z + at.z;
      put(b, x, z, { hex: LOOK.stand, shape: DECAL.polygon, sides: -2, sx: radius * 1.1, sz: radius * 1.1 });
      if (share > 0)
        put(b, x, z, { hex: LOOK.stand, shape: DECAL.disk, fill: share, sx: radius, sz: radius, alpha: 0.7 });
    };

    if (trial.phase === 'waiting') ring(TRIAL_START_RING, TRIAL_RULES.startRadius, 0);

    for (const mark of activeMarks(sim)) {
      const demo = trial.phase === 'demo';
      const age = -mark.left / TRIAL_RULES.flashSteps;
      put(b, mark.x, mark.z, {
        hex: demo ? LOOK.shown : TELEGRAPH.color,
        shape: mark.shape === 'circle' ? DECAL.disk : DECAL.sector,
        angle: mark.angle,
        arc: mark.arc,
        sx: mark.range,
        sz: mark.range,
        fill: calm ? Math.min(1, inThirds(mark.fill)) : mark.fill,
        stripes: demo ? 0 : 1,
        alpha: demo ? 0.6 : TELEGRAPH.alpha,
        flash: !calm && !demo && age >= 0 ? 1 - age : 0,
      });
    }

    const order = trial.phase === 'demo' || trial.phase === 'live' ? activeTrialOrder(trial) : null;
    if (order?.ring) {
      const { beat } = order;
      ring(order.ring, TRIAL_RULES.ringRadius, beat.do === 'hold' ? trial.held / beat.steps : 0);
    }
    if (order && (order.beat.do === 'weapon' || order.beat.do === 'skill'))
      for (const angle of order.beat.do === 'weapon' ? [Math.PI / 2] : [Math.PI / 4, -Math.PI / 4])
        put(b, center.x, center.z, { hex: LOOK.order, shape: DECAL.line, angle, sx: 0.12, sz: 1.1 });

    const { rooms } = PROVING_TRIALS[trial.id];
    const done = trial.room + (trial.phase === 'cleared' ? 1 : 0);
    rooms.forEach((_, i) => {
      const { x, z, apart } = LOOK.rooms;
      const at = { shape: DECAL.line, sx: 0.18, sz: 0.18, fill: i < done ? 1 : 0 };
      put(b, center.x + x + i * apart, center.z + z, { hex: LOOK.room, ...at });
    });
    b.end();
  }

  return {
    sync,
    /** Marks drawn in the last frame. */
    count: () => batch?.count ?? 0,
    dispose() {
      if (!batch) return;
      batch.mesh.removeFromParent();
      batch.dispose();
      batch = null;
    },
  };
}

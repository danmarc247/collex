/** Spec combat-feel: with reduced motion attack marks fill up but do not crawl, turn, pulse or flash. */
import { afterEach, expect, test } from 'vitest';
import { QUALITY } from '../../../src/engine/quality';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../../src/game/view/fx';
import { type DecalSpec, decalSpec } from '../../../src/game/view/fx/decals';
import { TELEGRAPH } from '../../../src/game/view/fx/fx-tuning';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import { createSim, destroySim } from '../../../src/sim/create';

const look: ActorLookup = {
  position: () => false,
  kind: () => null,
  canStrike: () => true,
  player: { x: 0, z: 0, ok: true },
};
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
});

function stage(reducedMotion: boolean, reduceFlashing = false) {
  const material = createEnemyArsenalMaterial();
  const fx = new Fx(QUALITY.low, material, (t) => createDropMaterial(t));
  const sim = createSim({ seed: 7, scene: 'reference' });
  cleanups.push(() => {
    fx.dispose();
    material.dispose();
    destroySim(sim);
  });
  fx.setReducedMotion(reducedMotion, reduceFlashing);
  const marks: DecalSpec[] = [];
  const push = fx.decalsAlpha.push.bind(fx.decalsAlpha);
  fx.decalsAlpha.push = (d) => {
    if (d.stripes) marks.push({ ...decalSpec(), ...d });
    push(d);
  };
  const cam = new CameraBasis();
  return {
    fx,
    at(time: number) {
      marks.length = 0;
      fx.update(sim, 1, time, 1 / 60, cam);
      return marks[0];
    },
  };
}

function bossMotion(fx: Fx) {
  return fx.bossTelegraphs.lines
    .filter((l) => l.line.visible)
    .map((l) => [l.uniforms.time.value, l.uniforms.dashOffset.value, l.line.rotation.y, l.line.scale.x]);
}

test.each([
  ['reduced motion', true, false],
  ['reduced flashing', false, true],
] as const)('%s: boss lines stand still and still grow', (_name, motion, flashing) => {
  const { fx, at } = stage(motion, flashing);
  fx.triggerBossTelegraph('halo_charge', { progress: 0.2 });
  at(0.3);
  const first = bossMotion(fx);
  expect(first.length).toBeGreaterThan(0);
  fx.bossTelegraphs.setProgress(0.8);
  at(1.1);
  expect(bossMotion(fx)).toEqual(first);
  expect(fx.bossTelegraphs.progress).toBeCloseTo(0.8);
});

test('without reduced motion boss lines move', () => {
  const { fx, at } = stage(false);
  fx.triggerBossTelegraph('halo_charge', { progress: 0.2 });
  at(0.3);
  const first = bossMotion(fx);
  at(1.1);
  expect(bossMotion(fx)).not.toEqual(first);
});

test('an enemy mark fills up, holds its stripes and does not flash on the strike', () => {
  const strike = 0.5 + TELEGRAPH.flashSteps / 120;
  for (const calm of [true, false]) {
    const { fx, at } = stage(calm);
    fx.onEvents(
      [
        {
          type: 'telegraph',
          entity: 5,
          kind: 'standin',
          x: 1,
          z: 2,
          angle: 0,
          arc: 1.2,
          range: 3,
          steps: 30,
        },
      ],
      0,
      look,
    );
    expect(at(0.1)?.fill).toBeCloseTo(0.2);
    expect(at(0.4)?.fill).toBeCloseTo(0.8);
    expect(fx.decalsAlpha.still.value).toBe(calm ? 1 : 0);
    const flash = at(strike)?.flash ?? -1;
    if (calm) expect(flash).toBe(0);
    else expect(flash).toBeGreaterThan(0);
  }
});

test('the setting applies at once', () => {
  const { fx, at } = stage(false);
  fx.triggerBossTelegraph('cleave_sweep', { progress: 0.5 });
  at(0.7);
  fx.setReducedMotion(true);
  at(0.8);
  expect(
    fx.bossTelegraphs.lines.filter((l) => l.line.visible).every((l) => l.uniforms.time.value === 0),
  ).toBe(true);
});

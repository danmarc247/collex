/** Attack marks carry information, so no quality tier may drop one; the reduced tiers save on decoration. */
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { QUALITY, type TierName } from '../../../src/engine/quality';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import { type ActorLookup, Fx } from '../../../src/game/view/fx';
import { decalSpec } from '../../../src/game/view/fx/decals';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import type { SimEvent } from '../../../src/sim/world/events';
import type { Sim } from '../../../src/sim/world/sim';

const TIERS: TierName[] = ['minimal', 'low', 'mid', 'high', 'ultra'];
const LOOK: ActorLookup = {
  position: () => false,
  kind: () => null,
  canStrike: () => true,
  player: { x: 0, z: 0, ok: true },
};
const sim = {
  world: createWorld(),
  events: [],
  nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
} as unknown as Sim;

const cam = new CameraBasis();
cam.update(new THREE.PerspectiveCamera());
const makeFx = (tier: TierName) =>
  new Fx(QUALITY[tier], createEnemyArsenalMaterial(), (t) => createDropMaterial(t));
const warning = (entity: number): SimEvent => ({
  type: 'telegraph',
  entity,
  kind: 'standin',
  x: entity,
  z: 0,
  angle: 0,
  arc: 1,
  range: 2,
  steps: 60,
});

describe('reduced quality tiers', () => {
  test.each(TIERS)('%s draws all 64 attack marks', (tier) => {
    const fx = makeFx(tier);
    fx.onEvents(
      Array.from({ length: 64 }, (_, i) => warning(i)),
      1,
      LOOK,
    );
    fx.update(sim, 1, 1.1, 1 / 60, cam);
    expect(fx.decalsAlpha.count).toBe(64);
    fx.dispose();
  });

  test.each(TIERS)(
    'Warnings on every tier: %s keeps room for the attack marks behind other marks',
    (tier) => {
      const fx = makeFx(tier);
      const batch = fx.decalsAlpha;
      batch.begin();
      batch.reserved = 64;
      const mark = decalSpec();
      for (let i = 0; i < 1000; i++) batch.push(mark);
      expect(batch.count).toBe(batch.capacity - 64);
      mark.stripes = 1;
      for (let i = 0; i < 64; i++) batch.push(mark);
      expect(batch.count).toBe(batch.capacity);
      fx.dispose();
    },
  );

  test('a lower tier never throws more particles or texts', () => {
    const amounts = TIERS.map((tier) => {
      const fx = makeFx(tier);
      const { countMul } = fx as unknown as { countMul: number };
      fx.dispose();
      return countMul;
    });
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
  });
});

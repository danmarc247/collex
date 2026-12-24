import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { DECAL, type DecalBatch, type DecalSpec } from '../../../src/game/view/fx/decals';
import { Drops } from '../../../src/game/view/fx/drops';
import { DROP, DROP_TIER_VISUALS, dropTierVisual } from '../../../src/game/view/fx/fx-tuning';
import type { Tier } from '../../../src/sim/items/types';
import type { Sim } from '../../../src/sim/world/sim';
import { Drop, Position, Run } from '../../../src/sim/world/traits';

const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6];

function makeMockDecals() {
  const pushed: Array<{
    shape: number;
    sx: number;
    sz: number;
    alpha: number;
    fill: number;
    gain: number;
    sides: number;
  }> = [];
  const batch = {
    push(spec: DecalSpec) {
      pushed.push({
        shape: spec.shape,
        sx: spec.sx,
        sz: spec.sz,
        alpha: spec.alpha,
        fill: spec.fill,
        gain: spec.gain,
        sides: spec.sides,
      });
    },
  } as unknown as DecalBatch;
  return { batch, pushed };
}

function makeSimWithItemDrop(tier: Tier, age: number): Sim {
  const world = createWorld();
  world.add(Run);
  world.spawn(Position({ x: 2, z: -3 }), Drop({ what: 'item', tier, amount: 1, age }));
  return { world } as unknown as Sim;
}

describe('DROP_TIER_VISUALS', () => {
  test('Tier 1 Common has minimal glow and zero vertical beam', () => {
    const t1 = DROP_TIER_VISUALS[1];
    expect(t1.beamHeightScale).toBe(0);
    expect(t1.beamRadiusScale).toBe(0);
    expect(t1.coreGain).toBe(0);
    expect(t1.glowGain).toBeLessThanOrEqual(0.15);
    expect(t1.ringAlpha).toBeLessThanOrEqual(0.22);
    expect(t1.impactBurst).toBe(false);
  });

  test('beamHeightScale, beamRadiusScale, glowGain, coreGain, ringRadiusScale, and ringAlpha increase strictly monotonically from Tier 1 to Tier 6', () => {
    for (let i = 1; i < TIERS.length; i++) {
      const prevTier = TIERS[i - 1];
      const currTier = TIERS[i];
      if (prevTier === undefined || currTier === undefined) continue;
      const prev = DROP_TIER_VISUALS[prevTier];
      const curr = DROP_TIER_VISUALS[currTier];
      expect(curr.beamHeightScale).toBeGreaterThan(prev.beamHeightScale);
      expect(curr.beamRadiusScale).toBeGreaterThan(prev.beamRadiusScale);
      expect(curr.glowGain).toBeGreaterThan(prev.glowGain);
      expect(curr.coreGain).toBeGreaterThan(prev.coreGain);
      expect(curr.ringRadiusScale).toBeGreaterThan(prev.ringRadiusScale);
      expect(curr.ringAlpha).toBeGreaterThan(prev.ringAlpha);
    }
  });

  test('Tier 6 Artifact has largest beam (>= 2.0) and impactBurst enabled only on Tier 6', () => {
    for (const t of [1, 2, 3, 4, 5] as const) {
      expect(DROP_TIER_VISUALS[t].impactBurst).toBe(false);
    }
    const t6 = DROP_TIER_VISUALS[6];
    expect(t6.beamHeightScale).toBeGreaterThanOrEqual(2.0);
    expect(t6.impactBurst).toBe(true);
  });

  test('dropTierVisual clamps out-of-range tiers to 1..6', () => {
    expect(dropTierVisual(-2)).toBe(DROP_TIER_VISUALS[1]);
    expect(dropTierVisual(0)).toBe(DROP_TIER_VISUALS[1]);
    expect(dropTierVisual(1)).toBe(DROP_TIER_VISUALS[1]);
    expect(dropTierVisual(3.4)).toBe(DROP_TIER_VISUALS[3]);
    expect(dropTierVisual(6)).toBe(DROP_TIER_VISUALS[6]);
    expect(dropTierVisual(99)).toBe(DROP_TIER_VISUALS[6]);
  });
});

describe('Drops.update tiered beam and shockwave behavior', () => {
  const dummyMaterial = () => new THREE.MeshBasicNodeMaterial();

  test('Tier 1 Common drop emits zero vertical beams and a subtle ground ring', () => {
    const drops = new Drops(dummyMaterial, 8, 16);
    const { batch, pushed } = makeMockDecals();
    const sim = makeSimWithItemDrop(1, DROP.arcSteps + 4);

    drops.update(sim, 0, 1.0, batch);

    expect(drops.beamCount).toBe(0);
    expect(pushed).toHaveLength(1);
    expect(pushed[0]?.shape).toBe(DECAL.polygon);
    expect(pushed[0]?.alpha).toBeLessThanOrEqual(0.22);

    drops.dispose();
  });

  test('Tier 2..5 drops emit 2 beams and Tier 6 emits 3 chromatic beams plus touchdown shockwave ring', () => {
    const drops = new Drops(dummyMaterial, 8, 16);

    const t3Decals = makeMockDecals();
    drops.update(makeSimWithItemDrop(3, DROP.arcSteps + 4), 0, 1.0, t3Decals.batch);
    expect(drops.beamCount).toBe(2);
    expect(t3Decals.pushed).toHaveLength(1);
    expect(t3Decals.pushed[0]?.shape).toBe(DECAL.polygon);

    // Tier 6 during touchdown window: polygon ring + expanding DECAL.ring shockwave
    const t6Touchdown = makeMockDecals();
    drops.update(makeSimWithItemDrop(6, DROP.arcSteps + 6), 0, 1.0, t6Touchdown.batch);
    expect(drops.beamCount).toBe(3);
    expect(t6Touchdown.pushed).toHaveLength(2);
    expect(t6Touchdown.pushed[0]?.shape).toBe(DECAL.polygon);
    expect(t6Touchdown.pushed[1]?.shape).toBe(DECAL.ring);
    expect(t6Touchdown.pushed[1]?.sx).toBeGreaterThan(t6Touchdown.pushed[0]?.sx ?? Number.POSITIVE_INFINITY);

    // Tier 6 before touchdown: no shockwave yet
    const t6Airborne = makeMockDecals();
    drops.update(makeSimWithItemDrop(6, DROP.arcSteps - 4), 0, 1.0, t6Airborne.batch);
    expect(t6Airborne.pushed).toHaveLength(1);
    expect(t6Airborne.pushed[0]?.shape).toBe(DECAL.polygon);

    // Tier 6 after touchdown window: shockwave ended
    const t6Settled = makeMockDecals();
    drops.update(makeSimWithItemDrop(6, DROP.arcSteps + 30), 0, 1.0, t6Settled.batch);
    expect(t6Settled.pushed).toHaveLength(1);
    expect(t6Settled.pushed[0]?.shape).toBe(DECAL.polygon);

    drops.dispose();
  });
});

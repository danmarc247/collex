import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import {
  computePlayerGlowState,
  createPlayerGlowRig,
  MAX_EMISSIVE_STRENGTH,
  PLAYER_GLOW_COLORS,
  PLAYER_LIGHT_HEIGHT,
  PLAYER_LIGHT_NAME,
} from '../../../src/game/view/actors/playerGlow';
import { AILMENT_DEFS, type AilmentId, type AilmentsSnapshot } from '../../../src/sim/systems/ailments';

function rgbOf(hex: number): { r: number; g: number; b: number } {
  return {
    r: (hex >> 16) & 0xff,
    g: (hex >> 8) & 0xff,
    b: hex & 0xff,
  };
}

function emptyAilments(): AilmentsSnapshot {
  return {
    burn: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.burn.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
    poison: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.poison.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
    shock: {
      active: false,
      buildup: 0,
      threshold: AILMENT_DEFS.shock.threshold,
      stacks: 0,
      remainingSteps: 0,
      immunitySteps: 0,
    },
  };
}

function withActive(
  overrides: Partial<Record<AilmentId, { stacks: number; remainingSteps?: number }>>,
): AilmentsSnapshot {
  const snap = emptyAilments();
  for (const [id, cfg] of Object.entries(overrides) as Array<
    [AilmentId, { stacks: number; remainingSteps?: number }]
  >) {
    snap[id] = {
      ...snap[id],
      active: cfg.stacks > 0,
      stacks: cfg.stacks,
      remainingSteps: cfg.remainingSteps ?? AILMENT_DEFS[id].durationSteps,
    };
  }
  return snap;
}

describe('computePlayerGlowState — baseline & low HP', () => {
  test('renders K-04 industrial cyan (#18E0D0) pulse when healthy with no active ailments', () => {
    const snap = emptyAilments();
    const s0 = computePlayerGlowState({ ailments: snap, hpRatio: 1, time: 0 });
    const s1 = computePlayerGlowState({ ailments: snap, hpRatio: 0.5, time: 0.75 });

    expect(s0.dominantAilment).toBeNull();
    expect(s0.lightHex).toBe(PLAYER_GLOW_COLORS.baselineCyan);
    expect(s0.emissiveHex).toBe(PLAYER_GLOW_COLORS.baselineCyan);
    expect(s0.lightIntensity).toBeGreaterThan(0);
    expect(s0.lightDistance).toBeGreaterThan(0);
    expect(s0.emissiveStrength).toBeGreaterThan(0);
    expect(s0.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);

    expect(s1.lightHex).toBe(PLAYER_GLOW_COLORS.baselineCyan);
    expect(s1.lightIntensity).not.toBe(s0.lightIntensity);
  });

  test('shifts smoothly toward warning amber/crimson when HP drops below 35%', () => {
    const snap = emptyAilments();
    const atThreshold = computePlayerGlowState({ ailments: snap, hpRatio: 0.35, time: 0.4 });
    const at30 = computePlayerGlowState({ ailments: snap, hpRatio: 0.3, time: 0.4 });
    const at25 = computePlayerGlowState({ ailments: snap, hpRatio: 0.25, time: 0.4 });
    const at15 = computePlayerGlowState({ ailments: snap, hpRatio: 0.15, time: 0.4 });

    expect(atThreshold.lightHex).toBe(PLAYER_GLOW_COLORS.baselineCyan);

    const rgb30 = rgbOf(at30.lightHex);
    const rgbBase = rgbOf(PLAYER_GLOW_COLORS.baselineCyan);
    expect(rgb30.r).toBeGreaterThan(rgbBase.r);
    expect(rgb30.g).toBeLessThan(rgbBase.g);
    expect(rgb30.b).toBeLessThan(rgbBase.b);

    const rgb25 = rgbOf(at25.lightHex);
    expect(rgb25.r).toBeGreaterThan(rgb25.g);
    expect(rgb25.g).toBeGreaterThan(rgb25.b);

    const rgb15 = rgbOf(at15.lightHex);
    expect(rgb15.r).toBeGreaterThan(rgb25.r);
    expect(at15.emissiveStrength).toBeGreaterThan(atThreshold.emissiveStrength);
    expect(at15.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
  });

  test('boosts intensity on dodge and lifts emissive with staticDebt', () => {
    const snap = emptyAilments();
    const idle = computePlayerGlowState({
      ailments: snap,
      hpRatio: 1,
      time: 0.2,
      playerState: 'idle',
      staticDebt: 0,
    });
    const dodging = computePlayerGlowState({
      ailments: snap,
      hpRatio: 1,
      time: 0.2,
      playerState: 'dodge',
      staticDebt: 0,
    });
    const charged = computePlayerGlowState({
      ailments: snap,
      hpRatio: 1,
      time: 0.2,
      playerState: 'idle',
      staticDebt: 100,
    });

    expect(dodging.lightIntensity).toBeGreaterThan(idle.lightIntensity);
    expect(dodging.emissiveStrength).toBeGreaterThan(idle.emissiveStrength);
    expect(charged.emissiveStrength).toBeGreaterThan(idle.emissiveStrength);
    expect(charged.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
  });
});

describe('computePlayerGlowState — ailment signatures & priority blending', () => {
  test('burn produces flickering amber-crimson (#FF6A1F) waveform with r > g > b', () => {
    const snap = withActive({ burn: { stacks: 1 } });
    const samples = Array.from({ length: 12 }, (_, i) =>
      computePlayerGlowState({ ailments: snap, hpRatio: 1, time: i / 60 }),
    );

    for (const s of samples) {
      expect(s.dominantAilment).toBe('burn');
      const { r, g, b } = rgbOf(s.lightHex);
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
      expect(s.emissiveStrength).toBeGreaterThan(0);
      expect(s.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
    }

    const uniqueIntensities = new Set(samples.map((s) => s.lightIntensity.toFixed(4)));
    expect(uniqueIntensities.size).toBeGreaterThan(4);
  });

  test('poison produces slow acidic green-cyan (#36D96A) throb with g > r and g > b', () => {
    const snap = withActive({ poison: { stacks: 2 } });
    const samples = [0, 0.5, 1.0, 1.5].map((time) =>
      computePlayerGlowState({ ailments: snap, hpRatio: 1, time }),
    );

    for (const s of samples) {
      expect(s.dominantAilment).toBe('poison');
      const { r, g, b } = rgbOf(s.lightHex);
      expect(g).toBeGreaterThan(r);
      expect(g).toBeGreaterThan(b);
      expect(s.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
    }

    const uniqueEmissives = new Set(samples.map((s) => s.emissiveStrength.toFixed(4)));
    expect(uniqueEmissives.size).toBeGreaterThan(2);
  });

  test('shock produces high-frequency ultraviolet-cyan (#7A3CFF / #18E0D0) arc with b >= g > r', () => {
    const snap = withActive({ shock: { stacks: 1 } });
    const samples = Array.from({ length: 16 }, (_, i) =>
      computePlayerGlowState({ ailments: snap, hpRatio: 1, time: i / 60 }),
    );

    for (const s of samples) {
      expect(s.dominantAilment).toBe('shock');
      const { r, g, b } = rgbOf(s.lightHex);
      expect(b).toBeGreaterThanOrEqual(g);
      expect(g).toBeGreaterThan(r);
      expect(s.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
    }

    const uniqueHexes = new Set(samples.map((s) => s.lightHex));
    expect(uniqueHexes.size).toBeGreaterThan(3);
  });

  // Scenario: Several ailments blend
  test('priority-blends multiple active ailments and clamps emissiveStrength <= 1.6 under max stacks', () => {
    const burnOnly = withActive({ burn: { stacks: 3 } });
    const poisonOnly = withActive({ poison: { stacks: 1 } });
    const burnDominant = withActive({ burn: { stacks: 3 }, poison: { stacks: 1 } });
    const allMaxed = withActive({
      burn: { stacks: 3 },
      poison: { stacks: 3 },
      shock: { stacks: 3 },
    });

    const bState = computePlayerGlowState({ ailments: burnOnly, hpRatio: 1, time: 0.25 });
    const pState = computePlayerGlowState({ ailments: poisonOnly, hpRatio: 1, time: 0.25 });
    const mixed = computePlayerGlowState({ ailments: burnDominant, hpRatio: 1, time: 0.25 });

    expect(mixed.dominantAilment).toBe('burn');
    expect(rgbOf(mixed.lightHex).g).toBeGreaterThan(rgbOf(bState.lightHex).g);
    expect(rgbOf(mixed.lightHex).r).toBeGreaterThan(rgbOf(pState.lightHex).r);

    const extreme = computePlayerGlowState({
      ailments: allMaxed,
      hpRatio: 0.05,
      time: 0.123,
      playerState: 'dodge',
      staticDebt: 500,
    });
    expect(extreme.emissiveStrength).toBeLessThanOrEqual(MAX_EMISSIVE_STRENGTH);
    expect(extreme.emissiveStrength).toBeGreaterThan(0);
    expect(extreme.lightIntensity).toBeLessThanOrEqual(2.4);
  });

  test('simultaneous burn + shock preserves saturated distinct hues, clamps emissive <= 0.92, and locks cleanly on reducedMotion', () => {
    const burnAndShock = withActive({ burn: { stacks: 3 }, shock: { stacks: 3 } });
    const samples = Array.from({ length: 48 }, (_, i) =>
      computePlayerGlowState({
        ailments: burnAndShock,
        hpRatio: 1,
        time: i / 24,
        reducedMotion: false,
      }),
    );

    let sawBurnWarm = false;
    let sawShockCool = false;
    for (const s of samples) {
      expect(s.dominantAilment).toBe('burn');
      expect(s.emissiveStrength).toBeGreaterThan(0);
      expect(s.emissiveStrength).toBeLessThanOrEqual(0.92);

      const { r, g, b } = rgbOf(s.emissiveHex);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const chroma = max - min;
      const saturation = max > 0 ? chroma / max : 0;

      // Never muddies into neutral grey/tan even mid-transition.
      expect(chroma).toBeGreaterThanOrEqual(140);
      expect(saturation).toBeGreaterThanOrEqual(0.58);

      if (r > b + 60 && r > g) sawBurnWarm = true;
      if (b > r + 60) sawShockCool = true;
    }

    expect(sawBurnWarm).toBe(true);
    expect(sawShockCool).toBe(true);

    // reducedMotion locks stably to the highest-priority active ailment hue (burn) across time.
    const reducedSamples = [0, 0.17, 0.53, 1.29].map((time) =>
      computePlayerGlowState({
        ailments: burnAndShock,
        hpRatio: 1,
        time,
        reducedMotion: true,
      }),
    );
    const first = reducedSamples[0];
    expect(first?.dominantAilment).toBe('burn');
    expect(first?.emissiveStrength).toBeLessThanOrEqual(0.92);
    if (first) {
      const { r, g, b } = rgbOf(first.emissiveHex);
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThan(b);
      for (const s of reducedSamples) {
        expect(s).toEqual(first);
      }
    }
  });

  test('scales lightDistance by 0.75x on low and minimal quality tiers', () => {
    const snap = emptyAilments();
    const high = computePlayerGlowState({ ailments: snap, hpRatio: 1, time: 0, qualityTier: 'high' });
    const low = computePlayerGlowState({ ailments: snap, hpRatio: 1, time: 0, qualityTier: 'low' });
    const minimal = computePlayerGlowState({ ailments: snap, hpRatio: 1, time: 0, qualityTier: 'minimal' });

    expect(low.lightDistance).toBeCloseTo(high.lightDistance * 0.75, 5);
    expect(minimal.lightDistance).toBeCloseTo(high.lightDistance * 0.75, 5);
  });

  test('is pure, deterministic, and never mutates frozen input snapshots', () => {
    const snap = withActive({ burn: { stacks: 2 }, shock: { stacks: 1 } });
    Object.freeze(snap.burn);
    Object.freeze(snap.poison);
    Object.freeze(snap.shock);
    Object.freeze(snap);

    const input = Object.freeze({
      ailments: snap,
      hpRatio: 0.22,
      time: 1.37,
      playerState: 'move',
      staticDebt: 45,
      qualityTier: 'high' as const,
    });

    const a = computePlayerGlowState(input);
    const b = computePlayerGlowState(input);
    expect(a).toEqual(b);
  });
});

describe('createPlayerGlowRig — persistent PointLight & read-only sync', () => {
  test('owns one persistent k04_player_light with castShadow === false and syncs in place', () => {
    const parent = new THREE.Group();
    const mesh = new THREE.Object3D();
    const rig = createPlayerGlowRig(parent);

    const initialLight = rig.light;
    expect(initialLight).toBeInstanceOf(THREE.PointLight);
    expect(initialLight.name).toBe(PLAYER_LIGHT_NAME);
    expect(initialLight.castShadow).toBe(false);
    expect(parent.children).toContain(initialLight);

    const state1 = computePlayerGlowState({
      ailments: withActive({ burn: { stacks: 2 } }),
      hpRatio: 0.8,
      time: 0.1,
    });
    rig.sync({ x: 3.5, z: -4.25 }, state1, mesh);

    expect(rig.light).toBe(initialLight);
    expect(rig.light.castShadow).toBe(false);
    expect(rig.light.position.x).toBeCloseTo(3.5);
    expect(rig.light.position.y).toBeCloseTo(PLAYER_LIGHT_HEIGHT);
    expect(rig.light.position.z).toBeCloseTo(-4.25);
    expect(rig.light.intensity).toBeCloseTo(state1.lightIntensity);
    expect(rig.light.distance).toBeCloseTo(state1.lightDistance);
    expect(rig.light.color.getHex()).toBe(state1.lightHex);
    expect(mesh.userData.ailmentHex).toBe(state1.emissiveHex);
    expect(mesh.userData.ailmentStrength).toBeCloseTo(state1.emissiveStrength);

    const state2 = computePlayerGlowState({
      ailments: withActive({ shock: { stacks: 1 } }),
      hpRatio: 0.8,
      time: 0.25,
    });
    rig.sync({ x: 4, y: 0.5, z: -3 }, state2, mesh);

    expect(rig.light).toBe(initialLight);
    expect(parent.children.filter((c) => c.name === PLAYER_LIGHT_NAME)).toHaveLength(1);
    expect(rig.light.castShadow).toBe(false);
    expect(rig.light.position.y).toBeCloseTo(0.5 + PLAYER_LIGHT_HEIGHT);
    expect(rig.light.color.getHex()).toBe(state2.lightHex);

    rig.dispose();
    expect(parent.children).not.toContain(initialLight);
  });
});

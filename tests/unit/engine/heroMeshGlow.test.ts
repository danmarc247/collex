import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import {
  attachHeroMesh,
  createHeroMaterial,
  HERO_MAX_AILMENT_EMISSIVE,
  type HeroMaterialUserData,
  type HeroVisual,
  syncHeroAilmentGlow,
} from '../../../src/game/view/actors/heroMesh';
import { computePlayerGlowState, PLAYER_GLOW_COLORS } from '../../../src/game/view/actors/playerGlow';
import { AILMENT_DEFS, type AilmentId, type AilmentsSnapshot } from '../../../src/sim/systems/ailments';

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

function collectReachableNodes(root: unknown): Set<unknown> {
  const visited = new Set<unknown>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const curr = stack.pop();
    if (!curr || typeof curr !== 'object' || visited.has(curr)) continue;
    visited.add(curr);
    for (const value of Object.values(curr)) {
      if (value && typeof value === 'object') {
        if (Array.isArray(value)) {
          for (let i = 0; i < value.length; i++) stack.push(value[i]);
        } else {
          stack.push(value);
        }
      }
    }
  }
  return visited;
}

describe('heroMesh — three/webgpu & three/tsl import & PBR split compliance', () => {
  test('imports strictly from three/webgpu and three/tsl and preserves exports', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/game/view/actors/heroMesh.ts'), 'utf8');
    const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);

    expect(imports.length).toBeGreaterThan(0);
    expect(imports).toContain('three/webgpu');
    expect(imports).toContain('three/tsl');
    expect(imports.some((spec) => spec === 'three')).toBe(false);
    expect(source).not.toMatch(
      /WebGLRenderer|ShaderMaterial|RawShaderMaterial|onBeforeCompile|EffectComposer/,
    );

    // Verify existing public exports remain intact.
    expect(typeof attachHeroMesh).toBe('function');
    const _typeCheck: HeroVisual | null = null;
    expect(_typeCheck).toBeNull();
    expect(HERO_MAX_AILMENT_EMISSIVE).toBe(0.92);
    expect(HERO_MAX_AILMENT_EMISSIVE).toBeLessThan(0.94);
  });
});

describe('createHeroMaterial — TSL uniform wiring & K-04 PBR split', () => {
  test('wires ailmentColor and ailmentStrength TSL uniforms into material.userData and emissiveNode', () => {
    const material = createHeroMaterial();
    expect(material).toBeInstanceOf(THREE.MeshPhysicalNodeMaterial);
    expect(material.name).toBe('hero-k04');

    // K-04 3-material PBR split attributes remain wired.
    expect(material.colorNode).toBeDefined();
    expect(material.roughnessNode).toBeDefined();
    expect(material.metalnessNode).toBeDefined();
    expect(material.clearcoatNode).toBeDefined();
    expect(material.clearcoatRoughnessNode).toBeDefined();
    expect(material.emissiveNode).toBeDefined();

    const ud = material.userData as Partial<HeroMaterialUserData>;
    expect(ud.ailmentColor).toBeDefined();
    expect(ud.ailmentStrength).toBeDefined();
    expect(ud.ailmentColor?.isUniformNode).toBe(true);
    expect(ud.ailmentStrength?.isUniformNode).toBe(true);
    expect(ud.ailmentColor?.value).toBeInstanceOf(THREE.Color);
    expect(ud.ailmentColor?.value.getHex()).toBe(PLAYER_GLOW_COLORS.baselineCyan);
    expect(ud.ailmentStrength?.value).toBe(0);

    // Confirm both reactive uniform nodes are wired directly into emissiveNode.
    const nodes = collectReachableNodes(material.emissiveNode);
    expect(nodes.has(ud.ailmentColor)).toBe(true);
    expect(nodes.has(ud.ailmentStrength)).toBe(true);

    material.dispose();
  });

  test('creates independent uniform instances per material call', () => {
    const matA = createHeroMaterial();
    const matB = createHeroMaterial();
    const udA = matA.userData as HeroMaterialUserData;
    const udB = matB.userData as HeroMaterialUserData;

    expect(udA.ailmentColor).not.toBe(udB.ailmentColor);
    expect(udA.ailmentColor.value).not.toBe(udB.ailmentColor.value);
    expect(udA.ailmentStrength).not.toBe(udB.ailmentStrength);

    matA.dispose();
    matB.dispose();
  });
});

describe('syncHeroAilmentGlow — zero-alloc in-place updates & emissive clamping', () => {
  test('updates ailment uniforms in-place for burn, poison, and shock without reallocating Color/uniforms', () => {
    const material = createHeroMaterial();
    const ud = material.userData as HeroMaterialUserData;
    const initialColorNode = ud.ailmentColor;
    const initialColorValue = ud.ailmentColor.value;
    const initialStrengthNode = ud.ailmentStrength;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), material);
    const group = new THREE.Group();
    group.add(mesh);

    const setHexSpy = vi.spyOn(initialColorValue, 'setHex');

    const burnState = computePlayerGlowState({
      ailments: withActive({ burn: { stacks: 1 } }),
      hpRatio: 1,
      time: 0.1,
      reducedMotion: true,
    });
    syncHeroAilmentGlow(group, burnState);

    expect(ud.ailmentColor).toBe(initialColorNode);
    expect(ud.ailmentColor.value).toBe(initialColorValue);
    expect(ud.ailmentStrength).toBe(initialStrengthNode);
    expect(setHexSpy).toHaveBeenCalledWith(burnState.emissiveHex);
    expect(ud.ailmentColor.value.getHex()).toBe(burnState.emissiveHex);
    expect(ud.ailmentColor.value.r).toBeGreaterThan(ud.ailmentColor.value.g);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.b);
    expect(ud.ailmentStrength.value).toBeGreaterThan(0);
    expect(ud.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);

    const poisonState = computePlayerGlowState({
      ailments: withActive({ poison: { stacks: 2 } }),
      hpRatio: 1,
      time: 0.5,
      reducedMotion: true,
    });
    syncHeroAilmentGlow(mesh, poisonState);

    expect(ud.ailmentColor).toBe(initialColorNode);
    expect(ud.ailmentColor.value).toBe(initialColorValue);
    expect(ud.ailmentStrength).toBe(initialStrengthNode);
    expect(ud.ailmentColor.value.getHex()).toBe(poisonState.emissiveHex);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.r);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.b);
    expect(ud.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);

    const shockState = computePlayerGlowState({
      ailments: withActive({ shock: { stacks: 1 } }),
      hpRatio: 1,
      time: 0.25,
      reducedMotion: true,
    });
    syncHeroAilmentGlow(group, shockState);

    expect(ud.ailmentColor).toBe(initialColorNode);
    expect(ud.ailmentColor.value).toBe(initialColorValue);
    expect(ud.ailmentStrength).toBe(initialStrengthNode);
    expect(ud.ailmentColor.value.getHex()).toBe(shockState.emissiveHex);
    expect(ud.ailmentColor.value.b).toBeGreaterThanOrEqual(ud.ailmentColor.value.g);
    expect(ud.ailmentColor.value.g).toBeGreaterThan(ud.ailmentColor.value.r);
    expect(ud.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);

    // Repeated frame updates remain strictly in-place.
    for (let f = 0; f < 120; f++) {
      const frameState = computePlayerGlowState({
        ailments: withActive({ burn: { stacks: 3 } }),
        hpRatio: 0.2,
        time: f / 60,
      });
      syncHeroAilmentGlow(group, frameState);
      expect(ud.ailmentStrength.value).toBeLessThanOrEqual(HERO_MAX_AILMENT_EMISSIVE);
    }
    expect(ud.ailmentColor).toBe(initialColorNode);
    expect(ud.ailmentColor.value).toBe(initialColorValue);
    expect(ud.ailmentStrength).toBe(initialStrengthNode);

    mesh.geometry.dispose();
    material.dispose();
  });

  test('clamps emissive intensity to <= 0.92 (below 0.94 bloom threshold) and handles invalid/null inputs', () => {
    const material = createHeroMaterial();
    const ud = material.userData as HeroMaterialUserData;
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), [
      new THREE.MeshBasicNodeMaterial(),
      material,
    ]);

    const extremeState = computePlayerGlowState({
      ailments: withActive({
        burn: { stacks: 3 },
        poison: { stacks: 3 },
        shock: { stacks: 3 },
      }),
      hpRatio: 0.05,
      time: 0.123,
      playerState: 'dodge',
      staticDebt: 500,
    });
    expect(extremeState.emissiveStrength).toBeGreaterThan(HERO_MAX_AILMENT_EMISSIVE);

    syncHeroAilmentGlow(mesh, extremeState);
    expect(ud.ailmentStrength.value).toBe(HERO_MAX_AILMENT_EMISSIVE);
    expect(ud.ailmentStrength.value).toBeLessThan(0.94);

    syncHeroAilmentGlow(mesh, { emissiveHex: 0xff6a1f, emissiveStrength: 4.5 });
    expect(ud.ailmentStrength.value).toBe(0.92);

    syncHeroAilmentGlow(mesh, { emissiveHex: 0xff6a1f, emissiveStrength: -0.4 });
    expect(ud.ailmentStrength.value).toBe(0);

    syncHeroAilmentGlow(mesh, { emissiveHex: 0xff6a1f, emissiveStrength: Number.NaN });
    expect(ud.ailmentStrength.value).toBe(0);

    syncHeroAilmentGlow(mesh, { emissiveHex: 0xff6a1f, emissiveStrength: Number.POSITIVE_INFINITY });
    expect(ud.ailmentStrength.value).toBe(0);

    // Null/undefined glowState resets cleanly to baseline cyan & zero strength.
    syncHeroAilmentGlow(mesh, { emissiveHex: 0x36d96a, emissiveStrength: 0.7 });
    expect(ud.ailmentStrength.value).toBeCloseTo(0.7, 6);
    syncHeroAilmentGlow(mesh, null);
    expect(ud.ailmentStrength.value).toBe(0);
    expect(ud.ailmentColor.value.getHex()).toBe(PLAYER_GLOW_COLORS.baselineCyan);

    // Null target is a safe no-op.
    expect(() => syncHeroAilmentGlow(null, extremeState)).not.toThrow();
    expect(() => syncHeroAilmentGlow(undefined, undefined)).not.toThrow();

    mesh.geometry.dispose();
    (mesh.material as THREE.Material[])[0]?.dispose();
    material.dispose();
  });
});

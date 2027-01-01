import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test } from 'vitest';
import { gameBus } from '../../../src/engine/bus';
import { QUALITY } from '../../../src/engine/quality';
import {
  createDropMaterial,
  createEnemyArsenalMaterial,
} from '../../../src/game/view/actors/arsenal/material';
import {
  type ActorLookup,
  type DeathChoreographyCallbacks,
  Fx,
  rareDeathVariantForKind,
} from '../../../src/game/view/fx';
import {
  BOSS_DEATH_ARCHETYPES,
  type DeathChoreographyPhase,
  getBossDeathDurationS,
  getRareDeathDurationS,
  RARE_DEATH_VARIANTS,
} from '../../../src/game/view/fx/deathChoreography';
import { CameraBasis } from '../../../src/game/view/fx/shared';
import type { EnemyKind } from '../../../src/sim/level/schema';
import type { SimEvent } from '../../../src/sim/world/events';
import type { Sim } from '../../../src/sim/world/sim';

const STEP_S = 1 / 60;

function makeSimStub(): Sim {
  const world = createWorld();
  return {
    world,
    events: [],
    nav: { w: 0, h: 0, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
  } as unknown as Sim;
}

function makeLookup(kindMap: Record<number, EnemyKind> = {}): ActorLookup {
  return {
    position: () => false,
    kind: (entity) => kindMap[entity] ?? null,
    canStrike: () => false,
    player: { x: 0, z: 0, ok: true },
  };
}

function makeCamBasis(): CameraBasis {
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
  camera.position.set(0, 14, 10);
  camera.lookAt(0, 0, 0);
  const cam = new CameraBasis();
  cam.update(camera);
  return cam;
}

function createTestFx(opts: { reducedMotion?: boolean; callbacks?: DeathChoreographyCallbacks } = {}) {
  const propMat = createEnemyArsenalMaterial();
  const tinted: THREE.Material[] = [];
  const fx = new Fx(
    QUALITY.low,
    propMat,
    (t) => {
      const m = createDropMaterial(t);
      tinted.push(m);
      return m;
    },
    undefined,
    {
      reducedMotion: opts.reducedMotion ?? false,
      callbacks: opts.callbacks,
    },
  );
  const cleanup = () => {
    fx.dispose();
    propMat.dispose();
    for (const m of tinted) m.dispose();
  };
  return { fx, cleanup };
}

describe('live death choreography wiring — WebGPU hygiene & integration', () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  test('fx/index.ts and actors/index.ts use WebGPU-only Three imports without legacy WebGL or raw GLSL', () => {
    const fxSrc = readFileSync(resolve(process.cwd(), 'src/game/view/fx/index.ts'), 'utf8');
    const actorsSrc =
      readFileSync(resolve(process.cwd(), 'src/game/view/actors/index.ts'), 'utf8') +
      '\n' +
      readFileSync(resolve(process.cwd(), 'src/game/view/actors/actorResources.ts'), 'utf8');
    const deathPool = readFileSync(resolve(process.cwd(), 'src/game/view/fx/deathPool.ts'), 'utf8');
    for (const src of [fxSrc, deathPool, actorsSrc]) {
      expect(src).not.toMatch(
        /WebGLRenderer|ShaderMaterial|RawShaderMaterial|EffectComposer|onBeforeCompile/,
      );
      expect(src).not.toMatch(/from\s+['"]three['"]/);
    }
    expect(deathPool).toContain("from './deathChoreography'");
    expect(actorsSrc).toContain("from '../fx/deathChoreography'");
    expect(actorsSrc).toContain('BOSS_DEATH_ARCHETYPE_BY_MODEL');
  });

  test('boss death SimEvent drives 4-beat choreography (2.1–2.4s), callbacks, 3D FX meshes, and cleans up on completion', () => {
    const sim = makeSimStub();
    const cam = makeCamBasis();
    const look = makeLookup({ 101: 'understudy' });

    const foleyCues: string[] = [];
    const shakes: number[] = [];
    const bursts: Array<{ x: number; y: number; z: number; color: number; count: number }> = [];
    const lootEjects: Array<{ x: number; z: number; rarity: string }> = [];
    const completions: Array<{ entity: number; rarity: string }> = [];
    const busBursts: number[] = [];
    const offBus = gameBus.on('combat:burst', (b) => busBursts.push(b.color));

    const { fx, cleanup } = createTestFx({
      callbacks: {
        onFoley: (cue) => foleyCues.push(cue),
        onShake: (intensity) => shakes.push(intensity),
        onBurst: (x, y, z, color, count) => bursts.push({ x, y, z, color, count }),
        onLootEject: (x, z, rarity) => lootEjects.push({ x, z, rarity }),
        onComplete: (entity, rarity) => completions.push({ entity, rarity }),
      },
    });
    cleanups.push(() => {
      offBus();
      cleanup();
      sim.world.destroy();
    });

    for (const archetype of BOSS_DEATH_ARCHETYPES) {
      foleyCues.length = 0;
      shakes.length = 0;
      bursts.length = 0;
      lootEjects.length = 0;
      completions.length = 0;
      busBursts.length = 0;

      fx.setBossArchetype(archetype);
      const deathEv: SimEvent = { type: 'death', entity: 101, kind: 'understudy', x: 4, z: -2, elite: true };
      fx.onEvents([deathEv], 0, look);

      expect(fx.activeDeathCount).toBe(1);
      expect(fx.getDeathFrame(101)?.phase).toBe('lock');

      const dur = getBossDeathDurationS(archetype);
      expect(dur).toBeGreaterThanOrEqual(2.1);
      expect(dur).toBeLessThanOrEqual(2.4);

      const seenPhases: DeathChoreographyPhase[] = [];
      let sawVisibleCore = false;
      const deathGroup = fx.group.getObjectByName('fx_death_choreography') as THREE.Group;
      expect(deathGroup).toBeDefined();

      const steps = Math.ceil((dur + 0.05) / STEP_S);
      for (let i = 1; i <= steps; i++) {
        fx.update(sim, 1, i * STEP_S, STEP_S, cam);
        const frame = fx.getDeathFrame(101);
        if (frame && seenPhases[seenPhases.length - 1] !== frame.phase) {
          seenPhases.push(frame.phase);
        }
        if (deathGroup.children.some((c) => c.visible)) {
          sawVisibleCore = true;
        }
      }

      expect(fx.activeDeathCount).toBe(0);
      expect(fx.getDeathFrame(101)).toBeNull();
      expect(seenPhases).toEqual(['lock', 'overload', 'collapse', 'dissolve']);
      expect(sawVisibleCore).toBe(true);
      expect(deathGroup.children.every((c) => !c.visible)).toBe(true);

      expect(foleyCues).toHaveLength(4);
      expect(shakes.length).toBeGreaterThanOrEqual(3);
      expect(bursts.length).toBeGreaterThanOrEqual(2);
      expect(busBursts.length).toBeGreaterThanOrEqual(2);
      expect(lootEjects).toEqual([{ x: 4, z: -2, rarity: 'boss' }]);
      expect(completions).toEqual([{ entity: 101, rarity: 'boss' }]);
    }
  });

  test('rare enemy death SimEvents complete in 0.52–0.70s across enemy kinds, while normal kills do not start choreography', () => {
    const sim = makeSimStub();
    const cam = makeCamBasis();
    const look = makeLookup();

    const completions: Array<{ entity: number; rarity: string }> = [];
    const { fx, cleanup } = createTestFx({
      callbacks: {
        onComplete: (entity, rarity) => completions.push({ entity, rarity }),
      },
    });
    cleanups.push(() => {
      cleanup();
      sim.world.destroy();
    });

    // Non-elite non-boss death should NOT start a boss/rare death choreography.
    fx.onEvents([{ type: 'death', entity: 50, kind: 'standin', x: 0, z: 0, elite: false }], 0, look);
    expect(fx.activeDeathCount).toBe(0);

    const kinds: EnemyKind[] = ['runner', 'heretic', 'drone', 'enforcer', 'standin'];
    const seenVariants = new Set<string>();
    for (let idx = 0; idx < kinds.length; idx++) {
      const kind = kinds[idx] as EnemyKind;
      const entity = 200 + idx;
      const variant = rareDeathVariantForKind(kind, entity);
      expect(RARE_DEATH_VARIANTS).toContain(variant);
      seenVariants.add(variant);

      const dur = getRareDeathDurationS(variant);
      expect(dur).toBeGreaterThanOrEqual(0.52);
      expect(dur).toBeLessThanOrEqual(0.7);

      completions.length = 0;
      fx.onEvents([{ type: 'death', entity, kind, x: idx, z: -idx, elite: true }], 0, look);
      expect(fx.activeDeathCount).toBe(1);

      const steps = Math.ceil((dur + 0.05) / STEP_S);
      for (let s = 1; s <= steps; s++) {
        fx.update(sim, 1, s * STEP_S, STEP_S, cam);
      }

      expect(fx.activeDeathCount).toBe(0);
      expect(completions).toEqual([{ entity, rarity: 'rare' }]);
    }
    expect(seenVariants.size).toBe(RARE_DEATH_VARIANTS.length);
  });

  test('deduplicates kill hit + death events for the same boss entity', () => {
    const sim = makeSimStub();
    const cam = makeCamBasis();
    const look = makeLookup({ 77: 'understudy' });

    const { fx, cleanup } = createTestFx();
    cleanups.push(() => {
      cleanup();
      sim.world.destroy();
    });

    fx.onEvents(
      [
        { type: 'hit', target: 77, x: 2, z: 3, amount: 120, crit: true, player: false, killed: true },
        { type: 'death', entity: 77, kind: 'understudy', x: 2, z: 3, elite: true },
      ],
      0,
      look,
    );

    expect(fx.activeDeathCount).toBe(1);
    fx.update(sim, 1, STEP_S, STEP_S, cam);
    expect(fx.activeDeathCount).toBe(1);
  });

  test('reducedMotion: true suppresses screen shakes and jitter while preserving dissolve, loot, and completion', () => {
    const sim = makeSimStub();
    const cam = makeCamBasis();
    const look = makeLookup({ 88: 'enforcer' });

    const shakes: number[] = [];
    const lootEjects: number[] = [];
    const completions: number[] = [];
    const { fx, cleanup } = createTestFx({
      reducedMotion: true,
      callbacks: {
        onShake: (intensity) => shakes.push(intensity),
        onLootEject: () => lootEjects.push(1),
        onComplete: (entity) => completions.push(entity),
      },
    });
    cleanups.push(() => {
      cleanup();
      sim.world.destroy();
    });

    fx.onEvents([{ type: 'death', entity: 88, kind: 'enforcer', x: 1, z: 1, elite: true }], 0, look);
    expect(fx.activeDeathCount).toBe(1);

    let sawDissolve = false;
    for (let i = 1; i <= 50; i++) {
      fx.update(sim, 1, i * STEP_S, STEP_S, cam);
      const frame = fx.getDeathFrame(88);
      if (frame) {
        expect(frame.jitterX).toBe(0);
        expect(frame.jitterZ).toBe(0);
        if (frame.phase === 'dissolve' && frame.ditherReveal < 1) {
          sawDissolve = true;
        }
      }
    }

    expect(shakes).toHaveLength(0);
    expect(sawDissolve).toBe(true);
    expect(lootEjects).toHaveLength(1);
    expect(completions).toEqual([88]);
    expect(fx.activeDeathCount).toBe(0);
  });

  test('pool saturation, clear(), and dispose() clean up active sequences without leaking or throwing', () => {
    const sim = makeSimStub();
    const cam = makeCamBasis();

    const { fx, cleanup } = createTestFx();
    cleanups.push(() => {
      cleanup();
      sim.world.destroy();
    });

    for (let i = 1; i <= 12; i++) {
      fx.startDeathChoreography({
        entity: i,
        x: i,
        z: 0,
        rarity: 'rare',
        kind: 'runner',
      });
    }
    expect(fx.activeDeathCount).toBe(8);
    fx.update(sim, 1, STEP_S, STEP_S, cam);

    const deathGroup = fx.group.getObjectByName('fx_death_choreography') as THREE.Group;
    expect(deathGroup.children.some((c) => c.visible)).toBe(true);

    fx.clear();
    expect(fx.activeDeathCount).toBe(0);
    expect(deathGroup.children.every((c) => !c.visible)).toBe(true);

    fx.startDeathChoreography({ entity: 999, x: 0, z: 0, rarity: 'boss', bossArchetype: 'pale_sovereign' });
    expect(fx.activeDeathCount).toBe(1);

    fx.dispose();
    fx.dispose(); // idempotent
    expect(fx.activeDeathCount).toBe(0);
    expect(fx.startDeathChoreography({ entity: 1000, x: 0, z: 0, rarity: 'rare' })).toBe(false);
  });
});

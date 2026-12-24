import { createWorld } from 'koota';
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  createAmberDewOverlayMaterial,
  createFerrofluidWaveMaterial,
  createSodiumMoltenMaterial,
  MAX_FOUNDRY_EMISSIVE,
} from '../../src/engine/materials/foundryZoneShaders';
import { QUALITY } from '../../src/engine/quality';
import { createBars } from '../../src/game/hud/bars';
import type { Sector2HazardHudState } from '../../src/game/hud/state';
import { createStatusChips } from '../../src/game/hud/statusChips';
import { createLevelView } from '../../src/game/view/level';
import { createFoundryHazardView } from '../../src/game/view/level/foundryHazardView';
import { resolveTileset, type TilesetId } from '../../src/game/view/level/tilesets';
import type { FrameInfo, ViewContext } from '../../src/game/view/types';
import { type Level, Surface, Tile } from '../../src/sim/level/schema';
import type { Sim } from '../../src/sim/sim';
import {
  createAct2FoundryHazardState,
  type SlagVentState,
  transitionAct2Zone,
} from '../../src/sim/systems/act2FoundryHazards';
import { createAilmentState } from '../../src/sim/systems/ailments';
import { createPassiveSkillsState } from '../../src/sim/systems/survivalPassives';
import { Run } from '../../src/sim/traits';

function foundrySampleLevel(
  zoneId: 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew',
  seed: number,
): Level {
  const w = 12;
  const h = 12;
  const tiles: number[] = [];
  const surface: number[] = [];
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const border = col === 0 || row === 0 || col === w - 1 || row === h - 1;
      const innerWall = col === 6 && row >= 3 && row <= 6;
      if (border) {
        tiles.push(Tile.VOID);
        surface.push(0);
      } else if (innerWall) {
        tiles.push(Tile.WALL);
        surface.push(0);
      } else {
        tiles.push(Tile.FLOOR);
        surface.push(col < 5 ? Surface.GRATE : Surface.CONCRETE);
      }
    }
  }
  return {
    v: 1,
    theme: 'foundry',
    tilesetId: zoneId,
    zoneId,
    seed,
    depth: 0,
    w,
    h,
    tiles,
    surface,
    rooms: [],
    links: [],
    props: [{ kind: 'crate', x: 3, z: 3, rot: 0, solid: true, breakable: true }],
    lights: [
      {
        kind: 'sodium',
        x: 5,
        y: 3.2,
        z: 5,
        color: 0xffb347,
        intensity: 1.8,
        radius: 9,
        flicker: 'steady',
        rot: 0,
      },
    ],
    spawns: [],
    stations: [{ kind: 'exit', x: 9, z: 9, rot: 0 }],
    start: { x: 4, z: 4 },
    exit: { x: 9, z: 9 },
  };
}

function fakeFoundrySim(zoneId: 'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew', seed: number): Sim {
  const world = createWorld();
  world.add(Run({ scene: 'foundry', depth: 0 }));
  const level = foundrySampleLevel(zoneId, seed);
  const act2Hazards = createAct2FoundryHazardState({
    zoneId,
    seed,
    pools: [
      {
        id: 'p1',
        kind:
          zoneId === 'sodium_lightbox'
            ? 'molten_sodium'
            : zoneId === 'ferrofluid_forge'
              ? 'ferrofluid'
              : 'amber_dew',
        x: 5,
        z: 5,
        baseRadius: 2.5,
        viscosityCoeff: 0.3,
        slipCoeff: 0.3,
        thermalPerStep: 0.4,
        damagePerStep: 0,
      },
    ],
    landmarks: [
      {
        id: 'lm1',
        kind: zoneId === 'amber_dew' ? 'amber_condenser' : 'heat_sink_pylon',
        x: 7,
        z: 7,
        shieldRadius: 3.5,
        thermalShieldPct: 75,
        coolingBonusPerStep: 0.4,
        resonanceDampening: 0.5,
      },
    ],
  });
  return {
    level,
    world,
    nav: { w: level.w, h: level.h, walk: new Uint8Array(0), dist: new Uint16Array(0), target: -1 },
    events: [],
    act2Hazards,
  } as unknown as Sim;
}

const frame = (tick: number): FrameInfo => ({
  tick,
  alpha: 1,
  time: tick / 60,
  dt: 1 / 60,
  focus: { x: 5, z: 5 },
  azimuth: 0.6,
});

const raf = () => new Promise<number>((r) => requestAnimationFrame(r));

let canvas: HTMLCanvasElement;
let renderer: THREE.WebGPURenderer;
let ctx: ViewContext;
const errors: string[] = [];
const onError = (e: ErrorEvent) => errors.push(String(e.message));

beforeAll(async () => {
  window.addEventListener('error', onError);
  canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 120);
  camera.position.set(14, 16, 16);
  camera.lookAt(5, 0.8, 5);
  ctx = {
    renderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.mid,
    testMode: true,
    reducedMotion: false,
  };
});

afterAll(() => {
  window.removeEventListener('error', onError);
  renderer.dispose();
  canvas.remove();
});

describe('Sector 2 Foundry Zone TSL Shaders, Hazard View & HUD Gauges (?forceWebGL=1)', () => {
  test('TSL sodium, ferrofluid wave & amber dew shaders compile and render under WebGL 2', async () => {
    expect(MAX_FOUNDRY_EMISSIVE).toBe(3.2);
    const sodium = createSodiumMoltenMaterial({ transparent: true });
    const ferro = createFerrofluidWaveMaterial({ transparent: true });
    const amber = createAmberDewOverlayMaterial({ transparent: true });

    const geo = new THREE.PlaneGeometry(2, 2);
    const m1 = new THREE.Mesh(geo, sodium.material);
    const m2 = new THREE.Mesh(geo, ferro.material);
    const m3 = new THREE.Mesh(geo, amber.material);
    m1.position.set(2, 0.1, 2);
    m2.position.set(5, 0.1, 2);
    m3.position.set(8, 0.1, 2);
    ctx.scene.add(m1, m2, m3);

    sodium.update(1.2, 1.4);
    ferro.update(1.2, 0.85);
    amber.update(1.2, 0.7);

    await raf();
    renderer.render(ctx.scene, ctx.camera);
    expect(renderer.info.render.triangles).toBeGreaterThan(0);

    ctx.scene.remove(m1, m2, m3);
    geo.dispose();
    sodium.dispose();
    ferro.dispose();
    amber.dispose();
    expect(errors).toEqual([]);
  });

  const zones: readonly ('sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew')[] = [
    'sodium_lightbox',
    'ferrofluid_forge',
    'amber_dew',
  ];

  for (const zoneId of zones) {
    test(`${zoneId} resolves exact tileset, mounts foundryHazardView, renders in budget, and disposes`, async () => {
      const sim = fakeFoundrySim(zoneId, 7);
      expect(resolveTileset(sim.level).id).toBe(zoneId as TilesetId);

      const view = createLevelView(ctx, sim);
      await view.ready;
      expect(view.tileset.id).toBe(zoneId);

      const hazardView = createFoundryHazardView(ctx.scene);
      hazardView.update(sim, [], frame(10));

      await raf();
      renderer.render(ctx.scene, ctx.camera);
      expect(renderer.info.render.triangles).toBeGreaterThan(0);
      expect(renderer.info.render.drawCalls).toBeLessThanOrEqual(200);

      // Transition hazard zone and verify cleanup
      const haz = (sim as unknown as { act2Hazards: ReturnType<typeof createAct2FoundryHazardState> })
        .act2Hazards;
      transitionAct2Zone(haz, 'hub_foundry', 7, { pools: [], vents: [], landmarks: [] });
      hazardView.update(sim, [], frame(11));

      hazardView.dispose();
      view.dispose();
      await raf();
      renderer.render(ctx.scene, ctx.camera);
      expect(errors).toEqual([]);
    }, 60_000);
  }

  test.each([
    ['amber_dew', true],
    ['bloom_gallery', false],
    ['white_void', false],
    ['splintered_web', false],
  ] as const)(
    'the hazards of Sector II belong to %s: %s',
    async (tilesetId, drawn) => {
      const sim = fakeFoundrySim('amber_dew', 7);
      sim.level.tilesetId = tilesetId;
      const view = createLevelView(ctx, sim);
      await view.ready;
      expect(ctx.scene.getObjectByName('foundry_hazards_view') !== undefined).toBe(drawn);
      view.dispose();
    },
    60_000,
  );

  test('HUD bars & statusChips display live Sector 2 thermal meter, heat-shield gauge, and surge drag chips', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const bars = createBars();
    const chips = createStatusChips();
    host.append(bars.el, chips.el);

    const sector2Hud: Sector2HazardHudState = {
      zoneId: 'ferrofluid_forge',
      thermalMeter: 88,
      overheated: true,
      heatShieldTier: 2,
      heatShieldCharge: 32,
      heatShieldMaxCharge: 40,
      heatShieldRemainingTicks: 900,
      ferrofluidSurgePhase: 'high_surge',
      ferrofluidSurgeLevel: 0.9,
      resonanceIntensity: 0.25,
      speedMultiplier: 0.68,
      inLandmarkShield: true,
      landmarkShieldPct: 75,
      coolantVials: 0,
      cleatPairs: 0,
      cleatSteps: 0,
    };

    bars.update({
      hp: 80,
      hpMax: 100,
      energy: 60,
      energyMax: 100,
      compliance: 10,
      friction: 20,
      decay: 0,
      character: { level: 9 } as never,
      sector2: sector2Hud,
    });

    const thermalBar = host.querySelector<HTMLElement>('[data-testid=hud-sector2-thermal]');
    const shieldBar = host.querySelector<HTMLElement>('[data-testid=hud-sector2-heat-shield]');
    expect(thermalBar?.hidden).toBe(false);
    expect(thermalBar?.getAttribute('data-overheated')).toBe('true');
    expect(shieldBar?.hidden).toBe(false);

    chips.update(createAilmentState(), createPassiveSkillsState(), sector2Hud);
    expect(chips.el.textContent).toMatch(/SURGE|DRAG|SHIELD|HIGH/i);

    bars.dispose?.();
    chips.dispose();
    host.remove();
  });

  test('createFoundryHazardView renders an active slag vent even when preceded by 12 idle vents', async () => {
    const sim = fakeFoundrySim('sodium_lightbox', 7);
    const makeVent = (id: string, phase: SlagVentState['phase'], x: number, z: number): SlagVentState => ({
      spec: {
        id,
        x,
        z,
        radius: 2.6,
        shape: 'radial',
        directionRad: 0,
        coneHalfAngleRad: Math.PI / 4,
        idleSteps: 120,
        telegraphSteps: 60,
        activeSteps: 24,
        cooldownSteps: 36,
        phaseOffsetSteps: 0,
        pulseDamagePerStep: 1.4,
        thermalHeatSpikePerStep: 2.2,
        knockbackStrength: 2.6,
      },
      cycleStep: 0,
      cycleTotalSteps: 240,
      phase,
      phaseStep: 0,
      phaseTotalSteps: phase === 'idle' ? 120 : 60,
      telegraphProgress: phase === 'telegraph' ? 0.65 : 0,
      eruptingProgress: phase === 'erupting' ? 0.5 : 0,
      stepsUntilEruption: phase === 'telegraph' ? 20 : 120,
      eruptionCount: 0,
      justTelegraphed: false,
      justErupted: false,
    });

    const hazards = (sim as unknown as { act2Hazards: ReturnType<typeof createAct2FoundryHazardState> })
      .act2Hazards;
    const vents: SlagVentState[] = [];
    for (let i = 0; i < 12; i++) {
      vents.push(makeVent(`idle_vent_${i}`, 'idle', 2 + i, 2));
    }
    vents.push(makeVent('active_vent_12', 'telegraph', 7.5, 8.25));
    hazards.vents.splice(0, hazards.vents.length, ...vents);

    const hazardView = createFoundryHazardView(ctx.scene);
    hazardView.update(sim, [], frame(10));

    const slot0 = hazardView.group.getObjectByName('foundry_vent_0');
    const slot1 = hazardView.group.getObjectByName('foundry_vent_1');
    expect(slot0?.visible).toBe(true);
    expect(slot0?.position.x).toBeCloseTo(7.5, 4);
    expect(slot0?.position.z).toBeCloseTo(8.25, 4);
    expect(slot1?.visible).toBe(false);

    await raf();
    renderer.render(ctx.scene, ctx.camera);
    hazardView.dispose();
    expect(errors).toEqual([]);
  });
});

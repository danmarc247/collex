/** What a wall covers stays readable: boss lines, the canister warning and the attack ring (outline display). */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { CAMERA, createCameraRig } from '../../src/game/camera';
import { createActorsView } from '../../src/game/view/actors';
import type { Fx } from '../../src/game/view/fx';
import { createLevelView } from '../../src/game/view/level';
import { wallHeight } from '../../src/game/view/level/walls/wallGeometry';
import type { ViewContext } from '../../src/game/view/types';
import { isBehindWall } from '../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { Tile } from '../../src/sim/level';
import { step } from '../../src/sim/step';
import { UNOWNED_MARK } from '../../src/sim/systems/deathBlasts';
import { getWorldFloorHazardsState } from '../../src/sim/systems/floorHazardState';
import { igniteSlagCanister } from '../../src/sim/systems/slagFuse';
import { addSlagCanister } from '../../src/sim/systems/traps/create';
import { noActions } from '../../src/sim/world/actions';
import type { SimEvent } from '../../src/sim/world/events';
import type { Sim } from '../../src/sim/world/sim';
import { Enemy, Player, Position, PrevPosition } from '../../src/sim/world/traits';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
const W = shots ? 1280 : 480;
const H = shots ? 720 : 270;

const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
const eyeOver = (p: { x: number; z: number }) => ({
  x: p.x + Math.sin(CAMERA.azimuth) * flat,
  y: Math.sin(CAMERA.pitch) * CAMERA.distance,
  z: p.z + Math.cos(CAMERA.azimuth) * flat,
});

/** A floor place that a wall covers together with most of its surroundings. */
function coveredPlace(sim: Sim): { x: number; z: number } {
  const { level } = sim;
  const top = wallHeight(level, 0, 0);
  let best = { x: 0, z: 0 };
  let most = 0;
  for (let i = 0; i < level.tiles.length; i++) {
    if (level.tiles[i] !== Tile.FLOOR) continue;
    const p = hexToWorld(i % level.w, Math.floor(i / level.w));
    const eye = eyeOver(p);
    if (!isBehindWall(level, top, eye, p.x, 0, p.z)) continue;
    let n = 0;
    for (let a = 0; a < 16; a++) {
      const x = p.x + 2.4 * Math.cos((a * Math.PI) / 8);
      const z = p.z + 2.4 * Math.sin((a * Math.PI) / 8);
      if (isBehindWall(level, top, eye, x, 0, z)) n++;
    }
    if (n > most) {
      most = n;
      best = p;
    }
  }
  expect(most).toBeGreaterThanOrEqual(6);
  return best;
}

const luminance = (d: Uint8ClampedArray, i: number) => {
  const c = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c(d[i] ?? 0) + 0.7152 * c(d[i + 1] ?? 0) + 0.0722 * c(d[i + 2] ?? 0);
};

/** Contrast ratio of the changed pixels: the value that a tenth of them reach. */
function contrast(bare: Uint8ClampedArray, marked: Uint8ClampedArray): { pixels: number; ratio: number } {
  const ratios: number[] = [];
  for (let i = 0; i < bare.length; i += 4) {
    const a = luminance(bare, i);
    const b = luminance(marked, i);
    const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (r > 1.08) ratios.push(r);
  }
  ratios.sort((x, y) => y - x);
  return { pixels: ratios.length, ratio: ratios[Math.floor(ratios.length / 10)] ?? 1 };
}

async function stage(
  zone: string,
  play: (s: {
    sim: Sim;
    at: { x: number; z: number };
    actors: ReturnType<typeof createActorsView>;
    picture(events?: SimEvent[]): Promise<Uint8ClampedArray>;
    /** The same frame with and without the objects of this name. */
    difference(name: string): Promise<{ pixels: number; ratio: number }>;
  }) => Promise<void>,
  preview?: (fx: Fx, at: { x: number; z: number }) => void,
): Promise<void> {
  await page.viewport(W, H);
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(W, H);
  applyLook(renderer);
  document.body.style.margin = '0';
  document.body.append(renderer.domElement);
  const sim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  expect(debugTravel(sim, zone)).toBe(true);
  // One step sets up the floor hazards of the place.
  step(sim, noActions());
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  const at = coveredPlace(sim);
  const hero = sim.world.queryFirst(Player);
  // The player stands aside, so only the marks count.
  hero?.set(Position, { x: at.x + 60, z: at.z + 60 });
  hero?.set(PrevPosition, { x: at.x + 60, z: at.z + 60 });
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const quality = { ...QUALITY.mid, rainStreaks: 0 };
  const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion: true };
  const effectPreview = preview && { tint() {}, dodgeStep: () => null, draw: (fx: Fx) => preview(fx, at) };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  const actors = createActorsView({ ...ctx, effectPreview } as ViewContext, sim);
  let tick = 1;
  // Walls close to the player are lowered. These marks lie 10 m before the player, behind a full wall.
  const aside = { x: at.x - Math.sin(CAMERA.azimuth) * 10, z: at.z - Math.cos(CAMERA.azimuth) * 10 };
  const picture = async (events: SimEvent[] = []) => {
    const frame = { focus: aside, alpha: 1, time: tick / 60, tick, dt: 1 / 60, azimuth: rig.azimuth };
    rig.update(at, null, frame.dt, frame.time);
    level.update(sim, events, frame);
    actors.update(sim, events, frame);
    await new Promise(requestAnimationFrame);
    pipeline.render();
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(renderer.domElement, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const difference = async (name: string) => {
    const marked = await picture();
    const off: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.name === name) off.push(o);
    });
    expect(off.length, name).toBeGreaterThan(0);
    const masks = off.map((o) => o.layers.mask);
    for (const o of off) o.layers.disableAll();
    const bare = await picture();
    off.forEach((o, i) => {
      o.layers.mask = masks[i] as number;
    });
    return contrast(bare, marked);
  };
  try {
    await Promise.all([level.ready, actors.ready, actors.prepare(sim)]);
    rig.snap(at.x, at.z);
    await play({
      sim,
      at,
      actors,
      picture: (events) => picture(events).finally(() => tick++),
      difference,
    });
  } finally {
    actors.dispose();
    level.dispose();
    rig.dispose();
    renderer.domElement.remove();
    renderer.dispose();
    destroySim(sim);
  }
}

const shoot = async (name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/walls-${name}.png` });
};

const ring = (at: { x: number; z: number }): SimEvent =>
  ({
    type: 'telegraph',
    entity: UNOWNED_MARK,
    kind: 'enforcer',
    x: at.x,
    z: at.z,
    angle: 0,
    arc: Math.PI * 2,
    range: 2.4,
    steps: 6000,
  }) as unknown as SimEvent;

test.each(['corroded_noir', 'white_void'])(
  'an attack ring behind a wall of %s stands out',
  async (zone) => {
    await stage(zone, async ({ at, actors, picture, difference }) => {
      await picture([ring(at)]);
      expect(actors.debug().telegraphs).toBe(1);
      const seen = await difference('markers_behind_wall');
      await picture();
      await shoot(`ring-${zone}`);
      console.info('ring', zone, JSON.stringify(seen));
      expect(seen.pixels).toBeGreaterThan(60);
      expect(seen.ratio).toBeGreaterThan(3);
    });
  },
  90000,
);

test.each(['corroded_noir', 'white_void'])(
  'the lance of a boss behind a wall of %s stands out',
  async (zone) => {
    await stage(
      zone,
      async ({ picture, difference }) => {
        await picture();
        const seen = await difference('boss_line_behind_wall');
        await picture();
        await shoot(`boss-line-${zone}`);
        console.info('boss line', zone, JSON.stringify(seen));
        expect(seen.pixels).toBeGreaterThan(60);
        expect(seen.ratio).toBeGreaterThan(3);
      },
      (fx, at) =>
        fx.triggerBossTelegraph('piercing_lance', {
          originX: at.x,
          originZ: at.z - 4,
          angle: 0,
          rangeMeters: 8,
        }),
    );
  },
  90000,
);

test.each(['ferrofluid_forge', 'white_void'])(
  'the warning of a canister behind a wall of %s stands out',
  async (zone) => {
    await stage(zone, async ({ sim, at, picture, difference }) => {
      const state = getWorldFloorHazardsState(sim);
      if (!state) throw new Error(`no hazards in ${zone}`);
      state.slagCanisters.length = 0;
      igniteSlagCanister(state, addSlagCanister(state, { id: 'covered', x: at.x, z: at.z }), 60);
      await picture();
      const seen = await difference('slag_warning_behind');
      await picture();
      await shoot(`canister-${zone}`);
      console.info('canister', zone, JSON.stringify(seen));
      expect(seen.pixels).toBeGreaterThan(60);
      expect(seen.ratio).toBeGreaterThan(3);
    });
  },
  90000,
);

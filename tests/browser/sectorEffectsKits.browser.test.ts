/**
 * The named enemies of Sectors III and IV in their own kits, cloaked: plates switch off one after
 * another, a trace and every lamp stay, and the whole figure is back when the cloak ends.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import { type ActorsView, createActorsView } from '../../src/game/view/actors';
import { revealDistance } from '../../src/game/view/actors/cloak';
import type { JointedBatch } from '../../src/game/view/actors/jointedBatch';
import { SECTOR_KITS } from '../../src/game/view/actors/kits/table';
import type { ViewContext } from '../../src/game/view/types';
import type { EnemyKind } from '../../src/sim/level';
import { readSector3Behaviours } from '../../src/sim/systems/sector3Behaviours';
import { readSector4Behaviours } from '../../src/sim/systems/sector4Behaviours';
import { Position, PrevPosition } from '../../src/sim/world/traits';
import { foe, foeInSight, galleryArena, lateArena, playerPos, run } from '../unit/fx/sectors/arena';

let ctx: ViewContext;
let camera: THREE.PerspectiveCamera;

beforeAll(async () => {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
  ctx = {
    renderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.low,
    testMode: true,
    reducedMotion: false,
  };
});
afterAll(() => ctx.renderer.dispose());

/** Instances of the kit drawn in the last frame: its plates and its lamps. */
function drawn(view: ActorsView, id: string): { plates: number; lamps: number } {
  const n = { plates: 0, lamps: 0 };
  const body = view.group.getObjectByName(`figures_kit:${id}`)?.userData.batch as JointedBatch;
  for (const key of body.keys) n[key.endsWith(':optic') ? 'lamps' : 'plates'] += body.drawn(key);
  return n;
}

const CASES = [
  ...Object.entries(SECTOR_KITS[3]).map(([kind, id]) => ['bloom_gallery', kind, id] as const),
  ...Object.entries(SECTOR_KITS[4]).map(([kind, id]) => ['white_void', kind, id] as const),
];

test.each(CASES)('%s: a cloaked %s leaves a trace of its %s', async (zone, kind, id) => {
  const sim = zone === 'bloom_gallery' ? galleryArena(zone) : lateArena(zone);
  if (zone === 'white_void' && sim.player) {
    sim.player.set(Position, { x: 4, z: 4 });
    sim.player.set(PrevPosition, { x: 4, z: 4 });
  }
  // Closer than this a cloak never hides, and the ranged ones reach far.
  const away = revealDistance(kind as EnemyKind) + 1;
  const e =
    zone === 'white_void' ? foeInSight(sim, kind as EnemyKind, away) : foe(sim, kind as EnemyKind, away);
  run(sim, 1);
  const view = createActorsView(ctx, sim);
  try {
    await view.ready;
    await view.prepare(sim);
    const p = playerPos(sim);
    camera.position.set(p.x + away / 2, 26, p.z + 14);
    camera.lookAt(p.x + away / 2, 0, p.z);
    camera.updateMatrixWorld(true);
    let tick = 0;
    const draw = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        tick++;
        view.update(sim, [], { tick, alpha: 1, time: tick / 60, dt: 1 / 60, focus: p, azimuth: 0 });
      }
      return drawn(view, id);
    };
    const st = (readSector3Behaviours(sim) ?? readSector4Behaviours(sim))?.enemies.get(e);
    if (!st) throw new Error('no state');
    st.cloaked = false;
    const whole = draw(40);
    expect(whole.plates).toBeGreaterThan(2);
    st.cloaked = true;
    const trace = draw(40);
    expect(trace.plates).toBeLessThanOrEqual(whole.plates / 2);
    expect(trace.plates + trace.lamps).toBeGreaterThan(0);
    expect(trace.lamps).toBe(whole.lamps);
    st.cloaked = false;
    expect(draw(12)).toEqual(whole);
  } finally {
    view.dispose();
    sim.world.destroy();
  }
});

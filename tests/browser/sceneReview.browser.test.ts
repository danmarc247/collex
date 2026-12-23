import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { createProvingReadout } from '../../src/game/hud/provingReadout';
import { createProvingFeed } from '../../src/game/hudSync/proving';
import { createActorsView } from '../../src/game/view/actors';
import { createLevelView } from '../../src/game/view/level';
import type { SimInternal } from '../../src/sim/create';
import { hexToWorld } from '../../src/sim/hex';
import { sectorSeed } from '../../src/sim/level/generate';
import { labyrinthActive, labyrinthRooms } from '../../src/sim/level/labyrinth';
import { authorizeSector3Outpost3, deploySector3Zone } from '../../src/sim/systems/flow';
import { Player, Position, PrevPosition, Tactic } from '../../src/sim/traits';
import { spawnTacticsPack } from '../unit/fixtures/tacticsPack';
import { actions, equipWeapon, invulnerable, makeSim, must, placePlayer, run } from '../unit/sim/helpers';

const shots = import.meta.env.VITE_REVIEW_SHOTS;
test.skipIf(!shots)(
  'review an active cave room in the WebGL fallback',
  async () => {
    const sim = makeSim({ scene: 'tenement', seed: 3, skipPrologue: true });
    const actualSeed = sectorSeed('tenement', sim.level.seed, 0);
    expect(labyrinthActive('tenement', actualSeed, 0)).toBe(true);
    const rooms = sim.level.rooms.filter((r) => r.kind !== 'corridor');
    const ids = labyrinthRooms(
      rooms.map((r) => ({ ...r, template: r.anchor })),
      rooms.filter((r) => r.kind !== 'combat').map((r) => r.id),
      actualSeed,
    );
    const room = rooms.filter((r) => ids.includes(r.id)).sort((a, b) => b.w * b.h - a.w * a.h)[0];

    if (!room) throw Error('Missing cave');
    const focus = hexToWorld(Math.floor(room.x + room.w / 2), Math.floor(room.y + room.h / 2));
    const actor = sim.world.queryFirst(Player);
    if (!actor) throw Error('Missing player');
    actor.set(Position, focus);
    actor.set(PrevPosition, focus);
    await capture(sim, focus, 'cave');
  },
  90000,
);

test.skipIf(!shots)(
  'review the proving bay with live hit telemetry',
  async () => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    equipWeapon(sim, 'halberd');
    const target = must(sim.provingBay?.targets[0]);
    const focus = { x: target.x - 1.4, z: target.z };
    placePlayer(sim, focus.x, focus.z);
    run(sim, actions({ attack: true, aimX: target.x, aimZ: target.z }), 30);
    expect(target.hp).toBeLessThan(target.maxHp);
    const feed = createProvingFeed().read(sim, focus, true);
    expect(feed?.totalHits).toBeGreaterThan(0);
    const card = createProvingReadout({ visible: true });
    document.body.append(card.el);
    try {
      card.update(feed);
      expect(card.isVisible()).toBe(true);
      await capture(sim, focus, 'proving-bay');
    } finally {
      card.dispose();
      card.el.remove();
    }
  },
  90000,
);

test.skipIf(!shots).each(['bloom_gallery', 'triptych_monolith', 'polarized_prism'] as const)(
  'review the deployed %s floor',
  async (zone) => {
    const sim = makeSim({ scene: 'hub', seed: 7 });
    authorizeSector3Outpost3(sim);
    expect(deploySector3Zone(sim, zone, { ignoreZoneLocks: true }).ok).toBe(true);
    run(sim, actions(), 10);
    const focus = must(must(sim.player).get(Position));
    await capture(sim, focus, zone);
  },
  90000,
);

test.skipIf(!shots)(
  'review two active packs from the tactics replay',
  async () => {
    const sim = makeSim({ scene: 'reference', seed: 7 });
    const focus = { x: 12, z: 12 };
    placePlayer(sim, focus.x, focus.z);
    invulnerable(sim);
    const pack = spawnTacticsPack(sim, focus.x, focus.z);
    run(sim, actions(), 60);
    const intents = pack.map((enemy) => must(enemy.get(Tactic)).intent);
    expect(new Set(intents).size).toBeGreaterThan(1);
    await capture(sim, focus, 'tactics');
  },
  90000,
);

async function capture(sim: SimInternal, focus: { x: number; z: number }, name: string) {
  await page.viewport(1280, 720);
  const renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.setSize(1280, 720);
  applyLook(renderer);
  const margin = document.body.style.margin;
  document.body.style.margin = '0';
  document.body.append(renderer.domElement);
  const scene = new THREE.Scene();
  const rig = createCameraRig(16 / 9, { testMode: true });
  const quality = QUALITY.mid;
  const ctx = { scene, renderer, quality, camera: rig.camera, testMode: true, reducedMotion: false };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  const actors = createActorsView(ctx, sim);
  try {
    await Promise.all([level.ready, actors.ready, actors.prepare(sim)]);
    rig.snap(focus.x, focus.z);
    for (let tick = 1; tick <= 4; tick++) {
      const frame = { focus, alpha: 1, time: tick / 60, tick, dt: 1 / 60, azimuth: rig.azimuth };
      rig.update(focus, null, frame.dt, frame.time);
      level.update(sim, sim.events, frame);
      actors.update(sim, sim.events, frame);
      await new Promise(requestAnimationFrame);
      pipeline.render();
    }
    expect(renderer.info.render.drawCalls).toBeGreaterThan(0);
    await page.screenshot({ path: `${shots}/${name}.png` });
  } finally {
    actors.dispose();
    level.dispose();

    rig.dispose();
    renderer.domElement.remove();
    document.body.style.margin = margin;
    renderer.dispose();
  }
}

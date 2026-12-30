/** Regressions that only surface when the real game connects the simulation, views and HUD. */

import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { loadViews } from '../../src/game/boot/registry';
import { CAMERA } from '../../src/game/camera';
import { createGame } from '../../src/game/game';
import type { Narrator } from '../../src/game/game/modules';
import type { Game } from '../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { wallHeight } from '../../src/game/view/level/walls/wallGeometry';
import { isBehindWall } from '../../src/game/view/wallVisibility/sight';
import { hexToWorld } from '../../src/sim/core';
import { ensureBuiltInSectorsRegistered } from '../../src/sim/sectors/registerBuiltInSectors';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { getWorldFloorHazardsState } from '../../src/sim/systems/floorHazardState';
import { strikeHazardsInArc } from '../../src/sim/systems/hazardStrikes';
import type { SimInternal } from '../../src/sim/systems/internal';
import { readSector3Behaviours } from '../../src/sim/systems/sector3Behaviours';
import { endZoneRun } from '../../src/sim/systems/zoneRuns';
import { Enemy, Health, Position, PrevPosition, Run } from '../../src/sim/world/traits';
import { deployZone } from '../unit/fixtures/campaignRun';

async function running(
  zone: string,
  check: (
    game: Game,
    sim: SimInternal,
    scene: THREE.Scene,
    hud: HTMLElement,
    canvas: HTMLCanvasElement,
  ) => Promise<void>,
  narrator: Narrator | null = null,
) {
  ensureBuiltInSectorsRegistered();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:320px;height:180px';
  const hudRoot = document.createElement('div');
  document.body.append(canvas, hudRoot);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  let game: Game | undefined;
  try {
    await renderer.init();
    const faults: unknown[] = [];
    const views = await loadViews({ warn: (name, reason) => faults.push([name, reason]) });
    expect(faults).toEqual([]);
    expect(views).toHaveLength(2);
    let world!: SimInternal;
    let scene!: THREE.Scene;
    views.push((ctx, sim) => {
      world = sim as SimInternal;
      scene = ctx.scene;
      return { update() {}, dispose() {} };
    });
    game = await createGame({
      canvas,
      hudRoot,
      renderer,
      backend: 'webgl2',
      testMode: true,
      seed: 7,
      scene: zone === 'foundry' ? 'foundry' : 'hub',
      zone,
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      rawSave: undefined,
      modules: { audio: null, narrator, views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => faults.push(reason),
    });
    await game.frame();
    await check(game, world, scene, hudRoot, canvas);
    expect(faults).toEqual([]);
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hudRoot.remove();
  }
}

test('deployed Gallery runs elite affixes, boss immunity and reinforcements through the game loop', async () => {
  await running('bloom_gallery', async (game, sim) => {
    const hero = sim.player?.get(Position);
    if (!hero) throw Error('missing player');
    const elite = spawnEnemy(sim, 'enforcer', hero.x + 5, hero.z, {
      pack: 510,
      elite: true,
      level: 15,
      awake: true,
    });
    const boss = spawnEnemy(sim, 'understudy', hero.x + 8, hero.z, {
      pack: 511,
      elite: false,
      level: 15,
      awake: true,
    });
    await game.frame();
    const state = readSector3Behaviours(sim);
    expect(state?.zoneId).toBe('bloom_gallery');
    expect(state?.enemies.get(elite)?.affix).toBeTruthy();
    const before = sim.world.query(Enemy).length;
    const max = boss.get(Health)?.max ?? 0;
    expect(max).toBeGreaterThan(0);
    boss.set(Health, { hp: max * 0.74, max });
    await game.frame();
    expect(state?.enemies.get(boss)?.immuneSteps).toBeGreaterThan(0);
    expect(sim.world.query(Enemy).length).toBeGreaterThan(before);
  });
}, 45000);

test('the loaded Foundry mounts the live vent and tripwire instances', async () => {
  await running('foundry', async (game, sim, scene) => {
    const traps = getWorldFloorHazardsState(sim);
    if (!traps) throw Error('missing traps');
    const count = (name: string) => (scene.getObjectByName(name) as THREE.InstancedMesh).count;
    const hero = sim.player?.get(Position);
    const vent = traps.pressureVents[0];
    const wire = traps.arcPylons[0];
    const pipe = traps.coolantConduits[0];
    if (!hero || !vent || !wire || !pipe) throw Error('missing player or hazards');
    // Keep one real hazard of each kind on camera, the others beyond the far edge.
    for (const v of traps.pressureVents) Object.assign(v, { x: hero.x + 500, z: hero.z });
    for (const p of traps.arcPylons)
      Object.assign(p, { ax: hero.x + 500, az: hero.z, bx: hero.x + 504, bz: hero.z });
    Object.assign(vent, { x: hero.x + 3, z: hero.z, dirX: 1, dirZ: 0 });
    Object.assign(wire, { ax: hero.x - 2, az: hero.z + 3, bx: hero.x + 2, bz: hero.z + 3 });
    Object.assign(pipe, { x: hero.x - 3, z: hero.z });
    await game.frame();
    expect(count('vent_block')).toBe(1);
    expect(count('wire_post')).toBe(2);
    expect(count('wire_arc')).toBe(wire.armed ? 2 : 0);
    strikeHazardsInArc(sim, pipe.x, pipe.z, 0, Math.PI * 2, 0.1, 1e4);
    await game.frame();
    expect(count('coolant_pipe_broken')).toBe(1);
    expect(count('coolant_pool')).toBe(1);
    const drawn = new Set<string>();
    for (const name of ['vent_block', 'wire_post', 'vent_steam']) {
      const mesh = scene.getObjectByName(name);
      if (!mesh) throw Error(name);
      mesh.onAfterRender = () => drawn.add(name);
    }
    for (let i = 0; i < 200 && !vent.active; i++) game.step(1);
    await game.frame();
    expect(drawn).toEqual(new Set(['vent_block', 'wire_post', 'vent_steam']));
    expect(count('vent_steam')).toBeGreaterThan(0);
    expect(vent.active).toBe(true);
    expect(count('vent_steam')).toBe(1);
  });
}, 45000);

test('a 46-line transmission survives HUD updates and offers its choice only on page twelve', async () => {
  const lines = Array.from({ length: 46 }, (_, i) => ({
    speaker: 'k04',
    line: `Transmission ${String(i + 1).padStart(2, '0')}.`,
  }));
  const talk = { lines, mustAnswer: true, choices: [{ index: 0, text: 'Answer' }] };
  let choice: number | undefined;
  const narrator: Narrator = {
    update: () => [],
    greet: () => [],
    decay: () => 0,
    save: () => null,
    conversation: () => talk,
    choose: (index) => {
      choice = index;
    },
  };
  await running(
    'foundry',
    async (game, _sim, _scene, hud) => {
      for (let i = 0; i < lines.length; i += 4) {
        const rows = [...hud.querySelectorAll('.story-line')];
        const page = lines.slice(i, i + 4);
        expect(rows).toHaveLength(page.length);
        for (const [j, l] of page.entries()) expect(rows[j]?.textContent).toContain(l.line);
        const answer = hud.querySelector<HTMLButtonElement>('[data-testid=story-choice-0]');
        const next = hud.querySelector<HTMLButtonElement>('[data-testid=story-continue]');
        if (i + 4 < lines.length) {
          expect(answer).toBeNull();
          expect(next).not.toBeNull();
          next?.click();
          if (i === 12) await game.frame();
        } else {
          expect(next).toBeNull();
          window.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          );
          await game.frame();
          expect(hud.querySelector<HTMLElement>('[data-testid=story-dialog]')?.hidden).toBe(false);
          expect(answer?.isConnected).toBe(true);
          answer?.click();
          expect(choice).toBe(0);
        }
      }
    },
    narrator,
  );
}, 45000);

test('a wall beside the player is low and shows the fight, a full wall farther away shows an outline', async () => {
  await running('foundry', async (game, sim, scene, _hud, canvas) => {
    const flat = Math.cos(CAMERA.pitch) * CAMERA.distance;
    const top = wallHeight(sim.level, 0, 0);
    const cell = sim.nav.walk.findIndex((walk, i) => {
      if (!walk) return false;
      const { x, z } = hexToWorld(i % sim.nav.w, Math.floor(i / sim.nav.w));
      return isBehindWall(
        sim.level,
        top,
        {
          x: x + Math.sin(CAMERA.azimuth) * flat,
          y: Math.sin(CAMERA.pitch) * CAMERA.distance,
          z: z + Math.cos(CAMERA.azimuth) * flat,
        },
        x,
        1.5,
        z,
      );
    });
    expect(cell).toBeGreaterThanOrEqual(0);
    const at = hexToWorld(cell % sim.nav.w, Math.floor(cell / sim.nav.w));
    sim.player?.set(Position, at);
    sim.player?.set(PrevPosition, at);
    await game.setCamera('play');
    const gl = canvas.getContext('webgl2');
    if (!gl) throw Error('missing picture');
    // Same simulation tick, camera and level. Exclude only the silhouette from the second pass.
    const pixels = () => {
      const data = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    };
    const visiblePixels = async (mesh: THREE.Object3D) => {
      await game.setCamera('play');
      const shown = pixels();
      const mask = mesh.layers.mask;
      mesh.layers.disableAll();
      await game.setCamera('play');
      const hidden = pixels();
      mesh.layers.mask = mask;
      await game.setCamera('play');
      const restored = pixels();
      // Ignore pixels that drift as the scene settles. A changed channel must return
      // to its previous value when this single mesh comes back.
      let changed = 0;
      for (let i = 0; i < shown.length; i += 4) {
        for (let j = i; j < i + 3; j++) {
          const value = shown[j] as number;
          if (
            Math.abs(value - (hidden[j] as number)) > 12 &&
            Math.abs(value - (restored[j] as number)) <= 2
          ) {
            changed++;
            break;
          }
        }
      }
      return changed;
    };
    // The full wall would cover the player here. Now the player itself is in the picture, without an outline.
    const outline = scene.getObjectByName('behind-wall');
    if (outline) expect(outline.visible).toBe(false);
    const hero = outline?.parent;
    if (!hero) throw Error('missing player');
    expect(await visiblePixels(hero)).toBeGreaterThan(5);

    game.setActions({
      commands: [
        { type: 'clear_enemies' },
        { type: 'god_mode', on: true },
        { type: 'spawn_enemy', kind: 'standin', count: 1, radius: 2 },
      ],
    });
    game.step(1);
    // Away from the camera, where the picture still shows the ground.
    const far = [...sim.nav.walk.keys()].map((i) => hexToWorld(i % sim.nav.w, Math.floor(i / sim.nav.w)));
    const hidden = far.find(({ x, z }, i) => {
      const behind = -(x - at.x) * Math.sin(CAMERA.azimuth) - (z - at.z) * Math.cos(CAMERA.azimuth);
      const beside = (x - at.x) * Math.cos(CAMERA.azimuth) - (z - at.z) * Math.sin(CAMERA.azimuth);
      if (!sim.nav.walk[i] || behind < -1 || behind > 9 || Math.abs(beside) > 9) return false;
      if (Math.hypot(behind, beside) < 7) return false;
      const eye = {
        x: at.x + Math.sin(CAMERA.azimuth) * flat,
        y: Math.sin(CAMERA.pitch) * CAMERA.distance,
        z: at.z + Math.cos(CAMERA.azimuth) * flat,
      };
      return isBehindWall(sim.level, top, eye, x, 1.2, z);
    });
    if (!hidden) throw Error('no covered place');
    const enemy = sim.world.queryFirst(Enemy, Position);
    enemy?.set(Enemy, { awake: true });
    enemy?.set(Position, hidden);
    enemy?.set(PrevPosition, hidden);
    await game.setCamera('play');
    const covered = scene.getObjectByName('enemies_behind_wall');
    if (!covered) throw Error('missing outline');
    expect(await visiblePixels(covered)).toBeGreaterThan(5);
  });
}, 45000);

// Seed 7, second visit. Pairs span a corner near the third chamber
// with a blocked line of sight. bodyRoom.test.ts sweeps the surrounding routes without rendering.
test.each([
  ['synaptic_cortex', 17, 5694, 4940],
  ['splintered_web', 15, 360, 185],
] as const)(
  'an Enforcer reaches the player near the reported second-run gap in %s',
  async (zone, sectorsCleared, from, goal) => {
    await running('hub', async (game, sim) => {
      const run = sim.world.get(Run);
      if (!run || !sim.player) throw Error('missing run');
      sim.world.set(Run, { ...run, sectorsCleared });
      endZoneRun(sim, zone);
      deployZone(sim, zone);
      for (const enemy of [...sim.world.query(Enemy)]) enemy.destroy();
      const pos = (i: number) => hexToWorld(i % sim.nav.w, Math.floor(i / sim.nav.w));
      expect(sim.nav.walk[from]).toBe(1);
      expect(sim.nav.walk[goal]).toBe(1);
      const p = pos(goal),
        e = pos(from);
      const foe = spawnEnemy(sim, 'enforcer', e.x, e.z, { pack: 9999, elite: false, level: 1, awake: true });
      const player = sim.player;
      player.set(Position, p);
      player.set(PrevPosition, p);
      player.set(Health, { hp: 1e6, max: 1e6 });
      await game.hotSwapViews(
        await loadViews({
          warn: (_name, reason) => {
            throw reason;
          },
        }),
      );
      await game.setCamera('play');
      let distance = Math.hypot(e.x - p.x, e.z - p.z);
      expect(distance).toBeGreaterThan(6);
      for (let i = 0; i < 1500 && distance > 3; i++) {
        player.set(Position, p);
        game.step(1);
        const at = foe.get(Position);
        if (!at) throw Error('missing enforcer');
        distance = Math.hypot(at.x - p.x, at.z - p.z);
      }
      await game.frame();
      expect(distance).toBeLessThanOrEqual(3);
    });
  },
  // Takes 35 s alone on the owner's Mac: a whole zone is built and drawn in software.
  90000,
);

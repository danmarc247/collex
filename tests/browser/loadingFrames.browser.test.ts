/** What the player sees while a level loads: the shader warm-up draws everything that waits hidden. */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { loadViews } from '../../src/game/boot/registry';
import {
  createCharacterInSlot,
  getActiveSlot,
  loadRoster,
  ROSTER_STORAGE_KEY,
  saveRoster,
} from '../../src/game/contracts/rosterStorage';
import { createGame } from '../../src/game/game';
import type { Game } from '../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { ensureBuiltInSectorsRegistered } from '../../src/sim/sectors/registerBuiltInSectors';

const START_KEY = 'collex:start-after-reload';

interface Drawn {
  readonly name: string;
  /** Whether the canvas showed what was drawn, and nothing lay over it. */
  readonly seen: boolean;
}

/** Runs a game and collects each draw of the hero and of the rigs that only carry the animation. */
async function drawnWhileLoading(live: boolean): Promise<Drawn[]> {
  ensureBuiltInSectorsRegistered();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:180px';
  const hudRoot = document.createElement('div');
  document.body.append(canvas, hudRoot);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  const drawn: Drawn[] = [];
  const faults: unknown[] = [];
  const cover = () => document.querySelector('.zone-preload-overlay[data-state="visible"]');
  let game: Game | undefined;
  try {
    await renderer.init();
    const views = await loadViews({ warn: (name, reason) => faults.push([name, reason]) });
    const watched = new Set<THREE.Object3D>();
    views.push((ctx) => ({
      update() {
        ctx.scene.traverse((o) => {
          if (watched.has(o) || !(o as THREE.SkinnedMesh).isSkinnedMesh) return;
          if (o.name !== 'body' && o.name !== 'k04_body') return;
          watched.add(o);
          o.onBeforeRender = () =>
            void drawn.push({ name: o.name, seen: getComputedStyle(canvas).opacity !== '0' && !cover() });
        });
      },
      dispose() {},
    }));
    game = await createGame({
      canvas,
      hudRoot,
      renderer,
      backend: 'webgl2',
      testMode: !live,
      useSaves: false,
      seed: 7,
      scene: 'tenement',
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      rawSave: undefined,
      modules: { audio: null, narrator: null, views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => faults.push(reason),
    });
    if (!live) await game.frame();
    await expect
      .poll(() => drawn.some((d) => d.name === 'k04_body' && d.seen), { timeout: 60000 })
      .toBe(true);
    expect(faults).toEqual([]);
    return drawn;
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hudRoot.remove();
  }
}

/** The warm-up draws are the ones before the first picture that is shown. */
const warmUp = (drawn: readonly Drawn[]) =>
  drawn.slice(
    0,
    drawn.findIndex((d) => d.seen),
  );

test('without a loading screen (review jump, test mode) the warm-up stays unseen', async () => {
  const drawn = await drawnWhileLoading(false);
  expect(drawn.filter((d) => d.name === 'body')).toEqual([]);
  expect(warmUp(drawn).length).toBeGreaterThan(0);
}, 90000);

test('a normal start from the title draws the hero only, and shows nothing of the warm-up', async () => {
  const before = localStorage.getItem(ROSTER_STORAGE_KEY);
  try {
    localStorage.removeItem(ROSTER_STORAGE_KEY);
    saveRoster(createCharacterInSlot(loadRoster(), 0));
    const slot = getActiveSlot(loadRoster());
    sessionStorage.setItem(START_KEY, `${slot?.id}|${slot?.lastPlayedAt}`);
    const drawn = await drawnWhileLoading(true);
    expect(drawn.filter((d) => d.name === 'body')).toEqual([]);
    expect(warmUp(drawn).length).toBeGreaterThan(0);
  } finally {
    sessionStorage.removeItem(START_KEY);
    if (before === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
    else localStorage.setItem(ROSTER_STORAGE_KEY, before);
  }
}, 90000);

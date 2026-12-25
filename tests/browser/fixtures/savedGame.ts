/** The real game in Chromium on WebGL 2, started from a stored character, with the compiled story. */
import { InkList, Story } from 'inkjs';
import * as THREE from 'three/webgpu';
import { expect } from 'vitest';
import { applyLook } from '../../../src/engine/look';
import { loadViews } from '../../../src/game/boot/registry';
import { createGame } from '../../../src/game/game';
import type { Game } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { createStoryDirector } from '../../../src/game/story';
import { createNarrator } from '../../../src/game/story/narrator';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/sectors/registerBuiltInSectors';
import type { SimInternal } from '../../../src/sim/systems/internal';

export interface SavedGame {
  readonly game: Game;
  readonly sim: SimInternal;
  readonly scene: THREE.Scene;
  readonly hud: HTMLElement;
  readonly renderer: THREE.WebGPURenderer;
}

const storyJson: string = await fetch('/story/collex.json').then((r) => r.text());

/** The stored story of a character who has reached `ending` and heard every chapter. */
export function storyWithEnding(ending: string): string {
  const saved = JSON.parse(createStoryDirector(storyJson, 7).save()) as { ink: string };
  const story = new Story(storyJson);
  story.state.LoadJson(saved.ink);
  const all = new InkList('chapters', story);
  for (let n = 1; n <= 16; n++) all.AddItem(`ch${String(n).padStart(2, '0')}`);
  story.variablesState.$('seen', all as never);
  story.variablesState.$('ending', ending as never);
  return JSON.stringify({ ...saved, ink: story.state.ToJson() });
}

/** Boots the game from `rawSave`, runs `check` and expects that nothing failed on the way. */
export async function withSavedGame(
  rawSave: unknown,
  story: string | null,
  check: (live: SavedGame) => Promise<void>,
  productionLighting = false,
): Promise<void> {
  ensureBuiltInSectorsRegistered();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:320px;height:180px';
  const hud = document.createElement('div');
  document.body.append(canvas, hud);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  const faults: unknown[] = [];
  const onError = (e: ErrorEvent) => faults.push(e.message);
  window.addEventListener('error', onError);
  let game: Game | undefined;
  try {
    await renderer.init();
    if (productionLighting) applyLook(renderer);
    const views = await loadViews({ warn: (name, reason) => faults.push([name, reason]) });
    let sim!: SimInternal;
    let scene!: THREE.Scene;
    views.push((ctx, world) => {
      sim = world as SimInternal;
      scene = ctx.scene;
      return { update() {}, dispose() {} };
    });
    game = await createGame({
      canvas,
      hudRoot: hud,
      renderer,
      backend: 'webgl2',
      testMode: true,
      useSaves: true,
      seed: 7,
      scene: null,
      settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
      rawSave,
      modules: { audio: null, narrator: createNarrator(storyJson, 7, story), views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => faults.push(reason),
    });
    await game.frame();
    await check({ game, sim, scene, hud, renderer });
    expect(faults).toEqual([]);
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hud.remove();
    window.removeEventListener('error', onError);
  }
}

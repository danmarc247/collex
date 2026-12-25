/** Boots the real game (simulation, views, HUD) in Chromium on WebGL 2 and collects every error it reports. */
import * as THREE from 'three/webgpu';
import { loadViews } from '../../../src/game/boot/registry';
import { createGame } from '../../../src/game/game';
import type { Game } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/sectors/registerBuiltInSectors';
import type { SimInternal } from '../../../src/sim/systems/internal';
import type { SceneId } from '../../../src/sim/world/actions';

export interface LiveGame {
  readonly game: Game;
  readonly sim: SimInternal;
  readonly scene: THREE.Scene;
  readonly hud: HTMLElement;
  /** Console errors and warnings, page errors and faults of the game, in order. */
  readonly faults: string[];
}

/** Three's own `clone()` of a line material writes its old alias and warns about itself. */
const THREE_NOISE = '"lineColorNode" has been deprecated';

export async function withLiveGame(scene: SceneId, check: (live: LiveGame) => Promise<void>): Promise<void> {
  ensureBuiltInSectorsRegistered();
  const faults: string[] = [];
  const note = (kind: string) => (event: ErrorEvent | PromiseRejectionEvent) =>
    void faults.push(`${kind}: ${'reason' in event ? event.reason : event.message}`);
  const onError = note('error');
  const onRejection = note('rejection');
  const original = { error: console.error, warn: console.warn };
  for (const level of ['error', 'warn'] as const)
    console[level] = (...args: unknown[]) => {
      const text = args.map(String).join(' ');
      if (!text.includes(THREE_NOISE)) faults.push(`console.${level}: ${text}`);
      original[level](...args);
    };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:320px;height:180px';
  const hud = document.createElement('div');
  document.body.append(canvas, hud);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  let game: Game | undefined;
  try {
    await renderer.init();
    const views = await loadViews({ warn: (name, reason) => faults.push(`view ${name}: ${reason}`) });
    let sim!: SimInternal;
    let root!: THREE.Scene;
    views.push((ctx, world) => {
      sim = world as SimInternal;
      root = ctx.scene;
      return { update() {}, dispose() {} };
    });
    game = await createGame({
      canvas,
      hudRoot: hud,
      renderer,
      backend: 'webgl2',
      testMode: true,
      seed: 7,
      scene,
      settings: { ...DEFAULT_SETTINGS, reducedMotion: false },
      rawSave: undefined,
      modules: { audio: null, narrator: null, views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => faults.push(`fatal: ${reason}`),
    });
    await game.frame();
    await check({ game, sim, scene: root, hud, faults });
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hud.remove();
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    Object.assign(console, original);
  }
}

import { createPipeline, type Pipeline } from '../../engine/look';
import { createCameraRig } from '../camera';
import { createLootPresentation } from '../lootPresentation';
import type { ViewContext } from '../view/types';
import { gradePreview } from './levelGrade';
import { createPlaceDownloads } from './placeDownloads';
import { loadStartPanels, startQuality } from './startHelpers';
import { createStartState } from './startState';
import type { GameOptions, LiveSettings } from './types';
import { createViewport } from './viewport';

export async function startRuntime(opts: GameOptions, scene: ViewContext['scene']) {
  const [panels, terminalMod, hubMod, preloadMod, cursorMod, sculptureMod, musicMod, autoplayMod, envMod] =
    await Promise.all([
      loadStartPanels(opts),
      import('./worldTerminal'),
      import('./hubAccess'),
      import('../overlays/zonePreloadOverlay'),
      import('../view/cursor'),
      import('../view/titleSculpture'),
      import('./ownerMusic'),
      import('./autoplay'),
      import('../view/level/atmosphere/environment'),
    ]);
  opts.fatalSignal?.throwIfAborted();
  const { canvas, renderer, testMode, modules } = opts;
  const settings: LiveSettings = { current: opts.settings };
  const quality = startQuality(opts);
  const prepare = opts.review ? (await import('./reviewStart')).prepareReview : undefined;
  const { sim, session, save, useSaves } = createStartState(opts, prepare);
  const loot = createLootPresentation(sim, () => settings.current.lootFilter.rules);
  const rig = createCameraRig(1);
  const pipeline: Pipeline = createPipeline(renderer, scene, rig.camera, {
    ...quality,
    grade: gradePreview(testMode, globalThis.location?.search ?? '', opts.review),
  });
  const viewport = createViewport({ canvas, renderer, rig, quality, testMode });
  renderer.info.autoReset = false;
  const ctx: ViewContext = {
    loot,
    renderer,
    scene,
    camera: rig.camera,
    quality,
    testMode,
    reducedMotion: settings.current.reducedMotion,
    reduceFlashing: settings.current.reduceFlashing,
    combatText: settings.current.combatText,
  };
  const downloads = testMode
    ? null
    : createPlaceDownloads(modules.placeFiles, quality.tier, { base: import.meta.env.BASE_URL });

  return {
    settings,
    quality,
    loot,
    rig,
    pipeline,
    viewport,
    ctx,
    downloads,
    panels,
    terminalMod,
    hubMod,
    preloadMod,
    cursorMod,
    sculptureMod,
    musicMod,
    autoplayMod,
    envMod,
    sim,
    session,
    save,
    useSaves,
  };
}

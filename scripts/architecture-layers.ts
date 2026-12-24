/** The HUD files that may read view data: the 3D figure, the boss name, the map art and the debug menu. */
const HUD_VIEW_READERS = /^game\/hud\/(character\/rigViewport\/|debug\/|bossName\.ts$|worldMap\.ts$)/;

/**
 * Folders of src/sim, lowest first: a file imports its own folder and folders before it, never one after it.
 * `sim` stands for the files directly in src/sim, which put the parts together.
 */
export const SIM_LAYERS = [
  'core',
  'math',
  'tuning',
  'spatial',
  'items',
  'enemies',
  'level',
  'world',
  'economy',
  'lore',
  'ai',
  'content',
  'npc',
  'systems',
  'save',
  'sectors',
  'sim',
  'autoplayBot',
] as const;

const simLayer = (path: string): number => {
  const folder = /^sim\/([^/]+)\//.exec(path)?.[1] ?? 'sim';
  return (SIM_LAYERS as readonly string[]).indexOf(folder);
};

/**
 * Contract files: other folders may import them by name, next to a folder's `index.ts`. Every `types.ts` and
 * `schema.ts` is one. A path ending in `/` declares the whole folder. The other entries load at another moment
 * than their folder's index: before it, or on demand.
 */
export const CONTRACT_FILES: readonly string[] = [
  'game/contracts/',
  // Imported for its effect: it registers the sectors.
  'sim/sectors/registerBuiltInSectors.ts',
  // Loaded before Three.js, which the index needs.
  'engine/assets/filePrefetch.ts',
  'engine/assets/manifest.ts',
  'engine/assets/memoryBudget.ts',
  'engine/assets/residency.ts',
  'engine/materials/terminalScreen.ts',
  // Loaded on demand.
  'engine/assets/loader.ts',
  'engine/materials/tslTextures.ts',
  // The audio index loads the sound engine.
  'engine/audio/api.ts',
  'engine/audio/boot.ts',
  'engine/audio/musicHook.ts',
  'engine/audio/musicPlayer.ts',
  'engine/audio/ownerLoop.ts',
  'engine/audio/startup.ts',
  // The story index loads the ink runtime.
  'game/story/narrator.ts',
  'game/story/rehearsal.ts',
  'game/story/subtitles.ts',
  'game/story/tag.ts',
  // The HUD index builds the whole HUD. These are its state and the parts that the shell uses on their own.
  'game/hud/arrival.ts',
  'game/hud/bossHudState.ts',
  'game/hud/bossName.ts',
  'game/hud/conversation.ts',
  'game/hud/debug/autoplayBridge.ts',
  'game/hud/dom.ts',
  'game/hud/flashNotice.ts',
  'game/hud/floats.ts',
  'game/hud/hubInteractionRouter.ts',
  'game/hud/hubShortcuts.ts',
  'game/hud/introLoader.ts',
  'game/hud/minimap/data.ts',
  'game/hud/operatorNames.ts',
  'game/hud/orbitalTransitionOverlay.ts',
  'game/hud/reviewBanner.ts',
  'game/hud/saveNotice.ts',
  'game/hud/sectorClearanceHud.ts',
  'game/hud/skillBarModel.ts',
  'game/hud/skinRegistry.ts',
  'game/hud/slotRegistry.ts',
  'game/hud/stashPanel.ts',
  'game/hud/state.ts',
  'game/hud/strings.ts',
  'game/hud/strings/points.ts',
  'game/hud/zonePreloadOverlay.ts',
];

export const isContractFile = (target: string): boolean =>
  /\/(types|schema)\.ts$/.test(target) ||
  CONTRACT_FILES.some((file) => (file.endsWith('/') ? target.startsWith(file) : target === file));

export const folderOf = (path: string): string =>
  path
    .split('/')
    .slice(0, path.split('/').length > 2 ? 2 : 1)
    .join('/');

/** True when an import reaches past the index of another folder. `hasIndex` says whether a folder has one. */
export function deepImport(source: string, target: string, hasIndex: (folder: string) => boolean): boolean {
  const folder = folderOf(target);
  return (
    folder.includes('/') &&
    folder !== folderOf(source) &&
    target !== `${folder}/index.ts` &&
    hasIndex(folder) &&
    !isContractFile(target)
  );
}

/** Shared by the Markdown report and the source scan. Paths are relative to src/. */
export function layerViolation(source: string, target: string): string | undefined {
  if (
    source.startsWith('game/') &&
    source !== 'game/contracts/simTransport.ts' &&
    (target === 'sim/commands.ts' || target === 'sim/step.ts')
  )
    return 'only the session can run simulation commands';
  const owner = (path: string) =>
    /^(?:game\/sectors|sim\/sectors|sim\/systems\/flow)\/sector(\d+)(?:Adapter)?(?:\.ts|\/)/.exec(path)?.[1];
  const a = owner(source),
    b = owner(target);
  if (a && b && a !== b) return 'cross-sector private import';
  const from = source.split('/')[0];
  const to = target.split('/')[0];
  if (
    (from === 'sim' && (to === 'engine' || to === 'game')) ||
    (from === 'engine' && (to === 'sim' || to === 'game')) ||
    (from === 'shared' && (to === 'game' || to === 'engine' || to === 'sim'))
  )
    return `${from} imports ${to}`;
  if (from === 'sim' && to === 'sim') {
    if (simLayer(source) < 0 || simLayer(target) < 0)
      return 'new src/sim folder: give it a place in SIM_LAYERS';
    if (simLayer(source) < simLayer(target)) return 'src/sim folder imports a higher one (SIM_LAYERS)';
  }
  if (source.startsWith('game/hud/') && target.startsWith('game/story/')) return 'HUD imports story';
  if (source.startsWith('game/view/') && target.startsWith('game/hud/')) return 'view imports HUD';
  if (source.startsWith('game/view/') && target.startsWith('game/story/')) return 'view imports story';
  if (source.startsWith('game/story/') && /^game\/(hud|view)\//.test(target))
    return 'story imports a projection';
  if (source.startsWith('game/hud/') && target.startsWith('game/view/') && !HUD_VIEW_READERS.test(source))
    return 'HUD imports view';
}

export function presentationViolation(file: string, code: string): string | undefined {
  if (
    !file.startsWith('game/') ||
    file === 'game/contracts/simTransport.ts' ||
    file === 'game/game/reviewStart.ts'
  )
    return;
  if (/\bsim\s*\??\.\s*world\b|\bstoreOf\s*\(/.test(code))
    return 'use a presentation snapshot instead of ECS storage';
}

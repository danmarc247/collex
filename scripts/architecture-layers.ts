/** The HUD files that may read view data: the 3D figure, the boss name, the map art and the debug menu. */
const HUD_VIEW_READERS = /^game\/hud\/(character\/rigViewport\/|debug\/|bossName\.ts$|worldMap\.ts$)/;

/** Shared by the Markdown report and the source scan. Paths are relative to src/. */
export function layerViolation(source: string, target: string): string | undefined {
  if (
    source.startsWith('game/') &&
    source !== 'game/contracts/simTransport.ts' &&
    (target === 'sim/commands.ts' || target === 'sim/step.ts')
  )
    return 'only the session can run simulation commands';
  const owner = (path: string) =>
    /^(?:game\/sectors|sim\/content\/adapters|sim\/systems\/flow)\/sector(\d+)(?:Adapter)?(?:\.ts|\/)/.exec(
      path,
    )?.[1];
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

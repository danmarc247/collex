/** Shared by the Markdown report and the source scan. Paths are relative to src/. */
export function layerViolation(source: string, target: string): string | undefined {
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
}

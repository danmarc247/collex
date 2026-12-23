import { type createInput, standKeys } from '../../engine/input';
import type { GameOptions } from './types';

/** Resolve optional UI chunks before creating a world, renderer observers or global input listeners. */
export async function loadStartPanels({ testMode, recovery, hudRoot, fatalSignal }: GameOptions) {
  fatalSignal?.throwIfAborted();
  const [notice, hint] = await Promise.all([
    recovery ? import('../hud/saveNotice') : null,
    !testMode && /Firefox\//.test(navigator.userAgent) ? import('../standKeyHint') : null,
  ]);
  fatalSignal?.throwIfAborted();
  return {
    notice: () => (recovery && notice ? notice.createSaveNotice(recovery) : null),
    standHint: (input: ReturnType<typeof createInput>, playing: () => boolean) =>
      hint?.installStandKeyHint(hudRoot, { playing, standKeys: () => standKeys(input.getBindings()) }),
  };
}

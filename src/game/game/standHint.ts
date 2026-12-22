import { type createInput, standKeys } from '../../engine/input';

/** Firefox reserves Shift + secondary click, so only Firefox players get the stand key hint. */
export async function firefoxStandHint(
  testMode: boolean,
  hudRoot: HTMLElement,
  input: ReturnType<typeof createInput>,
  playing: () => boolean,
) {
  if (testMode || !/Firefox\//.test(navigator.userAgent)) return null;
  const { installStandKeyHint } = await import('../standKeyHint');
  return installStandKeyHint(hudRoot, { playing, standKeys: () => standKeys(input.getBindings()) });
}

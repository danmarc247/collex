import { BUILD_LABEL } from '../../build';
import { crashText } from '../crashText';
import type { GameHooks } from '../hooks';

/**
 * One crash path: sets the hook error, aborts the intro loader, and shows the HTML overlay.
 * Also catches every uncaught error of the page from here on.
 */
export function installCrashPath(
  hooks: GameHooks,
  stop: (reason: unknown) => void,
  signal: AbortSignal,
): (reason: unknown) => void {
  function fail(reason: unknown): void {
    stop(reason);
    const message = reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason);
    if (hooks.error === null) hooks.error = message;
    const overlay = document.getElementById('overlay');
    if (!overlay?.hidden) return;
    const text = crashText(reason);
    const title = document.createElement('p');
    title.textContent = text.title;
    const hint = document.createElement('p');
    hint.textContent = `${text.hint} (${BUILD_LABEL})`;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Reload';
    button.addEventListener('click', () => location.reload());
    overlay.replaceChildren(title, hint, button);
    overlay.hidden = false;
  }
  /**
   * Before the game is ready every uncaught error is fatal. Afterwards a failed sound or a blocked
   * storage call must not end the session: the game loop and the renderer report their own failures.
   */
  function onUncaught(reason: unknown): void {
    if (!hooks.ready) {
      fail(reason);
      return;
    }
    hooks.faults++;
    console.warn(`fault ${hooks.faults} during play, the game goes on`, reason);
  }
  window.addEventListener('error', (e) => onUncaught(e.error ?? e.message), { signal });
  window.addEventListener('unhandledrejection', (e) => onUncaught(e.reason), { signal });
  return fail;
}

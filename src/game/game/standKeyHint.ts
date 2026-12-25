import { activeReview } from '../contracts/reviews';
/**
 * With Shift held, Firefox opens its own menu on the right button, and no page can stop it. The first time that
 * happens in play, a short note names the other key for standing still. Once per browser.
 */
import { STR } from '../contracts/strings';

export const STAND_KEY_HINT_SEEN = 'collex:hint:stand-key';
const SHOWN_MS = 9000;

/** The label of the first stand-still key that is not Shift. */
export function secondStandKey(codes: readonly string[]): string | null {
  const code = codes.find((c) => !c.startsWith('Shift'));
  return code?.replace(/^Key/, '') ?? null;
}

/** Calls `show` with the key, once per browser. Returns the way to stop watching. */
export function watchFirefoxMenu(deps: {
  readonly userAgent: string;
  readonly storage: Pick<Storage, 'getItem' | 'setItem'>;
  /** The hero is steered and no menu is open. */
  playing(): boolean;
  key(): string | null;
  show(key: string): void;
}): () => void {
  if (!/Firefox\//.test(deps.userAgent) || deps.storage.getItem(STAND_KEY_HINT_SEEN)) return () => {};
  const watching = new AbortController();
  window.addEventListener(
    'pointerdown',
    (e) => {
      const key = e.button === 2 && e.shiftKey && deps.playing() ? deps.key() : null;
      if (!key) return;
      watching.abort();
      try {
        deps.storage.setItem(STAND_KEY_HINT_SEEN, '1');
      } catch {
        // Storage is full or blocked: the note comes back on the next visit.
      }
      deps.show(key);
    },
    { signal: watching.signal, capture: true },
  );
  return () => watching.abort();
}

/** Puts the note on the left edge above the bottom of the HUD, clear of the fight, and takes it away again. */
export function installStandKeyHint(
  host: HTMLElement,
  deps: { playing(): boolean; standKeys(): readonly string[] },
): { dispose(): void } {
  if (activeReview) return { dispose() {} };
  const el = document.createElement('div');
  el.dataset.testid = 'stand-key-hint';
  el.setAttribute('role', 'status');
  Object.assign(el.style, {
    position: 'absolute',
    left: '24px',
    bottom: '110px',
    zIndex: '20',
    maxWidth: 'min(260px, 22vw)',
    padding: '10px 14px',
    background: 'rgba(5, 6, 8, 0.92)',
    border: '1px solid #3A3D45',
    borderLeft: '3px solid #18E0D0',
    color: '#F5F5F7',
    font: '13px/1.45 "IBM Plex Mono", ui-monospace, monospace',
    pointerEvents: 'none',
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stop = () => {};
  try {
    stop = watchFirefoxMenu({
      userAgent: navigator.userAgent,
      storage: window.localStorage,
      playing: deps.playing,
      key: () => secondStandKey(deps.standKeys()),
      show(key) {
        el.textContent = STR.hud.standKeyHint(key);
        host.append(el);
        timer = setTimeout(() => el.remove(), SHOWN_MS);
      },
    });
  } catch {
    // The browser blocks storage: without a memory the note would come back every time.
  }
  return {
    dispose() {
      stop();
      clearTimeout(timer);
      el.remove();
    },
  };
}

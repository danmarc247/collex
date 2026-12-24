/** Text for screen readers only: what the screen shows in a form they cannot follow. */
import { h, setStyle, setText } from './dom';

const OFF_SCREEN = [
  ['position', 'absolute'],
  ['width', '1px'],
  ['height', '1px'],
  ['overflow', 'hidden'],
  ['clip-path', 'inset(50%)'],
  ['white-space', 'nowrap'],
] as const;

/** A polite live region that is not seen. */
export function createLiveRegion(testid: string): HTMLElement {
  const el = h('div', { 'data-testid': testid, 'aria-live': 'polite' });
  for (const [name, value] of OFF_SCREEN) setStyle(el, name, value);
  return el;
}

/** Reads each dialogue page once, whole: the typing effect splits its text nodes. */
export function createPageAnnouncer() {
  const el = createLiveRegion('story-announce');
  let said = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    el,
    say(text: string): void {
      if (text === said) return;
      said = text;
      clearTimeout(timer);
      if (!text) setText(el, '');
      // A moment later: a region that was just shown is not listened to yet.
      else timer = setTimeout(() => setText(el, text), 100);
    },
    dispose: () => clearTimeout(timer),
  };
}

/** Says a status once, when it appears; its timers and bars are not read. */
export function createStatusAnnouncer() {
  const el = createLiveRegion('status-announce');
  let shown = new Set<string>();
  return {
    el,
    show(names: readonly string[]): void {
      const fresh = names.filter((name) => !shown.has(name));
      shown = new Set(names);
      if (fresh.length) setText(el, `${fresh.join(', ')} active`);
      else if (!names.length) setText(el, '');
    },
  };
}

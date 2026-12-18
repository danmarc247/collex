/**
 * Echo lines of the Collapse: while the cursor is up, the voices of the player's own world are
 * heard (audio layer) and, with subtitles on, the latest one is shown as one quiet line under the
 * cursor. Nothing else of the HUD survives the Collapse. Hidden again for the black hold.
 */
import { h, setHidden, setText } from './dom';
import type { Part } from './part';
import type { HudState } from './state';

export function createEcho(): Part & { dispose(): void } {
  const speaker = h('span', { class: 'echo-speaker' });
  const line = h('span', { class: 'echo-line' });
  const el = h(
    'div',
    {
      class: 'collapse-echo',
      role: 'log',
      'aria-live': 'polite',
      'aria-label': 'subtitles',
      'data-testid': 'collapse-echo',
      hidden: true,
    },
    speaker,
    line,
  );
  let shown = -1;
  return {
    el,
    update(s: HudState) {
      const on = s.collapse === 'cursor' && s.settings.subtitles && s.echo !== null;
      setHidden(el, !on);
      if (!on || !s.echo) {
        shown = -1;
        return;
      }
      if (s.echo.id === shown) return;
      shown = s.echo.id;
      setText(speaker, s.echo.speaker);
      setText(line, s.echo.line);
    },
    dispose() {},
  };
}

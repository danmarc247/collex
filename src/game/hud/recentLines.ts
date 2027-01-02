/** The last story lines, to read again on the pause screen. */
import { formatSpeakerDisplayName } from './conversation';
import { h, setHidden } from './dom';
import { scrollByKeys } from './menus/keyboard';
import type { Bark } from './state';
import { STR } from './strings';

export const RECENT_LINES = 20;

export function createRecentLines() {
  const list = h('ol', { class: 'recent-lines', tabindex: 0, 'aria-label': STR.pause.recentLines });
  scrollByKeys(list, STR.pause.recentLines);
  const el = h('section', { 'data-testid': 'recent-lines' }, h('h3', { text: STR.pause.recentLines }), list);
  setHidden(el, true);
  let lastId = Number.NEGATIVE_INFINITY;
  let taken: readonly Bark[] | null = null;
  let lines: Bark[] = [];
  let shown: Bark[] = lines;
  return {
    el,
    /** Collects at any time and draws only while the screen is open. The newest line is on top. */
    update(barks: readonly Bark[], open: boolean): void {
      if (barks !== taken) {
        taken = barks;
        const fresh = barks.filter((bark) => bark.id > lastId);
        if (fresh.length > 0) {
          lastId = fresh.at(-1)?.id ?? lastId;
          lines = [...lines, ...fresh].slice(-RECENT_LINES);
        }
      }
      if (!open || lines === shown) return;
      shown = lines;
      setHidden(el, false);
      list.replaceChildren(
        ...lines.toReversed().map(({ speaker, line }) => {
          const name = formatSpeakerDisplayName(speaker);
          return h('li', {}, name ? h('b', { text: `${name} ` }) : null, line);
        }),
      );
    },
  };
}

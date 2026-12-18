/** Barks and subtitles: speaker + line, bottom-centre stack, each fades after a few seconds. */
import { h, setHidden } from './dom';
import type { Part } from './part';
import type { Bark, HudState } from './state';

export const BARK_LIFETIME_MS = 6000;
const MAX_VISIBLE = 4;

export function createBarks(): Part & { dispose(): void } {
  const el = h('div', { class: 'barks', 'aria-live': 'polite', role: 'log', 'aria-label': 'subtitles' });
  const rows = new Map<number, HTMLElement>();
  const timers = new Map<number, ReturnType<typeof setTimeout>>();
  /** Ids already shown (so an expired bark that stays in the store is not re-added). */
  const seen = new Set<number>();
  const make = (b: Bark) => {
    const row = h(
      'div',
      { class: 'bark', 'data-bark': b.id },
      h('span', { class: 'bark-speaker', text: b.speaker }),
      h('span', { class: 'bark-line', text: b.line }),
    );
    return row;
  };
  const drop = (id: number) => {
    const row = rows.get(id);
    if (row) row.remove();
    rows.delete(id);
    const t = timers.get(id);
    if (t !== undefined) clearTimeout(t);
    timers.delete(id);
  };
  return {
    el,
    update(s: HudState) {
      setHidden(el, !s.settings.subtitles);
      const live = new Set<number>();
      for (const b of s.barks) {
        live.add(b.id);
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        if (!s.settings.subtitles) continue;
        const row = make(b);
        rows.set(b.id, row);
        el.append(row);
        timers.set(
          b.id,
          setTimeout(() => drop(b.id), BARK_LIFETIME_MS),
        );
        while (rows.size > MAX_VISIBLE) {
          const oldest = rows.keys().next().value;
          if (oldest === undefined) break;
          drop(oldest);
        }
      }
      for (const id of [...seen]) if (!live.has(id) && !rows.has(id)) seen.delete(id);
    },
    dispose() {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
      rows.clear();
    },
  };
}

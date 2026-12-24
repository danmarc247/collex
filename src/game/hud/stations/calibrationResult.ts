/** What the last calibration changed: the item and its raised stats, the new number rolling up. */
import { calibratedStats, ITEM_SLOTS, type Item, STAT_KEYS, type StatKey } from '../../../sim/items';
import { clear, h, setHidden, setText } from '../dom';
import { createRollingText } from '../rollingText';
import type { HudState } from '../state';
import { fmtNum, STAT_LABELS } from '../strings';

export interface StatChange {
  readonly key: StatKey;
  readonly from: number;
  readonly to: number;
}

function gear(s: Pick<HudState, 'items' | 'equipped'>): Item[] {
  const worn = ITEM_SLOTS.map((slot) => s.equipped[slot]).filter((i): i is Item => Boolean(i));
  return [...worn, ...s.items];
}

/** The stats a calibration step raised. */
export function calibrationChanges(item: Item, before: number): StatChange[] {
  const old = calibratedStats({ ...item, calibration: before });
  const now = calibratedStats(item);
  return STAT_KEYS.flatMap((key) => {
    const from = old[key] ?? 0;
    const to = now[key] ?? 0;
    return from === to ? [] : [{ key, from, to }];
  });
}

const line = (item: Item, changes: readonly StatChange[]): string =>
  [
    `${item.name} +${item.calibration}`,
    ...changes.map((c) => `${STAT_LABELS[c.key]} ${fmtNum(c.from)} → ${fmtNum(c.to)}`),
  ].join(' · ');

export function createCalibrationResult() {
  /** Screen readers get the finished text once; the rolling numbers are for the eye. */
  const spoken = h('span', { class: 'spoken', role: 'status' });
  const shown = h('span', { class: 'shown', 'aria-hidden': 'true' });
  const el = h('div', { class: 'calibration-result', 'data-testid': 'calibration-result' }, spoken, shown);
  setHidden(shown, true);
  let levels: Map<number, number> | null = null;

  function show(item: Item, before: number): void {
    const changes = calibrationChanges(item, before);
    setText(spoken, line(item, changes));
    clear(shown);
    shown.append(h('strong', { text: `${item.name} +${item.calibration}` }));
    for (const c of changes) {
      const value = h('strong', {});
      const rolling = createRollingText(value);
      rolling.set(c.from, fmtNum);
      rolling.set(c.to, fmtNum);
      shown.append(` · ${STAT_LABELS[c.key]} ${fmtNum(c.from)} → `, value);
    }
    setHidden(shown, false);
  }

  return {
    el,
    /** Compares with the last state seen while a panel was open. */
    update(s: Pick<HudState, 'items' | 'equipped'>): void {
      const next = new Map<number, number>();
      for (const item of gear(s)) {
        next.set(item.id, item.calibration);
        const before = levels?.get(item.id);
        if (before !== undefined && item.calibration > before) show(item, before);
      }
      levels = next;
    },
    /** The panel opens anew or belongs to another station now. */
    reset(): void {
      levels = null;
      setText(spoken, '');
      setHidden(shown, true);
    },
  };
}

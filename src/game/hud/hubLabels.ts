import './hubLabels.css';
import { h, setHidden, setStyle, setText } from './dom';
import { operatorNames } from './operatorNames';
import type { HudState } from './state';
import { stationName } from './strings';

export function createHubNameplates() {
  const el = h('div', { class: 'hub-nameplates' });
  const pool: { plate: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
  return {
    el,
    update(s: HudState) {
      const labels = s.hubLabels ?? [];
      for (let i = 0; i < Math.max(pool.length, labels.length); i++) {
        let item = pool[i];
        if (!item) {
          const plate = h('div', { class: 'hub-nameplate', 'data-testid': 'hub-nameplate' });
          item = { plate, x: 0, y: 0, w: 0, h: 0 };
          pool.push(item);
          el.append(plate);
        }
        const { plate } = item;
        const label = labels[i];
        setHidden(plate, !label);
        if (!label) continue;
        const operator = s.depth === 0 && label.kind ? operatorNames[label.kind] : undefined;
        const place = label.kind ? stationName(label.kind, s.depth) : label.name;
        const staffed = operator && labels.some((person) => person.name === operator);
        const firstVisit = s.depth === 0 && s.telemetry.sectorsCleared === 0;
        const firstGate = firstVisit && label.kind === 'gate';
        const talk = firstVisit ? 'Optional talk' : 'Talk here';
        setText(
          plate,
          firstGate
            ? `${label.direction || ''}${place}\nStart Sector I`
            : operator
              ? `${place}\n${staffed ? talk : operator}`
              : place,
        );
        setStyle(plate, 'border-bottom-color', label.kind ? 'var(--ochre)' : 'var(--cyan)');
      }
      if (!labels.length) return;
      // Measure together after text changes. Keep the top bar clear and stack crowded names.
      const width = el.clientWidth;
      for (const [i, label] of labels.entries()) {
        const box = pool[i];
        if (!box) continue;
        box.w = box.plate.offsetWidth;
        box.h = box.plate.offsetHeight;
        box.x = Math.round(Math.max(4, Math.min(width - box.w - 4, label.x - box.w / 2)));
        box.y = Math.max(48, Math.round(label.y) - box.h);
        for (let j = 0; j < i; j++) {
          const other = pool[j];
          if (
            !other ||
            box.x + box.w <= other.x ||
            box.x >= other.x + other.w ||
            box.y + box.h <= other.y ||
            box.y >= other.y + other.h
          )
            continue;
          box.y = other.y + other.h + 4;
          j = -1;
        }
      }
      for (let i = 0; i < labels.length; i++) {
        const box = pool[i];
        if (box) setStyle(box.plate, 'transform', `translate(${box.x}px,${box.y}px)`);
      }
    },
  };
}

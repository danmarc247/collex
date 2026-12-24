import './hubLabels.css';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import { operatorNames } from './operatorNames';
import type { HudState } from './state';
import { stationName } from './strings';

export function createHubNameplates(topPanels: readonly HTMLElement[] = [], dock?: HTMLElement) {
  const el = h('div', { class: 'hub-nameplates' });
  const beam = h('div', { class: 'contact-beam', 'aria-hidden': 'true', hidden: true });
  el.append(beam);
  const panelRects: DOMRect[] = [];
  const pool: { plate: HTMLElement; x: number; y: number; w: number; h: number }[] = [];
  return {
    el,
    update(s: HudState) {
      const labels = s.hubLabels ?? [];
      const guide = labels.find((label) => label.beamY !== undefined);
      setHidden(beam, !guide);
      setAttr(beam, 'data-edge', guide?.direction || null);
      if (guide && !guide.direction) setStyle(beam, 'transform', `translate(${guide.x}px,${guide.beamY}px)`);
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
        if (!label) {
          setAttr(plate, 'data-guided', null);
          continue;
        }
        const operator = s.depth === 0 && label.kind ? operatorNames[label.kind] : undefined;
        const place = label.kind ? stationName(label.kind, s.depth) : label.name;
        const guided = label === guide;
        const speaker =
          (s.depth === 1 && label.kind !== 'gate') ||
          label.speaker ||
          (operator && !labels.some((person) => person.name === operator));
        const firstGate =
          label.kind === 'gate' && (guided || (s.depth === 0 && s.telemetry.sectorsCleared === 0));
        const gateText = s.depth === 1 ? '\nSector II transit gate' : '\nStart Sector I';
        const title = speaker ? operator || place : place;
        const prefix = label.direction ? `${label.direction} ` : '';
        const text = speaker ? `${guided ? 'TALK TO' : 'TALK'}  ·  ${title}` : place;
        const line = !s.openStation && !s.conversation ? label.idleLine : undefined;
        const subtitle = firstGate ? gateText : speaker && operator ? `\n${place}` : '';
        setText(plate, prefix + text + subtitle + (line ? `\n${line}` : ''));
        setAttr(plate, 'data-speaking', line ? 'true' : null);
        setAttr(plate, 'data-role', speaker ? 'speaker' : label.kind ? 'station' : 'crew');
        setAttr(plate, 'data-guided', guided ? 'true' : null);
      }
      if (!labels.length) return;
      // Measure together after text changes. Keep the top bar clear and stack crowded names.
      const width = el.clientWidth;
      const origin = el.getBoundingClientRect();
      for (let i = 0; i < topPanels.length; i++) {
        const panel = topPanels[i];
        if (panel) panelRects[i] = panel.getBoundingClientRect();
      }
      const bar = guide && dock ? dock.getBoundingClientRect() : null;
      // Lay the guide out first without changing the order of the HUD snapshot or the DOM.
      const guidedIndex = guide ? labels.indexOf(guide) : -1;
      const order = (i: number) => (i === 0 && guidedIndex >= 0 ? guidedIndex : i <= guidedIndex ? i - 1 : i);
      for (let n = 0; n < labels.length; n++) {
        const i = order(n);
        const label = labels[i];
        if (!label) continue;
        const box = pool[i];
        if (!box) continue;
        box.w = box.plate.offsetWidth;
        box.h = box.plate.offsetHeight;
        box.x = Math.round(Math.max(4, Math.min(width - box.w - 4, label.x - box.w / 2)));
        box.y = Math.max(48, Math.round(label.y) - box.h);
        if (label === guide && !label.direction && label.beamY !== undefined && label.y < 48 + box.h) {
          box.y = Math.ceil(label.beamY + 18);
        }
        let top = 4;
        for (const rect of panelRects) {
          if (rect.width && box.x + box.w > rect.left - origin.left && box.x < rect.right - origin.left)
            top = Math.max(top, Math.ceil(rect.bottom - origin.top) + 8);
        }
        if (label === guide && bar) {
          let bottom = origin.height - 4;
          if (bar.width && box.x + box.w > bar.left - origin.left && box.x < bar.right - origin.left)
            bottom = Math.min(bottom, Math.floor(bar.top - origin.top) - 8);
          box.y = Math.min(box.y, bottom - box.h);
        }
        box.y = Math.max(top, box.y);
        // Reserve the contact's silhouette and foot ring before stacking nearby labels.
        const clearContact = () => {
          if (guide?.beamY === undefined || guide.direction || label === guide) return;
          if (box.x + box.w <= guide.x - 34 || box.x >= guide.x + 34) return;
          if (box.y + box.h > guide.y && box.y < guide.beamY + 18) box.y = Math.ceil(guide.beamY + 18);
        };
        clearContact();
        for (let j = 0; j < n; j++) {
          const other = pool[order(j)];
          if (
            !other ||
            box.x + box.w <= other.x ||
            box.x >= other.x + other.w ||
            box.y + box.h <= other.y ||
            box.y >= other.y + other.h
          )
            continue;
          box.y = other.y + other.h + 4;
          clearContact();
          j = -1;
        }
      }
      for (let i = 0; i < labels.length; i++) {
        const box = pool[i];
        if (box && labels[i] === guide && guide?.direction) {
          setStyle(
            beam,
            'transform',
            `translate(${box.x + box.w / 2}px,${box.y + box.h / 2}px) rotate(${guide.beamAngle}rad)`,
          );
        }
        if (box) setStyle(box.plate, 'transform', `translate(${box.x}px,${box.y}px)`);
      }
    },
  };
}

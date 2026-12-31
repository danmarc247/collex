import './hubLabels.css';
import type { StationKind } from '../../sim/level';
import { isLightGroundPlace } from './currencies';
import { h, setAttr, setHidden, setText } from './dom';
import { keyHints } from './keyHints';
import { operatorNames } from './operatorNames';
import type { HudState } from './state';
import { stationName } from './strings';

interface PlateBox {
  plate: HTMLElement;
  x: number;
  y: number;
  lastX: number;
  lastY: number;
  w: number;
  h: number;
  text: string;
  guided: boolean;
  speaking: boolean;
  role: string;
  hidden: boolean;
  sizeDirty: boolean;
}

const EMPTY_LABELS: NonNullable<HudState['hubLabels']> = [];
const STATION_NAME_CACHE: readonly Partial<Record<StationKind, string>>[] = [{}, {}, {}, {}, {}];

function cachedStationName(kind: StationKind, depth: number): string {
  const bucket = depth <= 0 ? 0 : depth === 1 ? 1 : depth === 2 ? 2 : depth === 3 ? 3 : 4;
  const table = STATION_NAME_CACHE[bucket] as Partial<Record<StationKind, string>>;
  let name = table[kind];
  if (name === undefined) {
    name = stationName(kind, bucket);
    table[kind] = name;
  }
  return name;
}

function hasLabelNamed(labels: readonly { readonly name: string }[], name: string): boolean {
  for (let i = 0; i < labels.length; i++) {
    if (labels[i]?.name === name) return true;
  }
  return false;
}

export function createHubNameplates(topPanels: readonly HTMLElement[] = [], dock?: HTMLElement) {
  const el = h('div', { class: 'hub-nameplates' });
  const panelRects: DOMRect[] = [];
  const pool: PlateBox[] = [];
  let width = 0;
  let origin: DOMRect | null = null;
  let bar: DOMRect | null = null;
  let layoutDirty = true;
  let platesDirty = true;
  let lastPanelVisMask = -1;
  let lastScene: HudState['scene'] | '' = '';
  let lastDepth = Number.NaN;
  let lastPlace = '';
  let lightGround = false;
  let lastLightGround: boolean | null = null;

  const ac = new AbortController();
  const onResize = () => {
    layoutDirty = true;
    platesDirty = true;
  };
  const ro =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          layoutDirty = true;
          for (const entry of entries) {
            if (entry.target === el) {
              platesDirty = true;
              break;
            }
          }
        });
  if (ro) {
    ro.observe(el);
    for (const panel of topPanels) if (panel) ro.observe(panel);
    if (dock) ro.observe(dock);
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize, { signal: ac.signal });

  const panelVisibilityMask = (): number => {
    let mask = 0;
    for (let i = 0; i < topPanels.length; i++) {
      const panel = topPanels[i];
      if (panel && !panel.hidden) mask |= 1 << i;
    }
    if (dock && !dock.hidden) mask |= 1 << topPanels.length;
    return mask;
  };

  return {
    el,
    update(s: HudState) {
      if (s.scene !== lastScene || s.depth !== lastDepth || s.place !== lastPlace) {
        lastScene = s.scene;
        lastDepth = s.depth;
        lastPlace = s.place;
        lightGround = isLightGroundPlace(s);
      }

      const labels = s.hubLabels ?? EMPTY_LABELS;

      // Phase 1 (READ BEFORE WRITE): measure container/panel/dock bounds before mutating plates
      // so we never force a synchronous layout from our own DOM writes.
      if (labels.length > 0) {
        const visMask = panelVisibilityMask();
        if (visMask !== lastPanelVisMask) {
          lastPanelVisMask = visMask;
          layoutDirty = true;
        }
        if (layoutDirty || !origin) {
          width = el.clientWidth;
          origin = el.getBoundingClientRect();
          for (let i = 0; i < topPanels.length; i++) {
            const panel = topPanels[i];
            if (panel) panelRects[i] = panel.getBoundingClientRect();
          }
          bar = dock ? dock.getBoundingClientRect() : null;
          if (width > 0 && origin.height > 0) layoutDirty = false;
        }
      }

      // Phase 2 (WRITE): patch only changed light-ground and nameplate content/attributes.
      if (lightGround !== lastLightGround) {
        lastLightGround = lightGround;
        setAttr(el, 'data-light-ground', lightGround ? 'true' : null);
      }

      if (labels.length === 0) {
        for (let i = 0; i < pool.length; i++) {
          const item = pool[i];
          if (!item) continue;
          if (!item.hidden) {
            item.hidden = true;
            setHidden(item.plate, true);
          }
          if (item.guided) {
            item.guided = false;
            setAttr(item.plate, 'data-guided', null);
          }
        }
        return;
      }

      let guidedIndex = -1;
      for (let i = 0; i < labels.length; i++) {
        if (labels[i]?.footY !== undefined) {
          guidedIndex = i;
          break;
        }
      }
      const guide = guidedIndex >= 0 ? labels[guidedIndex] : undefined;

      let anySizeDirty = platesDirty;
      const count = Math.max(pool.length, labels.length);
      for (let i = 0; i < count; i++) {
        let item = pool[i];
        if (!item) {
          const plate = h('div', { class: 'hub-nameplate', 'data-testid': 'hub-nameplate' });
          item = {
            plate,
            x: 0,
            y: 0,
            lastX: Number.NaN,
            lastY: Number.NaN,
            w: 0,
            h: 0,
            text: '',
            guided: false,
            speaking: false,
            role: '',
            hidden: false,
            sizeDirty: true,
          };
          pool.push(item);
          el.append(plate);
        }
        const { plate } = item;
        const label = labels[i];
        if (!label) {
          if (!item.hidden) {
            item.hidden = true;
            setHidden(plate, true);
          }
          if (item.guided) {
            item.guided = false;
            setAttr(plate, 'data-guided', null);
          }
          continue;
        }
        const operator = s.depth === 0 && label.kind ? operatorNames[label.kind] : undefined;
        const place = label.kind ? cachedStationName(label.kind, s.depth) : label.name;
        const guided = i === guidedIndex;
        const speaker =
          (s.depth === 1 && label.kind !== 'gate') ||
          label.speaker ||
          (operator !== undefined && !hasLabelNamed(labels, operator));
        const firstGate =
          label.kind === 'gate' && (guided || (s.depth === 0 && s.telemetry.sectorsCleared === 0));
        const gateText = s.depth === 1 ? '\nSector II transit gate' : '\nStart Sector I';
        const title = speaker ? operator || place : place;
        const prefix = label.direction ? `${label.direction} ` : '';
        const text =
          label.talkKey && !s.conversation && !s.openStation
            ? `${keyHints(s.settings).of('interact')}  Talk to ${title}`
            : speaker
              ? `${guided ? 'TALK TO' : 'TALK'}  ·  ${title}`
              : place;
        const line = !s.openStation && !s.conversation ? label.idleLine : undefined;
        const subtitle = firstGate ? gateText : speaker && operator ? `\n${place}` : '';
        const fullText = prefix + text + subtitle + (line ? `\n${line}` : '');
        const speaking = Boolean(line);
        const role = speaker ? 'speaker' : label.kind ? 'station' : 'crew';

        if (item.hidden) {
          item.hidden = false;
          item.sizeDirty = true;
          setHidden(plate, false);
        }
        if (item.text !== fullText) {
          item.text = fullText;
          item.sizeDirty = true;
          setText(plate, fullText);
        }
        if (item.speaking !== speaking) {
          item.speaking = speaking;
          item.sizeDirty = true;
          setAttr(plate, 'data-speaking', speaking ? 'true' : null);
        }
        if (item.role !== role) {
          item.role = role;
          item.sizeDirty = true;
          setAttr(plate, 'data-role', role);
        }
        if (item.guided !== guided) {
          item.guided = guided;
          item.sizeDirty = true;
          setAttr(plate, 'data-guided', guided ? 'true' : null);
        }
        if (item.sizeDirty || item.w === 0 || item.h === 0) anySizeDirty = true;
      }

      // Phase 3 (READ): batch offsetWidth/offsetHeight reads ONLY for dirty/unmeasured plates.
      if (anySizeDirty) {
        for (let i = 0; i < labels.length; i++) {
          const box = pool[i];
          if (!box) continue;
          if (platesDirty || box.sizeDirty || box.w === 0 || box.h === 0) {
            box.w = box.plate.offsetWidth;
            box.h = box.plate.offsetHeight;
            if (box.w > 0 && box.h > 0) box.sizeDirty = false;
          }
        }
        platesDirty = false;
      }

      // Phase 4 (COMPUTE): lay the guide out first without changing snapshot or DOM order.
      if (!origin) return;
      const order = (i: number) => (i === 0 && guidedIndex >= 0 ? guidedIndex : i <= guidedIndex ? i - 1 : i);
      for (let n = 0; n < labels.length; n++) {
        const i = order(n);
        const label = labels[i];
        if (!label) continue;
        const box = pool[i];
        if (!box) continue;
        box.x = Math.round(Math.max(4, Math.min(width - box.w - 4, label.x - box.w / 2)));
        box.y = Math.max(48, Math.round(label.y) - box.h);
        if (label === guide && !label.direction && label.footY !== undefined && label.y < 48 + box.h) {
          box.y = Math.ceil(label.footY + 18);
        }
        let top = 4;
        for (const rect of panelRects) {
          if (rect?.width && box.x + box.w > rect.left - origin.left && box.x < rect.right - origin.left)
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
          if (guide?.footY === undefined || guide.direction || label === guide) return;
          if (box.x + box.w <= guide.x - 34 || box.x >= guide.x + 34) return;
          if (box.y + box.h > guide.y && box.y < guide.footY + 18) box.y = Math.ceil(guide.footY + 18);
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

      // Phase 5 (WRITE): GPU-promoted translate3d ONLY when quantized coordinates changed.
      for (let i = 0; i < labels.length; i++) {
        const box = pool[i];
        if (!box) continue;
        if (box.x !== box.lastX || box.y !== box.lastY) {
          box.lastX = box.x;
          box.lastY = box.y;
          box.plate.style.setProperty('transform', `translate3d(${box.x}px,${box.y}px,0)`);
        }
      }
    },
    dispose() {
      ro?.disconnect();
      ac.abort();
    },
  };
}

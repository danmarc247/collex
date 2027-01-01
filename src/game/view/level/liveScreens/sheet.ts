/**
 * The page element behind the terminals: one sheet with a large and a small cell per fact, white on black.
 * It lies inside the canvas, where nobody sees it, nothing can focus it and a screen reader skips it.
 */
import type { TerminalFact } from './facts';

/** How many facts there are. */
export const FACTS = 4;
/** CSS pixels. A large cell has the shape of a sign, a small one that of a monitor. */
/** Rasterize letters at higher density without changing the UV rectangles. */
const DENSITY = 2;
const SIGN = { w: 384, h: 264 } as const;
const MONITOR = { w: 192, h: 122 } as const;
export const SHEET = { w: SIGN.w * 2 + MONITOR.w, h: SIGN.h * 2 } as const;

/** The rain hood hides the upper part of a sign from the camera of the game. */
const UNDER_HOOD = 66;
/** Width of a letter of IBM Plex Mono, in heights. */
const LETTER = 0.6;

/** A part of the sheet in texture coordinates: `u`, `v` is its lower left corner. */
export interface Cell {
  readonly u: number;
  readonly v: number;
  readonly w: number;
  readonly h: number;
}

function corner(kind: 'sign' | 'crt', fact: number): { x: number; y: number } {
  return kind === 'sign'
    ? { x: (fact % 2) * SIGN.w, y: Math.floor(fact / 2) * SIGN.h }
    : { x: SIGN.w * 2, y: fact * (SHEET.h / FACTS) };
}

export function cellOf(kind: 'sign' | 'crt', fact: number): Cell {
  const { w, h } = kind === 'sign' ? SIGN : MONITOR;
  const { x, y } = corner(kind, fact);
  return { u: x / SHEET.w, v: 1 - (y + h) / SHEET.h, w: w / SHEET.w, h: h / SHEET.h };
}

/** The largest letters with which the longest line still fits. */
const lettersFor = (lines: readonly string[], width: number, most: number): number =>
  Math.min(most, Math.floor(width / (LETTER * Math.max(1, ...lines.map((l) => l.length)))));

function box(style: Partial<CSSStyleDeclaration>, text = ''): HTMLDivElement {
  const el = document.createElement('div');
  Object.assign(el.style, style);
  el.textContent = text;
  return el;
}

function cell(kind: 'sign' | 'crt', fact: number): HTMLDivElement {
  const { w, h } = kind === 'sign' ? SIGN : MONITOR;
  const { x, y } = corner(kind, fact);
  return box({
    position: 'absolute',
    boxSizing: 'border-box',
    overflow: 'hidden',
    zoom: String(DENSITY),
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`,
  });
}

function fillSign(el: HTMLElement, { label, lines }: TerminalFact): void {
  const crowded = lines.length > 2;
  const size = lettersFor(lines, SIGN.w - 32, crowded ? 39 : 56);
  const head = box(
    {
      margin: `${UNDER_HOOD}px 14px ${crowded ? 6 : 10}px`,
      padding: '0 10px',
      background: '#fff',
      color: '#000',
      font: '700 30px/36px "IBM Plex Mono", monospace',
      letterSpacing: '0.06em',
      webkitTextStroke: '0',
      width: 'fit-content',
    },
    label,
  );
  const rows = lines.map((line, i) =>
    box(
      {
        margin: `${i === 0 ? 2 : 1}px 15px 0`,
        whiteSpace: 'pre',
        letterSpacing: '0.02em',
        font: `600 ${size}px/${crowded ? 1.06 : 1.12} "IBM Plex Mono", monospace`,
      },
      line,
    ),
  );
  el.replaceChildren(head, ...rows);
}

const SHORT_TAGS: Readonly<Record<string, string>> = {
  'NEXT ZONE': 'ZONE',
  BOUNTIES: 'BNTY',
  STOCK: 'STCK',
  'ON DUTY': 'DUTY',
};

function fillMonitor(el: HTMLElement, { label, short }: TerminalFact): void {
  const tag = SHORT_TAGS[label] ?? label.slice(0, 4);
  const head = box(
    {
      margin: '8px 14px 2px',
      paddingBottom: '2px',
      borderBottom: '2px solid rgba(255, 255, 255, 0.55)',
      color: '#fff',
      font: '600 22px/24px "IBM Plex Mono", monospace',
      letterSpacing: '0.14em',
      webkitTextStroke: '0.8px #fff',
      textAlign: 'center',
    },
    tag,
  );
  const size = lettersFor([short], MONITOR.w - 24, 68);
  const value = box(
    {
      margin: '0 10px',
      whiteSpace: 'pre',
      textAlign: 'center',
      font: `600 ${size}px/78px "IBM Plex Mono", monospace`,
    },
    short,
  );
  el.replaceChildren(head, value);
}

export interface Sheet {
  readonly element: HTMLElement;
  /** Writes what is new. True when anything was. The browser paints the sheet again only then. */
  write(facts: readonly TerminalFact[]): boolean;
}

export function createSheet(): Sheet {
  const element = box({
    position: 'absolute',
    left: '0',
    top: '0',
    width: `${SHEET.w * DENSITY}px`,
    height: `${SHEET.h * DENSITY}px`,
    background: '#000',
    color: '#fff',
    webkitTextStroke: '2.4px #fff',
    pointerEvents: 'none',
  });
  element.setAttribute('aria-hidden', 'true');
  element.inert = true;
  element.dataset.testid = 'live-screens';
  const cells = Array.from({ length: FACTS }, (_, i) => ({ sign: cell('sign', i), monitor: cell('crt', i) }));
  for (const { sign, monitor } of cells) element.append(sign, monitor);
  const shown: string[] = [];
  return {
    element,
    write(facts) {
      let changed = false;
      cells.forEach(({ sign, monitor }, i) => {
        const fact = facts[i];
        if (!fact) return;
        const key = JSON.stringify(fact);
        if (shown[i] === key) return;
        shown[i] = key;
        fillSign(sign, fact);
        fillMonitor(monitor, fact);
        changed = true;
      });
      return changed;
    },
  };
}

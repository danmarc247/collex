/** The large name of a boss with one line below it: HTML over the picture, torn in strips like a bad signal. */
import './nameplate.css';
import { createRng } from '../../../sim/core';
import type { ZonePalette } from '../../view/level/harmony/zonePalettes';

const STRIPS = 4;
/** Points along each tear, and how far it wanders, in percent of the height of a letter. */
const POINTS = 26;
const RAGGED = 7;
/** Slips of the strips in letter heights: while the name forms, once it stands, and in the short relapse. */
const SLIP = { forming: 0.34, standing: 0.022, relapse: 0.07, calm: 0.022 } as const;
const RELAPSE_AT = 1.25;

export interface BossNameplate {
  write(text: { readonly name: string; readonly line: string }, palette: ZonePalette | undefined): void;
  /** `since`: seconds since the hit, negative before it. `calm`: no slipping. */
  show(opacity: number, since: number, calm: boolean): void;
  /**
   * Draws the name once behind the arrival, as good as transparent. The first letters of this size and this cut make
   * the browser compile their paint programs, and that held the page for 70 to 120 ms. Call it in each frame until
   * it returns true.
   */
  rehearse(text: { readonly name: string; readonly line: string }, palette: ZonePalette | undefined): boolean;
  dispose(): void;
}

/** Fully transparent paint is skipped, this is not; it changes no colour by more than one step of 255. */
const UNSEEN = 0.004;
const REHEARSAL = 16;

/** How far the strips have slipped, in letter heights. Steady, so that nothing flickers. */
export function slipAt(since: number, opacity: number, calm: boolean): number {
  if (calm) return SLIP.calm;
  if (since < 0) return SLIP.forming * (0.55 + Math.min(0.45, -since));
  const snap = SLIP.forming * 0.55 * Math.exp(-since * 26);
  const relapse = SLIP.relapse * Math.exp(-(((since - RELAPSE_AT) / 0.07) ** 2));
  return SLIP.standing + snap + relapse + (since > RELAPSE_AT ? (1 - opacity) * 0.25 : 0);
}

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** The same name is always torn in the same places. */
function tearing(name: string) {
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rng = createRng(seed);
  const edges = Array.from({ length: STRIPS + 1 }, (_, i) => {
    if (i === 0) return Array.from({ length: POINTS + 1 }, () => -40);
    if (i === STRIPS) return Array.from({ length: POINTS + 1 }, () => 140);
    const at = 12 + (76 * (i + (rng.next() - 0.5) * 0.5)) / STRIPS;
    return Array.from({ length: POINTS + 1 }, () => at + (rng.next() - 0.5) * RAGGED * 2);
  });
  // Past both ends, so that a slipped strip is not cut off.
  const point = (y: number, i: number) => `${((i / POINTS) * 110 - 5).toFixed(1)}% ${y.toFixed(1)}%`;
  return Array.from({ length: STRIPS }, (_, i) => {
    const top = (edges[i] as number[]).map(point);
    const low = (edges[i + 1] as number[]).map(point).reverse();
    return {
      clip: `polygon(${[...top, ...low].join(', ')})`,
      way: (i % 2 ? -1 : 1) * (0.45 + rng.next() * 0.55),
    };
  });
}

export function createBossNameplate(root: HTMLElement): BossNameplate {
  const box = document.createElement('div');
  box.className = 'boss-name';
  box.setAttribute('role', 'status');
  const word = document.createElement('div');
  word.className = 'boss-name-word';
  const line = document.createElement('div');
  line.className = 'boss-name-line';
  box.append(word, line);
  root.append(box);
  let strips: { el: HTMLElement; way: number }[] = [];
  let shown = 0;
  let rehearsed = 0;

  const plate: BossNameplate = {
    write(text, palette) {
      const part = (className: string, hidden: boolean) => {
        const el = document.createElement('span');
        el.className = className;
        el.textContent = text.name;
        if (hidden) el.ariaHidden = 'true';
        return el;
      };
      strips = tearing(text.name).flatMap(({ clip, way }) =>
        // The colour behind shows only where a strip has slipped away from it.
        (['boss-name-ghost', 'boss-name-strip'] as const).map((kind) => {
          const el = part(kind, true);
          el.style.clipPath = clip;
          return { el, way: kind === 'boss-name-ghost' ? -way * 1.6 : way };
        }),
      );
      strips.sort(
        (a, b) => Number(a.el.className > b.el.className) - Number(a.el.className < b.el.className),
      );
      const size = part('boss-name-size', false);
      word.replaceChildren(size, ...strips.map((s) => s.el));
      word.style.setProperty('--letters', String(text.name.length));
      // The interface keeps its size on its own element, next to this one.
      const hud = root.querySelector<HTMLElement>('[data-hud]');
      box.style.setProperty('--hud-scale', hud?.style.getPropertyValue('--hud-scale') || '1');
      line.textContent = text.line;
      box.ariaHidden = null;
      rehearsed = 0;
      box.style.setProperty('--name-accent', css(palette?.accent ?? 0x8b9096));
      box.style.setProperty('--name-text', palette?.pale ? css(palette.ink) : '');
      box.style.setProperty('--name-ground', palette?.pale ? '236, 237, 240' : '');
    },
    show(opacity, since, calm) {
      if (opacity === 0 && shown === 0) return;
      shown = opacity;
      box.style.visibility = opacity === 0 ? 'hidden' : 'visible';
      box.style.opacity = String(opacity);
      const slip = slipAt(since, opacity, calm);
      for (const { el, way } of strips) el.style.transform = `translateX(${(way * slip).toFixed(4)}em)`;
      const grown = calm ? 1 : 1 + 0.05 * (since < 0 ? 1 : Math.exp(-since * 22));
      word.style.transform = `scale(${grown.toFixed(4)})`;
      line.style.opacity = String(Math.min(1, Math.max(0, (since - 0.12) / 0.2)));
    },
    rehearse(text, palette) {
      if (rehearsed === 0) plate.write(text, palette);
      // Nobody reads it yet, so it is not announced either.
      box.ariaHidden = 'true';
      const over = ++rehearsed > REHEARSAL;
      plate.show(over ? 0 : UNSEEN, (rehearsed / REHEARSAL) * 0.8 - 0.35, false);
      if (over) rehearsed = 0;
      return over;
    },
    dispose() {
      box.remove();
    },
  };
  return plate;
}

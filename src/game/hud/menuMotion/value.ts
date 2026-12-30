/** Numbers that change count to the new value, and their box is tinted once. */
import { rollCounter } from '../../../engine/motion';
import { canMove, isEntering, play } from './play';
import { MENU_MOTION } from './tokens';

/** `same` is no gain and no loss: the number counts and nothing is tinted. `set` is a choice of the player. */
export type Tone = 'up' | 'down' | 'same' | 'rarity' | 'set';

const NUMBER = /\d+(?:\.\d+)?/g;
/** Running counts and the text each of them ends with. */
const counting = new Map<HTMLElement, { stop(): void; text: string }>();

/** One flat tint over `el` that fades. Left out while *Reduce flashing* is on. */
export function tint(el: HTMLElement, tone: Tone): void {
  if (tone === 'same' || !canMove(el) || el.closest('.hud[data-screen-style="fade"]')) return;
  el.dataset.mmTone = tone;
  el.classList.add('mm-tint');
  let last: Animation | null = null;
  last = play(el, 'tint', [{ opacity: 0.24 }, { opacity: 0 }], {
    ease: 'linear',
    ms: MENU_MOTION.count,
    pseudo: '::after',
    done() {
      // A replaced tint reports its end after the new one has begun.
      if (last && el.getAnimations({ subtree: true }).some((a) => a !== last && a.id === last?.id)) return;
      el.classList.remove('mm-tint');
      delete el.dataset.mmTone;
    },
  });
}

/** Tints the row of every control in `host` whose value the player changes. */
export function tintChanges(host: HTMLElement, row: string): void {
  host.addEventListener('change', (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>(row);
    if (el) tint(el, 'set');
  });
}

/** The text between `from` and `to`: every number of `to` that has a partner in `from` is on its way. */
export function textBetween(from: string, to: string, t: number): string {
  const old = from.match(NUMBER) ?? [];
  let i = 0;
  return to.replace(NUMBER, (target) => {
    const start = old[i++];
    if (start === undefined || t >= 1) return target;
    const digits = target.split('.')[1]?.length ?? 0;
    return (Number(start) + (Number(target) - Number(start)) * t).toFixed(digits);
  });
}

/** Counts the text of `el` from `from` to `to`; a text without numbers is just written. */
export function countText(el: HTMLElement, from: string, to: string): void {
  counting.get(el)?.stop();
  counting.delete(el);
  el.textContent = to;
  if (from === to || !canMove(el) || textBetween(from, to, 0) === to) return;
  el.textContent = textBetween(from, to, 0);
  const roll = rollCounter(el, 0, 1, {
    durationS: MENU_MOTION.count / 1000,
    format(t) {
      if (t >= 1) counting.delete(el);
      return textBetween(from, to, t);
    },
  });
  counting.set(el, { stop: roll.stop, text: to });
}

/** Ends every count below `root` at its final number. */
export function settleCounts(root: Element): void {
  for (const [el, run] of counting) {
    if (!root.contains(el)) continue;
    run.stop();
    el.textContent = run.text;
    counting.delete(el);
  }
}

/** A readout that counts and is tinted when `weight` changes; other changes of the text are just written. */
export function createLiveValue(el: HTMLElement, box: HTMLElement) {
  let shown: { text: string; weight: number } | null = null;
  return {
    set(text: string, weight: number): void {
      if (shown?.text === text && shown.weight === weight) return;
      const before = shown;
      shown = { text, weight };
      if (before && before.weight !== weight && !isEntering(el)) {
        countText(el, before.text, text);
        tint(box, weight > before.weight ? 'up' : 'down');
        return;
      }
      const run = counting.get(el);
      if (run) run.text = text;
      else el.textContent = text;
    },
  };
}

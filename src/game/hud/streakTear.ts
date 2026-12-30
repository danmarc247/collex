/**
 * The moment the count changes: a few level bands of the number jump sideways and come back, with crimson and cyan
 * parted at their edges. Between two bursts the number is whole. Transform and opacity only, no style reads.
 */
import { h } from './dom';
import { createStreakNumber } from './streakNumber';

/**
 * Bands from the top in hundredths of the number's height, and how far each jumps to the right in ems. Never to the
 * left: the window ends there, and the damage runs one way, into the rows of light.
 */
const BANDS = [
  { top: 60, height: 9, jump: 0.2 },
  { top: 31, height: 6, jump: 0.13 },
  { top: 73, height: 4, jump: 0.34 },
  { top: 44, height: 4, jump: 0.26 },
  { top: 20, height: 5, jump: 0.3 },
] as const;
/** Bands that jump, how far, and how long it lasts, for each of the five steps. */
const FORCE = [
  { bands: 1, reach: 0.6, ms: 120 },
  { bands: 2, reach: 0.75, ms: 150 },
  { bands: 3, reach: 0.85, ms: 180 },
  { bands: 4, reach: 1, ms: 220 },
  { bands: 5, reach: 1.1, ms: 260 },
] as const;
/** Milliseconds from one burst to the next: under three a second, however fast the kills come. */
export const TEAR_GAP = 420;

export function createStreakTear() {
  const bands = BANDS.map(({ top, height }) => {
    const number = createStreakNumber();
    const el = h('span', { class: 'ac-band' }, number.el);
    el.style.clipPath = `inset(${top}% -2em ${100 - top - height}% -2em)`;
    return { el, number };
  });
  const running: Animation[] = [];
  let last = Number.NEGATIVE_INFINITY;
  let turn = 0;
  function stop() {
    for (const animation of running) animation.cancel();
    running.length = 0;
  }
  return {
    els: bands.map((b) => b.el),
    stop,
    /** `now` in ms. A new step always tears; other changes wait for the gap. */
    play(value: number, step: number, now: number, promoted: boolean) {
      if (!promoted && now - last < TEAR_GAP) return;
      const force = FORCE[step] ?? FORCE[0];
      last = now;
      turn = 1 - turn;
      stop();
      for (let i = 0; i < force.bands; i++) {
        const band = bands[i];
        const plan = BANDS[i];
        if (!band || !plan) continue;
        band.number.write(value);
        const x = plan.jump * force.reach * ((i + turn) % 2 ? 0.55 : 1);
        const at = (em: number) => `translateX(${em.toFixed(3)}em)`;
        const timing = { duration: force.ms, easing: 'steps(1, end)' };
        running.push(
          band.el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.99 }, { opacity: 0 }], timing),
          band.number.el.animate(
            [
              { transform: at(x) },
              { transform: at(x * 0.3), offset: 0.4 },
              { transform: at(x * 0.6), offset: 0.7 },
              { transform: at(0) },
            ],
            timing,
          ),
        );
      }
    },
  };
}

/** How far a foot moves over the floor while it carries the figure. Pure numbers. */

/** One foot at one moment, relative to the figure: height over the floor and metres ahead of it. */
export interface FootSample {
  readonly y: number;
  readonly z: number;
}

/** For a figure of the player's height; taller figures may slide in proportion. */
export const SLIDE_LIMIT = 0.05;
/** A foot this close to its lowest point carries the figure. */
const CONTACT = 0.02;
const TALL = 1.7;

export const slideLimit = (height: number) => (SLIDE_LIMIT * height) / TALL;

/**
 * Longest way in metres that a planted foot covers between touchdown and lift-off. `samples` are `dt`
 * seconds apart, while the figure moves ahead with `speed`. Contacts cut off by the ends do not count.
 * NaN when the foot never completes a contact.
 */
export function footSlide(samples: readonly FootSample[], speed: number, dt: number, height: number): number {
  const floor = Math.min(...samples.map((s) => s.y)) + (CONTACT * height) / TALL;
  let worst = Number.NaN;
  let low = 0;
  let high = 0;
  let down = false;
  let whole = false;
  samples.forEach((s, i) => {
    const at = s.z + speed * dt * i;
    if (s.y > floor) {
      if (down && whole) worst = Math.max(Number.isNaN(worst) ? 0 : worst, high - low);
      down = false;
      return;
    }
    if (!down) {
      down = true;
      whole = i > 0;
      low = at;
      high = at;
    }
    low = Math.min(low, at);
    high = Math.max(high, at);
  });
  return worst;
}

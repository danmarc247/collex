/** The course of a boss entrance in seconds. Pure: the same time always gives the same picture. */

export const ENTRANCE = {
  /** The camera has arrived; name and sound begin. */
  sound: 0.7,
  /** The pose, the low hit of the sound and the name lock in together. */
  impact: 1.15,
  /** The camera goes back. */
  back: 3.2,
  end: 4,
  /** Inputs before this belong to the fight and are ignored. */
  skipFrom: 0.4,
  /** Seconds from a skip to the next step of play. */
  skipOut: 0.25,
} as const;

const HUD_OUT = 0.25;
const HUD_IN = 0.45;
const NAME_IN = 0.1;
const NAME_OUT = 0.22;

export interface EntranceFrame {
  phase: 'in' | 'pose' | 'out' | 'done';
  /** 0 = the camera of play, 1 = the close view. */
  zoom: number;
  /** Opacity of the interface and of the name. */
  hud: number;
  name: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Starts and stops softly. */
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * t * (t * (6 * t - 15) + 10);
};

/** When play goes on. `skippedAt` is the time of the skip, or null. */
export const entranceEnd = (skippedAt: number | null): number =>
  skippedAt === null ? ENTRANCE.end : Math.min(ENTRANCE.end, skippedAt + ENTRANCE.skipOut);

function unskipped(t: number): EntranceFrame {
  return {
    phase: t < ENTRANCE.sound ? 'in' : t < ENTRANCE.back ? 'pose' : t < ENTRANCE.end ? 'out' : 'done',
    zoom:
      t < ENTRANCE.back
        ? ease(t / ENTRANCE.sound)
        : 1 - ease((t - ENTRANCE.back) / (ENTRANCE.end - ENTRANCE.back)),
    hud: t < ENTRANCE.back ? 1 - clamp01(t / HUD_OUT) : clamp01((t - ENTRANCE.end + HUD_IN) / HUD_IN),
    name:
      clamp01((t - ENTRANCE.sound) / NAME_IN) * (1 - clamp01((t - ENTRANCE.back + NAME_OUT / 2) / NAME_OUT)),
  };
}

export function entranceAt(time: number, skippedAt: number | null): EntranceFrame {
  if (skippedAt === null || time < skippedAt) return unskipped(time);
  const end = entranceEnd(skippedAt);
  if (time >= end) return { phase: 'done', zoom: 0, hud: 1, name: 0 };
  const from = unskipped(skippedAt);
  const left = ease((time - skippedAt) / (end - skippedAt));
  return {
    phase: 'out',
    zoom: from.zoom * (1 - left),
    hud: from.hud + (1 - from.hud) * left,
    name: from.name * (1 - left),
  };
}

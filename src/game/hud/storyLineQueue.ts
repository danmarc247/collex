/**
 * When a story line is on the screen. During a fight one line shows at a time, otherwise up to two,
 * because a taller stack hides the floor that enemies come over.
 * While a talk is open none shows. The others wait in the order they came; nothing is dropped.
 * Pure: time comes in through `step`.
 */
export type StoryMoment = 'talk' | 'fight' | 'calm';

export const STORY_LINES = { slots: 2, lifeMs: 6000, minReadMs: 3500 } as const;

/**
 * How many boxes fit below the player's figure, which stands in the middle of the window. The stack
 * starts 142 px above the lower edge (hud.css), a box of two lines takes 51 px.
 */
export function roomBelowFigure(windowHeight: number): number {
  const rows = Math.floor((windowHeight / 2 - 60 - 142) / 51);
  return Number.isFinite(rows) ? Math.max(1, Math.min(STORY_LINES.slots, rows)) : STORY_LINES.slots;
}

export interface StoryLineQueue<T> {
  add(item: T): void;
  /** Lets time pass and says what is going on. */
  step(dtMs: number, moment: StoryMoment, calmRoom?: number): void;
  /** Takes out lines that are told elsewhere. */
  discard(told: (item: T) => boolean): void;
  visible(): readonly T[];
  /** Milliseconds until time alone changes what shows, or null. */
  nextChangeMs(): number | null;
  clear(): void;
}

export function createStoryLineQueue<T>(): StoryLineQueue<T> {
  const { slots, lifeMs, minReadMs } = STORY_LINES;
  let shown: { item: T; ms: number }[] = [];
  let waiting: T[] = [];

  return {
    add(item) {
      waiting.push(item);
    },

    step(dtMs, moment, calmRoom = slots) {
      for (const s of shown) s.ms += Math.max(0, dtMs);
      shown = shown.filter((s) => s.ms < lifeMs);
      const room = { talk: 0, fight: 1, calm: calmRoom }[moment];
      if (shown.length > room) {
        // A fight or a talk begins: whatever could not be read yet is shown again later, in order.
        waiting = [
          ...shown
            .slice(room)
            .filter((s) => s.ms < minReadMs)
            .map((s) => s.item),
          ...waiting,
        ];
        shown = shown.slice(0, room);
      }
      while (room > 0 && waiting.length > 0) {
        if (shown.length >= room) {
          if ((shown[0]?.ms ?? 0) < minReadMs) break;
          shown.shift();
        }
        shown.push({ item: waiting.shift() as T, ms: 0 });
      }
    },

    discard(told) {
      shown = shown.filter((s) => !told(s.item));
      waiting = waiting.filter((item) => !told(item));
    },

    visible: () => shown.map((s) => s.item),

    nextChangeMs() {
      const oldest = shown[0];
      if (!oldest) return null;
      const until = waiting.length > 0 && oldest.ms < minReadMs ? minReadMs : lifeMs;
      return Math.max(1, Math.ceil(until - oldest.ms));
    },

    clear() {
      shown = [];
      waiting = [];
    },
  };
}

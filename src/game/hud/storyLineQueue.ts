/**
 * When a story line is on the screen. During a fight one line shows at a time, otherwise up to four.
 * The others wait in the order they came; nothing is dropped. Pure: time comes in through `step`.
 */
export const STORY_LINES = { slots: 4, lifeMs: 6000, minReadMs: 3500 } as const;

export interface StoryLineQueue<T> {
  add(item: T): void;
  /** Lets time pass and says whether a fight is on. */
  step(dtMs: number, fighting: boolean): void;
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

    step(dtMs, fighting) {
      for (const s of shown) s.ms += Math.max(0, dtMs);
      shown = shown.filter((s) => s.ms < lifeMs);
      if (fighting && shown.length > 1) {
        // A fight begins: whatever could not be read yet is shown again later, in order.
        waiting = [
          ...shown
            .slice(1)
            .filter((s) => s.ms < minReadMs)
            .map((s) => s.item),
          ...waiting,
        ];
        shown = shown.slice(0, 1);
      }
      const room = fighting ? 1 : slots;
      while (waiting.length > 0) {
        if (shown.length >= room) {
          if ((shown[0]?.ms ?? 0) < minReadMs) break;
          shown.shift();
        }
        shown.push({ item: waiting.shift() as T, ms: 0 });
      }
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

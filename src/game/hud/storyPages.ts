/** Splits a talk into pages, so that a long chapter can be read in full. */
export const STORY_LINES_PER_PAGE = 4;

export interface StoryPager<T> {
  /** Starts over with the lines of another talk. */
  open(lines: readonly T[]): void;
  page(): readonly T[];
  hasNext(): boolean;
  next(): void;
}

export function createStoryPager<T>(): StoryPager<T> {
  let all: readonly T[] = [];
  let start = 0;
  return {
    open(lines) {
      all = lines;
      start = 0;
    },
    page: () => all.slice(start, start + STORY_LINES_PER_PAGE),
    hasNext: () => start + STORY_LINES_PER_PAGE < all.length,
    next() {
      if (start + STORY_LINES_PER_PAGE < all.length) start += STORY_LINES_PER_PAGE;
    },
  };
}

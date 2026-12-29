/** Splits a talk into pages, so that a long chapter can be read in full. */
export const STORY_LINES_PER_PAGE = 4;

export interface StoryPager<T> {
  /** Starts over with the lines of another talk. */
  open(lines: readonly T[]): void;
  page(): readonly T[];
  count(): number;
  hasNext(): boolean;
  next(): void;
}

export function createStoryPager<T extends { line: string }>(): StoryPager<T> {
  const pages: T[][] = [];
  let index = 0;
  return {
    open(lines) {
      index = 0;
      pages.length = 0;
      let page: T[] = [];
      let length = 0;
      for (const line of lines) {
        if (page.length && (page.length === STORY_LINES_PER_PAGE || length + line.line.length > 180)) {
          pages.push(page);
          page = [];
          length = 0;
        }
        page.push(line);
        length += line.line.length;
      }
      pages.push(page);
    },
    count: () => pages.length,
    page: () => pages[index] ?? [],
    hasNext: () => index + 1 < pages.length,
    next() {
      if (index + 1 < pages.length) index++;
    },
  };
}

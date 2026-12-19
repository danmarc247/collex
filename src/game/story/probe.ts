/**
 * Read-only story probe for the debug view's ink visualizer.
 *
 * The narrator registers one probe when it is created; the HUD reads visit counts through it.
 * Nothing here can change the story state, and this file imports neither inkjs nor the DOM.
 */
export interface StoryProbe {
  /** Times the running story entered a knot or `knot.stitch` path this session. */
  visitCount(path: string): number;
}

let probe: StoryProbe | null = null;

export function setStoryProbe(next: StoryProbe | null): void {
  probe = next;
}

export function getStoryProbe(): StoryProbe | null {
  return probe;
}

import type { StationKind } from '../../sim/level';
import type { SceneId } from '../../sim/world/actions';
import type { SimEvent } from '../../sim/world/events';
import type { StoryContext } from './context';

export interface StoryLine {
  speaker: string;
  line: string;
  id: string;
  card?: string;
  sfx?: string;
  mood?: string;
}
export interface StoryChoice {
  index: number;
  text: string;
  id: string;
}
export interface StoryDirector {
  onEvents(events: readonly SimEvent[], ctx: StoryContext): StoryLine[];
  greet(station: StationKind, ctx: StoryContext, knotOverride?: string): StoryLine[];
  speakKnot(knotName: string, ctx: StoryContext): StoryLine[];
  due(ctx: StoryContext): StoryLine[];
  /** The player is busy, for example reading: not standing still. */
  active(tick: number): void;
  conversation(): { lines: StoryLine[]; choices: StoryChoice[] } | null;
  choose(index: number): void;
  progress(): number;
  save(): string;
  load(state: string): void;
  /** The next echo line for the Collapse audio layer and subtitles, coloured by the ending. Empty before an ending is set. */
  collapse(): StoryLine[];
  /** Which ending the story reached: '' | 'quiet' | 'courtesy' | 'audit' | 'renewal'. */
  ending(): string;
  /** Chapters told so far, as told-order numbers, ascending. */
  seenChapters(): number[];
  /** Reads a numeric or boolean ink variable (for the HUD decay and for tests). */
  variable(name: string): number | boolean | string;
  /** Read-only: how often the story has entered a knot or `knot.stitch` path this session (debug view). */
  visitCount(path: string): number;
}

export interface Candidate {
  priority: number;
  knot: string;
  vars?: Record<string, number>;
  /** Marks the tier as seen when this candidate is the one emitted. */
  tier?: number;
  k04?: boolean;
}

export interface Conversation {
  chapter: number;
  station: StationKind | null;
  lines: StoryLine[];
  choices: StoryChoice[];
  closedAt: number | null;
}

export interface DirectorState {
  v: 1;
  ink: string;
  draws: number;
  lastBark: number;
  nextAlert?: number;
  lastChapter: number;
  lastK04: number;
  lastStreak: number;
  lastActive: number;
  stillFired: boolean;
  tiers: number[];
  kills: number[];
  queue: StoryLine[];
  convo: Conversation | null;
  tick: number;
}

export const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];

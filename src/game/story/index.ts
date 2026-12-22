/**
 * Story director: the only code that talks to the ink runtime.
 * Pure TypeScript: no DOM, no three. It writes the game's numbers into ink variables, visits knots
 * by name (see table.ts), turns ink output into StoryLines and keeps the rate limits.
 * Deterministic for a seed: every choice among candidates goes through the seeded Rng, and the ink
 * story's own random seed is set from the same seed.
 */
import { Story } from 'inkjs';
import { markUsed } from '../../engine/libraryRegistry';
import type { SceneId } from '../../sim/actions';
import type { SimEvent } from '../../sim/events';
import type { StationKind } from '../../sim/level';
import { createRng, deriveSeed, type Rng } from '../../sim/rng';
import {
  CHAPTERS,
  type ChapterDef,
  GREETING_STATIONS,
  PRIORITY,
  SCENE_KNOTS,
  BARK_TUNING as T,
} from './table';

export interface StoryContext {
  scene: SceneId;
  depth: number;
  tick: number;
  compliance: number;
  friction: number;
  deaths: number;
  sectorsCleared: number;
  bestDepth: number;
  kills: number;
  /** Id of the zone the player is in (`wet_room_finale` for the last map), '' or absent elsewhere. */
  zone?: string;
  /** A zone of Sectors III to V, which runs in the foundry scene without being the Foundry. */
  gallery?: boolean;
}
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

interface Candidate {
  priority: number;
  knot: string;
  vars?: Record<string, number>;
  /** Marks the tier as seen when this candidate is the one emitted. */
  tier?: number;
  k04?: boolean;
}

interface Conversation {
  chapter: number;
  station: StationKind | null;
  lines: StoryLine[];
  choices: StoryChoice[];
  closedAt: number | null;
}

interface DirectorState {
  v: 1;
  ink: string;
  draws: number;
  lastBark: number;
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

/** Events that prove the player is doing something. */
const ACTIVE: ReadonlySet<string> = new Set([
  'step',
  'swing',
  'shot',
  'dodge',
  'hit',
  'pickup',
  'equip',
  'stim',
]);

const SECTORS: readonly SceneId[] = ['tenement', 'foundry', 'stacks'];

function tagValue(tags: readonly string[] | null | undefined, key: string): string | undefined {
  if (!tags) return undefined;
  for (const tag of tags) {
    const t = tag.trim();
    if (t.startsWith(`${key}:`)) return t.slice(key.length + 1).trim();
  }
  return undefined;
}

export function createStoryDirector(storyJson: string | object, seed: number): StoryDirector {
  markUsed('inkjs');
  const story = new Story(typeof storyJson === 'string' ? storyJson : JSON.stringify(storyJson));
  const inkSeed = deriveSeed(seed, 'story.ink') & 0x7fffffff;
  story.state.storySeed = inkSeed;
  story.state.previousRandom = 0;

  // Every roll uses its own Rng derived from (seed, roll counter): the whole random state is one integer,
  // which makes save and load exact.
  let draws = 0;
  const rollRng = (): Rng => {
    const r = createRng(deriveSeed(seed, `story.roll.${draws++}`));
    // Neighbouring seeds give correlated first outputs; discard a few.
    for (let i = 0; i < 6; i++) r.next();
    return r;
  };
  const roll = (max: number): number => rollRng().int(0, max);
  const chance = (p: number): boolean => rollRng().chance(p);

  let lastBark = -1e9;
  let lastChapter = -1e9;
  let lastK04 = -1e9;
  let lastStreak = -1e9;
  let lastActive = -1;
  let stillFired = false;
  let lastTick = 0;
  const tiers = new Set<number>();
  let kills: number[] = [];
  let queue: StoryLine[] = [];
  let convo: Conversation | null = null;

  const setVar = (name: string, value: number | string | boolean): void => {
    story.variablesState.$(name, value);
  };
  const getVar = (name: string): number | boolean | string => {
    const v = story.variablesState.$(name);
    return v as number | boolean | string;
  };

  /** Writes the game's numbers into the ink mirrors. */
  function sync(ctx: StoryContext, station: StationKind | ''): void {
    lastTick = ctx.tick;
    setVar('scene', ctx.scene);
    setVar('station', station);
    setVar('zone', ctx.zone ?? '');
    setVar('depth', ctx.depth);
    setVar('best_depth', ctx.bestDepth);
    setVar('sectors', ctx.sectorsCleared);
    setVar('deaths', ctx.deaths);
    setVar('kills', ctx.kills);
    setVar('compliance', ctx.compliance);
    setVar('friction', ctx.friction);
    setVar('tick', ctx.tick);
  }

  function evalFn(name: string, args: unknown[] = []): number | boolean {
    return story.EvaluateFunction(name, args) as number | boolean;
  }

  /** Runs ink until it needs a choice or ends. Returns lines and choices. */
  function collect(): { lines: StoryLine[]; choices: StoryChoice[] } {
    const lines: StoryLine[] = [];
    while (story.canContinue) {
      const text = (story.Continue() ?? '').trim();
      const tags = story.currentTags;
      if (text === '') continue;
      const line: StoryLine = {
        speaker: tagValue(tags, 'speaker') ?? 'stage',
        line: text,
        id: tagValue(tags, 'line') ?? '',
      };
      const card = tagValue(tags, 'card');
      const sfx = tagValue(tags, 'sfx');
      const mood = tagValue(tags, 'mood');
      if (card !== undefined) line.card = card;
      if (sfx !== undefined) line.sfx = sfx;
      if (mood !== undefined) line.mood = mood;
      lines.push(line);
    }
    const choices: StoryChoice[] = story.currentChoices.map((ch) => ({
      index: ch.index,
      text: ch.text.trim(),
      id: tagValue(ch.tags, 'line') ?? '',
    }));
    return { lines, choices };
  }

  function hasKnot(knot: string): boolean {
    if (!knot) return false;
    return story.KnotContainerWithName(knot) !== null;
  }

  function getVisitCount(path: string): number {
    try {
      return story.state.VisitCountAtPathString(path) ?? 0;
    } catch {
      return 0;
    }
  }

  function visit(knot: string, vars?: Record<string, number>): StoryLine[] {
    setVar('pick', roll(99));
    if (vars) for (const [k, v] of Object.entries(vars)) setVar(k, v);
    story.ChoosePathString(knot);
    return collect().lines;
  }

  function visitKnot(knot: string, station: StationKind | null, onceOnly: boolean): StoryLine[] | null {
    if (!hasKnot(knot)) return null;
    if (onceOnly && getVisitCount(knot) > 0) return null;
    setVar('pick', roll(99));
    story.ChoosePathString(knot);
    const out = collect();
    if (out.lines.length === 0 && out.choices.length === 0) return null;
    if (out.choices.length > 0) {
      convo = {
        chapter: 0,
        station,
        lines: out.lines,
        choices: out.choices,
        closedAt: null,
      };
    }
    return out.lines;
  }

  function greetDefault(station: StationKind): StoryLine[] {
    if (!GREETING_STATIONS.includes(station)) return [];
    return visit(`greet_${station}`);
  }

  function closeStaleConversation(tick: number): void {
    if (convo && convo.closedAt !== null && tick - convo.closedAt >= T.closedConversationSteps) convo = null;
  }

  function startChapter(def: ChapterDef, ctx: StoryContext): StoryLine[] {
    lastChapter = ctx.tick;
    setVar('pick', roll(99));
    story.ChoosePathString(def.knot);
    const out = collect();
    if (def.kind === 'talk' || def.kind === 'finale') {
      convo = {
        chapter: def.n,
        station: def.station ?? null,
        lines: out.lines,
        choices: out.choices,
        closedAt: out.choices.length === 0 ? ctx.tick : null,
      };
      return out.lines;
    }
    if (def.kind === 'take') {
      // The card and the first line now; the rest, one per bark window, inside the sector.
      queue = queue.concat(out.lines.slice(2));
      return out.lines.slice(0, 2);
    }
    return out.lines;
  }

  function trackActivity(events: readonly SimEvent[], tick: number): void {
    for (const e of events) {
      if (ACTIVE.has(e.type)) {
        lastActive = tick;
        stillFired = false;
      }
    }
  }

  function noteVendor(e: Extract<SimEvent, { type: 'vendor' }>): void {
    if (e.action === 'denied') return;
    if (e.action === 'gamble') {
      evalFn('note_trade', ['vending']);
      if (e.item && e.item.kind === 'prop') setVar('vend_bricks', (getVar('vend_bricks') as number) + 1);
      return;
    }
    if (e.station === 'merchant' || e.station === 'gaffer' || e.station === 'supervisor') {
      if (e.action === 'buy' || e.action === 'sell') evalFn('note_trade', [e.station]);
    } else if (e.station === 'proptable') {
      if (e.action === 'scrap' || e.action === 'calibrate' || e.action === 'socket')
        evalFn('note_trade', ['proptable']);
    } else if (e.station === 'dubbing') {
      if (e.action === 'reroll') evalFn('note_trade', ['dubbing']);
    }
  }

  function candidates(events: readonly SimEvent[], ctx: StoryContext): Candidate[] {
    const out: Candidate[] = [];
    const inSector = SECTORS.includes(ctx.scene);
    let k04Eligible = false;
    for (const e of events) {
      switch (e.type) {
        case 'level': {
          lastActive = ctx.tick;
          stillFired = false;
          const knot = ctx.gallery && e.scene === 'foundry' ? undefined : SCENE_KNOTS[e.scene];
          if (knot) out.push({ priority: PRIORITY.scene, knot });
          if (SECTORS.includes(e.scene) && chance(T.scrapChance))
            out.push({ priority: PRIORITY.scrap + 21, knot: 'bark_scrap' });
          k04Eligible = true;
          break;
        }
        case 'wake':
          out.push({ priority: PRIORITY.wake, knot: 'bark_wake' });
          k04Eligible = true;
          break;
        case 'death':
          kills.push(ctx.tick);
          break;
        case 'playerDeath':
          out.push({ priority: PRIORITY.playerDeath, knot: 'bark_player_death' });
          break;
        case 'propBreak':
          if (e.kind.startsWith('camera')) out.push({ priority: PRIORITY.camera, knot: 'bark_camera' });
          break;
        case 'exitOpen':
          out.push({ priority: PRIORITY.exitOpen, knot: 'bark_exit' });
          k04Eligible = true;
          break;
        case 'pickup':
          if (e.what === 'item' && e.item && !tiers.has(e.item.tier)) {
            out.push({ priority: PRIORITY.tierFirst, knot: `bark_tier_${e.item.tier}`, tier: e.item.tier });
          }
          break;
        case 'vendor':
          noteVendor(e);
          if (e.action === 'gamble') {
            if (e.item && e.item.kind === 'prop')
              out.push({ priority: PRIORITY.vendBrick, knot: 'bark_vend_brick' });
            else
              out.push({
                priority: PRIORITY.vendOther,
                knot: 'bark_vend_win',
                vars: { tier: e.item?.tier ?? 1 },
              });
          } else if (e.action === 'denied' && e.station === 'vending') {
            out.push({ priority: PRIORITY.vendOther, knot: 'bark_vend_denied' });
          }
          break;
        default:
          break;
      }
    }
    // Kill streak: five kills inside three seconds, then a cooldown.
    kills = kills.filter((t) => ctx.tick - t <= T.streakWindowSteps);
    if (kills.length >= T.streakKills && ctx.tick - lastStreak >= T.streakCooldownSteps) {
      out.push({ priority: PRIORITY.streak, knot: 'bark_streak', vars: { streak: kills.length } });
    }
    // Standing still inside a sector.
    if (inSector && !stillFired && ctx.tick - lastActive >= T.stillSteps) {
      out.push({
        priority: PRIORITY.still,
        knot: 'bark_still',
        vars: { still_secs: Math.floor((ctx.tick - lastActive) / 60) },
      });
    }
    // K-04's own rare line.
    if (k04Eligible && ctx.tick - lastK04 >= T.k04SpacingSteps && chance(T.k04Chance)) {
      out.push({ priority: PRIORITY.k04, knot: 'bark_k04', k04: true });
    }
    return out;
  }

  function pickBest(list: Candidate[]): Candidate | null {
    if (list.length === 0) return null;
    let top = list[0] as Candidate;
    for (const c of list) if (c.priority > top.priority) top = c;
    const ties = list.filter((c) => c.priority === top.priority);
    return ties.length === 1 ? top : (ties[roll(ties.length - 1)] as Candidate);
  }

  const director: StoryDirector = {
    onEvents(events, ctx) {
      closeStaleConversation(ctx.tick);
      sync(ctx, '');
      if (lastActive < 0) lastActive = ctx.tick;
      trackActivity(events, ctx.tick);
      const list = candidates(events, ctx);
      if (convo) return [];
      const inSector = SECTORS.includes(ctx.scene);
      const waited = ctx.tick - lastBark;
      // A queued line of a found take takes a free window; louder candidates still win.
      if (inSector && queue.length > 0) list.push({ priority: PRIORITY.takeQueue, knot: '' });
      const best = pickBest(list);
      if (!best) return [];
      if (waited < T.windowSteps && best.priority < T.bypassPriority) return [];
      let lines: StoryLine[];
      if (best.knot === '') {
        const next = queue.shift();
        lines = next ? [next] : [];
      } else {
        lines = visit(best.knot, best.vars);
      }
      if (best.tier !== undefined) tiers.add(best.tier);
      if (best.k04) lastK04 = ctx.tick;
      if (best.knot === 'bark_streak') lastStreak = ctx.tick;
      if (best.knot === 'bark_still') stillFired = true;
      if (lines.length > 0) lastBark = ctx.tick;
      return lines;
    },

    greet(station, ctx, knotOverride) {
      closeStaleConversation(ctx.tick);
      if (convo && convo.station === station) return convo.lines;
      if (convo) return [];
      sync(ctx, station);
      let lines: StoryLine[];
      if (knotOverride !== undefined) {
        const target = knotOverride.trim();
        const onceOnly = target !== `greet_${station}`;
        lines = (target ? visitKnot(target, station, onceOnly) : null) ?? greetDefault(station);
      } else {
        let chapterLines: StoryLine[] | null = null;
        for (const def of CHAPTERS) {
          if (def.kind === 'talk' && def.station === station && evalFn('chapter_ready', [def.n]) === true) {
            chapterLines = startChapter(def, ctx);
            break;
          }
        }
        lines = chapterLines ?? greetDefault(station);
      }
      sync(ctx, '');
      return lines;
    },

    speakKnot(knotName, ctx) {
      closeStaleConversation(ctx.tick);
      if (convo) return [];
      const target = knotName.trim();
      if (!target) return [];
      sync(ctx, '');
      const onceOnly = !target.startsWith('bark_') && !target.startsWith('greet_');
      return visitKnot(target, null, onceOnly) ?? [];
    },

    due(ctx) {
      closeStaleConversation(ctx.tick);
      if (convo) return [];
      sync(ctx, '');
      for (const def of CHAPTERS) {
        if (def.kind === 'talk' || def.kind === 'epilogue') continue;
        if (def.kind !== 'finale' && ctx.tick - lastChapter < T.chapterGapSteps) continue;
        if (evalFn('chapter_ready', [def.n]) === true) return startChapter(def, ctx);
      }
      return [];
    },

    conversation() {
      return convo ? { lines: convo.lines, choices: convo.choices } : null;
    },

    choose(index) {
      if (!convo) return;
      if (convo.choices.length === 0) {
        convo = null;
        return;
      }
      if (!convo.choices.some((c) => c.index === index)) return;
      story.ChooseChoiceIndex(index);
      const out = collect();
      convo = {
        ...convo,
        lines: out.lines,
        choices: out.choices,
        closedAt: out.choices.length === 0 ? lastTick : null,
      };
    },

    progress() {
      const pct = evalFn('story_progress') as number;
      return Math.max(0, Math.min(1, pct / 100));
    },

    ending() {
      return String(getVar('ending'));
    },

    collapse() {
      const kind = String(getVar('ending'));
      if (kind !== 'quiet' && kind !== 'courtesy' && kind !== 'audit') return [];
      return visit('bark_collapse');
    },

    seenChapters() {
      const out: number[] = [];
      for (const def of CHAPTERS) {
        if (story.EvaluateFunction('chapter_seen', [def.n]) === true) out.push(def.n);
      }
      return out;
    },

    variable(name) {
      return getVar(name);
    },

    visitCount(path) {
      return getVisitCount(path);
    },

    save() {
      const state: DirectorState = {
        v: 1,
        ink: story.state.ToJson(),
        draws,
        lastBark,
        lastChapter,
        lastK04,
        lastStreak,
        lastActive,
        stillFired,
        tiers: [...tiers].sort((a, b) => a - b),
        kills,
        queue,
        convo,
        tick: lastTick,
      };
      return JSON.stringify(state);
    },

    load(text) {
      const s = JSON.parse(text) as DirectorState;
      if (s.v !== 1) throw new Error(`unknown story save version ${String(s.v)}`);
      story.state.LoadJson(s.ink);
      draws = s.draws;
      lastBark = s.lastBark;
      lastChapter = s.lastChapter;
      lastK04 = s.lastK04;
      lastStreak = s.lastStreak;
      lastActive = s.lastActive;
      stillFired = s.stillFired;
      tiers.clear();
      for (const t of s.tiers) tiers.add(t);
      kills = s.kills;
      queue = s.queue;
      convo = s.convo;
      lastTick = s.tick;
    },
  };
  return director;
}

export interface DebugStorySample {
  choosePath(path: string): void;
  readLines(maxLines: number): string[];
  choices(): string[];
}

/** Isolated ink Story wrapper for the debug library lab. */
export function createDebugStory(storyJson: string): DebugStorySample {
  const story = new Story(storyJson);
  return {
    choosePath: (path) => story.ChoosePathString(path),
    readLines: (maxLines) => {
      const lines: string[] = [];
      while (story.canContinue && lines.length < maxLines) lines.push((story.Continue() ?? '').trim());
      return lines;
    },
    choices: () => story.currentChoices.map((c) => c.text),
  };
}

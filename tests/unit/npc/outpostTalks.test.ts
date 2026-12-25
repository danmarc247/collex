import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createHubInteractionRouter,
  type HubInteractionRouterDeps,
} from '../../../src/game/game/hubInteractionRouter';
import { createNarrator } from '../../../src/game/story/narrator';
import type { StationKind } from '../../../src/shared/worldVocab';
import { createSim, destroySim } from '../../../src/sim/create';
import { OUTPOST_TALKS, outpostTalkAt } from '../../../src/sim/npc/outpostTalks';
import type { SimEvent } from '../../../src/sim/world/events';
import type { Sim } from '../../../src/sim/world/sim';
import { ROUTE, saveAt } from '../fixtures/campaignRoute';

const LATE = ROUTE.filter((stop) => stop.depth >= 2);
const ink = ['act3', 'outpost4', 'outpost5'].map((f) => readFileSync(`story/${f}.ink`, 'utf8')).join('\n');
const json = readFileSync('public/story/collex.json', 'utf8');

/** Every arrival and zone-clear talk written for Outposts III to V, without those at the gate. */
const written = [...ink.matchAll(/^=== (hub[345]_[a-z]+_(?:arrival|[a-z]+_clear)) ===/gm)]
  .map((m) => m[1] as string)
  .filter((knot) => !knot.endsWith('all_zones_clear'));

/** Opens a station again and again and lists the talks in the order they come. */
function tellAll(depth: number, station: string, cleared: readonly string[], seen = new Set<string>()) {
  const told: string[] = [];
  for (let talk = outpostTalkAt(depth, station, cleared, seen); talk && told.length < 20; ) {
    seen.add(talk.id);
    told.push(talk.inkKnot);
    talk = outpostTalkAt(depth, station, cleared, seen);
  }
  return told;
}

const sims: Sim[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});

function hubAt(depth: number) {
  const sim = createSim({ seed: 7, scene: 'hub', save: saveAt(depth) });
  sims.push(sim);
  return sim;
}

describe('talks of Outposts III to V', () => {
  test('every talk that is written has a place where it is told, once', () => {
    const told = LATE.flatMap(({ depth, zones }) =>
      Object.keys(OUTPOST_TALKS[depth] ?? {}).flatMap((station) =>
        tellAll(
          depth,
          station,
          zones.map((z) => z.id),
        ),
      ),
    );
    expect(written.length).toBeGreaterThan(25);
    expect([...told].sort()).toEqual([...written].sort());
  });

  test.each(LATE)(
    '$name: only arrivals before a Zone is cleared, and a report belongs to its Zone',
    (stop) => {
      const { depth, zones } = stop;
      for (const station of Object.keys(OUTPOST_TALKS[depth] ?? {})) {
        expect(tellAll(depth, station, []).every((knot) => knot.endsWith('_arrival'))).toBe(true);
        const reports = zones.map(({ id }) =>
          tellAll(depth, station, [id]).filter((k) => k.endsWith('_clear')),
        );
        for (const told of reports) expect(told.length).toBeLessThanOrEqual(1);
        expect(new Set(reports.flat()).size).toBe(reports.flat().length);
      }
    },
  );

  test('the arrival comes before the reports, also when Zones are already cleared', () => {
    expect(tellAll(3, 'supervisor', ['white_void', 'schematic_vellum'])).toEqual([
      'hub4_philippa_arrival',
      'hub4_philippa_void_clear',
      'hub4_philippa_vellum_clear',
    ]);
  });

  test('other outposts and unknown stations have none here', () => {
    expect(outpostTalkAt(0, 'merchant', [], new Set())).toBeNull();
    expect(outpostTalkAt(1, 'merchant', [], new Set())).toBeNull();
    expect(outpostTalkAt(3, 'toString', [], new Set())).toBeNull();
    expect(outpostTalkAt(3, 'gate', ['white_void'], new Set())).toBeNull();
  });
});

describe('opening a station in Outposts III to V', () => {
  function open(depth: number, over: Partial<HubInteractionRouterDeps> = {}) {
    const sim = hubAt(depth);
    const narrator = createNarrator(json, 7, null);
    const opened: string[] = [];
    const say = (what: string) => vi.fn(() => void opened.push(what));
    const hud = {
      setOutpostPanelCallbacks: vi.fn(),
      capturesInput: () => false,
      toggleCalibrationBench: say('calibration'),
      updateCalibrationBench: vi.fn(),
      toggleStash: say('stash'),
      updateStash: vi.fn(),
      toggleBounties: say('bounties'),
      updateBounties: vi.fn(),
      toggleTelemetryWall: say('telemetry'),
      updateTelemetryWall: vi.fn(),
    } as unknown as HubInteractionRouterDeps['hud'];
    const knots: (string | undefined)[] = [];
    const seenBeatIds = new Set<string>();
    const router = createHubInteractionRouter({
      sim,
      hud,
      openStationPanel: (station: StationKind) => opened.push(station),
      seenBeatIds,
      greetOperator: (station, knot) => {
        knots.push(knot);
        return narrator.greet(sim, station, knot);
      },
      hasActiveConversation: () => narrator.conversation() !== null,
      storyEnding: () => '',
      ...over,
    } as HubInteractionRouterDeps);
    return { router, narrator, opened, knots, seenBeatIds };
  }

  test.each(LATE)('$name: the arrival is a talk with three answers, then the panel opens', ({ depth }) => {
    const { router, narrator, opened, knots, seenBeatIds } = open(depth);
    router.openHubStation('merchant', false);
    expect(knots).toEqual([`hub${depth + 1}_pell_arrival`]);
    expect(narrator.conversation()?.choices).toHaveLength(3);
    expect(opened).toEqual([]);
    router.syncConversationHandoff(narrator.conversation());
    router.syncConversationHandoff(null);
    expect(opened).toEqual(['merchant']);
    expect([...seenBeatIds]).toEqual([`hub${depth + 1}_pell_arrival`]);
  });

  test.each(['merchant', 'gaffer', 'supervisor'] as const)(
    'the %s talks once, and opens the same thing after the talk as on later visits',
    (station) => {
      const { router, knots, opened } = open(3, { hasActiveConversation: () => false });
      router.openHubStation(station, false);
      const afterTalk = opened.splice(0);
      router.openHubStation(station, false);
      expect(knots.filter((k) => k?.endsWith('_arrival'))).toHaveLength(1);
      expect(afterTalk.length).toBeGreaterThan(0);
      expect(opened).toEqual(afterTalk);
    },
  );

  test('after an ending the closing talks play and none of these', () => {
    const { router, knots } = open(3, { storyEnding: () => 'quiet' });
    router.openHubStation('merchant', false);
    expect(knots).toEqual(['post_story_hub4_pell']);
  });
});

describe('the line on entering the Foundry', () => {
  const root = (JSON.parse(json.replace(/^\uFEFF/, '')) as { root: unknown[] }).root;
  const foundry = JSON.stringify((root.at(-1) as Record<string, unknown>).bark_scene_foundry);
  const plays = (tilesetId: string) => {
    const sim = createSim({ seed: 7, scene: 'foundry' });
    sims.push(sim);
    (sim.level as { tilesetId?: string }).tilesetId = tilesetId;
    const lines = createNarrator(json, 7, null).update(sim, [
      { type: 'level', scene: 'foundry', depth: 1 } as unknown as SimEvent,
    ]);
    return lines.some((l) => foundry.includes(JSON.stringify(l.line).slice(1, -1)));
  };

  test('is for Sector II only', () => {
    expect(plays('sodium_lightbox')).toBe(true);
    for (const zone of ['bloom_gallery', 'white_void', 'splintered_web'])
      expect(plays(zone), zone).toBe(false);
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { compileStory, lintSources, OUT_FILE, readSources } from '../../../scripts/story-build.mjs';
import { createNarrator, type StoryNarrator } from '../../../src/game/story/narrator';
import { createSim, destroySim } from '../../../src/sim/create';
import { worldToHex } from '../../../src/sim/hex';
import { buildLevel, validateLevel } from '../../../src/sim/level';
import {
  getGalleryNpcByStation,
  getOutpost03StationStandard,
  HUB_GALLERY,
  isLegacyOutpost03StationReplaced,
  OUTPOST_03_GALLERY_CAST,
  OUTPOST_03_STATION_STANDARD,
} from '../../../src/sim/level/hubs/hub_gallery';
import type { HubStationKind } from '../../../src/sim/level/hubs/types';
import { LevelSchema, Tile } from '../../../src/sim/level/schema';
import { Clock, Run } from '../../../src/sim/traits';
import { walk } from '../story/helpers';

const compiledStoryJson = readFileSync(resolve(OUT_FILE), 'utf8');

const HUB3_KNOTS = [
  'hub3_solis_arrival',
  'hub3_pell_arrival',
  'hub3_philippa_arrival',
  'hub3_solis_bloom_clear',
  'hub3_odalys_bloom_clear',
  'hub3_philippa_bloom_clear',
  'hub3_teddy_triptych_clear',
  'hub3_pell_triptych_clear',
  'hub3_philippa_triptych_clear',
  'hub3_solis_prism_clear',
  'hub3_ludo_all_zones_clear',
  'hub3_odalys_post_story',
  'hub3_teddy_post_story',
] as const;

const FORBIDDEN_TONE_TERMS =
  /\b(greenroom|director|directorate|soundstage|movie|cut|take|sword|magic|spell|wizard|sorcery|arcane|halberd|spear|pike|lance|knight|king|queen|throne|dungeon|ritual|shrine|altar|relic|blessing|curse|installment|class)\b/i;

function completeConversation(narrator: StoryNarrator, choiceIndex = 0): void {
  let guard = 0;
  while (narrator.conversation() && guard++ < 20) {
    const conv = narrator.conversation();
    if (!conv) break;
    narrator.choose(conv.choices[choiceIndex]?.index ?? 0);
  }
}

describe('Outpost III (hub_gallery) stations, cast & deterministic coordinates', () => {
  test('every station in OUTPOST_03_STATION_STANDARD matches actual HUB_GALLERY cells and is seed-deterministic', () => {
    const levelA = buildLevel('hub', 7, 2);
    const levelB = buildLevel('hub', 999, 2);

    expect(levelA.theme).toBe('hub');
    expect(levelA.depth).toBe(2);
    expect(HUB_GALLERY.id).toBe('hub_gallery');
    expect(HUB_GALLERY.sector).toBe(3);
    expect(HUB_GALLERY.label).toBe('OUTPOST III // OPTIC SANCTUARY');
    expect(LevelSchema.safeParse(levelA).success).toBe(true);
    expect(validateLevel(levelA)).toEqual({ ok: true, errors: [] });

    // Seed never alters hub station coordinates.
    expect(levelA.stations).toEqual(levelB.stations);
    expect(levelA.stations).toHaveLength(7);

    const npcCells = new Set<string>();
    for (const station of levelA.stations) {
      const kind = station.kind as HubStationKind;
      const { col, row } = worldToHex(station.x, station.z);
      const spec = getOutpost03StationStandard(kind);
      expect([col, row], `${kind} station cell coordinate`).toEqual([...spec.cell]);

      // NPC standing cell must be walkable floor adjacent (Manhattan distance 1) to the station.
      const [npcCol, npcRow] = spec.npcCell;
      expect(Math.abs(npcCol - col) + Math.abs(npcRow - row), `${kind} npcCell adjacency`).toBe(1);
      const tile = levelA.tiles[npcRow * levelA.w + npcCol];
      expect(tile, `${kind} npcCell walkable`).toBe(Tile.FLOOR);
      npcCells.add(`${npcCol},${npcRow}`);
    }
    expect(npcCells.size).toBe(7);
  });

  test('maps all 7 standardized Outpost III stations (Transit Gate, Calibration Bench, Stash Vault, Bounty Board, Telemetry Wall, Supply Vendor, Modding Workbench)', () => {
    expect(getOutpost03StationStandard('merchant').role).toBe('supply_vendor');
    expect(getOutpost03StationStandard('merchant').panelTarget).toBe('station');
    expect(getOutpost03StationStandard('merchant').displayLabel).toContain('SUPPLY VENDOR');

    expect(getOutpost03StationStandard('gaffer').role).toBe('calibration_bench');
    expect(getOutpost03StationStandard('gaffer').panelTarget).toBe('station');
    expect(getOutpost03StationStandard('gaffer').displayLabel).toContain('CALIBRATION BENCH');

    expect(getOutpost03StationStandard('supervisor').role).toBe('bounty_board');
    expect(getOutpost03StationStandard('supervisor').panelTarget).toBe('hubBountyPanel');
    expect(getOutpost03StationStandard('supervisor').displayLabel).toContain('BOUNTY BOARD');

    expect(OUTPOST_03_STATION_STANDARD.vending.role).toBe('stash_vault');
    expect(OUTPOST_03_STATION_STANDARD.vending.panelTarget).toBe('stashPanel');
    expect(OUTPOST_03_STATION_STANDARD.vending.replacesLegacyKind).toBe('vending');
    expect(OUTPOST_03_STATION_STANDARD.vending.displayLabel).toContain('STASH VAULT');

    expect(OUTPOST_03_STATION_STANDARD.proptable.role).toBe('modding_workbench');
    expect(OUTPOST_03_STATION_STANDARD.proptable.panelTarget).toBe('stashPanel');
    expect(OUTPOST_03_STATION_STANDARD.proptable.replacesLegacyKind).toBe('proptable');
    expect(OUTPOST_03_STATION_STANDARD.proptable.displayLabel).toContain('MODDING WORKBENCH');

    expect(OUTPOST_03_STATION_STANDARD.dubbing.role).toBe('telemetry_wall');
    expect(OUTPOST_03_STATION_STANDARD.dubbing.panelTarget).toBe('telemetryWallPanel');
    expect(OUTPOST_03_STATION_STANDARD.dubbing.replacesLegacyKind).toBe('dubbing');
    expect(OUTPOST_03_STATION_STANDARD.dubbing.displayLabel).toContain('TELEMETRY WALL');

    expect(getOutpost03StationStandard('gate').role).toBe('transit_gate');
    expect(getOutpost03StationStandard('gate').panelTarget).toBe('station');
    expect(getOutpost03StationStandard('gate').displayLabel).toContain('TRANSIT GATE');

    expect(isLegacyOutpost03StationReplaced('vending')).toBe(true);
    expect(isLegacyOutpost03StationReplaced('proptable')).toBe(true);
    expect(isLegacyOutpost03StationReplaced('dubbing')).toBe(true);
    expect(isLegacyOutpost03StationReplaced('merchant')).toBe(false);
    expect(isLegacyOutpost03StationReplaced('gaffer')).toBe(false);
    expect(isLegacyOutpost03StationReplaced('supervisor')).toBe(false);
    expect(isLegacyOutpost03StationReplaced('gate')).toBe(false);
  });

  test('binds the canonical Gallery NPC cast with unique callsigns, npcCells, and specialist roles', () => {
    const expectedCast: Record<HubStationKind, { name: string; callsign: string }> = {
      merchant: { name: 'Pell Hargreave', callsign: 'QM-03' },
      gaffer: { name: 'Dr. Maren Solis', callsign: 'OPT-03' },
      supervisor: { name: 'Philippa Marrow', callsign: 'ARC-03' },
      vending: { name: 'Sunil Abernathy-Kowal', callsign: 'LOG-03' },
      proptable: { name: 'Odalys Frame', callsign: 'MOD-03' },
      dubbing: { name: 'Teddy Vasquez-Moll', callsign: 'TEL-03' },
      gate: { name: 'Ludo Fennimore', callsign: 'GATE-03' },
    };

    const callsigns = new Set<string>();
    const names = new Set<string>();
    const specialistRoles = new Set<string>();

    for (const [kind, expected] of Object.entries(expectedCast) as [
      HubStationKind,
      { name: string; callsign: string },
    ][]) {
      const cast = getGalleryNpcByStation(kind);
      const std = getOutpost03StationStandard(kind);
      expect(cast.npcName).toBe(expected.name);
      expect(cast.callsign).toBe(expected.callsign);
      expect(std.npcName).toBe(expected.name);
      expect(std.callsign).toBe(expected.callsign);
      expect(std.npcCell).toEqual(cast.npcCell);
      expect(std.displayLabel.toUpperCase()).toContain(expected.name.toUpperCase());
      callsigns.add(cast.callsign);
      names.add(cast.npcName);
      if (cast.galleryOperatorRole) specialistRoles.add(cast.galleryOperatorRole);
    }

    expect(callsigns.size).toBe(7);
    expect(names.size).toBe(7);
    expect([...specialistRoles].sort()).toEqual([
      'chassis_rigger',
      'optics_calibrator',
      'records_auditor',
      'supply_vendor',
    ]);
  });
});

describe('Outpost III reactive hub3_* Ink knots in story/act3.ink', () => {
  test('story sources pass lint, compile cleanly, and match public/story/collex.json', () => {
    const files = readSources();
    expect(lintSources(files)).toEqual([]);
    const compiled = compileStory(files);
    expect(compiled.errors).toEqual([]);
    expect(compiled.warnings).toEqual([]);
    expect(JSON.parse(compiledStoryJson)).toEqual(JSON.parse(compiled.json));
  });

  test('every cast-referenced hub3_* knot walks cleanly across all 3 choices with pure hard sci-fi diction', () => {
    const referencedKnots = Object.values(OUTPOST_03_GALLERY_CAST).flatMap((m) => m.reactiveKnots);
    expect(new Set(referencedKnots)).toEqual(new Set(HUB3_KNOTS));

    for (const knot of HUB3_KNOTS) {
      const walked = walk(knot, {});
      expect(walked.badLines, `${knot} should have no untagged lines`).toEqual([]);
      expect(walked.terminals, `${knot} should have 3 choice paths`).toHaveLength(3);
      for (const terminal of walked.terminals) {
        expect(terminal.texts.length).toBeGreaterThan(0);
        for (const text of terminal.texts) {
          expect(text, `${knot}: ${text}`).not.toMatch(FORBIDDEN_TONE_TERMS);
        }
      }
    }
  });

  test('every hub3_* knot dispatches via narrator.greet(sim, station, knot) and does not replay once exhausted', () => {
    for (const member of Object.values(OUTPOST_03_GALLERY_CAST)) {
      for (const knot of member.reactiveKnots) {
        const sim = createSim({ seed: 7, scene: 'hub', depth: 2 });
        try {
          const run = sim.world.get(Run);
          if (!run) throw new Error('missing Run trait');
          sim.world.set(Run, { ...run, sectorsCleared: 2 });
          sim.world.set(Clock, { tick: 1200 });

          const narrator = createNarrator(compiledStoryJson, 7, null);
          const lines = narrator.greet(sim, member.stationKind, knot);
          expect(lines.length, `${knot} initial lines`).toBeGreaterThan(0);

          const conv = narrator.conversation();
          expect(conv, `${knot} should open interactive conversation`).not.toBeNull();
          expect(conv?.choices).toHaveLength(3);
          expect(conv?.lines.some((l) => l.speaker === member.speakerId)).toBe(true);

          completeConversation(narrator, 0);
          expect(narrator.conversation()).toBeNull();

          // Exhausted knot falls back to standard greeting rather than replaying.
          sim.world.set(Clock, { tick: 1260 });
          const replay = narrator.greet(sim, member.stationKind, knot);
          expect(replay.map((l) => l.line)).not.toEqual(lines.map((l) => l.line));
          expect(narrator.conversation()).toBeNull();
        } finally {
          destroySim(sim);
        }
      }
    }
  });

  test('Sector III milestone knots cover bloom_gallery, triptych_monolith, polarized_prism Outpost IV auth, and post-story beats', () => {
    const sim = createSim({ seed: 19, scene: 'hub', depth: 2 });
    try {
      sim.world.set(Clock, { tick: 1400 });
      const narrator = createNarrator(compiledStoryJson, 19, null);

      const bloomLines = narrator.greet(sim, 'gaffer', 'hub3_solis_bloom_clear');
      expect(bloomLines.map((l) => l.line).join(' ')).toMatch(/Ultraviolet Choreographer/i);
      completeConversation(narrator, 0);

      sim.world.set(Clock, { tick: 1460 });
      const triptychLines = narrator.greet(sim, 'dubbing', 'hub3_teddy_triptych_clear');
      expect(triptychLines.map((l) => l.line).join(' ')).toMatch(/Quarters 4-K/i);
      completeConversation(narrator, 0);

      sim.world.set(Clock, { tick: 1520 });
      const ludoLines = narrator.greet(sim, 'gate', 'hub3_ludo_all_zones_clear');
      expect(ludoLines.map((l) => l.line).join(' ')).toMatch(/Chrome Dreadnought/i);
      expect(ludoLines.map((l) => l.line).join(' ')).toMatch(/Outpost IV/i);
      completeConversation(narrator, 0);

      sim.world.set(Clock, { tick: 1580 });
      const postStoryLines = narrator.greet(sim, 'dubbing', 'hub3_teddy_post_story');
      expect(postStoryLines.map((l) => l.line).join(' ')).toMatch(/twenty-eight-hertz/i);
      completeConversation(narrator, 0);
    } finally {
      destroySim(sim);
    }
  });
});

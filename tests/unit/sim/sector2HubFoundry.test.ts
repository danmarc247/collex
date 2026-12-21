import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { compileStory, lintSources, OUT_FILE, readSources } from '../../../scripts/story-build.mjs';
import { createNarrator, type StoryNarrator } from '../../../src/game/story/narrator';
import { noActions } from '../../../src/sim/actions';
import type { Sector2ProgressionOps } from '../../../src/sim/content/contracts';
import { getSectorOps } from '../../../src/sim/content/registry';
import { createSim, destroySim } from '../../../src/sim/create';
import { worldToHex } from '../../../src/sim/hex';
import { buildLevel, validateLevel } from '../../../src/sim/level';
import {
  getFoundryNpcByStation,
  getOutpost02StationStandard,
  HUB_FOUNDRY,
  isLegacyOutpost02StationReplaced,
  OUTPOST_02_FOUNDRY_CAST,
  OUTPOST_02_STATION_STANDARD,
} from '../../../src/sim/level/hubs/hub_foundry';
import type { HubStationKind } from '../../../src/sim/level/hubs/types';
import { LevelSchema } from '../../../src/sim/level/schema';
import {
  ACT2_OPERATOR_BEATS,
  getOutpost2BeaconStates,
  resolveOperatorInteraction,
} from '../../../src/sim/npc/hubInteractionRouter';
import { step } from '../../../src/sim/step';
import { Clock, Inventory, Run } from '../../../src/sim/traits';
import { walk } from '../story/helpers';

const compiledStoryJson = readFileSync(resolve(OUT_FILE), 'utf8');

const HUB2_KNOTS = [
  'hub2_pell_arrival',
  'hub2_marguerite_arrival',
  'hub2_philippa_arrival',
  'hub2_pell_sodium_clear',
  'hub2_marguerite_sodium_clear',
  'hub2_philippa_sodium_clear',
  'hub2_odalys_ferrofluid_clear',
  'hub2_teddy_ferrofluid_clear',
  'hub2_philippa_ferrofluid_clear',
  'hub2_marguerite_amber_clear',
  'hub2_ludo_all_zones_clear',
] as const;

const FORBIDDEN_TONE_TERMS =
  /\b(greenroom|director|directorate|soundstage|movie|cut|take|sword|magic|spell|wizard|sorcery|arcane|halberd|spear|pike|lance|knight|king|queen|throne|dungeon|ritual|shrine|altar|relic|blessing|curse)\b/i;

function completeConversation(narrator: StoryNarrator, choiceIndex = 0): void {
  let guard = 0;
  while (narrator.conversation() && guard++ < 20) {
    const conv = narrator.conversation();
    if (!conv) break;
    narrator.choose(conv.choices[choiceIndex]?.index ?? 0);
  }
}

describe('Outpost II (hub_foundry) Decision A4 station standardization', () => {
  test('every station in OUTPOST_02_STATION_STANDARD matches actual HUB_FOUNDRY station cells', () => {
    const level = buildLevel('hub', 7, 1);
    expect(level.theme).toBe('hub');
    expect(level.depth).toBe(1);
    expect(HUB_FOUNDRY.id).toBe('hub_foundry');
    expect(HUB_FOUNDRY.label).toBe('OUTPOST II // SODIUM SANCTUARY');
    expect(LevelSchema.safeParse(level).success).toBe(true);
    expect(validateLevel(level)).toEqual({ ok: true, errors: [] });

    expect(level.stations).toHaveLength(7);
    for (const station of level.stations) {
      const kind = station.kind as HubStationKind;
      const { col, row } = worldToHex(station.x, station.z);
      const spec = getOutpost02StationStandard(kind);
      expect([col, row], `${kind} cell coordinate`).toEqual([...spec.cell]);
    }
  });

  test('standardizes legacy vending/proptable/dubbing slots to Stash Locker & Proving Bay Target Console', () => {
    expect(OUTPOST_02_STATION_STANDARD.vending.role).toBe('stash_locker');
    expect(OUTPOST_02_STATION_STANDARD.vending.panelTarget).toBe('stashPanel');
    expect(OUTPOST_02_STATION_STANDARD.vending.replacesLegacyKind).toBe('vending');
    expect(OUTPOST_02_STATION_STANDARD.vending.displayLabel).toContain('STASH LOCKER');

    expect(OUTPOST_02_STATION_STANDARD.proptable.role).toBe('stash_locker');
    expect(OUTPOST_02_STATION_STANDARD.proptable.panelTarget).toBe('stashPanel');
    expect(OUTPOST_02_STATION_STANDARD.proptable.replacesLegacyKind).toBe('proptable');
    expect(OUTPOST_02_STATION_STANDARD.proptable.displayLabel).toContain('STASH LOCKER');

    expect(OUTPOST_02_STATION_STANDARD.dubbing.role).toBe('proving_target_console');
    expect(OUTPOST_02_STATION_STANDARD.dubbing.panelTarget).toBe('provingConsole');
    expect(OUTPOST_02_STATION_STANDARD.dubbing.replacesLegacyKind).toBe('dubbing');
    expect(OUTPOST_02_STATION_STANDARD.dubbing.displayLabel).toContain('PROVING BAY');

    expect(getOutpost02StationStandard('merchant').role).toBe('quartermaster');
    expect(getOutpost02StationStandard('gaffer').role).toBe('optics_calibration');
    expect(getOutpost02StationStandard('supervisor').panelTarget).toBe('hubBountyPanel');
    expect(getOutpost02StationStandard('gate').role).toBe('warp_gate');

    expect(isLegacyOutpost02StationReplaced('vending')).toBe(true);
    expect(isLegacyOutpost02StationReplaced('proptable')).toBe(true);
    expect(isLegacyOutpost02StationReplaced('dubbing')).toBe(true);
    expect(isLegacyOutpost02StationReplaced('merchant')).toBe(false);
    expect(isLegacyOutpost02StationReplaced('gaffer')).toBe(false);
    expect(isLegacyOutpost02StationReplaced('supervisor')).toBe(false);
    expect(isLegacyOutpost02StationReplaced('gate')).toBe(false);
  });

  test('binds the canonical Lore Bible Foundry NPC cast with unique callsigns and specialist roles', () => {
    const expectedCast: Record<HubStationKind, { name: string; callsign: string }> = {
      merchant: { name: 'Pell Hargreave', callsign: 'QM-02' },
      gaffer: { name: 'Marguerite Okonkwo-Bell', callsign: 'OPT-02' },
      supervisor: { name: 'Philippa Marrow', callsign: 'ARC-02' },
      vending: { name: 'Sunil Abernathy-Kowal', callsign: 'LOG-02' },
      proptable: { name: 'Odalys Frame', callsign: 'ARM-02' },
      dubbing: { name: 'Teddy Vasquez-Moll', callsign: 'PRV-02' },
      gate: { name: 'Ludo Fennimore', callsign: 'GATE-02' },
    };

    const callsigns = new Set<string>();
    const names = new Set<string>();
    const specialistRoles = new Set<string>();

    for (const [kind, expected] of Object.entries(expectedCast) as [
      HubStationKind,
      { name: string; callsign: string },
    ][]) {
      const cast = getFoundryNpcByStation(kind);
      const std = getOutpost02StationStandard(kind);
      expect(cast.npcName).toBe(expected.name);
      expect(cast.callsign).toBe(expected.callsign);
      expect(std.npcName).toBe(expected.name);
      expect(std.callsign).toBe(expected.callsign);
      expect(std.displayLabel.toUpperCase()).toContain(expected.name.toUpperCase());
      callsigns.add(cast.callsign);
      names.add(cast.npcName);
      if (cast.foundryOperatorRole) specialistRoles.add(cast.foundryOperatorRole);
    }

    expect(callsigns.size).toBe(7);
    expect(names.size).toBe(7);
    expect([...specialistRoles].sort()).toEqual([
      'armor_smith',
      'furnace_calibrator',
      'supply_quartermaster',
    ]);
  });
});

describe('Outpost II reactive hub2_* Ink knots in story/act2.ink', () => {
  test('story sources pass lint, compile cleanly, and match public/story/collex.json', () => {
    const files = readSources();
    expect(lintSources(files)).toEqual([]);
    const compiled = compileStory(files);
    expect(compiled.errors).toEqual([]);
    expect(compiled.warnings).toEqual([]);
    expect(JSON.parse(compiledStoryJson)).toEqual(JSON.parse(compiled.json));
  });

  test('every cast-referenced hub2_* knot walks cleanly across all 3 choices with pure hard sci-fi diction', () => {
    const referencedKnots = Object.values(OUTPOST_02_FOUNDRY_CAST).flatMap((m) => m.reactiveKnots);
    expect(new Set(referencedKnots)).toEqual(new Set(HUB2_KNOTS));

    for (const knot of HUB2_KNOTS) {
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

  test('every hub2_* knot dispatches via narrator.greet(sim, station, knot) and does not replay once exhausted', () => {
    for (const member of Object.values(OUTPOST_02_FOUNDRY_CAST)) {
      for (const knot of member.reactiveKnots) {
        const sim = createSim({ seed: 7, scene: 'hub', depth: 1 });
        try {
          const run = sim.world.get(Run);
          if (!run) throw new Error('missing Run trait');
          sim.world.set(Run, { ...run, sectorsCleared: 1 });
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

  test('Sector II telemetry anomalies set noticed_serials and challenged_telemetry flags', () => {
    const sim = createSim({ seed: 13, scene: 'hub', depth: 1 });
    try {
      sim.world.set(Clock, { tick: 1400 });
      const narrator = createNarrator(compiledStoryJson, 13, null);

      const pellLines = narrator.greet(sim, 'merchant', 'hub2_pell_sodium_clear');
      expect(pellLines.map((l) => l.line).join(' ')).toMatch(/identical batch serial hash/i);
      completeConversation(narrator, 0);

      sim.world.set(Clock, { tick: 1460 });
      const philippaLines = narrator.greet(sim, 'supervisor', 'hub2_philippa_sodium_clear');
      expect(philippaLines.map((l) => l.line).join(' ')).toMatch(/Ordinance One Hundred Fourteen/i);
      completeConversation(narrator, 0);

      sim.world.set(Clock, { tick: 1520 });
      const ludoLines = narrator.greet(sim, 'gate', 'hub2_ludo_all_zones_clear');
      expect(ludoLines.map((l) => l.line).join(' ')).toMatch(/Cobalt Leviathan/i);
      completeConversation(narrator, 0);
    } finally {
      destroySim(sim);
    }
  });

  test('ACT2_OPERATOR_BEATS routes Outpost II beacons & zone-clear progressions at hubDepth 1', () => {
    expect(ACT2_OPERATOR_BEATS.length).toBeGreaterThanOrEqual(HUB2_KNOTS.length);
    const seen = new Set<string>();
    const initialBeacons = getOutpost2BeaconStates({
      seenBeatIds: seen,
      clearedZones: [],
      deaths: 0,
      hubDepth: 1,
    });
    expect(initialBeacons.merchant.hasUnread).toBe(true);
    expect(initialBeacons.gaffer.hasUnread).toBe(true);
    expect(initialBeacons.supervisor.hasUnread).toBe(true);

    const firstMerchant = resolveOperatorInteraction('merchant', {
      seenBeatIds: seen,
      clearedZones: [],
      deaths: 0,
      hubDepth: 1,
    });
    expect(firstMerchant.mode).toBe('dialogue');
    if (firstMerchant.mode === 'dialogue') {
      expect(firstMerchant.beat.inkKnot).toBe('hub2_pell_arrival');
      seen.add(firstMerchant.beat.id);
    }

    const exhaustedMerchant = resolveOperatorInteraction('merchant', {
      seenBeatIds: seen,
      clearedZones: [],
      deaths: 0,
      hubDepth: 1,
    });
    expect(exhaustedMerchant.mode).toBe('activity');

    const sodiumClearMerchant = resolveOperatorInteraction('merchant', {
      seenBeatIds: seen,
      clearedZones: ['sodium_lightbox'],
      deaths: 0,
      hubDepth: 1,
    });
    expect(sodiumClearMerchant.mode).toBe('dialogue');
    if (sodiumClearMerchant.mode === 'dialogue') {
      expect(sodiumClearMerchant.beat.inkKnot).toBe('hub2_pell_sodium_clear');
    }
  });

  test('live Outpost II hub operator interaction advances restock tier 1 -> 2 and unlocks Tier 2 consumables', () => {
    const sim = createSim({ seed: 7, scene: 'hub', depth: 1 });
    try {
      const ops2 = getSectorOps('sector2') as Sector2ProgressionOps | undefined;
      expect(ops2).toBeDefined();
      if (!ops2) return;

      const invBefore = sim.world.get(Inventory);
      expect(invBefore).toBeDefined();
      if (invBefore) {
        sim.world.set(Inventory, {
          ...invBefore,
          currencies: { ...invBefore.currencies, scrip: 500 },
        });
      }

      const initialHud = ops2.getOutpost2HubHudState(sim);
      expect(initialHud.restockTier).toBe(1);
      expect(initialHud.unlockedConsumableIds).not.toContain('ferro_traction_cleats');

      const a = noActions();
      a.commands.push({ type: 'outpost2_upgrade_restock' });
      step(sim, a);

      const updatedHud = ops2.getOutpost2HubHudState(sim);
      expect(updatedHud.restockTier).toBe(2);
      expect(updatedHud.unlockedConsumableIds).toContain('ferro_traction_cleats');
      expect(updatedHud.unlockedConsumableIds).toContain('cryo_sodium_canister');
      const invAfter = sim.world.get(Inventory);
      expect(invAfter?.currencies.scrip).toBeLessThan(500);
      expect(sim.events.some((e) => e.type === 'outpost_service' && e.action === 'restock_tier')).toBe(true);
    } finally {
      destroySim(sim);
    }
  });
});

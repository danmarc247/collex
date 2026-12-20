import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BESTIARY_CATALOG,
  BESTIARY_CATALOG_IDS,
  BESTIARY_UNLOCK_THRESHOLDS,
  CODEX_ARCHIVE_VERSION,
  CODEX_ITEM_CATALOG,
  CODEX_ITEM_CATALOG_IDS,
  CodexArchiveSchema,
  createCodexArchive,
  getBestiaryDossier,
  getCodexCompletionSummary,
  getTelemetryLogEntry,
  getWeaponCodexEntry,
  listBestiaryDossiers,
  listTelemetryLogEntries,
  listWeaponCodexEntries,
  markTelemetryLogRead,
  nextBestiaryThreshold,
  parseCodexArchive,
  parseCodexArchiveOrDefault,
  recordEnemyKill,
  recordEnemyWeakness,
  recordItemDiscovery,
  recordTelemetryLog,
  resolveBestiaryTier,
  serializeCodexArchive,
  TELEMETRY_LOG_CATALOG,
  TELEMETRY_LOG_CATALOG_IDS,
  unlockLoreForSector1Progress,
} from '../../../src/sim/lore/codexArchive';

const BANNED_COPY_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema|magic|spell|mana|wizard|sorcery|arcane|enchant|curse|alchemy|dragon|demon|elf|orc|goblin|ritual|mystic|rune|wraith|seraph)\b/i;

describe('Codex Bestiary & Telemetry Archive (src/sim/lore/codexArchive.ts)', () => {
  describe('Pure sim & hard sci-fi copy constraints', () => {
    it('contains zero Three.js, DOM, wall-clock, or ambient RNG references', () => {
      const src = readFileSync(resolve(process.cwd(), 'src/sim/lore/codexArchive.ts'), 'utf8');
      expect(src).not.toMatch(/from\s+['"]three/);
      expect(src).not.toMatch(/\b(document|window|navigator|HTMLElement)\b/);
      expect(src).not.toMatch(/\b(Math\.random|Date\.now|performance\.now)\b/);
    });

    it('uses 100% grounded hard sci-fi copy with zero banned film-set or fantasy terms', () => {
      for (const spec of Object.values(BESTIARY_CATALOG)) {
        const text = [
          spec.designation,
          spec.name,
          spec.silhouetteSummary,
          ...spec.weakpoints,
          spec.telemetryProvenance,
        ].join(' ');
        expect(BANNED_COPY_TERMS.test(text), `Banned term in bestiary entry ${spec.id}`).toBe(false);
      }

      for (const spec of Object.values(CODEX_ITEM_CATALOG)) {
        const text = [spec.name, spec.manufacturer, spec.summary, spec.lore].join(' ');
        expect(BANNED_COPY_TERMS.test(text), `Banned term in item entry ${spec.id}`).toBe(false);
      }

      for (const spec of Object.values(TELEMETRY_LOG_CATALOG)) {
        const text = [spec.sectorCode, spec.channel, spec.title, spec.transcript].join(' ');
        expect(BANNED_COPY_TERMS.test(text), `Banned term in telemetry log ${spec.id}`).toBe(false);
      }
    });
  });

  describe('Bestiary Tracking & Tiered Dossier Thresholds', () => {
    it('increments bestiary counter deterministically when recording enemy kills (spec scenario: scout-drone)', () => {
      let archive = createCodexArchive();
      expect(getBestiaryDossier(archive, 'scout-drone').kills).toBe(0);
      expect(getBestiaryDossier(archive, 'scout-drone').tier).toBe('locked');

      const res = recordEnemyKill(archive, 'scout-drone', { tick: 120 });
      archive = res.state;
      expect(res.changed).toBe(true);
      expect(res.entry?.kills).toBe(1);
      expect(res.previousTier).toBe('locked');
      expect(res.currentTier).toBe('silhouette');
      expect(res.newlyUnlockedTiers).toEqual(['silhouette']);

      const dossier = getBestiaryDossier(archive, 'scout-drone');
      expect(dossier.kills).toBe(1);
      expect(dossier.silhouetteUnlocked).toBe(true);
      expect(dossier.silhouetteSummary).toContain('scout-drone');
    });

    it('unlocks silhouette at 1 kill, tactical weakpoints at 5 kills, and telemetry provenance at 15 kills', () => {
      expect(BESTIARY_UNLOCK_THRESHOLDS).toEqual({ silhouette: 1, weakpoints: 5, provenance: 15 });
      expect(resolveBestiaryTier(0)).toBe('locked');
      expect(resolveBestiaryTier(1)).toBe('silhouette');
      expect(resolveBestiaryTier(4)).toBe('silhouette');
      expect(resolveBestiaryTier(5)).toBe('weakpoints');
      expect(resolveBestiaryTier(14)).toBe('weakpoints');
      expect(resolveBestiaryTier(15)).toBe('provenance');
      expect(nextBestiaryThreshold(0)).toBe(1);
      expect(nextBestiaryThreshold(1)).toBe(5);
      expect(nextBestiaryThreshold(5)).toBe(15);
      expect(nextBestiaryThreshold(15)).toBeNull();

      let archive = createCodexArchive();
      const locked = getBestiaryDossier(archive, 'drone');
      expect(locked.tier).toBe('locked');
      expect(locked.silhouetteUnlocked).toBe(false);
      expect(locked.weakpointsUnlocked).toBe(false);
      expect(locked.provenanceUnlocked).toBe(false);
      expect(locked.silhouetteSummary).toBeNull();
      expect(locked.weakpoints).toEqual([]);
      expect(locked.telemetryProvenance).toBeNull();

      // 1 kill -> silhouette unlocked
      const at1 = recordEnemyKill(archive, 'drone', { tick: 60 });
      archive = at1.state;
      expect(at1.newlyUnlockedTiers).toEqual(['silhouette']);
      const d1 = getBestiaryDossier(archive, 'drone');
      expect(d1.tier).toBe('silhouette');
      expect(d1.silhouetteUnlocked).toBe(true);
      expect(d1.silhouetteSummary).toBe(BESTIARY_CATALOG.drone.silhouetteSummary);
      expect(d1.weakpointsUnlocked).toBe(false);
      expect(d1.weakpoints).toEqual([]);
      expect(d1.killsToNextTier).toBe(4);

      // 3 more kills (4 total) -> still silhouette
      const at4 = recordEnemyKill(archive, 'drone', { count: 3, tick: 180 });
      archive = at4.state;
      expect(at4.newlyUnlockedTiers).toEqual([]);
      expect(getBestiaryDossier(archive, 'drone').tier).toBe('silhouette');
      expect(getBestiaryDossier(archive, 'drone').killsToNextTier).toBe(1);

      // 1 more kill (5 total) -> tactical weakpoints unlocked
      const at5 = recordEnemyKill(archive, 'drone', { tick: 240 });
      archive = at5.state;
      expect(at5.previousTier).toBe('silhouette');
      expect(at5.currentTier).toBe('weakpoints');
      expect(at5.newlyUnlockedTiers).toEqual(['weakpoints']);
      const d5 = getBestiaryDossier(archive, 'drone');
      expect(d5.weakpointsUnlocked).toBe(true);
      expect(d5.weakpoints).toEqual(BESTIARY_CATALOG.drone.weakpoints);
      expect(d5.recordedWeaknesses).toEqual(['blind', 'rail_pierce']);
      expect(d5.provenanceUnlocked).toBe(false);
      expect(d5.telemetryProvenance).toBeNull();
      expect(d5.killsToNextTier).toBe(10);

      // 10 more kills (15 total) -> telemetry provenance unlocked
      const at15 = recordEnemyKill(archive, 'drone', { count: 10, tick: 900 });
      archive = at15.state;
      expect(at15.previousTier).toBe('weakpoints');
      expect(at15.currentTier).toBe('provenance');
      expect(at15.newlyUnlockedTiers).toEqual(['provenance']);
      const d15 = getBestiaryDossier(archive, 'drone');
      expect(d15.provenanceUnlocked).toBe(true);
      expect(d15.telemetryProvenance).toBe(BESTIARY_CATALOG.drone.telemetryProvenance);
      expect(d15.nextThreshold).toBeNull();
      expect(d15.killsToNextTier).toBe(0);
    });

    it('tracks observed rare affixes, recorded weaknesses, and batch tier jumps deterministically', () => {
      let archive = createCodexArchive();
      const batch = recordEnemyKill(archive, 'enforcer', {
        count: 15,
        affix: 'arc_conductor',
        affixes: ['thermal_slag', 'arc_conductor'],
        weakness: 'emp_overload',
        tick: 300,
      });
      archive = batch.state;
      expect(batch.newlyUnlockedTiers).toEqual(['silhouette', 'weakpoints', 'provenance']);
      expect(batch.entry?.observedAffixes).toEqual(['arc_conductor', 'thermal_slag']);
      expect(batch.entry?.recordedWeaknesses).toEqual(['arc_shock', 'corrosive_acid', 'emp_overload']);
      expect(batch.entry?.firstSeenTick).toBe(300);
      expect(batch.entry?.lastKillTick).toBe(300);

      // Additional weakness recording is deduplicated and idempotent when already present
      const withExtra = recordEnemyWeakness(archive, 'enforcer', 'rear_vent_crit', 360);
      expect(withExtra.bestiary.enforcer?.recordedWeaknesses).toEqual([
        'arc_shock',
        'corrosive_acid',
        'emp_overload',
        'rear_vent_crit',
      ]);
      expect(recordEnemyWeakness(withExtra, 'enforcer', 'rear_vent_crit')).toBe(withExtra);

      // Invalid kill counts or blank IDs are strict no-ops
      const noopCount = recordEnemyKill(archive, 'enforcer', { count: 0 });
      expect(noopCount.changed).toBe(false);
      expect(noopCount.state).toBe(archive);

      const noopBlank = recordEnemyKill(archive, '   ');
      expect(noopBlank.changed).toBe(false);
      expect(noopBlank.state).toBe(archive);
    });
  });

  describe('Weapon & Relic Codex', () => {
    it('marks weapons as discovered and unlocks lore upon first pickup (spec scenario: pulse-rifle)', () => {
      let archive = createCodexArchive();
      const before = getWeaponCodexEntry(archive, 'pulse-rifle');
      expect(before.discovered).toBe(false);
      expect(before.summary).toBeNull();
      expect(before.lore).toBeNull();

      const first = recordItemDiscovery(archive, 'pulse-rifle', { tick: 420, tier: 2, calibration: 3 });
      archive = first.state;
      expect(first.changed).toBe(true);
      expect(first.newlyDiscovered).toBe(true);
      expect(first.entry?.loreUnlocked).toBe(true);
      expect(first.entry?.acquisitionCount).toBe(1);
      expect(first.entry?.highestTierSeen).toBe(2);
      expect(first.entry?.highestCalibrationSeen).toBe(3);

      const after = getWeaponCodexEntry(archive, 'pulse-rifle');
      expect(after.discovered).toBe(true);
      expect(after.lore).toContain('pulse-rifle');

      // Second pickup preserves discovery timestamp and tracks highest tier/calibration monotonically
      const second = recordItemDiscovery(archive, 'pulse-rifle', { tick: 900, tier: 1, calibration: 7 });
      expect(second.newlyDiscovered).toBe(false);
      expect(second.entry?.discoveredAtTick).toBe(420);
      expect(second.entry?.acquisitionCount).toBe(2);
      expect(second.entry?.highestTierSeen).toBe(2);
      expect(second.entry?.highestCalibrationSeen).toBe(7);
    });

    it('projects cataloged weapon and optic relic specifications once discovered', () => {
      let archive = createCodexArchive();
      archive = recordItemDiscovery(archive, 'rifle', { tick: 100, tier: 3, calibration: 5 }).state;
      archive = recordItemDiscovery(archive, 'lens_sodium_overdrive', { tick: 200, tier: 5 }).state;

      const rifle = getWeaponCodexEntry(archive, 'rifle');
      expect(rifle.discovered).toBe(true);
      expect(rifle.name).toBe('Rail-Rifle');
      expect(rifle.manufacturer).toBe('Kestrel Heavy Optics');
      expect(rifle.lore).toBe(CODEX_ITEM_CATALOG.rifle?.lore);

      const optic = getWeaponCodexEntry(archive, 'lens_sodium_overdrive');
      expect(optic.discovered).toBe(true);
      expect(optic.category).toBe('relic');
      expect(optic.lore).toBe(CODEX_ITEM_CATALOG.lens_sodium_overdrive?.lore);

      const lockedHalberd = getWeaponCodexEntry(archive, 'halberd');
      expect(lockedHalberd.discovered).toBe(false);
      expect(lockedHalberd.lore).toBeNull();
    });
  });

  describe('Sector Lore & Telemetry Log Archive', () => {
    it('unlocks sector logs on collection and gates transcripts until discovered (spec scenario: log-sector-01)', () => {
      let archive = createCodexArchive();
      const locked = getTelemetryLogEntry(archive, 'log-sector-01');
      expect(locked.discovered).toBe(false);
      expect(locked.read).toBe(false);
      expect(locked.transcript).toBeNull();

      const collected = recordTelemetryLog(archive, 'log-sector-01', { tick: 600 });
      archive = collected.state;
      expect(collected.changed).toBe(true);
      expect(collected.newlyDiscovered).toBe(true);

      const unlocked = getTelemetryLogEntry(archive, 'log-sector-01');
      expect(unlocked.discovered).toBe(true);
      expect(unlocked.read).toBe(false);
      expect(unlocked.discoveredAtTick).toBe(600);
      expect(unlocked.transcript).toBe(TELEMETRY_LOG_CATALOG['log-sector-01']?.transcript);

      // Re-collecting the same log without markRead is a strict idempotent no-op
      const duplicate = recordTelemetryLog(archive, 'log-sector-01', { tick: 700 });
      expect(duplicate.changed).toBe(false);
      expect(duplicate.newlyDiscovered).toBe(false);
      expect(duplicate.state).toBe(archive);

      // Marking as read transitions read flag deterministically
      const readArchive = markTelemetryLogRead(archive, 'log-sector-01');
      expect(getTelemetryLogEntry(readArchive, 'log-sector-01').read).toBe(true);
      expect(markTelemetryLogRead(readArchive, 'log-sector-01')).toBe(readArchive);
      expect(markTelemetryLogRead(readArchive, 'log-sector-02')).toBe(readArchive);
    });

    it('lists canonical catalog entries alongside any extra dynamic field entries', () => {
      let archive = createCodexArchive();
      archive = recordEnemyKill(archive, 'scout-drone').state;
      archive = recordItemDiscovery(archive, 'pulse-rifle').state;
      archive = recordTelemetryLog(archive, 'log-field-99').state;

      const bestiaryList = listBestiaryDossiers(archive);
      expect(bestiaryList.length).toBe(BESTIARY_CATALOG_IDS.length + 1);
      expect(bestiaryList.at(-1)?.enemyId).toBe('scout-drone');

      const weaponList = listWeaponCodexEntries(archive);
      expect(weaponList.length).toBe(CODEX_ITEM_CATALOG_IDS.length + 1);
      expect(weaponList.at(-1)?.itemId).toBe('pulse-rifle');

      const logList = listTelemetryLogEntries(archive);
      expect(logList.length).toBe(TELEMETRY_LOG_CATALOG_IDS.length + 1);
      expect(logList.at(-1)?.logId).toBe('log-field-99');
    });

    it('includes grounded Cyanotype Vault archive entry log-sector-07 and unlocks Sector 1 lore progressively', () => {
      expect(TELEMETRY_LOG_CATALOG['log-sector-07']).toBeDefined();
      expect(TELEMETRY_LOG_CATALOG['log-sector-07']?.sectorCode).toBe('SECTOR 01 // CYANOTYPE VAULT');
      expect(TELEMETRY_LOG_CATALOG['log-sector-07']?.transcript).toContain('OUTPOST II');

      // 0/3 baseline -> only log-sector-01
      const stage0 = unlockLoreForSector1Progress(createCodexArchive(), {
        clearedZones: [],
        outpost2Authorized: false,
        tick: 10,
      });
      expect(stage0.changed).toBe(true);
      expect(stage0.newlyUnlockedIds).toEqual(['log-sector-01']);
      expect(stage0.unlockedIds).toEqual(['log-sector-01']);
      expect(getTelemetryLogEntry(stage0.state, 'log-sector-01').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage0.state, 'log-sector-02').discovered).toBe(false);
      expect(getTelemetryLogEntry(stage0.state, 'log-sector-07').discovered).toBe(false);
      expect(getTelemetryLogEntry(stage0.state, 'log-sector-06').discovered).toBe(false);

      // Idempotent re-run on same milestone
      const stage0Repeat = unlockLoreForSector1Progress(stage0.state, {
        clearedZones: [],
        outpost2Authorized: false,
        tick: 20,
      });
      expect(stage0Repeat.changed).toBe(false);
      expect(stage0Repeat.newlyUnlockedIds).toEqual([]);
      expect(stage0Repeat.state).toBe(stage0.state);

      // 1/3 corroded_noir -> log-sector-02 & log-sector-05
      const stage1 = unlockLoreForSector1Progress(stage0.state, {
        clearedZones: ['corroded_noir'],
        outpost2Authorized: false,
        tick: 100,
      });
      expect(stage1.newlyUnlockedIds).toEqual(['log-sector-02', 'log-sector-05']);
      expect(getTelemetryLogEntry(stage1.state, 'log-sector-02').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage1.state, 'log-sector-05').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage1.state, 'log-sector-03').discovered).toBe(false);

      // 2/3 subdeck_media -> log-sector-03 & log-sector-04
      const stage2 = unlockLoreForSector1Progress(stage1.state, {
        clearedZones: ['corroded_noir', 'subdeck_media'],
        outpost2Authorized: false,
        tick: 200,
      });
      expect(stage2.newlyUnlockedIds).toEqual(['log-sector-03', 'log-sector-04']);
      expect(getTelemetryLogEntry(stage2.state, 'log-sector-03').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage2.state, 'log-sector-04').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage2.state, 'log-sector-07').discovered).toBe(false);

      // 3/3 cyanotype_vault (not yet authorized) -> log-sector-07 unlocked, log-sector-06 still gated
      const stage3 = unlockLoreForSector1Progress(stage2.state, {
        clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
        outpost2Authorized: false,
        tick: 300,
      });
      expect(stage3.newlyUnlockedIds).toEqual(['log-sector-07']);
      expect(getTelemetryLogEntry(stage3.state, 'log-sector-07').discovered).toBe(true);
      expect(getTelemetryLogEntry(stage3.state, 'log-sector-07').transcript).toBe(
        TELEMETRY_LOG_CATALOG['log-sector-07']?.transcript,
      );
      expect(getTelemetryLogEntry(stage3.state, 'log-sector-06').discovered).toBe(false);

      // Outpost II authorized -> log-sector-06 unlocked
      const authorized = unlockLoreForSector1Progress(stage3.state, {
        clearedZones: new Set(['corroded_noir', 'subdeck_media', 'cyanotype_vault']),
        outpost2Authorized: true,
        tick: 400,
      });
      expect(authorized.newlyUnlockedIds).toEqual(['log-sector-06']);
      expect(getTelemetryLogEntry(authorized.state, 'log-sector-06').discovered).toBe(true);
    });
  });

  describe('Completion Percentage Summary', () => {
    it('reports 0% on a clean archive and 100% when all catalog tiers, armaments, and logs are completed', () => {
      let archive = createCodexArchive();
      const emptySummary = getCodexCompletionSummary(archive);
      expect(emptySummary.bestiary.percentage).toBe(0);
      expect(emptySummary.armaments.percentage).toBe(0);
      expect(emptySummary.telemetryLogs.percentage).toBe(0);
      expect(emptySummary.overall.percentage).toBe(0);

      // Partial progress: 1 bestiary entry at weakpoints (2/18 tiers), 2/8 armaments, 3/7 logs
      archive = recordEnemyKill(archive, 'standin', { count: 5 }).state;
      archive = recordItemDiscovery(archive, 'halberd').state;
      archive = recordItemDiscovery(archive, 'baton').state;
      archive = recordTelemetryLog(archive, 'log-sector-01', { markRead: true }).state;
      archive = recordTelemetryLog(archive, 'log-sector-02').state;
      archive = recordTelemetryLog(archive, 'log-sector-03').state;

      const partial = getCodexCompletionSummary(archive);
      expect(partial.bestiary.discoveredCount).toBe(1);
      expect(partial.bestiary.masteredCount).toBe(0);
      expect(partial.bestiary.tiersUnlocked).toBe(2);
      expect(partial.bestiary.tiersTotal).toBe(BESTIARY_CATALOG_IDS.length * 3);
      expect(partial.bestiary.percentage).toBe(11.1);
      expect(partial.armaments.percentage).toBe(25);
      expect(partial.telemetryLogs.percentage).toBe(42.9);
      expect(partial.telemetryLogs.readCount).toBe(1);

      // Complete everything plus extra non-catalog entries
      for (const id of BESTIARY_CATALOG_IDS) {
        archive = recordEnemyKill(archive, id, { count: 15 }).state;
      }
      for (const id of CODEX_ITEM_CATALOG_IDS) {
        archive = recordItemDiscovery(archive, id).state;
      }
      for (const id of TELEMETRY_LOG_CATALOG_IDS) {
        archive = recordTelemetryLog(archive, id, { markRead: true }).state;
      }
      archive = recordEnemyKill(archive, 'scout-drone').state;
      archive = recordItemDiscovery(archive, 'pulse-rifle').state;
      archive = recordTelemetryLog(archive, 'log-field-99').state;

      const full = getCodexCompletionSummary(archive);
      expect(full.bestiary.percentage).toBe(100);
      expect(full.bestiary.masteredCount).toBe(BESTIARY_CATALOG_IDS.length);
      expect(full.bestiary.extraDiscoveredCount).toBe(1);
      expect(full.armaments.percentage).toBe(100);
      expect(full.armaments.extraDiscoveredCount).toBe(1);
      expect(full.telemetryLogs.percentage).toBe(100);
      expect(full.telemetryLogs.extraDiscoveredCount).toBe(1);
      expect(full.overall.percentage).toBe(100);
    });
  });

  describe('Zod Persistence Schema & Backward-Compatible Defaults', () => {
    it('round-trips unlocks identically through JSON serialization and storage cycles', () => {
      let archive = createCodexArchive();
      archive = recordEnemyKill(archive, 'drone', { count: 6, affix: 'arc_conductor', tick: 120 }).state;
      archive = recordItemDiscovery(archive, 'rifle', { tick: 240, tier: 4, calibration: 9 }).state;
      archive = recordTelemetryLog(archive, 'log-sector-01', { tick: 360, markRead: true }).state;

      const raw = JSON.parse(serializeCodexArchive(archive)) as unknown;
      const restored = parseCodexArchive(raw);
      expect(restored).toEqual(archive);
      if (!restored) throw new Error('Expected restored archive to be non-null');
      expect(getBestiaryDossier(restored, 'drone')).toEqual(getBestiaryDossier(archive, 'drone'));
      expect(getWeaponCodexEntry(restored, 'rifle')).toEqual(getWeaponCodexEntry(archive, 'rifle'));
      expect(getTelemetryLogEntry(restored, 'log-sector-01')).toEqual(
        getTelemetryLogEntry(archive, 'log-sector-01'),
      );
    });

    it('fills backward-compatible defaults for missing or partial legacy fields', () => {
      const empty = CodexArchiveSchema.parse(undefined);
      expect(empty).toEqual({
        version: CODEX_ARCHIVE_VERSION,
        bestiary: {},
        armaments: {},
        telemetryLogs: {},
      });

      const partial = parseCodexArchive({
        bestiary: {
          drone: { kills: 5 },
        },
        armaments: {
          rifle: {},
        },
        telemetryLogs: {
          'log-sector-01': {},
        },
      });

      expect(partial).not.toBeNull();
      expect(partial?.version).toBe(CODEX_ARCHIVE_VERSION);
      expect(partial?.bestiary.drone).toEqual({
        enemyId: 'drone',
        kills: 5,
        observedAffixes: [],
        recordedWeaknesses: [],
        firstSeenTick: null,
        lastKillTick: null,
      });
      expect(partial?.armaments.rifle).toEqual({
        itemId: 'rifle',
        category: 'weapon',
        discoveredAtTick: null,
        acquisitionCount: 1,
        highestTierSeen: 1,
        highestCalibrationSeen: 0,
        loreUnlocked: true,
      });
      expect(partial?.telemetryLogs['log-sector-01']).toEqual({
        logId: 'log-sector-01',
        discoveredAtTick: null,
        sectorCode: 'SECTOR 01 // LOWER HEX BASIN',
        read: false,
      });
    });

    it('rejects malformed archive payloads while parseCodexArchiveOrDefault recovers safely', () => {
      expect(parseCodexArchive('corrupt')).toBeNull();
      expect(parseCodexArchive({ bestiary: { drone: { kills: -3 } } })).toBeNull();
      expect(parseCodexArchive({ armaments: { rifle: { highestCalibrationSeen: 99 } } })).toBeNull();

      const recovered = parseCodexArchiveOrDefault({ bestiary: { drone: { kills: -3 } } });
      expect(recovered).toEqual(createCodexArchive());
    });
  });
});

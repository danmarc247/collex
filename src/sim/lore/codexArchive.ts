/**
 * Pure headless Codex Bestiary, Armament Registry & Sector Telemetry Archive
 * (`src/sim/lore/codexArchive.ts`).
 *
 * Zero Three.js, zero DOM, zero wall-clock reads, zero ambient RNG.
 * Tracks:
 *  - Deterministic enemy kill counts, observed elite affixes, and recorded weaknesses
 *  - Tiered bestiary dossier unlocks (1 = silhouette, 5 = tactical weakpoints, 15 = provenance)
 *  - Weapon, relic, and optic module discoveries with unlocked hardware specifications
 *  - Discovered Sector Zero telemetry logs and read state
 *  - Completion percentage summary across all archive pillars
 *  - Backward-compatible Zod persistence schema (`CodexArchiveSchema`)
 */

import { z } from 'zod';
import type { AffixId, Sector1EnemyKind } from '../enemies/roster';
import type { WeaponClass } from '../items/types';
import type { EnemyKind } from '../level/schema';

export const CODEX_ARCHIVE_VERSION = 1 as const;

export const BESTIARY_UNLOCK_THRESHOLDS = Object.freeze({
  silhouette: 1,
  weakpoints: 5,
  provenance: 15,
} as const);

export const BESTIARY_TIERS = ['locked', 'silhouette', 'weakpoints', 'provenance'] as const;
export type BestiaryTier = (typeof BESTIARY_TIERS)[number];

export const CODEX_ITEM_CATEGORIES = ['weapon', 'relic', 'module'] as const;
export type CodexItemCategory = (typeof CODEX_ITEM_CATEGORIES)[number];

export interface BestiaryDossierSpec {
  readonly id: EnemyKind;
  readonly designation: string;
  readonly name: string;
  readonly role: 'melee' | 'ranged';
  readonly tacticalRole: string;
  readonly silhouetteSummary: string;
  readonly weakpoints: readonly string[];
  readonly telemetryProvenance: string;
  readonly defaultWeaknesses: readonly string[];
}

export const BESTIARY_CATALOG: Readonly<Record<EnemyKind, BestiaryDossierSpec>> = Object.freeze({
  standin: Object.freeze({
    id: 'standin',
    designation: 'SYN-01 // PROXY FRAME',
    name: 'Proxy Frame K-1',
    role: 'melee',
    tacticalRole: 'brawler',
    silhouetteSummary:
      'Articulated bipedal servo-frame coated in matte zinc primer; 1.72 m chassis with exposed clavicle actuator pins.',
    weakpoints: Object.freeze([
      'Unshielded thoracic capacitor bank exhibits 1.4x stagger sensitivity.',
      '20-step windup lock leaves flank angle open before forward baton strike.',
    ]),
    telemetryProvenance:
      'Assembled in Batch-04 at Foundry Sump 14. Optical bus logs identical patrol waypoints recycled every 600 steps across Sub-Deck sectors.',
    defaultWeaknesses: Object.freeze(['stagger', 'arc_shock']),
  }),
  runner: Object.freeze({
    id: 'runner',
    designation: 'SYN-02 // INTERCEPTOR',
    name: 'Interceptor Runner',
    role: 'melee',
    tacticalRole: 'flanker',
    silhouetteSummary:
      'Forward-canted carbon-composite sprinter rig on twin hydraulic digitigrade struts; minimal cranial sensor cowl.',
    weakpoints: Object.freeze([
      'High-velocity lunge exposes lateral knee actuators during 18-step deceleration.',
      'Low chassis mass allows reliable pneumatic knockback interrupts.',
    ]),
    telemetryProvenance:
      'Telemetry headers match Meridian Cryo-Forge courier hardware retrofitted with perimeter breach firmware and high-discharge ankle coils.',
    defaultWeaknesses: Object.freeze(['knockback', 'arc_shock']),
  }),
  drone: Object.freeze({
    id: 'drone',
    designation: 'UAV-03 // RECON ORB',
    name: 'Recon Hover-Drone',
    role: 'ranged',
    tacticalRole: 'skirmisher',
    silhouetteSummary:
      'Ducted-fan spherical sensor chassis with recessed sodium-arc optic eye and tri-axis stabilizer fins.',
    weakpoints: Object.freeze([
      'Unarmored impeller shroud ruptures under single high-impact rail discharge.',
      '30-step optic charge flare precedes every plasma bolt release.',
    ]),
    telemetryProvenance:
      'Issued by Kestrel Heavy Optics for barometric duct inspection; hijacked telemetry routing redirects fire onto Unit K-04.',
    defaultWeaknesses: Object.freeze(['rail_pierce', 'blind']),
  }),
  enforcer: Object.freeze({
    id: 'enforcer',
    designation: 'HVY-04 // BULWARK RIG',
    name: 'Bulwark Enforcer',
    role: 'melee',
    tacticalRole: 'bruiser',
    silhouetteSummary:
      'Heavy-gauge riot containment exoskeleton with 4 mm welded ferro-plate pauldrons and hydraulic ram arm.',
    weakpoints: Object.freeze([
      '36-step slam commitment exposes rear cryo-vent manifold to flanking fire.',
      'Arc-discharge bypasses frontal plating and degrades servo response.',
    ]),
    telemetryProvenance:
      'Sable Industrial Systems containment unit; internal asset stamp lists deployment exclusively inside Sector Zero perimeter drills.',
    defaultWeaknesses: Object.freeze(['arc_shock', 'corrosive_acid']),
  }),
  heretic: Object.freeze({
    id: 'heretic',
    designation: 'SIG-05 // EMITTER UNIT',
    name: 'Signal Disruptor',
    role: 'ranged',
    tacticalRole: 'artillery',
    silhouetteSummary:
      'Elongated biped rig carrying twin dorsal capacitor pylons and braided copper grounding straps.',
    weakpoints: Object.freeze([
      'Interrupting the 36-step pylon charge vents stored current into adjacent chassis.',
      'Fragile frame structure collapses rapidly once pressed inside 5 m range.',
    ]),
    telemetryProvenance:
      'Vektor-09 Foundry Works relay technician frame; emitter array broadcasts encrypted 60 Hz beacons keyed to Unit K-04 transceiver.',
    defaultWeaknesses: Object.freeze(['interrupt', 'stagger']),
  }),
  understudy: Object.freeze({
    id: 'understudy',
    designation: 'APX-06 // SOVEREIGN FRAME',
    name: 'Apex Sovereign',
    role: 'melee',
    tacticalRole: 'sovereign',
    silhouetteSummary:
      '2.5 m biomechanical containment chassis reinforced with ochre alloy ribs and dual pressurized ferrofluid manifolds.',
    weakpoints: Object.freeze([
      'Thermal purge phase vents dorsal coolant plates for 45 steps after heavy sweep.',
      'Armor synchronization drops once left shoulder capacitor reaches overload.',
    ]),
    telemetryProvenance:
      'Primary Sector Zero capstone hardware. Command bus headers show continuous telemetry mirroring of Unit K-04 combat cadence.',
    defaultWeaknesses: Object.freeze(['stagger', 'thermal_burn', 'arc_shock']),
  }),
});

export const BESTIARY_CATALOG_IDS: readonly EnemyKind[] = Object.freeze([
  'standin',
  'runner',
  'drone',
  'enforcer',
  'heretic',
  'understudy',
]);

export interface WeaponCodexSpec {
  readonly id: string;
  readonly weaponClass: WeaponClass | null;
  readonly category: CodexItemCategory;
  readonly name: string;
  readonly manufacturer: string;
  readonly summary: string;
  readonly lore: string;
}

export const CODEX_ITEM_CATALOG: Readonly<Record<string, WeaponCodexSpec>> = Object.freeze({
  halberd: Object.freeze({
    id: 'halberd',
    weaponClass: 'halberd',
    category: 'weapon',
    name: 'Sonic Pole-Cannon',
    manufacturer: 'Vektor-09 Foundry Works',
    summary: 'Heavy pneumatic pole-cannon tuned for wide crowd-clearing shockwaves.',
    lore: 'Stamped from structural conduit rebar and fitted with an industrial pressure transducer. Favored for clearing dense proxy formations in narrow corridors.',
  }),
  baton: Object.freeze({
    id: 'baton',
    weaponClass: 'baton',
    category: 'weapon',
    name: 'Arc-Baton',
    manufacturer: 'Sable Industrial Systems',
    summary: 'Rapid high-voltage truncheon storing kinetic charge across three-hit sequences.',
    lore: 'Standard perimeter compliance sidearm modified with exposed copper discharge coils. Accumulates Static Debt across light strikes before venting an arc pulse.',
  }),
  shotgun: Object.freeze({
    id: 'shotgun',
    weaponClass: 'shotgun',
    category: 'weapon',
    name: 'Pneumatic Cannon',
    manufacturer: 'Meridian Cryo-Forge',
    summary: 'Short-barrel compressed-air scatter launcher delivering heavy point-blank stagger.',
    lore: 'Repurposed industrial rivet driver firing clustered alloy pellets. Compressed canister recoil amplifies impact force within 3.5 m.',
  }),
  rifle: Object.freeze({
    id: 'rifle',
    weaponClass: 'rifle',
    category: 'weapon',
    name: 'Rail-Rifle',
    manufacturer: 'Kestrel Heavy Optics',
    summary: 'Long-range electromagnetic accelerator with stationary capacitor lock.',
    lore: 'Precision rail carbine calibrated to reward stationary firing stances. Holding position for 30 steps locks the optic bus for amplified critical velocity.',
  }),
  proptool: Object.freeze({
    id: 'proptool',
    weaponClass: 'proptool',
    category: 'weapon',
    name: 'Rigged Floodlight',
    manufacturer: 'Orlon Tactical Hardware',
    summary: 'Overvolted sodium floodlight rig projecting blinding thermal arcs and pigment bursts.',
    lore: 'Salvaged high-bay maintenance lamp wired directly into an auxiliary power cell. Optical over-discharge blinds nearby sensors on impact.',
  }),
  lens_sodium_overdrive: Object.freeze({
    id: 'lens_sodium_overdrive',
    weaponClass: null,
    category: 'relic',
    name: 'Sodium Overdrive Optic',
    manufacturer: 'Kestrel Heavy Optics',
    summary: 'Amber spectrum crystal matrix saturating critical hits with superheated residue.',
    lore: 'Recovered from Floodlight Bay 07. Micro-fractures inside the sodium glass refract strike telemetry into sustained amber discharge.',
  }),
  lens_industrial_cyan: Object.freeze({
    id: 'lens_industrial_cyan',
    weaponClass: null,
    category: 'relic',
    name: 'Industrial Cyan Optic',
    manufacturer: 'Kestrel Heavy Optics',
    summary: 'Coolant-doped optical module accelerating operator movement across tagged surfaces.',
    lore: 'Ground from decommissioned coolant sightlines. Synchronizes actuator cadence whenever conductive cyan residue coats the deck.',
  }),
  lens_monochrome_bleach: Object.freeze({
    id: 'lens_monochrome_bleach',
    weaponClass: null,
    category: 'module',
    name: 'Monochrome Bleach Optic',
    manufacturer: 'Vektor-09 Foundry Works',
    summary: 'High-contrast filter array stripping chromatic noise from telemetry sweeps.',
    lore: 'Installed inside Sector IV containment vaults to isolate target silhouettes through dense industrial vapor.',
  }),
});

export const CODEX_ITEM_CATALOG_IDS: readonly string[] = Object.freeze(Object.keys(CODEX_ITEM_CATALOG));

export interface TelemetryLogSpec {
  readonly id: string;
  readonly sectorCode: string;
  readonly channel: string;
  readonly title: string;
  readonly signalFrequencyHz: number;
  readonly transcript: string;
}

export const TELEMETRY_LOG_CATALOG: Readonly<Record<string, TelemetryLogSpec>> = Object.freeze({
  'log-sector-01': Object.freeze({
    id: 'log-sector-01',
    sectorCode: 'SECTOR 01 // LOWER HEX BASIN',
    channel: 'TELEMETRY-BUS-01',
    title: 'SUB-DECK RELAY 09 // CONTAINMENT DISPATCH',
    signalFrequencyHz: 60,
    transcript:
      'Barometric seal degraded to 41%. Autonomous patrol density elevated 2.4x above baseline. Unit K-04 cleared for perimeter sweep; log all chassis serials prior to transit.',
  }),
  'log-sector-02': Object.freeze({
    id: 'log-sector-02',
    sectorCode: 'SECTOR 01 // SODIUM CORRIDOR 07',
    channel: 'TELEMETRY-BUS-02',
    title: 'CONDUIT MANIFOLD IV // RESIDUAL CHARGE',
    signalFrequencyHz: 120,
    transcript:
      'Standing condensate conducting 180V residual charge across hexagonal floor seams. Sodium floodlights cycling on 14-second fault interval; maintain ground isolation.',
  }),
  'log-sector-03': Object.freeze({
    id: 'log-sector-03',
    sectorCode: 'SECTOR 01 // FOUNDRY SUMP 14',
    channel: 'TELEMETRY-BUS-03',
    title: 'BATCH-04 MANIFEST // PROXY DEPLOYMENT',
    signalFrequencyHz: 240,
    transcript:
      'Forty-eight Proxy Frame K-1 units crated under Batch-04-K4. All patrol routes pre-loaded with Unit K-04 threat vectors before airlock unsealing.',
  }),
  'log-sector-04': Object.freeze({
    id: 'log-sector-04',
    sectorCode: 'SECTOR 01 // OPTIC VAULT C',
    channel: 'TELEMETRY-BUS-04',
    title: 'OPTICS CALIBRATION AUDIT // VARIANCE 0.04',
    signalFrequencyHz: 480,
    transcript:
      'Dr. Maren Solis diagnostic note: requisition drops along Sub-Deck Wing 03 match K-04 weapon telemetry with 99.6% precision. Automated logistics appear pre-staged.',
  }),
  'log-sector-05': Object.freeze({
    id: 'log-sector-05',
    sectorCode: 'SECTOR 01 // DRAINAGE SPINE 02',
    channel: 'TELEMETRY-BUS-05',
    title: 'SLURRY SEEPAGE REPORT // CORROSIVE VALVE',
    signalFrequencyHz: 90,
    transcript:
      'Upper pressure valves venting pressurized ochre slurry into sump channels. Ferrofluid viscosity slows bipedal traction by 18%; engage dash thrusters through deep basins.',
  }),
  'log-sector-06': Object.freeze({
    id: 'log-sector-06',
    sectorCode: 'OUTPOST-04 // COMMAND CONSOLE',
    channel: 'TELEMETRY-BUS-06',
    title: 'CHRONOMETER BUS // FROZEN AT 04:04',
    signalFrequencyHz: 60,
    transcript:
      'Archivist Vesper Kroll log: Outpost-04 bulkhead chronometer remains locked at 04:04 across consecutive shift extractions. External uplink acknowledges telemetry packets without reply.',
  }),
  'log-sector-07': Object.freeze({
    id: 'log-sector-07',
    sectorCode: 'SECTOR 01 // CYANOTYPE VAULT',
    channel: 'TELEMETRY-BUS-07',
    title: 'CYANOTYPE VAULT // ETCHED STEEL ARCHIVE',
    signalFrequencyHz: 320,
    transcript:
      'Recovered Prussian-blue etched steel plate beneath potassium ferricyanide brine locks. Sector 01 bulkhead trusses share identical modular bay serials and route an outbound freight shaft toward OUTPOST II // SODIUM SANCTUARY (+40C THERMAL ZONE).',
  }),
});

export const TELEMETRY_LOG_CATALOG_IDS: readonly string[] = Object.freeze(Object.keys(TELEMETRY_LOG_CATALOG));

export interface BestiaryEntryState {
  readonly enemyId: string;
  readonly kills: number;
  readonly observedAffixes: readonly string[];
  readonly recordedWeaknesses: readonly string[];
  readonly firstSeenTick: number | null;
  readonly lastKillTick: number | null;
}

export interface DiscoveredArmamentEntry {
  readonly itemId: string;
  readonly category: CodexItemCategory;
  readonly discoveredAtTick: number | null;
  readonly acquisitionCount: number;
  readonly highestTierSeen: number;
  readonly highestCalibrationSeen: number;
  readonly loreUnlocked: boolean;
}

export interface TelemetryLogEntry {
  readonly logId: string;
  readonly discoveredAtTick: number | null;
  readonly sectorCode: string | null;
  readonly read: boolean;
}

export interface CodexArchiveState {
  readonly version: typeof CODEX_ARCHIVE_VERSION;
  readonly bestiary: Readonly<Record<string, BestiaryEntryState>>;
  readonly armaments: Readonly<Record<string, DiscoveredArmamentEntry>>;
  readonly telemetryLogs: Readonly<Record<string, TelemetryLogEntry>>;
}

const NonNegativeIntSchema = z.number().int().min(0);
const NullableTickSchema = NonNegativeIntSchema.nullable();

const BestiaryEntryInputSchema = z.object({
  enemyId: z.string().min(1).optional(),
  kills: NonNegativeIntSchema.default(0),
  observedAffixes: z.array(z.string().min(1)).default(() => []),
  recordedWeaknesses: z.array(z.string().min(1)).default(() => []),
  firstSeenTick: NullableTickSchema.default(null),
  lastKillTick: NullableTickSchema.default(null),
});

const ArmamentEntryInputSchema = z.object({
  itemId: z.string().min(1).optional(),
  category: z.enum(CODEX_ITEM_CATEGORIES).default('weapon'),
  discoveredAtTick: NullableTickSchema.default(null),
  acquisitionCount: z.number().int().min(1).default(1),
  highestTierSeen: z.number().int().min(1).max(6).default(1),
  highestCalibrationSeen: z.number().int().min(0).max(15).default(0),
  loreUnlocked: z.boolean().default(true),
});

const TelemetryLogEntryInputSchema = z.object({
  logId: z.string().min(1).optional(),
  discoveredAtTick: NullableTickSchema.default(null),
  sectorCode: z.string().min(1).nullable().default(null),
  read: z.boolean().default(false),
});

function dedupeSorted(values: readonly string[] | undefined): readonly string[] {
  if (!values || values.length === 0) return Object.freeze([]);
  const set = new Set<string>();
  for (const raw of values) {
    const trimmed = raw.trim();
    if (trimmed.length > 0) set.add(trimmed);
  }
  return Object.freeze([...set].sort());
}

function freezeBestiaryEntry(entry: BestiaryEntryState): BestiaryEntryState {
  return Object.freeze({
    enemyId: entry.enemyId,
    kills: entry.kills,
    observedAffixes: dedupeSorted(entry.observedAffixes),
    recordedWeaknesses: dedupeSorted(entry.recordedWeaknesses),
    firstSeenTick: entry.firstSeenTick,
    lastKillTick: entry.lastKillTick,
  });
}

function freezeArmamentEntry(entry: DiscoveredArmamentEntry): DiscoveredArmamentEntry {
  return Object.freeze({
    itemId: entry.itemId,
    category: entry.category,
    discoveredAtTick: entry.discoveredAtTick,
    acquisitionCount: entry.acquisitionCount,
    highestTierSeen: entry.highestTierSeen,
    highestCalibrationSeen: entry.highestCalibrationSeen,
    loreUnlocked: entry.loreUnlocked,
  });
}

function freezeTelemetryLogEntry(entry: TelemetryLogEntry): TelemetryLogEntry {
  return Object.freeze({
    logId: entry.logId,
    discoveredAtTick: entry.discoveredAtTick,
    sectorCode: entry.sectorCode,
    read: entry.read,
  });
}

function freezeArchiveState(state: CodexArchiveState): CodexArchiveState {
  const bestiaryOut: Record<string, BestiaryEntryState> = {};
  for (const key of Object.keys(state.bestiary).sort()) {
    const entry = state.bestiary[key];
    if (entry) bestiaryOut[key] = freezeBestiaryEntry(entry);
  }

  const armamentsOut: Record<string, DiscoveredArmamentEntry> = {};
  for (const key of Object.keys(state.armaments).sort()) {
    const entry = state.armaments[key];
    if (entry) armamentsOut[key] = freezeArmamentEntry(entry);
  }

  const logsOut: Record<string, TelemetryLogEntry> = {};
  for (const key of Object.keys(state.telemetryLogs).sort()) {
    const entry = state.telemetryLogs[key];
    if (entry) logsOut[key] = freezeTelemetryLogEntry(entry);
  }

  return Object.freeze({
    version: CODEX_ARCHIVE_VERSION,
    bestiary: Object.freeze(bestiaryOut),
    armaments: Object.freeze(armamentsOut),
    telemetryLogs: Object.freeze(logsOut),
  });
}

/**
 * Backward-compatible Zod persistence schema for the Codex Bestiary & Telemetry Archive.
 * Missing top-level collections or per-entry optional fields resolve cleanly to deterministic defaults.
 */
export const CodexArchiveSchema: z.ZodType<CodexArchiveState> = z
  .object({
    version: z.literal(CODEX_ARCHIVE_VERSION).default(CODEX_ARCHIVE_VERSION),
    bestiary: z.record(z.string().min(1), BestiaryEntryInputSchema).default(() => ({})),
    armaments: z.record(z.string().min(1), ArmamentEntryInputSchema).default(() => ({})),
    telemetryLogs: z.record(z.string().min(1), TelemetryLogEntryInputSchema).default(() => ({})),
  })
  .prefault({})
  .transform((parsed) => {
    const bestiary: Record<string, BestiaryEntryState> = {};
    for (const [key, entry] of Object.entries(parsed.bestiary)) {
      const enemyId = entry.enemyId ?? key;
      bestiary[enemyId] = {
        enemyId,
        kills: entry.kills,
        observedAffixes: entry.observedAffixes,
        recordedWeaknesses: entry.recordedWeaknesses,
        firstSeenTick: entry.firstSeenTick,
        lastKillTick: entry.lastKillTick,
      };
    }

    const armaments: Record<string, DiscoveredArmamentEntry> = {};
    for (const [key, entry] of Object.entries(parsed.armaments)) {
      const itemId = entry.itemId ?? key;
      const catalogSpec = CODEX_ITEM_CATALOG[itemId];
      armaments[itemId] = {
        itemId,
        category: catalogSpec?.category ?? entry.category,
        discoveredAtTick: entry.discoveredAtTick,
        acquisitionCount: entry.acquisitionCount,
        highestTierSeen: entry.highestTierSeen,
        highestCalibrationSeen: entry.highestCalibrationSeen,
        loreUnlocked: entry.loreUnlocked,
      };
    }

    const telemetryLogs: Record<string, TelemetryLogEntry> = {};
    for (const [key, entry] of Object.entries(parsed.telemetryLogs)) {
      const logId = entry.logId ?? key;
      const catalogSpec = TELEMETRY_LOG_CATALOG[logId];
      telemetryLogs[logId] = {
        logId,
        discoveredAtTick: entry.discoveredAtTick,
        sectorCode: entry.sectorCode ?? catalogSpec?.sectorCode ?? null,
        read: entry.read,
      };
    }

    return freezeArchiveState({
      version: CODEX_ARCHIVE_VERSION,
      bestiary,
      armaments,
      telemetryLogs,
    });
  });

export interface CreateCodexArchiveInput {
  readonly bestiary?: Readonly<Record<string, Partial<BestiaryEntryState>>>;
  readonly armaments?: Readonly<Record<string, Partial<DiscoveredArmamentEntry>>>;
  readonly telemetryLogs?: Readonly<Record<string, Partial<TelemetryLogEntry>>>;
}

/** Creates an empty or partially seeded `CodexArchiveState` validated through `CodexArchiveSchema`. */
export function createCodexArchive(initial: CreateCodexArchiveInput = {}): CodexArchiveState {
  return CodexArchiveSchema.parse({
    version: CODEX_ARCHIVE_VERSION,
    bestiary: initial.bestiary ?? {},
    armaments: initial.armaments ?? {},
    telemetryLogs: initial.telemetryLogs ?? {},
  });
}

/**
 * Parses persisted codex data with backward-compatible defaults.
 * Returns `null` when non-nullish input violates schema constraints.
 */
export function parseCodexArchive(raw: unknown): CodexArchiveState | null {
  if (raw === undefined || raw === null) {
    return createCodexArchive();
  }
  const result = CodexArchiveSchema.safeParse(raw);
  return result.success ? result.data : null;
}

/** Parses persisted codex data, falling back to an empty archive if missing or malformed. */
export function parseCodexArchiveOrDefault(raw: unknown): CodexArchiveState {
  return parseCodexArchive(raw) ?? createCodexArchive();
}

/** Serializes a `CodexArchiveState` into deterministic JSON for key-value storage. */
export function serializeCodexArchive(state: CodexArchiveState): string {
  return JSON.stringify(freezeArchiveState(state));
}

/** Resolves the unlocked bestiary dossier tier for a given kill count (`1`, `5`, `15`). */
export function resolveBestiaryTier(kills: number): BestiaryTier {
  const normalized = Number.isFinite(kills) ? Math.max(0, Math.floor(kills)) : 0;
  if (normalized >= BESTIARY_UNLOCK_THRESHOLDS.provenance) return 'provenance';
  if (normalized >= BESTIARY_UNLOCK_THRESHOLDS.weakpoints) return 'weakpoints';
  if (normalized >= BESTIARY_UNLOCK_THRESHOLDS.silhouette) return 'silhouette';
  return 'locked';
}

/** Returns the next kill threshold required to advance the dossier tier, or `null` at max tier. */
export function nextBestiaryThreshold(kills: number): number | null {
  const normalized = Number.isFinite(kills) ? Math.max(0, Math.floor(kills)) : 0;
  if (normalized < BESTIARY_UNLOCK_THRESHOLDS.silhouette) return BESTIARY_UNLOCK_THRESHOLDS.silhouette;
  if (normalized < BESTIARY_UNLOCK_THRESHOLDS.weakpoints) return BESTIARY_UNLOCK_THRESHOLDS.weakpoints;
  if (normalized < BESTIARY_UNLOCK_THRESHOLDS.provenance) return BESTIARY_UNLOCK_THRESHOLDS.provenance;
  return null;
}

function tierRank(tier: BestiaryTier): number {
  switch (tier) {
    case 'locked':
      return 0;
    case 'silhouette':
      return 1;
    case 'weakpoints':
      return 2;
    case 'provenance':
      return 3;
  }
}

export interface RecordEnemyKillOptions {
  readonly count?: number;
  readonly affix?: AffixId | string | null;
  readonly affixes?: readonly string[];
  readonly weakness?: string | null;
  readonly weaknesses?: readonly string[];
  readonly tick?: number;
}

export interface RecordEnemyKillResult {
  readonly state: CodexArchiveState;
  readonly entry: BestiaryEntryState | null;
  readonly previousTier: BestiaryTier;
  readonly currentTier: BestiaryTier;
  readonly newlyUnlockedTiers: readonly Exclude<BestiaryTier, 'locked'>[];
  readonly changed: boolean;
}

function sanitizeNonNegativeTick(tick: number | undefined): number | null {
  if (typeof tick !== 'number' || !Number.isFinite(tick) || tick < 0) return null;
  return Math.floor(tick);
}

/**
 * Deterministically records one or more enemy kills in the bestiary archive,
 * updating kill counts, observed elite affixes, recorded weaknesses, and tier unlocks.
 */
export function recordEnemyKill(
  state: CodexArchiveState,
  enemyId: Sector1EnemyKind | EnemyKind | string,
  options: RecordEnemyKillOptions = {},
): RecordEnemyKillResult {
  const normalizedId = enemyId.trim();
  const count = options.count ?? 1;
  if (normalizedId.length === 0 || !Number.isInteger(count) || count <= 0) {
    const existing = normalizedId.length > 0 ? (state.bestiary[normalizedId] ?? null) : null;
    const tier = existing ? resolveBestiaryTier(existing.kills) : 'locked';
    return {
      state,
      entry: existing,
      previousTier: tier,
      currentTier: tier,
      newlyUnlockedTiers: Object.freeze([]),
      changed: false,
    };
  }

  const existing = state.bestiary[normalizedId];
  const previousKills = existing?.kills ?? 0;
  const previousTier = resolveBestiaryTier(previousKills);
  const nextKills = previousKills + count;
  const currentTier = resolveBestiaryTier(nextKills);

  const newlyUnlockedTiers: Exclude<BestiaryTier, 'locked'>[] = [];
  if (tierRank(previousTier) < 1 && tierRank(currentTier) >= 1) newlyUnlockedTiers.push('silhouette');
  if (tierRank(previousTier) < 2 && tierRank(currentTier) >= 2) newlyUnlockedTiers.push('weakpoints');
  if (tierRank(previousTier) < 3 && tierRank(currentTier) >= 3) newlyUnlockedTiers.push('provenance');

  const tick = sanitizeNonNegativeTick(options.tick);
  const catalogSpec = BESTIARY_CATALOG[normalizedId as EnemyKind];

  const mergedAffixes = dedupeSorted([
    ...(existing?.observedAffixes ?? []),
    ...(options.affix ? [options.affix] : []),
    ...(options.affixes ?? []),
  ]);

  const mergedWeaknesses = dedupeSorted([
    ...(existing?.recordedWeaknesses ?? []),
    ...(options.weakness ? [options.weakness] : []),
    ...(options.weaknesses ?? []),
    ...(tierRank(currentTier) >= 2 && catalogSpec ? catalogSpec.defaultWeaknesses : []),
  ]);

  const nextEntry = freezeBestiaryEntry({
    enemyId: normalizedId,
    kills: nextKills,
    observedAffixes: mergedAffixes,
    recordedWeaknesses: mergedWeaknesses,
    firstSeenTick: existing?.firstSeenTick ?? tick,
    lastKillTick: tick ?? existing?.lastKillTick ?? null,
  });

  const nextState = freezeArchiveState({
    ...state,
    bestiary: {
      ...state.bestiary,
      [normalizedId]: nextEntry,
    },
  });

  return {
    state: nextState,
    entry: nextEntry,
    previousTier,
    currentTier,
    newlyUnlockedTiers: Object.freeze(newlyUnlockedTiers),
    changed: true,
  };
}

/**
 * Records an observed weakness or countermeasure tag for an enemy type deterministically.
 */
export function recordEnemyWeakness(
  state: CodexArchiveState,
  enemyId: string,
  weakness: string,
  tick?: number,
): CodexArchiveState {
  const normalizedId = enemyId.trim();
  const normalizedWeakness = weakness.trim();
  if (normalizedId.length === 0 || normalizedWeakness.length === 0) return state;

  const existing = state.bestiary[normalizedId];
  if (existing?.recordedWeaknesses.includes(normalizedWeakness)) {
    return state;
  }

  const resolvedTick = sanitizeNonNegativeTick(tick);
  const nextEntry = freezeBestiaryEntry({
    enemyId: normalizedId,
    kills: existing?.kills ?? 0,
    observedAffixes: existing?.observedAffixes ?? [],
    recordedWeaknesses: [...(existing?.recordedWeaknesses ?? []), normalizedWeakness],
    firstSeenTick: existing?.firstSeenTick ?? resolvedTick,
    lastKillTick: existing?.lastKillTick ?? null,
  });

  return freezeArchiveState({
    ...state,
    bestiary: {
      ...state.bestiary,
      [normalizedId]: nextEntry,
    },
  });
}

export interface RecordItemDiscoveryOptions {
  readonly category?: CodexItemCategory;
  readonly tick?: number;
  readonly tier?: number;
  readonly calibration?: number;
}

export interface RecordItemDiscoveryResult {
  readonly state: CodexArchiveState;
  readonly entry: DiscoveredArmamentEntry | null;
  readonly newlyDiscovered: boolean;
  readonly changed: boolean;
}

/**
 * Records a weapon, relic, or optic module pickup into the Codex Armaments registry,
 * unlocking its hardware lore on first discovery.
 */
export function recordItemDiscovery(
  state: CodexArchiveState,
  itemId: string,
  options: RecordItemDiscoveryOptions = {},
): RecordItemDiscoveryResult {
  const normalizedId = itemId.trim();
  if (normalizedId.length === 0) {
    return {
      state,
      entry: null,
      newlyDiscovered: false,
      changed: false,
    };
  }

  const existing = state.armaments[normalizedId];
  const catalogSpec = CODEX_ITEM_CATALOG[normalizedId];
  const tick = sanitizeNonNegativeTick(options.tick);
  const rawTier = options.tier ?? 1;
  const clampedTier = Number.isFinite(rawTier) ? Math.max(1, Math.min(6, Math.floor(rawTier))) : 1;
  const rawCal = options.calibration ?? 0;
  const clampedCal = Number.isFinite(rawCal) ? Math.max(0, Math.min(15, Math.floor(rawCal))) : 0;

  const nextEntry = freezeArmamentEntry({
    itemId: normalizedId,
    category: existing?.category ?? catalogSpec?.category ?? options.category ?? 'weapon',
    discoveredAtTick: existing?.discoveredAtTick ?? tick,
    acquisitionCount: (existing?.acquisitionCount ?? 0) + 1,
    highestTierSeen: Math.max(existing?.highestTierSeen ?? 1, clampedTier),
    highestCalibrationSeen: Math.max(existing?.highestCalibrationSeen ?? 0, clampedCal),
    loreUnlocked: true,
  });

  const nextState = freezeArchiveState({
    ...state,
    armaments: {
      ...state.armaments,
      [normalizedId]: nextEntry,
    },
  });

  return {
    state: nextState,
    entry: nextEntry,
    newlyDiscovered: existing === undefined,
    changed: true,
  };
}

export interface RecordTelemetryLogOptions {
  readonly tick?: number;
  readonly sectorCode?: string | null;
  readonly markRead?: boolean;
}

export interface RecordTelemetryLogResult {
  readonly state: CodexArchiveState;
  readonly entry: TelemetryLogEntry | null;
  readonly newlyDiscovered: boolean;
  readonly changed: boolean;
}

/**
 * Unlocks a discovered Sector Zero telemetry log entry in the archive.
 * Idempotent once discovered unless `markRead` transitions an unread log to read.
 */
export function recordTelemetryLog(
  state: CodexArchiveState,
  logId: string,
  options: RecordTelemetryLogOptions = {},
): RecordTelemetryLogResult {
  const normalizedId = logId.trim();
  if (normalizedId.length === 0) {
    return {
      state,
      entry: null,
      newlyDiscovered: false,
      changed: false,
    };
  }

  const existing = state.telemetryLogs[normalizedId];
  const catalogSpec = TELEMETRY_LOG_CATALOG[normalizedId];
  const nextRead = Boolean(existing?.read || options.markRead);

  if (existing && existing.read === nextRead) {
    return {
      state,
      entry: existing,
      newlyDiscovered: false,
      changed: false,
    };
  }

  const tick = sanitizeNonNegativeTick(options.tick);
  const sectorCode = options.sectorCode?.trim() || existing?.sectorCode || catalogSpec?.sectorCode || null;

  const nextEntry = freezeTelemetryLogEntry({
    logId: normalizedId,
    discoveredAtTick: existing?.discoveredAtTick ?? tick,
    sectorCode,
    read: nextRead,
  });

  const nextState = freezeArchiveState({
    ...state,
    telemetryLogs: {
      ...state.telemetryLogs,
      [normalizedId]: nextEntry,
    },
  });

  return {
    state: nextState,
    entry: nextEntry,
    newlyDiscovered: existing === undefined,
    changed: true,
  };
}

/** Marks an already-discovered telemetry log entry as read (no-op if undiscovered or already read). */
export function markTelemetryLogRead(state: CodexArchiveState, logId: string): CodexArchiveState {
  const normalizedId = logId.trim();
  const existing = state.telemetryLogs[normalizedId];
  if (!existing || existing.read) return state;

  return freezeArchiveState({
    ...state,
    telemetryLogs: {
      ...state.telemetryLogs,
      [normalizedId]: freezeTelemetryLogEntry({
        ...existing,
        read: true,
      }),
    },
  });
}

export interface UnlockLoreForSector1ProgressInput {
  readonly clearedZones: ReadonlySet<string> | readonly string[];
  readonly outpost2Authorized?: boolean;
  readonly tick?: number;
}

export interface UnlockLoreForSector1ProgressResult {
  readonly state: CodexArchiveState;
  readonly newlyUnlockedIds: readonly string[];
  readonly unlockedIds: readonly string[];
  readonly changed: boolean;
}

const SECTOR1_LORE_BY_ZONE: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['corroded_noir', ['log-sector-02', 'log-sector-05']],
  ['subdeck_media', ['log-sector-03', 'log-sector-04']],
  ['cyanotype_vault', ['log-sector-07']],
];

/**
 * Deterministically unlocks Sector 1 Codex telemetry logs for 0/3 arrival,
 * each cleared Sector 1 combat zone (`corroded_noir`, `subdeck_media`, `cyanotype_vault`),
 * and Outpost II transit authorization (`log-sector-06`).
 */
export function unlockLoreForSector1Progress(
  state: CodexArchiveState,
  input: UnlockLoreForSector1ProgressInput,
): UnlockLoreForSector1ProgressResult {
  const clearedSet =
    input.clearedZones instanceof Set ? input.clearedZones : new Set<string>(input.clearedZones);
  const targetLogIds: string[] = ['log-sector-01'];

  for (const [zoneId, logIds] of SECTOR1_LORE_BY_ZONE) {
    if (clearedSet.has(zoneId)) {
      targetLogIds.push(...logIds);
    }
  }

  if (input.outpost2Authorized) {
    targetLogIds.push('log-sector-06');
  }

  let nextState = state;
  const newlyUnlockedIds: string[] = [];

  for (const logId of targetLogIds) {
    const res = recordTelemetryLog(nextState, logId, { tick: input.tick });
    if (res.changed) {
      nextState = res.state;
    }
    if (res.newlyDiscovered) {
      newlyUnlockedIds.push(logId);
    }
  }

  return {
    state: nextState,
    newlyUnlockedIds: Object.freeze(newlyUnlockedIds),
    unlockedIds: Object.freeze(targetLogIds),
    changed: nextState !== state,
  };
}

export interface BestiaryDossierProjection {
  readonly enemyId: string;
  readonly designation: string;
  readonly name: string;
  readonly kills: number;
  readonly tier: BestiaryTier;
  readonly nextThreshold: number | null;
  readonly killsToNextTier: number;
  readonly silhouetteUnlocked: boolean;
  readonly weakpointsUnlocked: boolean;
  readonly provenanceUnlocked: boolean;
  readonly silhouetteSummary: string | null;
  readonly weakpoints: readonly string[];
  readonly telemetryProvenance: string | null;
  readonly observedAffixes: readonly string[];
  readonly recordedWeaknesses: readonly string[];
}

/** Projects the tiered dossier state for a single enemy ID based on current kill thresholds. */
export function getBestiaryDossier(state: CodexArchiveState, enemyId: string): BestiaryDossierProjection {
  const normalizedId = enemyId.trim();
  const entry = state.bestiary[normalizedId];
  const kills = entry?.kills ?? 0;
  const tier = resolveBestiaryTier(kills);
  const nextThreshold = nextBestiaryThreshold(kills);
  const killsToNextTier = nextThreshold === null ? 0 : Math.max(0, nextThreshold - kills);

  const spec = BESTIARY_CATALOG[normalizedId as EnemyKind];
  const designation = spec?.designation ?? `EXT // ${normalizedId.toUpperCase()}`;
  const name = spec?.name ?? normalizedId;

  const silhouetteUnlocked = tierRank(tier) >= 1;
  const weakpointsUnlocked = tierRank(tier) >= 2;
  const provenanceUnlocked = tierRank(tier) >= 3;

  const silhouetteSummary = silhouetteUnlocked
    ? (spec?.silhouetteSummary ??
      `Field telemetry silhouette indexed for ${normalizedId}; structural profile logged.`)
    : null;

  const weakpoints = weakpointsUnlocked
    ? Object.freeze(
        spec?.weakpoints
          ? [...spec.weakpoints]
          : [`${normalizedId} combat cadence indexed across ${kills} neutralizations.`],
      )
    : Object.freeze([]);

  const telemetryProvenance = provenanceUnlocked
    ? (spec?.telemetryProvenance ??
      `Extended telemetry provenance compiled after ${BESTIARY_UNLOCK_THRESHOLDS.provenance} verified neutralizations of ${normalizedId}.`)
    : null;

  const recordedWeaknesses = weakpointsUnlocked
    ? dedupeSorted([...(entry?.recordedWeaknesses ?? []), ...(spec?.defaultWeaknesses ?? [])])
    : (entry?.recordedWeaknesses ?? Object.freeze([]));

  return Object.freeze({
    enemyId: normalizedId,
    designation,
    name,
    kills,
    tier,
    nextThreshold,
    killsToNextTier,
    silhouetteUnlocked,
    weakpointsUnlocked,
    provenanceUnlocked,
    silhouetteSummary,
    weakpoints,
    telemetryProvenance,
    observedAffixes: entry?.observedAffixes ?? Object.freeze([]),
    recordedWeaknesses,
  });
}

/** Lists dossier projections for all canonical Sector 01 enemies plus any extra recorded IDs. */
export function listBestiaryDossiers(state: CodexArchiveState): readonly BestiaryDossierProjection[] {
  const seen = new Set<string>(BESTIARY_CATALOG_IDS);
  const orderedIds: string[] = [...BESTIARY_CATALOG_IDS];
  for (const id of Object.keys(state.bestiary).sort()) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }
  return Object.freeze(orderedIds.map((id) => getBestiaryDossier(state, id)));
}

export interface WeaponCodexProjection {
  readonly itemId: string;
  readonly category: CodexItemCategory;
  readonly name: string;
  readonly manufacturer: string;
  readonly discovered: boolean;
  readonly acquisitionCount: number;
  readonly highestTierSeen: number;
  readonly highestCalibrationSeen: number;
  readonly summary: string | null;
  readonly lore: string | null;
}

/** Projects a weapon/relic codex entry, gating detailed hardware lore behind discovery. */
export function getWeaponCodexEntry(state: CodexArchiveState, itemId: string): WeaponCodexProjection {
  const normalizedId = itemId.trim();
  const entry = state.armaments[normalizedId];
  const spec = CODEX_ITEM_CATALOG[normalizedId];
  const discovered = Boolean(entry?.loreUnlocked);

  return Object.freeze({
    itemId: normalizedId,
    category: entry?.category ?? spec?.category ?? 'weapon',
    name: spec?.name ?? normalizedId,
    manufacturer: spec?.manufacturer ?? 'Sector Zero Unlisted Issue',
    discovered,
    acquisitionCount: entry?.acquisitionCount ?? 0,
    highestTierSeen: entry?.highestTierSeen ?? 0,
    highestCalibrationSeen: entry?.highestCalibrationSeen ?? 0,
    summary: discovered ? (spec?.summary ?? `Field hardware record for ${normalizedId}.`) : null,
    lore: discovered ? (spec?.lore ?? `Telemetry provenance logged upon recovery of ${normalizedId}.`) : null,
  });
}

/** Lists armament codex projections for all cataloged hardware plus any extra discovered items. */
export function listWeaponCodexEntries(state: CodexArchiveState): readonly WeaponCodexProjection[] {
  const seen = new Set<string>(CODEX_ITEM_CATALOG_IDS);
  const orderedIds: string[] = [...CODEX_ITEM_CATALOG_IDS];
  for (const id of Object.keys(state.armaments).sort()) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }
  return Object.freeze(orderedIds.map((id) => getWeaponCodexEntry(state, id)));
}

export interface TelemetryLogProjection {
  readonly logId: string;
  readonly sectorCode: string;
  readonly channel: string;
  readonly title: string;
  readonly discovered: boolean;
  readonly read: boolean;
  readonly discoveredAtTick: number | null;
  readonly transcript: string | null;
}

/** Projects a Sector Zero telemetry log entry, hiding transcript text until discovered. */
export function getTelemetryLogEntry(state: CodexArchiveState, logId: string): TelemetryLogProjection {
  const normalizedId = logId.trim();
  const entry = state.telemetryLogs[normalizedId];
  const spec = TELEMETRY_LOG_CATALOG[normalizedId];
  const discovered = entry !== undefined;

  return Object.freeze({
    logId: normalizedId,
    sectorCode: entry?.sectorCode ?? spec?.sectorCode ?? 'SECTOR ZERO // UNINDEXED',
    channel: spec?.channel ?? 'TELEMETRY-EXT',
    title: spec?.title ?? `DISPATCH // ${normalizedId.toUpperCase()}`,
    discovered,
    read: entry?.read ?? false,
    discoveredAtTick: entry?.discoveredAtTick ?? null,
    transcript: discovered
      ? (spec?.transcript ?? `Recovered field telemetry packet (${normalizedId}).`)
      : null,
  });
}

/** Lists telemetry log projections for all cataloged dispatches plus any extra discovered logs. */
export function listTelemetryLogEntries(state: CodexArchiveState): readonly TelemetryLogProjection[] {
  const seen = new Set<string>(TELEMETRY_LOG_CATALOG_IDS);
  const orderedIds: string[] = [...TELEMETRY_LOG_CATALOG_IDS];
  for (const id of Object.keys(state.telemetryLogs).sort()) {
    if (!seen.has(id)) {
      seen.add(id);
      orderedIds.push(id);
    }
  }
  return Object.freeze(orderedIds.map((id) => getTelemetryLogEntry(state, id)));
}

export interface BestiaryCompletionSummary {
  readonly discoveredCount: number;
  readonly masteredCount: number;
  readonly totalCount: number;
  readonly tiersUnlocked: number;
  readonly tiersTotal: number;
  readonly extraDiscoveredCount: number;
  readonly totalKills: number;
  readonly percentage: number;
}

export interface ArchiveSectionCompletionSummary {
  readonly discoveredCount: number;
  readonly totalCount: number;
  readonly extraDiscoveredCount: number;
  readonly percentage: number;
}

export interface TelemetryLogCompletionSummary extends ArchiveSectionCompletionSummary {
  readonly readCount: number;
}

export interface CodexCompletionSummary {
  readonly bestiary: BestiaryCompletionSummary;
  readonly armaments: ArchiveSectionCompletionSummary;
  readonly telemetryLogs: TelemetryLogCompletionSummary;
  readonly overall: {
    readonly unlockedUnits: number;
    readonly totalUnits: number;
    readonly percentage: number;
  };
}

function roundPercent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((Math.max(0, Math.min(denominator, numerator)) / denominator) * 1000) / 10;
}

/**
 * Computes deterministic completion percentages across Bestiary dossiers,
 * Armaments, and Sector Zero Telemetry Logs.
 */
export function getCodexCompletionSummary(state: CodexArchiveState): CodexCompletionSummary {
  const bestiarySet = new Set<string>(BESTIARY_CATALOG_IDS);
  let bestiaryDiscovered = 0;
  let bestiaryMastered = 0;
  let bestiaryTiersUnlocked = 0;

  for (const id of BESTIARY_CATALOG_IDS) {
    const kills = state.bestiary[id]?.kills ?? 0;
    const tier = resolveBestiaryTier(kills);
    const rank = tierRank(tier);
    if (rank >= 1) bestiaryDiscovered += 1;
    if (rank >= 3) bestiaryMastered += 1;
    bestiaryTiersUnlocked += rank;
  }

  let extraBestiary = 0;
  let totalKills = 0;
  for (const [id, entry] of Object.entries(state.bestiary)) {
    totalKills += entry.kills;
    if (!bestiarySet.has(id) && entry.kills >= BESTIARY_UNLOCK_THRESHOLDS.silhouette) {
      extraBestiary += 1;
    }
  }

  const bestiaryTotal = BESTIARY_CATALOG_IDS.length;
  const bestiaryTiersTotal = bestiaryTotal * 3;

  const itemSet = new Set<string>(CODEX_ITEM_CATALOG_IDS);
  let armamentsDiscovered = 0;
  for (const id of CODEX_ITEM_CATALOG_IDS) {
    if (state.armaments[id]?.loreUnlocked) armamentsDiscovered += 1;
  }
  let extraArmaments = 0;
  for (const [id, entry] of Object.entries(state.armaments)) {
    if (!itemSet.has(id) && entry.loreUnlocked) extraArmaments += 1;
  }
  const armamentsTotal = CODEX_ITEM_CATALOG_IDS.length;

  const logSet = new Set<string>(TELEMETRY_LOG_CATALOG_IDS);
  let logsDiscovered = 0;
  let logsRead = 0;
  for (const id of TELEMETRY_LOG_CATALOG_IDS) {
    const entry = state.telemetryLogs[id];
    if (entry) {
      logsDiscovered += 1;
      if (entry.read) logsRead += 1;
    }
  }
  let extraLogs = 0;
  for (const id of Object.keys(state.telemetryLogs)) {
    if (!logSet.has(id)) extraLogs += 1;
  }
  const logsTotal = TELEMETRY_LOG_CATALOG_IDS.length;

  const unlockedUnits = bestiaryTiersUnlocked + armamentsDiscovered + logsDiscovered;
  const totalUnits = bestiaryTiersTotal + armamentsTotal + logsTotal;

  return Object.freeze({
    bestiary: Object.freeze({
      discoveredCount: bestiaryDiscovered,
      masteredCount: bestiaryMastered,
      totalCount: bestiaryTotal,
      tiersUnlocked: bestiaryTiersUnlocked,
      tiersTotal: bestiaryTiersTotal,
      extraDiscoveredCount: extraBestiary,
      totalKills,
      percentage: roundPercent(bestiaryTiersUnlocked, bestiaryTiersTotal),
    }),
    armaments: Object.freeze({
      discoveredCount: armamentsDiscovered,
      totalCount: armamentsTotal,
      extraDiscoveredCount: extraArmaments,
      percentage: roundPercent(armamentsDiscovered, armamentsTotal),
    }),
    telemetryLogs: Object.freeze({
      discoveredCount: logsDiscovered,
      readCount: logsRead,
      totalCount: logsTotal,
      extraDiscoveredCount: extraLogs,
      percentage: roundPercent(logsDiscovered, logsTotal),
    }),
    overall: Object.freeze({
      unlockedUnits,
      totalUnits,
      percentage: roundPercent(unlockedUnits, totalUnits),
    }),
  });
}

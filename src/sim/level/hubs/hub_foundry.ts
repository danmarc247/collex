import { Surface } from '../schema';
import type { HubDef, HubStationKind } from './types';

/** Standardized Outpost-02 station roles per Decision A4. */
export type Outpost02StationRole =
  | 'quartermaster'
  | 'optics_calibration'
  | 'bounty_telemetry'
  | 'stash_locker'
  | 'proving_target_console'
  | 'warp_gate';

/** Target HUD surface opened by each standardized Outpost-02 station. */
export type Outpost02HudPanelTarget =
  'station' | 'stashPanel' | 'hubBountyPanel' | 'telemetryWallPanel' | 'provingConsole';

/** Foundry specialist operator IDs aligned with `act2FoundryHazards.ts`. */
export type Outpost02FoundryOperatorRole = 'supply_quartermaster' | 'furnace_calibrator' | 'armor_smith';

/** Canonical Lore Bible operator metadata for Outpost II (Sodium Sanctuary). */
export interface FoundryNpcCastMember {
  readonly stationKind: HubStationKind;
  readonly npcName: string;
  readonly callsign: string;
  readonly speakerId: string;
  readonly department: 'Continuity' | 'Retention' | 'Loss Prevention';
  readonly roleTitle: string;
  readonly foundryOperatorRole: Outpost02FoundryOperatorRole | null;
  readonly reactiveKnots: readonly string[];
}

/**
 * Standardized Outpost-02 station specification (Decision A4).
 * Retains underlying `HubStationKind` schema keys (`vending`, `proptable`, `dubbing`)
 * for LevelSchema / hub-validation parity while standardizing their Outpost-02 roles
 * to the Stash Locker and Proving Bay Target Console and wiring the Foundry NPC cast.
 */
export interface Outpost02StationStandard {
  readonly kind: HubStationKind;
  readonly role: Outpost02StationRole;
  readonly displayLabel: string;
  readonly npcName: string;
  readonly callsign: string;
  readonly foundryOperatorRole: Outpost02FoundryOperatorRole | null;
  readonly replacesLegacyKind: 'vending' | 'proptable' | 'dubbing' | null;
  readonly panelTarget: Outpost02HudPanelTarget;
  readonly cell: readonly [number, number];
}

export const OUTPOST_02_FOUNDRY_CAST: Readonly<Record<HubStationKind, FoundryNpcCastMember>> = Object.freeze({
  merchant: Object.freeze({
    stationKind: 'merchant',
    npcName: 'Pell Hargreave',
    callsign: 'QM-02',
    speakerId: 'merchant',
    department: 'Retention',
    roleTitle: 'Supply Quartermaster // Forward Coolant & Ration Depot',
    foundryOperatorRole: 'supply_quartermaster',
    reactiveKnots: Object.freeze(['hub2_pell_arrival', 'hub2_pell_sodium_clear']),
  }),
  gaffer: Object.freeze({
    stationKind: 'gaffer',
    npcName: 'Marguerite Okonkwo-Bell',
    callsign: 'OPT-02',
    speakerId: 'gaffer',
    department: 'Loss Prevention',
    roleTitle: 'Furnace & Optics Calibrator // Arc-Shield Rigging Bench',
    foundryOperatorRole: 'furnace_calibrator',
    reactiveKnots: Object.freeze([
      'hub2_marguerite_arrival',
      'hub2_marguerite_sodium_clear',
      'hub2_marguerite_amber_clear',
    ]),
  }),
  supervisor: Object.freeze({
    stationKind: 'supervisor',
    npcName: 'Philippa Marrow',
    callsign: 'ARC-02',
    speakerId: 'supervisor',
    department: 'Continuity',
    roleTitle: 'Records & Telemetry Supervisor // Continuity Terminal',
    foundryOperatorRole: null,
    reactiveKnots: Object.freeze([
      'hub2_philippa_arrival',
      'hub2_philippa_sodium_clear',
      'hub2_philippa_ferrofluid_clear',
    ]),
  }),
  vending: Object.freeze({
    stationKind: 'vending',
    npcName: 'Sunil Abernathy-Kowal',
    callsign: 'LOG-02',
    speakerId: 'vending',
    department: 'Retention',
    roleTitle: 'Logistics Dispenser // Stash Locker & Quick-Prep',
    foundryOperatorRole: null,
    reactiveKnots: Object.freeze([]),
  }),
  proptable: Object.freeze({
    stationKind: 'proptable',
    npcName: 'Odalys Frame',
    callsign: 'ARM-02',
    speakerId: 'proptable',
    department: 'Continuity',
    roleTitle: 'Armor Smith & Auxiliary Supply // Stash Locker Console',
    foundryOperatorRole: 'armor_smith',
    reactiveKnots: Object.freeze(['hub2_odalys_ferrofluid_clear']),
  }),
  dubbing: Object.freeze({
    stationKind: 'dubbing',
    npcName: 'Teddy Vasquez-Moll',
    callsign: 'PRV-02',
    speakerId: 'dubbing',
    department: 'Retention',
    roleTitle: 'Acoustic & Target Calibration // Proving Bay Console',
    foundryOperatorRole: null,
    reactiveKnots: Object.freeze(['hub2_teddy_ferrofluid_clear']),
  }),
  gate: Object.freeze({
    stationKind: 'gate',
    npcName: 'Ludo Fennimore',
    callsign: 'GATE-02',
    speakerId: 'gate',
    department: 'Continuity',
    roleTitle: 'Transit Bulkhead & Lift Operator // Sector 02 Gate',
    foundryOperatorRole: null,
    reactiveKnots: Object.freeze(['hub2_ludo_all_zones_clear']),
  }),
});

export const OUTPOST_02_STATION_STANDARD: Readonly<Record<HubStationKind, Outpost02StationStandard>> =
  Object.freeze({
    merchant: Object.freeze({
      kind: 'merchant',
      role: 'quartermaster',
      displayLabel: 'QUARTERMASTER-02 // PELL HARGREAVE',
      npcName: OUTPOST_02_FOUNDRY_CAST.merchant.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.merchant.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.merchant.foundryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([8, 3] as const),
    }),
    gaffer: Object.freeze({
      kind: 'gaffer',
      role: 'optics_calibration',
      displayLabel: 'FURNACE & OPTICS BENCH // MARGUERITE OKONKWO-BELL',
      npcName: OUTPOST_02_FOUNDRY_CAST.gaffer.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.gaffer.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.gaffer.foundryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([8, 28] as const),
    }),
    supervisor: Object.freeze({
      kind: 'supervisor',
      role: 'bounty_telemetry',
      displayLabel: 'RECORDS & TELEMETRY // PHILIPPA MARROW',
      npcName: OUTPOST_02_FOUNDRY_CAST.supervisor.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.supervisor.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.supervisor.foundryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'hubBountyPanel',
      cell: Object.freeze([40, 3] as const),
    }),
    vending: Object.freeze({
      kind: 'vending',
      role: 'stash_locker',
      displayLabel: 'STASH LOCKER // SUNIL ABERNATHY-KOWAL',
      npcName: OUTPOST_02_FOUNDRY_CAST.vending.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.vending.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.vending.foundryOperatorRole,
      replacesLegacyKind: 'vending',
      panelTarget: 'stashPanel',
      cell: Object.freeze([24, 3] as const),
    }),
    proptable: Object.freeze({
      kind: 'proptable',
      role: 'stash_locker',
      displayLabel: 'STASH LOCKER & ARMOR SMITH // ODALYS FRAME',
      npcName: OUTPOST_02_FOUNDRY_CAST.proptable.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.proptable.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.proptable.foundryOperatorRole,
      replacesLegacyKind: 'proptable',
      panelTarget: 'stashPanel',
      cell: Object.freeze([24, 28] as const),
    }),
    dubbing: Object.freeze({
      kind: 'dubbing',
      role: 'proving_target_console',
      displayLabel: 'PROVING BAY // TEDDY VASQUEZ-MOLL',
      npcName: OUTPOST_02_FOUNDRY_CAST.dubbing.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.dubbing.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.dubbing.foundryOperatorRole,
      replacesLegacyKind: 'dubbing',
      panelTarget: 'provingConsole',
      cell: Object.freeze([40, 28] as const),
    }),
    gate: Object.freeze({
      kind: 'gate',
      role: 'warp_gate',
      displayLabel: 'WARP GATE // LUDO FENNIMORE — SECTOR 02 TRANSIT',
      npcName: OUTPOST_02_FOUNDRY_CAST.gate.npcName,
      callsign: OUTPOST_02_FOUNDRY_CAST.gate.callsign,
      foundryOperatorRole: OUTPOST_02_FOUNDRY_CAST.gate.foundryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([50, 15] as const),
    }),
  });

/** Returns the standardized Decision A4 role and display metadata for an Outpost-02 station kind. */
export function getOutpost02StationStandard(kind: HubStationKind): Outpost02StationStandard {
  return OUTPOST_02_STATION_STANDARD[kind];
}

/** True when a legacy station kind (`vending`, `proptable`, `dubbing`) maps to a standardized Outpost-02 A4 station. */
export function isLegacyOutpost02StationReplaced(kind: HubStationKind): boolean {
  return OUTPOST_02_STATION_STANDARD[kind].replacesLegacyKind !== null;
}

/** Returns the canonical Lore Bible Foundry NPC cast member stationed at `kind`. */
export function getFoundryNpcByStation(kind: HubStationKind): FoundryNpcCastMember {
  return OUTPOST_02_FOUNDRY_CAST[kind];
}

/**
 * Outpost II — Sodium Sanctuary (54 x 32).
 * Long industrial nave with a raised grated spine, three northern and three southern
 * recessed station bays, sodium and crimson illumination, and an eastern furnace gate chamber.
 */
export const HUB_FOUNDRY: HubDef = {
  id: 'hub_foundry',
  sector: 2,
  label: 'OUTPOST II // SODIUM SANCTUARY',
  map: [
    '######################################################', // 0
    '###............####............####............#######', // 1
    '###.P........m.####.c........c.####.m........P.#######', // 2
    '###.....1......####.....4......####.....3......#######', // 3
    '###............####............####............#######', // 4
    '###.b........b.####............####.b........b.#######', // 5
    '###............####............####............#######', // 6
    '###....====....####....====....####....====....#######', // 7
    '#######====############====############====###########', // 8
    '#######====############====############====###########', // 9
    '#....................................................#', // 10
    '#..P........~~~~~~~~~~~~~~~~~~~~~~~~~~~...........P..#', // 11
    '#..c..............................................c..#', // 12
    '#....................................................#', // 13
    '#....==========================================......#', // 14
    '#.....@========================================...7..#', // 15
    '#....==========================================......#', // 16
    '#....==========================================......#', // 17
    '#....................................................#', // 18
    '#..c..............................................c..#', // 19
    '#..P........~~~~~~~~~~~~~~~~~~~~~~~~~~~...........P..#', // 20
    '#....................................................#', // 21
    '#######====############====############====###########', // 22
    '#######====############====############====###########', // 23
    '###....====....####....====....####....====....#######', // 24
    '###............####............####............#######', // 25
    '###.b........b.####............####.b........b.#######', // 26
    '###............####............####............#######', // 27
    '###.....2......####.....5......####.....6......#######', // 28
    '###.P........m.####.s........s.####.m........P.#######', // 29
    '###............####............####............#######', // 30
    '######################################################', // 31
  ],
  rooms: [
    { x: 1, y: 10, w: 52, h: 12, kind: 'start', zone: 'foundry', anchor: true },
    { x: 3, y: 1, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
    { x: 19, y: 1, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
    { x: 35, y: 1, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
    { x: 3, y: 24, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
    { x: 19, y: 24, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
    { x: 35, y: 24, w: 12, h: 7, kind: 'vendor', zone: 'foundry', anchor: true },
  ],
  links: [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
  ],
  palette: ['sodium', 'crimson', 'cyan'],
  lights: [
    // Central nave sodium spine
    ['sodium', 7, 15, 'sodium', 'steady', 0],
    ['sodium', 17, 15, 'sodium', 'steady', 0],
    ['sodium', 27, 15, 'sodium', 'buzz', 0],
    ['sodium', 37, 15, 'sodium', 'steady', 0],
    ['emergency', 46, 15, 'crimson', 'pulse', 3],
    ['sodium', 49, 15, 'sodium', 'steady', 3],
    // North bays (merchant 1, vending 4, supervisor 3)
    ['sodium', 8, 5, 'sodium', 'steady', 0],
    ['crt', 12, 3, 'cyan', 'steady', 0],
    ['barrel_fire', 24, 5, 'sodium', 'pulse', 0],
    ['emergency', 40, 5, 'crimson', 'steady', 0],
    // South bays (gaffer 2, proptable 5, dubbing 6)
    ['barrel_fire', 8, 26, 'sodium', 'pulse', 2],
    ['sodium', 24, 26, 'sodium', 'steady', 2],
    ['emergency', 40, 26, 'crimson', 'steady', 2],
    ['crt', 37, 28, 'cyan', 'steady', 2],
  ],
  floor: {
    default: Surface.CONCRETE,
    regions: [{ x: 5, y: 14, w: 42, h: 4, surface: Surface.GRATE }],
  },
  stationRot: {
    merchant: 0,
    gaffer: 2,
    supervisor: 0,
    vending: 0,
    proptable: 2,
    dubbing: 2,
    gate: 3,
  },
};

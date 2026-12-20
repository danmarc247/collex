import { Surface } from '../schema';
import type { HubDef, HubStationKind } from './types';

/** Standardized Outpost-03 (Gallery) station roles. */
export type Outpost03StationRole =
  | 'supply_vendor'
  | 'calibration_bench'
  | 'bounty_board'
  | 'stash_vault'
  | 'modding_workbench'
  | 'telemetry_wall'
  | 'transit_gate';

/** Target HUD surface opened by each standardized Outpost-03 station. */
export type Outpost03HudPanelTarget = 'station' | 'stashPanel' | 'hubBountyPanel' | 'telemetryWallPanel';

/** Gallery specialist operator roles for Outpost III (Optic Sanctuary). */
export type Outpost03GalleryOperatorRole =
  'supply_vendor' | 'optics_calibrator' | 'records_auditor' | 'chassis_rigger';

/** Canonical Lore Bible operator metadata for Outpost III (Optic Sanctuary). */
export interface GalleryNpcCastMember {
  readonly stationKind: HubStationKind;
  readonly npcName: string;
  readonly callsign: string;
  readonly speakerId: string;
  readonly department: 'Continuity' | 'Retention' | 'Loss Prevention';
  readonly roleTitle: string;
  readonly galleryOperatorRole: Outpost03GalleryOperatorRole | null;
  readonly npcCell: readonly [number, number];
  readonly reactiveKnots: readonly string[];
}

/**
 * Standardized Outpost-03 (Optic Sanctuary) station specification.
 * Retains underlying `HubStationKind` schema keys (`vending`, `proptable`, `dubbing`)
 * for LevelSchema / hub-validation parity while standardizing their Outpost-03 roles
 * to Stash Vault, Modding Workbench, and Telemetry Wall and binding the canonical Gallery cast.
 */
export interface Outpost03StationStandard {
  readonly kind: HubStationKind;
  readonly role: Outpost03StationRole;
  readonly displayLabel: string;
  readonly npcName: string;
  readonly callsign: string;
  readonly galleryOperatorRole: Outpost03GalleryOperatorRole | null;
  readonly replacesLegacyKind: 'vending' | 'proptable' | 'dubbing' | null;
  readonly panelTarget: Outpost03HudPanelTarget;
  readonly cell: readonly [number, number];
  readonly npcCell: readonly [number, number];
}

export const OUTPOST_03_GALLERY_CAST: Readonly<Record<HubStationKind, GalleryNpcCastMember>> = Object.freeze({
  merchant: Object.freeze({
    stationKind: 'merchant',
    npcName: 'Pell Hargreave',
    callsign: 'QM-03',
    speakerId: 'merchant',
    department: 'Retention',
    roleTitle: 'Supply Vendor // Optic Sanctuary Requisition Rail',
    galleryOperatorRole: 'supply_vendor',
    npcCell: Object.freeze([6, 15] as const),
    reactiveKnots: Object.freeze(['hub3_pell_arrival', 'hub3_pell_triptych_clear']),
  }),
  gaffer: Object.freeze({
    stationKind: 'gaffer',
    npcName: 'Dr. Maren Solis',
    callsign: 'OPT-03',
    speakerId: 'gaffer',
    department: 'Loss Prevention',
    roleTitle: 'Optics & Calibration Lead // 400nm Collimator Bench',
    galleryOperatorRole: 'optics_calibrator',
    npcCell: Object.freeze([22, 31] as const),
    reactiveKnots: Object.freeze(['hub3_solis_arrival', 'hub3_solis_bloom_clear', 'hub3_solis_prism_clear']),
  }),
  supervisor: Object.freeze({
    stationKind: 'supervisor',
    npcName: 'Philippa Marrow',
    callsign: 'ARC-03',
    speakerId: 'supervisor',
    department: 'Continuity',
    roleTitle: 'Records Supervisor // Bounty Board & Manifest Terminal',
    galleryOperatorRole: 'records_auditor',
    npcCell: Object.freeze([23, 4] as const),
    reactiveKnots: Object.freeze([
      'hub3_philippa_arrival',
      'hub3_philippa_bloom_clear',
      'hub3_philippa_triptych_clear',
    ]),
  }),
  vending: Object.freeze({
    stationKind: 'vending',
    npcName: 'Sunil Abernathy-Kowal',
    callsign: 'LOG-03',
    speakerId: 'vending',
    department: 'Retention',
    roleTitle: 'Logistics Dispenser // Stash Vault & Gear Archive',
    galleryOperatorRole: null,
    npcCell: Object.freeze([8, 4] as const),
    reactiveKnots: Object.freeze([]),
  }),
  proptable: Object.freeze({
    stationKind: 'proptable',
    npcName: 'Odalys Frame',
    callsign: 'MOD-03',
    speakerId: 'proptable',
    department: 'Continuity',
    roleTitle: 'Chassis Rigging & Salvage // Modding Workbench',
    galleryOperatorRole: 'chassis_rigger',
    npcCell: Object.freeze([6, 27] as const),
    reactiveKnots: Object.freeze(['hub3_odalys_bloom_clear', 'hub3_odalys_post_story']),
  }),
  dubbing: Object.freeze({
    stationKind: 'dubbing',
    npcName: 'Teddy Vasquez-Moll',
    callsign: 'TEL-03',
    speakerId: 'dubbing',
    department: 'Retention',
    roleTitle: 'Acoustic & Signal Analyst // Telemetry Wall Console',
    galleryOperatorRole: null,
    npcCell: Object.freeze([40, 31] as const),
    reactiveKnots: Object.freeze(['hub3_teddy_triptych_clear', 'hub3_teddy_post_story']),
  }),
  gate: Object.freeze({
    stationKind: 'gate',
    npcName: 'Ludo Fennimore',
    callsign: 'GATE-03',
    speakerId: 'gate',
    department: 'Continuity',
    roleTitle: 'Transit Bulkhead Operator // Sector 03 Optic Gate',
    galleryOperatorRole: null,
    npcCell: Object.freeze([45, 5] as const),
    reactiveKnots: Object.freeze(['hub3_ludo_all_zones_clear']),
  }),
});

export const OUTPOST_03_STATION_STANDARD: Readonly<Record<HubStationKind, Outpost03StationStandard>> =
  Object.freeze({
    merchant: Object.freeze({
      kind: 'merchant',
      role: 'supply_vendor',
      displayLabel: 'SUPPLY VENDOR // PELL HARGREAVE',
      npcName: OUTPOST_03_GALLERY_CAST.merchant.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.merchant.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.merchant.galleryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([5, 15] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.merchant.npcCell,
    }),
    gaffer: Object.freeze({
      kind: 'gaffer',
      role: 'calibration_bench',
      displayLabel: 'CALIBRATION BENCH // DR. MAREN SOLIS',
      npcName: OUTPOST_03_GALLERY_CAST.gaffer.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.gaffer.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.gaffer.galleryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([22, 32] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.gaffer.npcCell,
    }),
    supervisor: Object.freeze({
      kind: 'supervisor',
      role: 'bounty_board',
      displayLabel: 'BOUNTY BOARD // PHILIPPA MARROW',
      npcName: OUTPOST_03_GALLERY_CAST.supervisor.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.supervisor.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.supervisor.galleryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'hubBountyPanel',
      cell: Object.freeze([23, 3] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.supervisor.npcCell,
    }),
    vending: Object.freeze({
      kind: 'vending',
      role: 'stash_vault',
      displayLabel: 'STASH VAULT // SUNIL ABERNATHY-KOWAL',
      npcName: OUTPOST_03_GALLERY_CAST.vending.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.vending.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.vending.galleryOperatorRole,
      replacesLegacyKind: 'vending',
      panelTarget: 'stashPanel',
      cell: Object.freeze([8, 3] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.vending.npcCell,
    }),
    proptable: Object.freeze({
      kind: 'proptable',
      role: 'modding_workbench',
      displayLabel: 'MODDING WORKBENCH // ODALYS FRAME',
      npcName: OUTPOST_03_GALLERY_CAST.proptable.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.proptable.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.proptable.galleryOperatorRole,
      replacesLegacyKind: 'proptable',
      panelTarget: 'stashPanel',
      cell: Object.freeze([5, 27] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.proptable.npcCell,
    }),
    dubbing: Object.freeze({
      kind: 'dubbing',
      role: 'telemetry_wall',
      displayLabel: 'TELEMETRY WALL // TEDDY VASQUEZ-MOLL',
      npcName: OUTPOST_03_GALLERY_CAST.dubbing.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.dubbing.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.dubbing.galleryOperatorRole,
      replacesLegacyKind: 'dubbing',
      panelTarget: 'telemetryWallPanel',
      cell: Object.freeze([40, 32] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.dubbing.npcCell,
    }),
    gate: Object.freeze({
      kind: 'gate',
      role: 'transit_gate',
      displayLabel: 'TRANSIT GATE // LUDO FENNIMORE — SECTOR 03 TRANSIT',
      npcName: OUTPOST_03_GALLERY_CAST.gate.npcName,
      callsign: OUTPOST_03_GALLERY_CAST.gate.callsign,
      galleryOperatorRole: OUTPOST_03_GALLERY_CAST.gate.galleryOperatorRole,
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([46, 5] as const),
      npcCell: OUTPOST_03_GALLERY_CAST.gate.npcCell,
    }),
  });

/** Returns the standardized Outpost-03 role and display metadata for a Gallery station kind. */
export function getOutpost03StationStandard(kind: HubStationKind): Outpost03StationStandard {
  return OUTPOST_03_STATION_STANDARD[kind];
}

/** True when a legacy station kind (`vending`, `proptable`, `dubbing`) maps to a standardized Outpost-03 station. */
export function isLegacyOutpost03StationReplaced(kind: HubStationKind): boolean {
  return OUTPOST_03_STATION_STANDARD[kind].replacesLegacyKind !== null;
}

/** Returns the canonical Lore Bible Gallery NPC cast member stationed at `kind`. */
export function getGalleryNpcByStation(kind: HubStationKind): GalleryNpcCastMember {
  return OUTPOST_03_GALLERY_CAST[kind];
}

/**
 * Outpost III — Optic Sanctuary (52 x 38).
 * Three linked panoramic galleries wrapping a reflecting central courtyard,
 * long optic sight lines, and magenta / ultraviolet signage.
 */
export const HUB_GALLERY: HubDef = {
  id: 'hub_gallery',
  sector: 3,
  label: 'OUTPOST III // OPTIC SANCTUARY',
  map: [
    '####################################################', // 0
    '###..............................................###', // 1
    '###..T.................T.................T.......###', // 2
    '###.....4..............3.........................###', // 3
    '###..............................................###', // 4
    '###...........................................7..###', // 5
    '###..m...........................................###', // 6
    '###..............................................###', // 7
    '#####.....###########......###########.....#########', // 8
    '#####.....###########......###########.....#########', // 9
    '###.......###########......###########.....#########', // 10
    '###.......######....................##.....#########', // 11
    '###.......######..~~~~~~~~~~~~~~~~..##.....#########', // 12
    '###..T....######..~..............~..##.....#########', // 13
    '###.......######..~..............~..##.....#########', // 14
    '###..1............~..............~.........#########', // 15
    '###...............~..............~.........#########', // 16
    '###...............~......@.......~.........#########', // 17
    '###...............~..............~.........#########', // 18
    '###...............~..............~.........#########', // 19
    '###.......######..~..............~..##.....#########', // 20
    '###.......######..~..............~..##.....#########', // 21
    '###..m....######..~~~~~~~~~~~~~~~~..##.....#########', // 22
    '###.......######....................##.....#########', // 23
    '###.......###########......###########.....#########', // 24
    '###.......###########......###########.....#########', // 25
    '###.......###########......###########.....#########', // 26
    '###..5...........................................###', // 27
    '###..............................................###', // 28
    '###..............................................###', // 29
    '###..T...........................................###', // 30
    '###..............................................###', // 31
    '###...................2.................6........###', // 32
    '###...................m.................m........###', // 33
    '###..............................................###', // 34
    '####################################################', // 35
    '####################################################', // 36
    '####################################################', // 37
  ],
  rooms: [
    { x: 16, y: 11, w: 20, h: 13, kind: 'start', zone: 'vault', anchor: true },
    { x: 3, y: 1, w: 46, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 3, y: 10, w: 7, h: 25, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 10, y: 27, w: 39, h: 8, kind: 'vendor', zone: 'vault', anchor: true },
  ],
  links: [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [2, 3],
    [1, 3],
  ],
  palette: ['magenta', 'ultraviolet', 'cyan'],
  lights: [
    // Central reflecting courtyard
    ['sign', 25, 17, 'magenta', 'pulse', 0],
    ['sign', 20, 14, 'ultraviolet', 'steady', 0],
    ['sign', 30, 14, 'ultraviolet', 'steady', 0],
    ['sign', 20, 20, 'cyan', 'steady', 0],
    ['sign', 30, 20, 'cyan', 'steady', 0],
    // North gallery (vending 4, supervisor 3, gate 7)
    ['sign', 8, 5, 'magenta', 'steady', 0],
    ['sign', 23, 5, 'ultraviolet', 'steady', 0],
    ['sign', 44, 5, 'cyan', 'pulse', 3],
    ['crt', 36, 5, 'magenta', 'steady', 0],
    // West gallery (merchant 1, proptable 5)
    ['sign', 7, 15, 'magenta', 'steady', 1],
    ['sign', 7, 27, 'ultraviolet', 'steady', 1],
    // South gallery (gaffer 2, dubbing 6)
    ['sign', 22, 30, 'magenta', 'steady', 2],
    ['sign', 40, 30, 'ultraviolet', 'pulse', 2],
    // East gallery sight-line connector
    ['crt', 40, 17, 'cyan', 'steady', 0],
  ],
  floor: {
    default: Surface.LINOLEUM,
    regions: [{ x: 19, y: 14, w: 14, h: 7, surface: Surface.CONCRETE }],
  },
  stationRot: {
    merchant: 1,
    gaffer: 2,
    supervisor: 0,
    vending: 0,
    proptable: 1,
    dubbing: 2,
    gate: 3,
  },
};

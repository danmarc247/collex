import { Surface } from '../schema';
import type { HubDef, HubStationKind } from './types';

/** Standardized Outpost-04 station roles per Decision A4. */
export type Outpost04StationRole =
  | 'quartermaster'
  | 'optics_calibration'
  | 'bounty_telemetry'
  | 'stash_locker'
  | 'proving_target_console'
  | 'warp_gate';

/** Target HUD surface opened by each standardized Outpost-04 station. */
export type Outpost04HudPanelTarget =
  'station' | 'stashPanel' | 'hubBountyPanel' | 'telemetryWallPanel' | 'provingConsole';

/**
 * Standardized Outpost-04 station specification (Decision A4).
 * Retains underlying `HubStationKind` schema keys (`vending`, `proptable`, `dubbing`)
 * for LevelSchema / hub-validation parity while standardizing their Outpost-04 roles
 * to the Stash Locker and Proving Bay Target Console.
 */
export interface Outpost04StationStandard {
  readonly kind: HubStationKind;
  readonly role: Outpost04StationRole;
  readonly displayLabel: string;
  readonly replacesLegacyKind: 'vending' | 'proptable' | 'dubbing' | null;
  readonly panelTarget: Outpost04HudPanelTarget;
  readonly cell: readonly [number, number];
}

export const OUTPOST_04_STATION_STANDARD: Readonly<Record<HubStationKind, Outpost04StationStandard>> =
  Object.freeze({
    merchant: Object.freeze({
      kind: 'merchant',
      role: 'quartermaster',
      displayLabel: 'QUARTERMASTER-09 // PELL HARGREAVE',
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([14, 10] as const),
    }),
    gaffer: Object.freeze({
      kind: 'gaffer',
      role: 'optics_calibration',
      displayLabel: 'OPTICS & CALIBRATION BENCH // DR. MAREN SOLIS',
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([23, 32] as const),
    }),
    supervisor: Object.freeze({
      kind: 'supervisor',
      role: 'bounty_telemetry',
      displayLabel: 'DISPATCH & TELEMETRY // VESPER KROLL',
      replacesLegacyKind: null,
      panelTarget: 'hubBountyPanel',
      cell: Object.freeze([4, 17] as const),
    }),
    vending: Object.freeze({
      kind: 'vending',
      role: 'stash_locker',
      displayLabel: 'STASH LOCKER // LOADOUTS & QUICK-PREP',
      replacesLegacyKind: 'vending',
      panelTarget: 'stashPanel',
      cell: Object.freeze([23, 3] as const),
    }),
    proptable: Object.freeze({
      kind: 'proptable',
      role: 'stash_locker',
      displayLabel: 'STASH LOCKER // AUXILIARY SUPPLY CONSOLE',
      replacesLegacyKind: 'proptable',
      panelTarget: 'stashPanel',
      cell: Object.freeze([14, 25] as const),
    }),
    dubbing: Object.freeze({
      kind: 'dubbing',
      role: 'proving_target_console',
      displayLabel: 'PROVING BAY // TARGET CONSOLE',
      replacesLegacyKind: 'dubbing',
      panelTarget: 'provingConsole',
      cell: Object.freeze([31, 25] as const),
    }),
    gate: Object.freeze({
      kind: 'gate',
      role: 'warp_gate',
      displayLabel: 'WARP GATE // SECTOR 01 TRANSIT',
      replacesLegacyKind: null,
      panelTarget: 'station',
      cell: Object.freeze([44, 17] as const),
    }),
  });

/** Returns the standardized Decision A4 role and display metadata for an Outpost-04 station kind. */
export function getOutpost04StationStandard(kind: HubStationKind): Outpost04StationStandard {
  return OUTPOST_04_STATION_STANDARD[kind];
}

/** True when a legacy station kind (`vending`, `proptable`, `dubbing`) maps to a standardized A4 station. */
export function isLegacyOutpost04StationReplaced(kind: HubStationKind): boolean {
  return OUTPOST_04_STATION_STANDARD[kind].replacesLegacyKind !== null;
}

/**
 * Outpost I — Projection Sanctuary (48 x 36).
 * Round central rotunda with consoles on a ring, flooded cyan light-river channels,
 * four cardinal arms, and the Warp Gate at the end of the long eastern projection causeway.
 * Grounded in style-refs ref-15 and ref-16; standardized Outpost-04 station roles per Decision A4.
 */
export const PROJECTION_SANCTUARY: HubDef = {
  id: 'projection_sanctuary',
  sector: 1,
  label: 'OUTPOST-04 // PROJECTION SANCTUARY',
  map: [
    '################################################', // 0
    '###################..........###################', // 1
    '###################.T..~~..T.###################', // 2
    '###################....4.....###################', // 3
    '###################....~~....###################', // 4
    '###################.m..~~..m.###################', // 5
    '###################....~~....###################', // 6
    '################.......~~.......################', // 7
    '##############.........~~.........##############', // 8
    '############...m.......~~.......m...############', // 9
    '###########...1.......~~~~.......T...###########', // 10
    '##########..........~~....~~..........##########', // 11
    '#########..........~........~..........#########', // 12
    '#########....m....~..........~....m....#########', // 13
    '#.................~..........~.................#', // 14
    '#..T....m........~............~..............T.#', // 15
    '#...............~..............~...............#', // 16
    '#...3..~~~~~~~~~.......@........~~~~~~~~~~~~7..#', // 17
    '#...............~..............~...............#', // 18
    '#..T....m........~............~..............T.#', // 19
    '#.................~..........~.................#', // 20
    '#########....m....~..........~....m....#########', // 21
    '#########..........~........~..........#########', // 22
    '##########..........~~....~~..........##########', // 23
    '###########...T.......~~~~.......m...###########', // 24
    '############..5........~~......6....############', // 25
    '##############.........~~.........##############', // 26
    '################.......~~.......################', // 27
    '###################....~~....###################', // 28
    '###################.m..~~..m.###################', // 29
    '###################....~~....###################', // 30
    '###################....~~....###################', // 31
    '###################....2.....###################', // 32
    '###################.T......T.###################', // 33
    '###################..........###################', // 34
    '################################################', // 35
  ],
  rooms: [
    { x: 10, y: 8, w: 28, h: 19, kind: 'start', zone: 'vault', anchor: true },
    { x: 19, y: 1, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 1, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 19, y: 28, w: 10, h: 7, kind: 'vendor', zone: 'vault', anchor: true },
    { x: 37, y: 14, w: 10, h: 7, kind: 'vendor', zone: 'flooded', anchor: true },
  ],
  links: [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
  ],
  palette: ['cyan', 'magenta', 'ultraviolet', 'coldWhite'],
  lights: [
    // Central rotunda projection ring (cyan & magenta light-river glow)
    // Offset >= 3.5 m off the SE spawn sightline so K-04 stands unobstructed at (23, 17).
    ['sign', 18, 18, 'cyan', 'pulse', 1],
    ['crt', 18, 13, 'cyan', 'steady', 0],
    ['crt', 28, 13, 'magenta', 'steady', 0],
    ['crt', 18, 21, 'magenta', 'steady', 0],
    ['crt', 28, 21, 'cyan', 'steady', 0],
    ['sign', 23, 10, 'ultraviolet', 'steady', 0],
    ['sign', 23, 24, 'ultraviolet', 'steady', 0],
    // North arm (4: Stash Locker / legacy vending slot)
    ['sign', 23, 4, 'cyan', 'steady', 0],
    // North-west rotunda (1: Quartermaster / merchant)
    ['crt', 15, 10, 'magenta', 'steady', 1],
    // West arm (3: Dispatch, Bounties & Telemetry / supervisor)
    ['sign', 6, 17, 'ultraviolet', 'pulse', 1],
    // South-west rotunda (5: Stash Locker Auxiliary / legacy proptable slot)
    ['crt', 15, 25, 'cyan', 'steady', 1],
    // South arm (2: Optics & Calibration Bench / gaffer)
    ['sign', 23, 31, 'magenta', 'steady', 2],
    // South-east rotunda (6: Proving Bay Target Console / legacy dubbing slot)
    ['crt', 30, 25, 'ultraviolet', 'steady', 3],
    // East projection causeway (7: Warp Gate)
    ['sign', 37, 17, 'cyan', 'pulse', 3],
    ['flood', 42, 17, 'cyan', 'steady', 3],
  ],
  floor: {
    default: Surface.CONCRETE,
  },
  stationRot: {
    merchant: 1,
    gaffer: 2,
    supervisor: 1,
    vending: 0,
    proptable: 1,
    dubbing: 3,
    gate: 3,
  },
};

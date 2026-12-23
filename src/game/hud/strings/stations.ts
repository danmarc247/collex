import type { StationKind } from '../../../sim/level';

export const stationTitles = {
  merchant: 'QUARTERMASTER-09 // SUPPLY',
  gaffer: 'OPTICS LAB // MODULES',
  supervisor: 'TELEMETRY ARCHIVE // LOGS',
  vending: 'FABRICATOR // SUPPLY CACHE',
  proptable: 'CALIBRATION BENCH // UPGRADES',
  dubbing: 'REFORGE TERMINAL // RECALIBRATION',
  gate: 'TRANSIT GATE // ZONES',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost2StationTitles = {
  merchant: 'PELL HARGREAVE // QUARTERMASTER-02',
  gaffer: 'MARGUERITE OKONKWO-BELL // FURNACE & OPTICS',
  supervisor: 'PHILIPPA MARROW // RECORDS & TELEMETRY',
  vending: 'SUNIL ABERNATHY-KOWAL // STASH LOCKER',
  proptable: 'ODALYS FRAME // SMELT-REFORGE & ARMORY',
  dubbing: 'TEDDY VASQUEZ-MOLL // PROVING CONSOLE',
  gate: 'LUDO FENNIMORE // SECTOR 02 TRANSIT GATE',
  exit: '',
} as const satisfies Record<StationKind, string>;

/** Default greeting per station when no bark from that vendor is present. */
export const greetings = {
  merchant: 'All requisitions are final. Keep your receipt.',
  gaffer: 'Optics calibration online. Handle the lenses carefully.',
  supervisor: 'Field logs archived. Sector telemetry is nominal.',
  vending: 'Insert scrip for randomized supply fabrication.',
  proptable: 'Place hardware on the bench for structural calibration.',
  dubbing: 'Select a component to re-synthesize its secondary modules.',
  gate: 'Select a zone, or a transit to another outpost.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost2Greetings = {
  merchant: 'Sodium Sanctuary depot open. Upgrade the restock tier or book a repair.',
  gaffer: 'Furnace calibration bay online. Keep your heat-shield mantle rated for the Foundry.',
  supervisor: 'Continuity telemetry synced. Review Foundry clearance and zone dossiers.',
  vending: 'Foundry logistics dispenser ready. Access stash reserves or fabricate field gear.',
  proptable: 'Smelt-Reforge furnace at temp. Convert scrap into alloy or reforge arms.',
  dubbing: 'Target calibration console active. Verify weapon output before deployment.',
  gate: 'Sector 02 bulkhead pressurized. Select a Foundry zone or transit hub.',
  exit: '',
} as const satisfies Record<StationKind, string>;

/** Words in a bark speaker name that identify a vendor. */
export const speakerKeys = {
  merchant: 'merchant',
  gaffer: 'gaffer',
  supervisor: 'supervisor',
  vending: 'vending',
  proptable: 'prop',
  dubbing: 'dubbing',
  gate: 'gate',
  exit: 'exit',
} as const satisfies Record<StationKind, string>;

export const outpost2SpeakerKeys = {
  merchant: ['merchant', 'pell'],
  gaffer: ['gaffer', 'marguerite'],
  supervisor: ['supervisor', 'philippa'],
  vending: ['vending', 'sunil'],
  proptable: ['proptable', 'odalys'],
  dubbing: ['dubbing', 'teddy'],
  gate: ['gate', 'ludo'],
  exit: ['exit'],
} as const satisfies Record<StationKind, readonly string[]>;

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
  merchant: 'PELL HARGREAVE // REQUISITION CAGE',
  gaffer: 'MARGUERITE OKONKWO-BELL // SLAG FORGE & OPTICS',
  supervisor: 'PHILIPPA MARROW // SHIFT LEDGER',
  vending: 'SUNIL ABERNATHY-KOWAL // KILN STASH LOCKER',
  proptable: 'ODALYS FRAME // CRUCIBLE & ARMORY',
  dubbing: 'TEDDY VASQUEZ-MOLL // TEST RANGE CONSOLE',
  gate: 'LUDO FENNIMORE // FOUNDRY BULKHEAD',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost3StationTitles = {
  merchant: 'OPTICS COUNTER // SUPPLY RAIL',
  gaffer: 'COLLIMATOR BENCH // MODULES',
  supervisor: 'MANIFEST DESK // GALLERY LOGS',
  vending: 'GLASS VAULT // GEAR ARCHIVE',
  proptable: 'RIGGING TABLE // MODDING BENCH',
  dubbing: 'SIGNAL CONSOLE // RECALIBRATION',
  gate: 'GALLERY SLUICE // SECTOR III',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost4StationTitles = {
  merchant: 'WHITE ANNEX STORES // ARCHIVE DESK',
  gaffer: 'DRAFTING OPTICS // CLEAN ROOM',
  supervisor: 'REDACTION LEDGER // AUDIT LOGS',
  vending: 'SEALED DISPENSER // WHITE STORES',
  proptable: 'CIPHER VAULT // CALIBRATION',
  dubbing: 'ERASURE RIG // RECALIBRATION',
  gate: 'ANNEX AIRLOCK // SECTOR IV',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost5StationTitles = {
  merchant: 'CONTRABAND TERMINAL // SALVAGE',
  gaffer: 'SHUNT BAY // CRACKED OPTICS',
  supervisor: 'BLACK-BOX RACK // DEAD LOGS',
  vending: 'LAST-SHIFT LOCKER // BALLAST HOPPER',
  proptable: 'PARADOX PRESS // HEAVY BENCH',
  dubbing: 'SPLICE TERMINAL // SIGNAL REFORGE',
  gate: 'SUMP BULKHEAD // SECTOR V',
  exit: '',
} as const satisfies Record<StationKind, string>;

/** Default greeting per station when no bark from that vendor is present. */
export const greetings = {
  merchant: 'Keep the receipt. I do not do exchanges after shift.',
  gaffer: 'Lenses are clean. Keep your fingers off the glass.',
  supervisor: 'Board is updated. Take a job or step aside.',
  vending: 'Scrip in the slot. No refunds on ballast.',
  proptable: 'Set the frame flat. I will check the sockets.',
  dubbing: 'Plug the housing in. Tell me which module stays.',
  gate: 'Name the sector or the outpost. Mind the sill.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost2Greetings = {
  merchant: 'Depot is open. Restock tier or patch work—pick one.',
  gaffer: 'Furnace bench is hot. Check your mantle before you step out.',
  supervisor: 'Records are current. Review your Foundry clearances and sign.',
  vending: 'Stash locker is unlocked. Take what you left or try the hopper.',
  proptable: 'Crucible is at temp. Scrap on the left, arms on the right.',
  dubbing: 'Console is live. Put two rounds downrange before you drop.',
  gate: 'Bulkhead is up. Call a Foundry floor or an outpost.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost3Greetings = {
  merchant: 'Counter is open. Keep wet sleeves off the glass tray.',
  gaffer: 'Bench is zeroed to 400 nm. Do not knock the rail.',
  supervisor: 'Manifests are on the desk. Sign what you cleared.',
  vending: 'Vault latch is loose. Pull once, not twice.',
  proptable: 'Put the frame on the felt. No slag on this table.',
  dubbing: 'Clip the housing in. Tell me which line goes.',
  gate: 'Sluice is cycling. Pick a wing or head back down.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost4Greetings = {
  merchant: 'Annex stores. Sign the slip before you lift a box.',
  gaffer: 'Clean room optics. Wipe the dust off your cuff first.',
  supervisor: 'Ledger is open. Blank entries still count as filed.',
  vending: 'Dispenser is sealed between shifts. Scrip goes in flat.',
  proptable: 'Cipher vault is live. Keep your badge off the tray.',
  dubbing: 'Erasure rig is hot. Name the module you want gone.',
  gate: 'Airlock pressure holds. Pick a floor or step clear.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export const outpost5Greetings = {
  merchant: 'Last rack still taking scrip. Take it before the sump does.',
  gaffer: 'Half the glass is hairline-cracked. Still focuses straight.',
  supervisor: 'Half the drives flooded. The live logs sit on the top shelf.',
  vending: 'Last-shift locker. Whatever is left inside goes for scrip.',
  proptable: 'Press runs on entropy now. Keep your fingers behind the guard.',
  dubbing: 'Splice rig pulls power off the bulkhead. Make it quick.',
  gate: 'Bulkhead dogs are jammed open. Call a floor or the plenum.',
  exit: '',
} as const satisfies Record<StationKind, string>;

export function stationTitlesForDepth(hubDepth: number): Record<StationKind, string> {
  if (hubDepth <= 0) return stationTitles;
  if (hubDepth === 1) return outpost2StationTitles;
  if (hubDepth === 2) return outpost3StationTitles;
  if (hubDepth === 3) return outpost4StationTitles;
  return outpost5StationTitles;
}

export function stationGreetingsForDepth(hubDepth: number): Record<StationKind, string> {
  if (hubDepth <= 0) return greetings;
  if (hubDepth === 1) return outpost2Greetings;
  if (hubDepth === 2) return outpost3Greetings;
  if (hubDepth === 3) return outpost4Greetings;
  return outpost5Greetings;
}

/** Speaker tags of everyone who works at a station: the job, and the people who hold it in one outpost or another. */
export const speakerTags = {
  merchant: ['merchant', 'merchant-09', 'pell'],
  gaffer: ['gaffer', 'marguerite', 'solis'],
  supervisor: ['supervisor', 'philippa', 'kroll'],
  vending: ['vending', 'sunil'],
  proptable: ['proptable', 'odalys'],
  dubbing: ['dubbing', 'teddy'],
  gate: ['gate', 'ludo'],
  exit: ['exit'],
} as const satisfies Record<StationKind, readonly string[]>;

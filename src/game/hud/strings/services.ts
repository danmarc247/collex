export const merchant = {
  stock: 'STOCK',
  stim: 'Stim',
  stimNote: 'Heals on use. Habit forming.',
  sellBag: 'SELL FROM BAG',
} as const;

export const vending = {
  note: 'Contents of the pull are random. Contents of the machine are also random.',
  price: 'PRICE',
} as const;

export const proptable = {
  bag: 'CARGO',
  sockets: 'SOCKETS',
  pickFrame: 'Pick an Apex Frame',
  pickGem: 'Pick an optic or core module',
  framesNone: 'No socketable Frame in cargo or equipped.',
  gemsNone: 'No optic or core module in cargo.',
  doSocket: 'SOCKET',
  frame: 'FRAME',
  gem: 'MODULE',
} as const;

export const dubbing = {
  targets: 'Proving bay // Select to reset',
  pick: 'Pick an item',
  affixes: 'MODULES',
  none: 'No secondary modules to recalibrate.',
  reroll: 'RECALIBRATE',
  noItems: 'No hardware available.',
} as const;

export const gate = {
  cleared: 'ZONES CLEARED',
  atlasHint: (key: string) =>
    `${key ? `Press [${key}] to open` : 'Open'} the World Sector Atlas for all 5 Sectors (16 Zones).`,
  sector1Title: 'SECTOR I // SURFACE & SUB-DECK',
  transitTitle: 'OUTPOST TRANSIT',
  outpost2: 'TRANSIT // OUTPOST II SODIUM SANCTUARY',
  outpost2Locked: {
    zones: 'Clear all three zones of Sector I to open the transit.',
    exit_lore: 'Sector I is clear. The supervisor still has to sign the transfer and seal the telemetry.',
  },
} as const;

export const supervisor = {
  log: 'TELEMETRY LOG',
  deaths: 'Frames lost',
  fellFor: 'Anomalies logged',
  sectors: 'Zones cleared',
} as const;

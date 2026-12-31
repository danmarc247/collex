export const merchant = {
  stock: 'STOCK',
  stim: 'Stim',
  stimNote: 'Use a stim when you’re hurt. It recharges in 15 seconds.',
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
    exit_lore:
      'Vesper Kroll has your token and seal. Speak to her at the supervisor desk, then return here for Transit to Outpost II.',
  },
} as const;

export const supervisor = {
  log: 'TELEMETRY LOG',
  deaths: 'Frames lost',
  fellFor: 'Anomalies logged',
  sectors: 'Zones cleared',
} as const;

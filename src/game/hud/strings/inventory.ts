export const inventory = {
  heading: 'UNIT MANIFEST // K-04',
  equipped: 'EQUIPPED',
  bag: 'CARGO BAY',
  sheet: 'TELEMETRY SHEET',
  close: 'CLOSE',
  empty: 'Cargo bay empty.',
  inspectHint: 'Hover or focus an item to inspect specifications.',
  emptySlot: 'EMPTY',
  equipHint: 'Click to select. Double-click or press Enter to equip.',
  unequipHint: 'Enter or click: unequip',
  comparison: 'AGAINST EQUIPPED',
  noChange: 'No change',
  slotEmptyCompare: 'Slot unoccupied.',
} as const;

export const actions = {
  equip: 'EQUIP',
  unequip: 'UNEQUIP',
  drop: 'DROP',
  sell: 'SELL',
  scrap: 'SCRAP',
  calibrate: 'CALIBRATE',
  returnsFixed: (scrip: number, alloy: number) =>
    `Improving never raises its return: at most ${scrip} Scrip sold or ${alloy} Alloy scrapped.`,
  reroll: (n: number) => `REROLL AFFIX ${n}`,
  socket: (frame: string) => `SOCKET INTO ${frame}`,
  buy: 'BUY',
  buyStim: 'BUY STIM',
  pull: 'PULL LEVER',
  close: 'CLOSE',
  travel: 'GO',
} as const;

export const slots = {
  weapon: 'WEAPON',
  head: 'HEAD',
  chest: 'CHEST',
  gloves: 'GLOVES',
  boots: 'BOOTS',
  lanyard: 'LANYARD',
} as const;

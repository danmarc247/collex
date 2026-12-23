export const outpost2 = {
  sectionSupply: 'OUTPOST II // RESTOCK TIER',
  sectionRepair: 'ARMOR & SHIELD REPAIR',
  sectionShield: 'HEAT-SHIELD CALIBRATION (OPT-02)',
  sectionFoundryCraft: 'OUTPOST II // SMELT-REFORGE FURNACE',
  thermalLabel: 'THERMAL LOAD',
  thermalOverheatLabel: 'THERMAL // OVERHEAT',
} as const;

export const outpost4 = {
  shop: 'OUTPOST IV // ARCHIVE DESK',
  vault: 'OUTPOST IV // CIPHER VAULT',
  pick: 'PICK AN ITEM',
  services: (item: string) => `VAULT SERVICES // ${item}`,
  calibration: (pips: number) => `Calibration +${pips}`,
  calibrationNote: (max: number) => `Raises the item by one step, up to +${max}.`,
  scrub: 'SCRUB',
  scrubNote: 'Replaces this module with another one.',
  standing: (tier: number) => `STANDING ${tier}`,
  points: (points: number, next: number | null) =>
    next === null
      ? `${points} points, the highest standing.`
      : `${points} of ${next} points. Trading, crafting and calibrating here raise it.`,
  restock: 'RESTOCK',
  sold: 'SOLD',
  convert: 'CONVERT',
  ascend: 'ASCEND',
  ascension: 'To Tier 5',
  ascensionNote: 'Adds sockets.',
  needsStanding: (tier: number) => `STANDING ${tier}`,
  needsLevel: 'LEVEL TOO LOW',
  calibrationFull: (max: number) => `MAX +${max}`,
} as const;

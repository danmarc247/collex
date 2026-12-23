export const PAINT_RULES = {
  killRadiusMin: 1.5,
  killRadiusMax: 2.5,
  ochreSlow: 0.6,
  cyanPlayerBoost: 1.25,
  /** Halberd streak: written along the arc at this share of the range. */
  streakAt: 0.75,
} as const;

export const PICKUP = {
  minAge: 14,
  magnet: 2.8,
  itemRange: 1.3,
  scatter: 1.2,
} as const;

export const PROPS = {
  hp: {
    crate: 1,
    table: 1,
    chair: 1,
    office_chair: 1,
    plywood_flat: 1,
    locker: 1,
    cart: 1,
    cable_spool: 1,
    barrel_red: 1,
    telescreen: 1,
    terminal: 1,
    floodlight_stand: 1,
    camera_post: 1,
    default: 1,
  } as Record<string, number>,
  crateScrip: [2, 6] as readonly [number, number],
  furnitureScripChance: 0.25,
  furnitureScrip: [2, 6] as readonly [number, number],
  explosionRadius: 3.5,
  explosionDamage: 40,
  cameraFriction: 8,
  hitRadius: 0.5,
} as const;

/** Damage from the ground lands in ticks: at most two flashes per second, which is safe for photosensitive players. */
export const HAZARD = { tickSteps: 30 } as const;

export const TRAVEL = {
  respawnScripLoss: 0.2,
  /** Item level for hub restocks: base + per sector cleared + per stacks floor reached. */
  restockBase: 1,
  restockPerSector: 0.75,
  restockPerDepth: 1.2,
} as const;

/** Flow-field range in cost units (2 per straight cell, 3 per diagonal). */
export const NAV = { maxCost: 2 * 60, straight: 2, diagonal: 3 } as const;

/** Lines the simulation emits in bark events. */
export const BARKS = {
  leash: { speaker: 'understudy', line: '...line?' },
  summon: { speaker: 'understudy', line: 'Places, everyone.' },
  frozen: { speaker: 'intercom', line: 'Sorry. Sorry. Going again from the top.' },
} as const;

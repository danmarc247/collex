/**
 * Every player-facing string of the HUD lives here (one language, English, deadpan).
 * `labelsFor(decay)` is the single place that decides how the interface reads at a given
 * level of interface decay.
 */
import type { StatKey } from '../../sim/items';
import { CURRENCY_NAMES } from '../../sim/items/currencyNames';
import type { StationKind } from '../../sim/level';

export { placeName } from '../../sim/level';

export interface Labels {
  health: string;
  energy: string;
  compliance: string;
  friction: string;
  /** 'shapes' draw geometric minimap dots, 'marks' draw text stage marks. */
  dots: 'shapes' | 'marks';
  /** Prefix of floating damage numbers. */
  floatPrefix: string;
}

export const FINALE_VITALS = { health: 'RETENTION INDEX', energy: 'STIM / ADRENALINE BUFFER' } as const;

export const DECAY_SLIP = 0.35;
export const DECAY_LEAK = 0.8;

/** Labels for a decay value in 0..1 (values outside are clamped). */
export function labelsFor(decayIn: number): Labels {
  const decay = Math.max(0, Math.min(1, Number.isFinite(decayIn) ? decayIn : 0));
  if (decay > DECAY_LEAK) {
    return {
      health: 'CHASSIS COHERENCE',
      energy: 'NEURAL LOAD',
      compliance: 'SYNC DRIFT',
      friction: 'ENTROPY',
      dots: 'marks',
      floatPrefix: 'Δ ',
    };
  }
  if (decay >= DECAY_SLIP) {
    const deep = decay >= 0.6;
    return {
      health: deep ? 'COHERENCE' : 'INTEGRITY',
      energy: 'STAMINA',
      compliance: deep ? 'SYNC' : 'RATING',
      friction: 'ENTROPY',
      dots: 'shapes',
      floatPrefix: '',
    };
  }
  return {
    health: 'INTEGRITY',
    energy: 'STAMINA',
    compliance: 'RATING',
    friction: 'ENTROPY',
    dots: 'shapes',
    floatPrefix: '',
  };
}

/** Telemetry markers that replace minimap dots at high entropy. */
export const STAGE_MARKS = {
  enemy: '[TGT]',
  elite: '[PRIME]',
  drop: '[CACHE]',
  station: '[NODE]',
  exit: '[GATE]',
} as const;

/** `DODGE.iframes`: 12 of the 15 steps of a dodge. */
const DODGE_PROTECTS = 'The first 0.2 seconds of a dodge protect you.';

export const STR = {
  recovery: {
    unreadable: 'Save unreadable',
    restored: 'Backup restored',
    details: (level: number, minutes: number | null) =>
      `Level ${level} · ${minutes === null ? 'Age unknown' : minutes < 1 ? 'Less than a minute ago' : `${minutes} min ago`}`,
    instructions: (slot: number) =>
      `No valid save was found for slot ${slot}. Export the data before starting over. Starting over resets this character and removes its backups.`,
    export: 'Export data',
    restart: 'Start over',
    back: 'Back to roster',
    exportError: 'Could not export this save. The stored data is unchanged.',
    restartError: 'Could not reset this character. Reload to check the current slot.',
  },
  resumeZone: (zone: string, floor: number) => `RESUME ${zone} // FLOOR ${floor}`,
  returnOutpost: 'RETURN TO OUTPOST',
  saveWarning: 'Progress is not being saved. Check available storage.',
  title: {
    name: 'COLLEX',
    campaignSubtitle: 'CAMPAIGN // THE LEGEND TO COME',
    outpostBadge: 'OUTPOST-04 // PROJECTION SANCTUARY',
    tagline: 'Select a character to resume or create a new one.',
    settings: 'SETTINGS',
    hint: 'LMB move / attack · RMB or Shift+LMB attack · WASD move · Space dodge',
  },
  prologue: {
    stepLabel: (stepNum: number, total: number) => `SECTOR I · ZONE 0 // STEP ${stepNum} OF ${total}`,
    finalLabel: 'SECTOR I · ZONE 0 // FINAL OBJECTIVE',
    skip: '[SKIP TUTORIAL]',
    moveHeadline: 'MOVE FORWARD — WASD or Left-Click',
    dashHeadline: 'DASH — Press Space to Evade',
    combatHeadline: (defeated: number, total: number) =>
      `ATTACK — Click hostiles to fight (${defeated}/${total})`,
    gearHeadline: 'LOOT — Click the white gear or press [E] to pick it up',
    equipHeadline: 'EQUIP — Open inventory [I] and click the white gear',
    enterHubHeadline: 'EXIT — Press [E] at the Gate to Outpost-04',
    routeHeadline: 'FOLLOW THE CYAN MARKERS',
  },
  pause: {
    heading: 'SYSTEM PAUSED',
    resume: 'RESUME',
    settings: 'SETTINGS',
    outpost: 'RETURN TO OUTPOST',
    controls: 'CONTROLS',
  },
  dead: {
    heading: 'SIGNAL LOST',
    line: 'Chassis integrity depleted. Initializing reserve frame.',
    newTake: 'REDEPLOY',
    killedBy: (name: string, affixes: readonly string[], kind: string, amount: number, share: number) =>
      `Killed by ${name}${affixes.length > 0 ? ` (${affixes.join(', ')})` : ''}: ${kind}, ${amount} damage, ${share} % of your health.`,
    causedBy: (name: string, by: string) => `${name} from ${by}`,
    elite: (name: string) => `ELITE ${name}`,
    recapLabel: 'How you died',
    recapHeading: 'Most damage in the last 10 seconds',
    row: (name: string, kind: string) => `${name} · ${kind}`,
    rowValue: (amount: number, share: number) => `${amount} · ${share} %`,
    kinds: {
      melee: 'melee hit',
      projectile: 'shot',
      explosion: 'explosion',
      hazard: 'hazard',
      ailment: 'ailment',
    },
    hints: {
      melee: `Dodge as the blow lands. ${DODGE_PROTECTS}`,
      projectile: `Shots do not turn: step out of their line. ${DODGE_PROTECTS}`,
      explosion: `Get out of its reach before it blows. ${DODGE_PROTECTS}`,
      hazard: `Get out of its area. ${DODGE_PROTECTS}`,
      ailment: 'It keeps hurting after the hit, even during a dodge.',
    },
    /** Where the hint for the kind would not help. */
    hintsBySource: {
      overheating: 'The heat is everywhere in this zone: cool down inside a protective ring.',
      burn: 'Dodge: every dodge puts out part of the fire.',
      poison: 'Use a stim: it cures poison at once.',
    } as Readonly<Record<string, string>>,
    /** Sources that are no enemies. Everything else goes by its nameplate. */
    sources: {
      unknown: 'UNKNOWN SOURCE',
      act2_hazard: 'FOUNDRY HEAT',
      slag: 'MOLTEN SLAG',
      vent: 'STEAM VENT',
      arc: 'ELECTRIC ARC',
      overheating: 'OVERHEATING',
      barrel: 'EXPLOSIVE BARREL',
      laser_prism: 'LASER PRISM',
    } as Readonly<Record<string, string>>,
    kills: 'Hostiles neutralized',
    depth: 'Depth reached',
    best: 'Best depth',
    place: 'Last zone',
    streak: 'Streak',
  },
  flashNotice: {
    title: 'Flashing lights',
    text: 'This game contains flickering and flashing light. With “Reduce flashing” on, lights only dim slowly and the screen does not flash.',
    hint: 'You can change this at any time under Options, Display & Skin.',
    confirm: 'CONTINUE',
  },
  settings: {
    heading: 'OPTIONS',
    tabs: {
      display: 'DISPLAY & SKIN',
      gameplay: 'GAMEPLAY',
      audio: 'AUDIO',
      controls: 'CONTROLS',
    },
    master: 'Master volume',
    effects: 'SFX volume',
    ambience: 'Ambience volume',
    muted: 'Mute all audio',
    reducedMotion: 'Reduced motion',
    reduceFlashing: 'Reduce flashing',
    subtitles: 'Subtitles',
    combatText: 'Damage numbers & 3D event text',
    paintDecay: 'FLOOR PAINT',
    paintModes: [
      ['off', 'PERMANENT'],
      ['slow', 'WEARS OFF 300 S'],
      ['fast', 'WEARS OFF 60 S'],
    ],
    hubNameplates: 'HUB NAMEPLATES',
    hubModes: [
      ['always', 'Always'],
      ['contextual', 'On hover or nearby'],
    ],
    enemyNameplates: 'ENEMY NAMEPLATES (LEVEL & BARS)',
    minimapOpacity: 'Minimap overlay opacity',
    autoPickupScrip: 'Auto-collect Scrip (off: use Interact nearby)',
    uiScale: 'Interface scale',
    hudScale: 'Text size',
    uiSkin: 'UI skin',
    compactHud: 'Compact HUD mode',
    hudAutoFade: 'Context HUD auto-fade',
    quality: 'Graphics quality (reload to apply)',
    controls: {
      dodge: 'Dodge',
      stim: 'Stim',
      locked: 'Locked',
      remove: 'Remove',
      change: 'change',
      input: 'input',
      reset: 'Reset',
      resetAll: 'Reset all controls?',
      cancel: 'Cancel',
      swap: 'Swap',
      replace: 'Replace',
      confirm: 'Confirm',
      needsInput: 'Every action needs one input',
      padUnknown: 'Controller layout not recognised: defaults in use',
      padPrompt: 'Press a pad button…',
      skills: 'Active skills',
      now: 'is now',
      usedBy: 'is assigned to',
      add: 'Add input',
    },
    pressAnyKey: 'Press any key…',
    resetDefaults: 'RESET DEFAULTS',
    close: 'BACK',
    actionLabels: {
      up: 'Move Up',
      down: 'Move Down',
      left: 'Move Left',
      right: 'Move Right',
      attack: 'Attack',
      dodge: 'Dodge Roll',
      standGround: 'Stand still while attacking',
      interact: 'Interact',
      stim: 'Use Stim',
      skill1: 'Active Skill 1',
      skill2: 'Active Skill 2',
      skill3: 'Active Skill 3',
      skill4: 'Active Skill 4',
      inventory: 'Inventory',
      camLeft: 'Rotate Camera Left',
      camRight: 'Rotate Camera Right',
      pause: 'Pause / Menu',
    } as const,
    sizes: [
      ['0.85', 'Small'],
      ['1', 'Normal'],
      ['1.15', 'Large'],
      ['1.3', 'Extra large'],
    ] as const,
    qualities: [
      ['ultra', 'Ultra High (Default)'],
      ['high', 'High'],
      ['mid', 'Medium'],
      ['low', 'Low (Reduced Shaders)'],
      ['minimal', 'Minimal (Shaders Off)'],
      ['auto', 'Auto (Ultra)'],
    ] as const,
  },
  hud: {
    standKeyHint: (key: string) =>
      `Firefox opens its own menu on Shift + right click. Hold ${key} instead of Shift to stand still.`,
    stims: 'STIMS',
    stimKey: '[Q]',
    streak: 'STREAK',
    scrip: CURRENCY_NAMES.scrip.toUpperCase(),
    tape: CURRENCY_NAMES.tape.toUpperCase(),
    redactions: CURRENCY_NAMES.redactions.toUpperCase(),
    depth: 'DEPTH',
    hpAria: 'health',
    controlsStrip: [
      'LMB move / attack',
      'RMB or Shift+LMB attack',
      'WASD move',
      'Space dodge',
      'F interact',
      'Q stim',
      'I inventory',
      'Z/X or MMB rotate',
      'Wheel zoom',
      'Esc pause',
    ],
  },
  controlsHelp: {
    leftButton: 'Left button',
    leftButtonUse: 'Move / attack target / interact',
    standAttackKeys: 'Right button alone / Shift+LMB',
    standAttack: 'Stand and attack',
    inventory: 'Character and inventory',
    skills: 'Skill loadout',
    localMap: 'Local map',
    worldMap: 'World overview',
    rotate: 'Rotate camera',
    middleDrag: 'Middle drag',
    wheel: 'Wheel',
    zoom: 'Zoom',
  } as const,
  inventory: {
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
  },
  actions: {
    equip: 'EQUIP',
    unequip: 'UNEQUIP',
    drop: 'DROP',
    sell: 'SELL',
    scrap: 'SCRAP',
    calibrate: 'CALIBRATE',
    reroll: (n: number) => `REROLL AFFIX ${n}`,
    socket: (frame: string) => `SOCKET INTO ${frame}`,
    buy: 'BUY',
    buyStim: 'BUY STIM',
    pull: 'PULL LEVER',
    close: 'CLOSE',
    travel: 'GO',
  },
  slots: {
    weapon: 'WEAPON',
    head: 'HEAD',
    chest: 'CHEST',
    gloves: 'GLOVES',
    boots: 'BOOTS',
    lanyard: 'LANYARD',
  } as const,
  stationTitles: {
    merchant: 'QUARTERMASTER-09 // SUPPLY',
    gaffer: 'OPTICS LAB // MODULES',
    supervisor: 'TELEMETRY ARCHIVE // LOGS',
    vending: 'FABRICATOR // SUPPLY CACHE',
    proptable: 'CALIBRATION BENCH // UPGRADES',
    dubbing: 'REFORGE TERMINAL // RECALIBRATION',
    gate: 'TRANSIT GATE // ZONES',
    exit: '',
  } as Record<StationKind, string>,
  outpost2StationTitles: {
    merchant: 'PELL HARGREAVE // QUARTERMASTER-02',
    gaffer: 'MARGUERITE OKONKWO-BELL // FURNACE & OPTICS',
    supervisor: 'PHILIPPA MARROW // RECORDS & TELEMETRY',
    vending: 'SUNIL ABERNATHY-KOWAL // STASH LOCKER',
    proptable: 'ODALYS FRAME // SMELT-REFORGE & ARMORY',
    dubbing: 'TEDDY VASQUEZ-MOLL // PROVING CONSOLE',
    gate: 'LUDO FENNIMORE // SECTOR 02 TRANSIT GATE',
    exit: '',
  } as Record<StationKind, string>,
  /** Default greeting per station when no bark from that vendor is present. */
  greetings: {
    merchant: 'All requisitions are final. Keep your receipt.',
    gaffer: 'Optics calibration online. Handle the lenses carefully.',
    supervisor: 'Field logs archived. Sector telemetry is nominal.',
    vending: 'Insert scrip for randomized supply fabrication.',
    proptable: 'Place hardware on the bench for structural calibration.',
    dubbing: 'Select a component to re-synthesize its secondary modules.',
    gate: 'Select a zone, or a transit to another outpost.',
    exit: '',
  } as Record<StationKind, string>,
  outpost2Greetings: {
    merchant: 'Sodium Sanctuary depot open. Upgrade the restock tier or book a repair.',
    gaffer: 'Furnace calibration bay online. Keep your heat-shield mantle rated for the Foundry.',
    supervisor: 'Continuity telemetry synced. Review Foundry clearance and zone dossiers.',
    vending: 'Foundry logistics dispenser ready. Access stash reserves or fabricate field gear.',
    proptable: 'Smelt-Reforge furnace at temp. Convert scrap into alloy or reforge arms.',
    dubbing: 'Target calibration console active. Verify weapon output before deployment.',
    gate: 'Sector 02 bulkhead pressurized. Select a Foundry zone or transit hub.',
    exit: '',
  } as Record<StationKind, string>,
  /** Words in a bark speaker name that identify a vendor. */
  speakerKeys: {
    merchant: 'merchant',
    gaffer: 'gaffer',
    supervisor: 'supervisor',
    vending: 'vending',
    proptable: 'prop',
    dubbing: 'dubbing',
    gate: 'gate',
    exit: 'exit',
  } as Record<StationKind, string>,
  outpost2SpeakerKeys: {
    merchant: ['merchant', 'pell'],
    gaffer: ['gaffer', 'marguerite'],
    supervisor: ['supervisor', 'philippa'],
    vending: ['vending', 'sunil'],
    proptable: ['proptable', 'odalys'],
    dubbing: ['dubbing', 'teddy'],
    gate: ['gate', 'ludo'],
    exit: ['exit'],
  } as Record<StationKind, readonly string[]>,
  merchant: {
    stock: 'STOCK',
    stim: 'Stim',
    stimNote: 'Heals on use. Habit forming.',
    sellBag: 'SELL FROM BAG',
  },
  vending: {
    note: 'Contents of the pull are random. Contents of the machine are also random.',
    price: 'PRICE',
  },
  proptable: {
    bag: 'CARGO',
    sockets: 'SOCKETS',
    pickFrame: 'Pick an Apex Frame',
    pickGem: 'Pick an optic or core module',
    framesNone: 'No socketable Frame in cargo or equipped.',
    gemsNone: 'No optic or core module in cargo.',
    doSocket: 'SOCKET',
    frame: 'FRAME',
    gem: 'MODULE',
  },
  dubbing: {
    pick: 'Pick an item',
    affixes: 'MODULES',
    none: 'No secondary modules to recalibrate.',
    reroll: 'RECALIBRATE',
    noItems: 'No hardware available.',
  },
  gate: {
    cleared: 'ZONES CLEARED',
    atlasHint: 'Press [N] to open the World Sector Atlas for all 5 Sectors (16 Zones).',
    sector1Title: 'SECTOR I // SURFACE & SUB-DECK',
    transitTitle: 'OUTPOST TRANSIT',
    outpost2: 'TRANSIT // OUTPOST II SODIUM SANCTUARY',
    outpost2Locked: {
      zones: 'Clear all three zones of Sector I to open the transit.',
      exit_lore: 'Sector I is clear. The supervisor still has to sign the transfer and seal the telemetry.',
    },
  },
  outpost2: {
    sectionSupply: 'OUTPOST II // RESTOCK TIER',
    sectionRepair: 'ARMOR & SHIELD REPAIR',
    sectionShield: 'HEAT-SHIELD CALIBRATION (OPT-02)',
    sectionFoundryCraft: 'OUTPOST II // SMELT-REFORGE FURNACE',
    thermalLabel: 'THERMAL LOAD',
    thermalOverheatLabel: 'THERMAL // OVERHEAT',
  },
  outpost4: {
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
  },
  supervisor: {
    log: 'TELEMETRY LOG',
    deaths: 'Frames lost',
    fellFor: 'Anomalies logged',
    sectors: 'Zones cleared',
    best: 'Best depth',
  },
  costs: CURRENCY_NAMES,
} as const;

/** Readable names of the stat keys (stat sheet, comparison). */
export function stationTitle(kind: StationKind, hubDepth = 0): string {
  return hubDepth === 1 ? STR.outpost2StationTitles[kind] : STR.stationTitles[kind];
}

export function stationGreeting(kind: StationKind, hubDepth = 0): string {
  return hubDepth === 1 ? STR.outpost2Greetings[kind] : STR.greetings[kind];
}

/**
 * The short station name shown in an interact prompt, taken from the panel title so the prompt and
 * the panel always name the station the same way. `STR.stationTitles` / `STR.outpost2StationTitles`
 * is the single source.
 */
export function stationName(kind: StationKind, hubDepth = 0): string {
  return stationTitle(kind, hubDepth).split(' // ')[0] ?? '';
}

export const STAT_LABELS: Record<StatKey, string> = {
  damage: 'Damage',
  damagePct: 'Damage %',
  armor: 'Armor',
  retention: 'Integrity',
  caffeine: 'Stamina',
  critPct: 'Crit chance %',
  critDamagePct: 'Crit damage %',
  attackSpeedPct: 'Attack speed %',
  moveSpeedPct: 'Move speed %',
  dodgeDistancePct: 'Dodge distance %',
  cooldownPct: 'Dodge cooldown %',
  leechPct: 'Leech %',
  splatterPct: 'Splatter spread %',
  scripPct: 'Scrip found %',
  detection: 'UI clarity',
  stillCritPct: 'Standing crit %',
  staggerPct: 'Stagger %',
};

/** Format a number for the stat sheet: integers plain, others to one decimal. */
export function fmtNum(v: number): string {
  return Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toString();
}

/** Signed delta text with explicit + or -, so the change is never colour alone. */
export function fmtDelta(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r > 0 ? '+' : r < 0 ? '-' : '±'}${fmtNum(Math.abs(r))}`;
}

/** Clamp ratio to a whole percent 0..100. */
export function pct(value: number, max: number): number {
  if (!(max > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

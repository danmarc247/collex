/**
 * Every player-facing string of the HUD lives here (one language, English, deadpan).
 * `labelsFor(decay)` is the single place that decides how the interface reads at a given
 * level of interface decay.
 */
import type { StatKey } from '../../sim/items/types';
import type { StationKind } from '../../sim/level/schema';
import { type DecayLevel, decayLevel } from './decay';

export interface Labels {
  health: string;
  energy: string;
  compliance: string;
  friction: string;
  /** 'shapes' draw geometric minimap dots, 'marks' draw text stage marks. */
  dots: 'shapes' | 'marks';
  /** Suffix of floating damage numbers (with its leading space), a Compliance Delta style mark. */
  floatSuffix: string;
  /** Step of the decay (0 straight .. 3 leaking), see decay.ts. */
  level: DecayLevel;
}

/** Labels for a decay value in 0..1 (values outside are clamped). Thresholds live in decay.ts. */
export function labelsFor(decayIn: number): Labels {
  const level = decayLevel(decayIn);
  switch (level) {
    case 3:
      return {
        health: 'AUDIENCE RETENTION',
        energy: 'CAFFEINE / ADRENALINE',
        compliance: 'COMPLIANCE DELTA',
        friction: 'FRICTION',
        dots: 'marks',
        floatSuffix: ' \u0394C',
        level,
      };
    case 2:
      return {
        health: 'RETENTION',
        energy: 'CAFFEINE',
        compliance: 'COMPLIANCE',
        friction: 'FRICTION',
        dots: 'shapes',
        floatSuffix: ' \u0394',
        level,
      };
    case 1:
      return {
        health: 'INTEGRITY',
        energy: 'CAFFEINE',
        compliance: 'RATING',
        friction: 'FRICTION',
        dots: 'shapes',
        floatSuffix: '',
        level,
      };
    default:
      return {
        health: 'INTEGRITY',
        energy: 'STAMINA',
        compliance: 'RATING',
        friction: 'FRICTION',
        dots: 'shapes',
        floatSuffix: '',
        level,
      };
  }
}

/** Stage marks that replace minimap dots at high decay. */
export const STAGE_MARKS = {
  enemy: '[X]',
  elite: '[SLATE]',
  drop: '[CUE]',
  station: '[KEY LIGHT]',
  exit: '[EXIT LEFT]',
} as const;

export const STR = {
  title: {
    name: 'COLLEX',
    tagline: 'Please remain on your mark.',
    start: 'START TAKE',
    settings: 'SETTINGS',
    hint: 'Keyboard: Tab to move, Enter to confirm.',
  },
  pause: {
    heading: 'HOLD FOR NOTES',
    resume: 'RESUME',
    settings: 'SETTINGS',
    greenroom: 'RETURN TO GREENROOM',
    controls: 'CONTROLS',
  },
  dead: {
    heading: 'CUT',
    line: 'That take is unusable.',
    newTake: 'NEW TAKE',
    kills: 'Extras removed',
    depth: 'Depth reached',
    best: 'Best depth',
    place: 'Last mark',
    streak: 'Streak',
  },
  settings: {
    heading: 'SETTINGS',
    master: 'Master volume',
    effects: 'Effects volume',
    ambience: 'Ambience volume',
    reducedMotion: 'Reduced motion',
    subtitles: 'Subtitles',
    textSize: 'Text size',
    quality: 'Graphics quality',
    close: 'BACK',
    sizes: [
      ['0.85', 'Small'],
      ['1', 'Normal'],
      ['1.15', 'Large'],
      ['1.3', 'Extra large'],
    ] as const,
    qualities: [
      ['auto', 'Auto'],
      ['low', 'Low'],
      ['mid', 'Medium'],
      ['high', 'High'],
    ] as const,
  },
  hud: {
    stims: 'STIMS',
    stimKey: '[Q]',
    streak: 'STREAK',
    scrip: 'SCRIP',
    tape: 'TAPE & BOLTS',
    redactions: 'REDACTIONS',
    depth: 'DEPTH',
    hpAria: 'health',
    controlsStrip: [
      'WASD move',
      'Mouse aim',
      'LMB attack',
      'Space dodge',
      'F interact',
      'Q stim',
      'I inventory',
      'Z/C rotate',
      'Wheel zoom',
      'Esc pause',
    ],
  },
  controls: [
    ['W A S D', 'Move'],
    ['Mouse', 'Aim'],
    ['Left button', 'Attack'],
    ['Space', 'Dodge roll'],
    ['F', 'Interact'],
    ['Q', 'Use stim'],
    ['I', 'Inventory'],
    ['Z / C', 'Rotate camera'],
    ['Wheel', 'Zoom'],
    ['Esc', 'Pause or close'],
  ] as const,
  inventory: {
    heading: 'PERSONNEL FILE // K-04',
    equipped: 'ON SET',
    bag: 'PROP BAG',
    sheet: 'STAT SHEET',
    close: 'CLOSE',
    empty: 'Nothing here. Even the props have gone home.',
    inspectHint: 'Hover or focus an item to read its notes.',
    emptySlot: 'EMPTY',
    equipHint: 'Enter or click: equip',
    unequipHint: 'Enter or click: unequip',
    comparison: 'AGAINST EQUIPPED',
    noChange: 'No change',
    slotEmptyCompare: 'Slot empty: everything counts as new.',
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
    merchant: 'MERCHANT-09 // SUPPLY',
    gaffer: 'THE GAFFER // RIGGING',
    supervisor: 'SCRIPT SUPERVISOR // NOTES',
    vending: 'VENDING MACHINE // CRAFT SERVICES',
    proptable: 'PROP TABLE // CALIBRATION',
    dubbing: 'DUBBING BOOTH // REDO',
    gate: 'GATE // LOCATIONS',
    exit: '',
  } as Record<StationKind, string>,
  /** Default greeting per station when no bark from that vendor is present. */
  greetings: {
    merchant: 'Everything is final. Receipts are also final.',
    gaffer: 'Hold this. No, the other end.',
    supervisor: 'I noted that. I note everything.',
    vending: 'Insert scrip. Receive surprise. Surprise not guaranteed to be good.',
    proptable: 'Bring me something worth bending.',
    dubbing: 'We can fix it in post. We can fix anything in post.',
    gate: 'Choose a location. Do not choose the wrong one.',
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
  conversation: {
    label: 'Conversation',
    replies: 'Replies',
    skip: 'Click or press Enter to show the rest.',
    end: 'CLOSE',
    hint: 'Press 1 to 9, or use the arrow keys and Enter.',
    unknownSpeaker: 'STAGE',
  },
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
    bag: 'BAG',
    sockets: 'SOCKETS',
    pickFrame: 'Pick a Rig Frame',
    pickGem: 'Pick a lens or cue',
    framesNone: 'No Rig Frame in the bag or on set.',
    gemsNone: 'No lens or cue in the bag.',
    doSocket: 'SOCKET',
    services: 'SERVICES',
    stripPaint: 'STRIP PAINT',
    stripPaintNote: 'Clears every stain on this floor. Cost: 3 Tape & Bolts plus 1 per 40 stained tiles.',
    reSocket: (cost: number) => `RE-SOCKET (${cost} Tape & Bolts)`,
    reSocketNote:
      "Pick a Rig Frame. Its lens and cue are swapped for fresh ones, at the production's discretion.",
    frame: 'FRAME',
    gem: 'GEM',
  },
  dubbing: {
    pick: 'Pick an item',
    affixes: 'AFFIXES',
    none: 'No affixes to redo.',
    reroll: 'REROLL',
    noItems: 'Nothing to dub.',
  },
  gate: {
    best: 'BEST DEPTH',
    destinations: [
      ['tenement', 'TENEMENT ROW'],
      ['foundry', 'FOUNDRY VAULTS'],
      ['stacks', 'THE STACKS'],
    ] as const,
    /** Offered only once the story allows it. */
    finale: ['hangar', 'HANGAR-00 // THE WET ROOM'] as const,
  },
  /** The Collapse: one cursor while it runs, one prompt after the black. */
  collapse: {
    cursor: '>',
    newTake: '[START NEW TAKE]',
    /** Screen-reader name of the empty title screen. */
    label: 'End of take',
  },
  supervisor: {
    log: 'TELEMETRY LOG',
    deaths: 'Takes ruined',
    fellFor: 'Fell for it',
    sectors: 'Sectors cleared',
    best: 'Best depth',
  },
  costs: { scrip: 'Scrip', tape: 'Tape & Bolts', redactions: 'Redactions' } as const,
} as const;

/** Readable names of the stat keys (stat sheet, comparison). */
export const STAT_LABELS: Record<StatKey, string> = {
  damage: 'Damage',
  damagePct: 'Damage %',
  armor: 'Armor',
  retention: 'Audience Retention',
  caffeine: 'Caffeine',
  critPct: 'Crit chance %',
  critDamagePct: 'Crit damage %',
  attackSpeedPct: 'Attack speed %',
  moveSpeedPct: 'Move speed %',
  dodgeDistancePct: 'Dodge distance %',
  cooldownPct: 'Dodge cooldown %',
  leechPct: 'Leech %',
  splatterPct: 'Splatter spread %',
  scripPct: 'Scrip found %',
  detection: 'UI clarity (m)',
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

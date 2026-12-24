/** `DODGE.iframes`: 12 of the 15 steps of a dodge. */
const DODGE_PROTECTS = 'The first 0.2 seconds of a dodge protect you.';

/** Where players get the source of the game (AGPL-3.0, section 13). */
export const SOURCE_URL = 'https://github.com/danmarc247/collex';

export const recovery = {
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
} as const;

export const resumeZone = (zone: string, floor: number) => `RESUME ${zone} // FLOOR ${floor}`;

export const returnOutpost = 'RETURN TO OUTPOST';

export const saveWarning = 'Progress is not being saved. Check available storage.';

export const title = {
  name: 'COLLEX',
  campaignSubtitle: 'CAMPAIGN // THE LEGEND TO COME',
  outpostBadge: 'OUTPOST-04 // PROJECTION SANCTUARY',
  tagline: 'Select a character to resume or create a new one.',
  settings: 'SETTINGS',
  hint: 'LMB move / attack · RMB or Shift+LMB attack · WASD move · Space dodge',
} as const;

export const prologue = {
  stepLabel: (stepNum: number, total: number) => `SECTOR I · ZONE 0 // STEP ${stepNum} OF ${total}`,
  finalLabel: 'SECTOR I · ZONE 0 // FINAL OBJECTIVE',
  skip: '[SKIP TUTORIAL]',
  moveHeadline: (keys: string) => `MOVE FORWARD — ${keys} or Left-Click`,
  dashHeadline: (key: string) => `DASH — Press ${key} to Evade`,
  combatHeadline: (defeated: number, total: number) =>
    `ATTACK — Click hostiles to fight (${defeated}/${total})`,
  gearHeadline: (key: string) =>
    `LOOT — Click the white gear${key ? ` or press [${key}]` : ''} to pick it up`,
  equipHeadline: (key: string) => `EQUIP — Open inventory${key ? ` [${key}]` : ''} and click the white gear`,
  enterHubHeadline: (key: string) =>
    key ? `EXIT — Press [${key}] at the Gate to Outpost-04` : 'EXIT — Use the Gate to Outpost-04',
  routeHeadline: 'FOLLOW THE CYAN MARKERS',
} as const;

export const pause = {
  heading: 'SYSTEM PAUSED',
  resume: 'RESUME',
  settings: 'SETTINGS',
  outpost: 'RETURN TO OUTPOST',
  controls: 'CONTROLS',
} as const;

export const dead = {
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
    shockwave: 'shockwave',
    laser: 'sweeping laser',
    projectile: 'shot',
    explosion: 'explosion',
    hazard: 'hazard',
    ailment: 'ailment',
  },
  hints: {
    shockwave: `Dodge through the expanding ring. ${DODGE_PROTECTS}`,
    laser: `Dodge across the sweeping beam. ${DODGE_PROTECTS}`,
    melee: `Dodge as the blow lands. ${DODGE_PROTECTS}`,
    projectile: `Shots do not turn: step out of their line. ${DODGE_PROTECTS}`,
    explosion: `Get out of its reach before it blows. ${DODGE_PROTECTS}`,
    hazard: `Get out of its area. ${DODGE_PROTECTS}`,
    ailment: 'It keeps hurting after the hit, even during a dodge.',
  },
  /** Where the hint for the kind would not help. */
  hintsBySource: {
    overheating: 'Keep away from pools and vents. Inside a protective ring the rig cools fastest.',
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
  place: 'Last zone',
} as const;

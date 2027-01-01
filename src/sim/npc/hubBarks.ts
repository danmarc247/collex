import tracery from 'tracery-grammar';
import { createRng, deriveSeed } from '../core';

export const HUB_NPC_ROLES = ['quartermaster', 'optics_tech', 'telemetry_archivist'] as const;

export type HubNpcRole = (typeof HUB_NPC_ROLES)[number];

export type HubNpcState = 'idle_console' | 'notice_player' | 'greet_ready' | 'barking';

export interface HubNpcAnchor {
  readonly x: number;
  readonly z: number;
  /** Console-facing yaw in radians (`0` = `+Z`, `Math.atan2(dx, dz)`). */
  readonly consoleYaw?: number;
}

export type HubNpcAnchorsInput = Partial<Record<HubNpcRole, HubNpcAnchor>>;

export interface HubNpcSnapshot {
  readonly id: HubNpcRole;
  readonly callsign: string;
  readonly x: number;
  readonly z: number;
  readonly consoleYaw: number;
  readonly facingYaw: number;
  readonly distanceToPlayer: number;
  readonly state: HubNpcState;
  readonly utilityScore: number;
  readonly barkCooldown: number;
  readonly barkTimer: number;
  readonly barkCount: number;
  readonly lastBark: string;
  readonly lastBarkTick: number;
  readonly purelyFunctional: boolean;
}

export interface HubNpcSimSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly elapsedS: number;
  readonly operators: readonly HubNpcSnapshot[];
}

export const HUB_NPC_CONSTANTS = {
  fixedStepS: 1 / 60,
  noticeRadius: 4.5,
  greetRadius: 2.2,
  barkDurationS: 2.0,
  barkCooldownS: 8.0,
  barkUtilityThreshold: 0.62,
  seekWeight: 4.5,
  maxTurnForce: 5.5,
  defaultAnchors: {
    quartermaster: { x: 14.5, z: 10.5, consoleYaw: Math.PI / 2 },
    optics_tech: { x: 23.5, z: 32.5, consoleYaw: Math.PI },
    telemetry_archivist: { x: 4.5, z: 17.5, consoleYaw: Math.PI / 2 },
  } as Readonly<Record<HubNpcRole, Required<HubNpcAnchor>>>,
} as const;

export const CALLSIGN_PREFIX: Readonly<Record<HubNpcRole, string>> = {
  quartermaster: 'QM-04',
  optics_tech: 'OPT-04',
  telemetry_archivist: 'ARC-04',
};

export const CALLSIGN_CODES = ['A7', 'C2', 'E9', 'F4', 'K8', 'M3', 'R5', 'V6'] as const;

const HUB_BARK_GRAMMAR: Record<string, string[]> = {
  quartermasterOrigin: ['#qmStock# #qmState#. #qmAside#', '#qmAside# #qmStock# #qmState#.'],
  optics_techOrigin: ['#optPart# #optState#. #optAside#', '#optAside# #optPart# #optState#.'],
  telemetry_archivistOrigin: ['#arcSignal# #arcPlace#. #arcAside#', '#arcAside# #arcSignal# #arcPlace#.'],
  qmStock: [
    'That box of shims',
    'The new crate',
    'The last seal kit',
    'That bag of rail cells',
    'The bottom shelf',
  ],
  qmState: [
    'is damp again',
    'was here a minute ago',
    "won't shut properly",
    'smells of the boiler room',
    'weighs more than it did',
  ],
  qmAside: [
    "I'll do it after my coffee.",
    'My knee says rain.',
    'Who counted this? I did. Hm.',
    'Nobody ever puts the lid back.',
    'Somebody should fix that drip.',
  ],
  optPart: ['This lens', 'The left lamp', 'The little prism', 'That bracket', 'The spare visor'],
  optState: [
    'has fogged up again',
    'is a hair off, still',
    "won't sit straight",
    'has a thumbprint on it',
    'was fine this morning',
  ],
  optAside: [
    'Where did I put my cloth?',
    'My tea has gone cold.',
    "Once more, and then I'll sit down.",
    'My eyes are tired, not the glass.',
    'Hold still. No, not you.',
  ],
  arcSignal: [
    'Somebody is humming',
    'A door keeps banging',
    'There is water',
    'A lamp keeps flickering',
    'Someone left a radio on',
  ],
  arcPlace: [
    'down in the Lower Hex Basin',
    'along Sodium Corridor 07',
    'by the Foundry sump',
    'under the cold bulkhead',
    'out by the transit ring',
  ],
  arcAside: [
    'I should write that down.',
    'That makes three nights now.',
    'I hope they have dry socks.',
    'This pen is nearly finished.',
    'I must remember to eat something.',
  ],
};

const BARK_RULE_BY_ROLE: Readonly<Record<HubNpcRole, string>> = {
  quartermaster: '#quartermasterOrigin#',
  optics_tech: '#optics_techOrigin#',
  telemetry_archivist: '#telemetry_archivistOrigin#',
};

/**
 * Generates a deterministic line an Outpost-04 operator mutters over their work
 * via `tracery-grammar` + `pure-rand`.
 */
export function generateHubNpcBark(seed: number, role: HubNpcRole, barkIndex: number): string {
  const barkSeed = deriveSeed(seed, `hub-bark-${role}-${barkIndex}`);
  const rng = createRng(barkSeed);
  tracery.setRng(() => rng.next());
  const grammar = tracery.createGrammar(HUB_BARK_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(BARK_RULE_BY_ROLE[role]);
}

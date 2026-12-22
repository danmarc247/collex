/** Who is drawn, in which colours and size, and how the beacon moves. */
import {
  HUB_ROUTINE_NPC_IDS,
  type HubNpcCategory,
  type HubRoutineNpcId,
} from '../../../../sim/npc/hubRoutines';

export const HUB_NPC_IDS = HUB_ROUTINE_NPC_IDS;

export const BEACON_BASE_Y = 2.38;
export const BEACON_BOB_AMPLITUDE = 0.08;
export const BEACON_PULSE_SPEED = 3.2;
export const BEACON_EMISSIVE_BASE = 1.45;
export const BEACON_EMISSIVE_PULSE = 1.15;
export const BEACON_COLOR_HEX = 0xffc857;

export interface HubNpcVisualProfile {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly bodyScale: readonly [number, number, number];
  readonly accentHex: number;
  readonly suitHex: number;
  readonly trimHex: number;
}

export const HUB_NPC_PROFILES: Readonly<Record<HubRoutineNpcId, HubNpcVisualProfile>> = Object.freeze({
  pell: Object.freeze({
    id: 'pell',
    category: 'triad',
    bodyScale: Object.freeze([1.06, 1.02, 1.06] as const),
    accentHex: 0xffb347,
    suitHex: 0x262a32,
    trimHex: 0x4b5362,
  }),
  solis: Object.freeze({
    id: 'solis',
    category: 'triad',
    bodyScale: Object.freeze([0.96, 1.04, 0.96] as const),
    accentHex: 0x18e0d0,
    suitHex: 0x3a404a,
    trimHex: 0x8f98a6,
  }),
  kroll: Object.freeze({
    id: 'kroll',
    category: 'triad',
    bodyScale: Object.freeze([0.98, 1.0, 0.98] as const),
    accentHex: 0x7a3cff,
    suitHex: 0x191b22,
    trimHex: 0x343846,
  }),
  sump_sweeper: Object.freeze({
    id: 'sump_sweeper',
    category: 'ambient',
    bodyScale: Object.freeze([0.98, 0.96, 0.98] as const),
    accentHex: 0x3a94a3,
    suitHex: 0x242930,
    trimHex: 0x3b424d,
  }),
  offshift_runner: Object.freeze({
    id: 'offshift_runner',
    category: 'ambient',
    bodyScale: Object.freeze([0.92, 0.98, 0.92] as const),
    accentHex: 0xc88f46,
    suitHex: 0x1d2026,
    trimHex: 0x404652,
  }),
  crate_courier: Object.freeze({
    id: 'crate_courier',
    category: 'ambient',
    bodyScale: Object.freeze([1.08, 1.0, 1.08] as const),
    accentHex: 0xd0861c,
    suitHex: 0x282b31,
    trimHex: 0x525761,
  }),
});

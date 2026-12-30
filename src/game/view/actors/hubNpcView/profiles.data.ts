/** Who is drawn, in which size, and how the beacon moves. */
import type { HubCrewId, HubNpcCategory } from '../../../../sim/npc/crewCast';

export const BEACON_BASE_Y = 2.38;
export const BEACON_BOB_AMPLITUDE = 0.08;
export const BEACON_PULSE_SPEED = 3.2;
export const BEACON_EMISSIVE_BASE = 1.45;
export const BEACON_EMISSIVE_PULSE = 1.15;
export const BEACON_COLOR_HEX = 0xffc857;

export interface HubNpcVisualProfile {
  readonly id: HubCrewId;
  readonly category: HubNpcCategory;
  readonly bodyScale: readonly [number, number, number];
}

export const HUB_NPC_PROFILES: Readonly<Record<HubCrewId, HubNpcVisualProfile>> = Object.freeze({
  pell: Object.freeze({
    id: 'pell',
    category: 'triad',
    bodyScale: Object.freeze([1.06, 1.02, 1.06] as const),
  }),
  solis: Object.freeze({
    id: 'solis',
    category: 'triad',
    bodyScale: Object.freeze([0.96, 1.04, 0.96] as const),
  }),
  kroll: Object.freeze({
    id: 'kroll',
    category: 'triad',
    bodyScale: Object.freeze([0.98, 1.0, 0.98] as const),
  }),
  sump_sweeper: Object.freeze({
    id: 'sump_sweeper',
    category: 'ambient',
    bodyScale: Object.freeze([0.98, 0.96, 0.98] as const),
  }),
  offshift_runner: Object.freeze({
    id: 'offshift_runner',
    category: 'ambient',
    bodyScale: Object.freeze([0.92, 0.98, 0.92] as const),
  }),
  crate_courier: Object.freeze({
    id: 'crate_courier',
    category: 'ambient',
    bodyScale: Object.freeze([1.08, 1.0, 1.08] as const),
  }),
});

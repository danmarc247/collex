/** Ring colours and widths per zone boss, and the size of the ring pool. */

import type { Sector1ZoneBossId } from '../../../../../sim/systems/bossChoreography';
import { PAL } from '../../fx-tuning';
import { FLOOR_TELEGRAPH_PALETTE } from '../floor/types';

export const PHASE_SHIFT_RING_POOL_SIZE = 4;
export const PHASE_SHIFT_RING_SEGMENTS = 64;
export const PHASE_SHIFT_DEFAULT_TICKS = 48;

export interface Sector1PhaseShiftRingStyle {
  readonly zoneId: Sector1ZoneBossId;
  readonly outerColor: number;
  readonly pulseColor: number;
  readonly fillColor: number;
  readonly defaultRadiusMeters: number;
  readonly dashSpeed: number;
  readonly pulseSpeed: number;
}

export const SECTOR1_PHASE_SHIFT_RING_STYLES: Readonly<
  Record<Sector1ZoneBossId, Sector1PhaseShiftRingStyle>
> = {
  corroded_noir: {
    zoneId: 'corroded_noir',
    outerColor: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    pulseColor: PAL.white,
    fillColor: FLOOR_TELEGRAPH_PALETTE.crimson,
    defaultRadiusMeters: 6.5,
    dashSpeed: 3.2,
    pulseSpeed: 8.5,
  },
  subdeck_media: {
    zoneId: 'subdeck_media',
    outerColor: FLOOR_TELEGRAPH_PALETTE.amber,
    pulseColor: FLOOR_TELEGRAPH_PALETTE.crimsonBright,
    fillColor: FLOOR_TELEGRAPH_PALETTE.moltenCore,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.6,
    pulseSpeed: 9.2,
  },
  cyanotype_vault: {
    zoneId: 'cyanotype_vault',
    outerColor: PAL.cyan,
    pulseColor: PAL.blue,
    fillColor: PAL.cyan,
    defaultRadiusMeters: 7.2,
    dashSpeed: 4.0,
    pulseSpeed: 10.0,
  },
};

export const SECTOR2_PHASE_SHIFT_RING_STYLES: Readonly<Record<string, Sector1PhaseShiftRingStyle>> = {
  sodium_lightbox: {
    zoneId: 'corroded_noir',
    outerColor: 0xffb347,
    pulseColor: PAL.white,
    fillColor: 0xe67a1e,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.4,
    pulseSpeed: 8.8,
  },
  monolith_arbiter: {
    zoneId: 'corroded_noir',
    outerColor: 0xffb347,
    pulseColor: PAL.white,
    fillColor: 0xe67a1e,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.4,
    pulseSpeed: 8.8,
  },
  ferrofluid_forge: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  copper_oxide_king: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  copper_oxide_prime: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: PAL.white,
    fillColor: 0x107a8a,
    defaultRadiusMeters: 6.8,
    dashSpeed: 3.5,
    pulseSpeed: 9.0,
  },
  amber_dew: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  amber_hydra: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  amber_manifold: {
    zoneId: 'cyanotype_vault',
    outerColor: 0xff5a1f,
    pulseColor: 0xffd27d,
    fillColor: 0xc83e0e,
    defaultRadiusMeters: 7.0,
    dashSpeed: 3.6,
    pulseSpeed: 9.4,
  },
  cobalt_leviathan: {
    zoneId: 'subdeck_media',
    outerColor: 0x18e0d0,
    pulseColor: 0xffb347,
    fillColor: 0x0e6e7a,
    defaultRadiusMeters: 8.0,
    dashSpeed: 4.0,
    pulseSpeed: 10.0,
  },
};

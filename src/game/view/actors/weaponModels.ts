/**
 * Industrial Sci-Fi Weapon GLB Registry for Collex.
 * Maps all WeaponClass entries to forged GLB assets in public/assets/weapons/ with labels and grip offsets.
 */
import type { WeaponClass } from '../../../sim/items/types';

export interface WeaponModelArch {
  readonly glb: string;
  readonly label: string;
  readonly gripOffset: readonly [number, number, number];
}

export const WEAPON_GLBS: Record<WeaponClass, WeaponModelArch> = {
  halberd: {
    glb: '/assets/weapons/sonic_pole_cannon.glb',
    label: 'Sonic Pole-Cannon',
    gripOffset: [0, 0.36, 0],
  },
  baton: {
    glb: '/assets/weapons/arc_baton.glb',
    label: 'Arc-Baton',
    gripOffset: [0, 0, 0],
  },
  shotgun: {
    glb: '/assets/weapons/pneumatic_shotgun.glb',
    label: 'Pneumatic Cannon',
    gripOffset: [0.25, 0, 0],
  },
  rifle: {
    glb: '/assets/weapons/rail_rifle.glb',
    label: 'Rail-Rifle',
    gripOffset: [0.26, 0, 0],
  },
  proptool: {
    glb: '/assets/weapons/industrial_multitool.glb',
    label: 'Rigged Floodlight',
    gripOffset: [0, 0, 0],
  },
};

export function weaponGlbFor(wc: WeaponClass): string {
  return WEAPON_GLBS[wc]?.glb ?? WEAPON_GLBS.baton.glb;
}

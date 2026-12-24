/** Sector III: the enemy archetypes with their role and energy shield. */

import type { EnemyKind } from '../../../shared/worldVocab';
import { ACT3_ENEMY_ROSTER, type Act3EnemyArchetypeDef, type Act3EnemyKind } from '../act3GalleryRoster';

export type Sector3AttackRole = 'melee' | 'ranged_optic' | 'flanker' | 'suppressor' | 'elite';

export type Sector3GalleryUnitRole =
  'refractive_suppressor' | 'prism_optic_projector' | 'optic_flanker' | 'monolith_melee_warden';

export interface Sector3NameplateEnergyMeta {
  readonly hasEnergyShield: boolean;
  readonly shieldRatio: number;
  readonly shieldColorHex: string;
  readonly energyBarLabel: string;
  readonly shieldRegenDelayTicks: number;
  readonly shieldRegenPerSecondRatio: number;
}

export interface Sector3ResolvedNameplateEnergy extends Sector3NameplateEnergyMeta {
  readonly maxShield: number;
}

export interface Sector3GalleryArchetypeBridge {
  readonly archetypeId: Act3EnemyKind;
  readonly baseKind: Exclude<EnemyKind, 'understudy'>;
  readonly galleryRole: Sector3GalleryUnitRole;
  readonly attackRole: Exclude<Sector3AttackRole, 'elite'>;
  readonly silhouette: string;
  readonly nameplateEnergy: Sector3NameplateEnergyMeta;
  readonly stats: Act3EnemyArchetypeDef;
}

export const SECTOR3_GALLERY_ARCHETYPES: Readonly<Record<Act3EnemyKind, Sector3GalleryArchetypeBridge>> = {
  refractive_sentinel: {
    archetypeId: 'refractive_sentinel',
    baseKind: 'heretic',
    galleryRole: 'refractive_suppressor',
    attackRole: 'suppressor',
    silhouette: ACT3_ENEMY_ROSTER.refractive_sentinel.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.35,
      shieldColorHex: '#18e0d0',
      energyBarLabel: 'REFRACTIVE SHIELD',
      shieldRegenDelayTicks: 180,
      shieldRegenPerSecondRatio: 0.14,
    },
    stats: ACT3_ENEMY_ROSTER.refractive_sentinel,
  },
  prism_caster: {
    archetypeId: 'prism_caster',
    baseKind: 'drone',
    galleryRole: 'prism_optic_projector',
    attackRole: 'ranged_optic',
    silhouette: ACT3_ENEMY_ROSTER.prism_caster.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.3,
      shieldColorHex: '#7a3cff',
      energyBarLabel: 'PRISM CAPACITOR',
      shieldRegenDelayTicks: 150,
      shieldRegenPerSecondRatio: 0.16,
    },
    stats: ACT3_ENEMY_ROSTER.prism_caster,
  },
  optic_stalker: {
    archetypeId: 'optic_stalker',
    baseKind: 'runner',
    galleryRole: 'optic_flanker',
    attackRole: 'flanker',
    silhouette: ACT3_ENEMY_ROSTER.optic_stalker.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.2,
      shieldColorHex: '#ff2e88',
      energyBarLabel: 'CLOAK CELL',
      shieldRegenDelayTicks: 120,
      shieldRegenPerSecondRatio: 0.2,
    },
    stats: ACT3_ENEMY_ROSTER.optic_stalker,
  },
  monolith_warden: {
    archetypeId: 'monolith_warden',
    baseKind: 'enforcer',
    galleryRole: 'monolith_melee_warden',
    attackRole: 'melee',
    silhouette: ACT3_ENEMY_ROSTER.monolith_warden.silhouette,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.45,
      shieldColorHex: '#e2e8f0',
      energyBarLabel: 'MONOLITH BARRIER',
      shieldRegenDelayTicks: 210,
      shieldRegenPerSecondRatio: 0.12,
    },
    stats: ACT3_ENEMY_ROSTER.monolith_warden,
  },
};

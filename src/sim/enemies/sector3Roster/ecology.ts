/** Sector III: archetype, attack role, nameplate and size tier of an enemy. */

import type { EnemyAffixCategory } from '../../systems/enemyAffixes';
import type { EnemyLevelRole } from '../../systems/enemyLevelScaling';
import type { Act3EnemyKind } from '../act3GalleryRoster';
import type { ScaleTier, SpeciesSpec } from '../ecology';
import {
  SECTOR3_GALLERY_ARCHETYPES,
  type Sector3AttackRole,
  type Sector3ResolvedNameplateEnergy,
} from './ecology.data';

/** Maps any Sector 3 ecology species (`SpeciesSpec`) to its Gallery tactical archetype. */
export function resolveGalleryArchetypeForSpecies(species: SpeciesSpec): Act3EnemyKind {
  switch (species.baseKind) {
    case 'runner':
      return 'optic_stalker';
    case 'drone':
      return 'prism_caster';
    case 'heretic':
      return 'refractive_sentinel';
    case 'enforcer':
      return 'monolith_warden';
    case 'standin':
    case 'understudy':
      return species.tier === 'heavy' || species.tier === 'elite' ? 'monolith_warden' : 'refractive_sentinel';
  }
}

/** Resolves the tactical attack role for a Gallery archetype and scale tier. */
export function resolveSector3AttackRole(archetypeId: Act3EnemyKind, tier: ScaleTier): Sector3AttackRole {
  if (tier === 'elite') return 'elite';
  return SECTOR3_GALLERY_ARCHETYPES[archetypeId].attackRole;
}

/** Resolves overlay nameplate energy/shield metadata scaled by tier and max HP. */
export function resolveSector3NameplateEnergy(
  archetypeId: Act3EnemyKind,
  tier: ScaleTier,
  maxHp: number,
): Sector3ResolvedNameplateEnergy {
  const base = SECTOR3_GALLERY_ARCHETYPES[archetypeId].nameplateEnergy;
  const tierBonus = tier === 'elite' ? 0.15 : tier === 'heavy' ? 0.08 : tier === 'swarm' ? -0.1 : 0;
  const shieldRatio = Number(Math.max(0.1, Math.min(0.75, base.shieldRatio + tierBonus)).toFixed(3));
  const safeHp = Math.max(1, Math.round(maxHp));
  const maxShield = Math.max(1, Math.round(safeHp * shieldRatio));

  return {
    hasEnergyShield: base.hasEnergyShield,
    shieldRatio,
    maxShield,
    shieldColorHex: tier === 'elite' ? '#38bdf8' : base.shieldColorHex,
    energyBarLabel: tier === 'elite' ? `ELITE ${base.energyBarLabel}` : base.energyBarLabel,
    shieldRegenDelayTicks: base.shieldRegenDelayTicks,
    shieldRegenPerSecondRatio: base.shieldRegenPerSecondRatio,
  };
}

export function scaleTierToLevelRole(tier: ScaleTier): EnemyLevelRole {
  switch (tier) {
    case 'swarm':
      return 'swarm';
    case 'core':
      return 'core';
    case 'heavy':
      return 'heavy';
    case 'elite':
      return 'elite';
    case 'boss':
      return 'boss';
  }
}

export function scaleTierToAffixCategory(tier: ScaleTier): EnemyAffixCategory {
  if (tier === 'boss') return 'boss';
  if (tier === 'elite') return 'rare';
  return 'common';
}

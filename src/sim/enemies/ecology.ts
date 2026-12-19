/**
 * 5-Tier Per-Tileset Enemy Ecology Registry (pure sim data — no Three.js, no DOM).
 *
 * Every regional hex tileset fields its own visually and tactically distinct enemy roster:
 *  - swarm:  2–3 very small species in large packs (10–30)
 *  - core:   5–7 small-to-medium species in tactical squads (3–5)
 *  - heavy:  3–5 large solo threats (1)
 *  - elite:  1–3 very large rare champions (1)
 *  - boss:   1 super-large climax sovereign (1)
 */
import type { EnemyKind } from '../level/schema';

export type ScaleTier = 'swarm' | 'core' | 'heavy' | 'elite' | 'boss';

export type VisualArchetype =
  | 'sheared_humanoid' // ref-13: monochrome horizontal scan-band shear
  | 'medusa_tracked' // ref-26: translucent Fresnel medusa + 1px red CV box
  | 'filigree_elite' // ref-24: monochrome + orbiting calligraphic ink filigree
  | 'rorschach_boss' // ref-32: symmetrical chrome-white horned skull totem
  | 'uv_performer' // ref-41: white-garbed kinetic stage dancer in UV light
  | 'voronoi_construct' // ref-21: porous ivory/bone cellular sculpture
  | 'ink_swarm'; // ref-19/23: tiny skittering monochrome/wireframe swarmers

export interface SpeciesSpec {
  readonly id: string;
  readonly name: string;
  readonly tier: ScaleTier;
  /** Underlying simulation AI archetype. */
  readonly baseKind: EnemyKind;
  readonly archetype: VisualArchetype;
  readonly packMin: number;
  readonly packMax: number;
  readonly scale: number;
  readonly hpMult: number;
  readonly speedMult: number;
}

export interface TilesetEcology {
  readonly tilesetId: string;
  readonly swarm: readonly SpeciesSpec[];
  readonly core: readonly SpeciesSpec[];
  readonly heavy: readonly SpeciesSpec[];
  readonly elite: readonly SpeciesSpec[];
  readonly boss: SpeciesSpec;
}

const sp = (
  id: string,
  name: string,
  tier: ScaleTier,
  baseKind: EnemyKind,
  archetype: VisualArchetype,
  packMin: number,
  packMax: number,
  scale: number,
  hpMult: number,
  speedMult: number,
): SpeciesSpec => ({ id, name, tier, baseKind, archetype, packMin, packMax, scale, hpMult, speedMult });

function buildEcology(
  tilesetId: string,
  prefix: string,
  swarmArch: VisualArchetype,
  coreArch: VisualArchetype,
  heavyArch: VisualArchetype,
  bossName: string,
): TilesetEcology {
  return {
    tilesetId,
    swarm: [
      sp(`${prefix}_mite`, `${prefix} Mite`, 'swarm', 'runner', swarmArch, 12, 24, 0.42, 0.22, 1.38),
      sp(`${prefix}_polyp`, `${prefix} Polyp`, 'swarm', 'drone', 'medusa_tracked', 10, 20, 0.48, 0.25, 1.25),
      sp(`${prefix}_shard`, `${prefix} Shard`, 'swarm', 'runner', 'ink_swarm', 14, 30, 0.38, 0.18, 1.45),
    ],
    core: [
      sp(`${prefix}_standin`, `${prefix} Stand-In`, 'core', 'standin', coreArch, 3, 5, 0.92, 1.0, 1.0),
      sp(`${prefix}_dancer`, `${prefix} Strider`, 'core', 'runner', 'uv_performer', 3, 5, 0.96, 0.9, 1.18),
      sp(`${prefix}_drifter`, `${prefix} Drifter`, 'core', 'drone', 'medusa_tracked', 3, 4, 0.95, 0.85, 1.05),
      sp(`${prefix}_flare`, `${prefix} Flare-Tech`, 'core', 'heretic', coreArch, 3, 4, 1.02, 1.1, 0.95),
      sp(`${prefix}_warden`, `${prefix} Warden`, 'core', 'enforcer', coreArch, 3, 4, 1.1, 1.25, 0.92),
      sp(`${prefix}_echo`, `${prefix} Echo`, 'core', 'standin', 'sheared_humanoid', 3, 5, 0.88, 0.95, 1.08),
    ],
    heavy: [
      sp(
        `${prefix}_juggernaut`,
        `${prefix} Juggernaut`,
        'heavy',
        'enforcer',
        heavyArch,
        1,
        1,
        1.48,
        2.4,
        0.8,
      ),
      sp(
        `${prefix}_bell`,
        `${prefix} Abyssal Bell`,
        'heavy',
        'drone',
        'medusa_tracked',
        1,
        1,
        1.55,
        2.1,
        0.85,
      ),
      sp(`${prefix}_cantor`, `${prefix} Cantor`, 'heavy', 'heretic', heavyArch, 1, 1, 1.42, 2.2, 0.88),
      sp(
        `${prefix}_colossus`,
        `${prefix} Construct`,
        'heavy',
        'enforcer',
        'voronoi_construct',
        1,
        1,
        1.58,
        2.6,
        0.74,
      ),
    ],
    elite: [
      sp(
        `${prefix}_filigree`,
        `${prefix} Filigree Archon`,
        'elite',
        'enforcer',
        'filigree_elite',
        1,
        1,
        1.78,
        4.2,
        1.04,
      ),
      sp(
        `${prefix}_seraph`,
        `${prefix} Signal Seraph`,
        'elite',
        'heretic',
        'filigree_elite',
        1,
        1,
        1.85,
        4.6,
        1.08,
      ),
    ],
    boss: sp(`${prefix}_boss`, bossName, 'boss', 'understudy', 'rorschach_boss', 1, 1, 2.55, 12.0, 0.95),
  };
}

/** All 16 Zone Tilesets (5 Installments x 3 Zones + Final Boss Stage) with unique 5-tier rosters. */
export const TILESET_ECOLOGIES: Record<string, TilesetEcology> = {
  // Installment I — Surface & Sub-Deck
  corroded_noir: buildEcology(
    'corroded_noir',
    'Noir',
    'ink_swarm',
    'sheared_humanoid',
    'sheared_humanoid',
    'THE RORSCHACH AUDITOR',
  ),
  subdeck_media: buildEcology(
    'subdeck_media',
    'Sub-Deck',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'DECK-05 SOVEREIGN',
  ),
  cyanotype_vault: buildEcology(
    'cyanotype_vault',
    'Cyanotype',
    'medusa_tracked',
    'sheared_humanoid',
    'medusa_tracked',
    'PRUSSIAN ARCHITECT',
  ),
  // Installment II — Foundry & Ferrofluid
  sodium_lightbox: buildEcology(
    'sodium_lightbox',
    'Scanline',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'MONOLITH DIRECTOR',
  ),
  ferrofluid_forge: buildEcology(
    'ferrofluid_forge',
    'Ferro',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'COPPER-OXIDE KING',
  ),
  amber_dew: buildEcology(
    'amber_dew',
    'Spore',
    'medusa_tracked',
    'medusa_tracked',
    'voronoi_construct',
    'AMBER HYDRA',
  ),
  // Installment III — Gallery & Optic
  bloom_gallery: buildEcology(
    'bloom_gallery',
    'Bloom',
    'medusa_tracked',
    'uv_performer',
    'medusa_tracked',
    'ULTRAVIOLET CHOREOGRAPHER',
  ),
  triptych_monolith: buildEcology(
    'triptych_monolith',
    'Triptych',
    'ink_swarm',
    'uv_performer',
    'filigree_elite',
    'THE THREE-PANEL WARDEN',
  ),
  polarized_prism: buildEcology(
    'polarized_prism',
    'Prism',
    'ink_swarm',
    'uv_performer',
    'filigree_elite',
    'RUBY CHEVRON PRIME',
  ),
  // Installment IV — Blueprint & Bleached Space
  white_void: buildEcology(
    'white_void',
    'Bleach',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'ALABASTER CORAL',
  ),
  schematic_vellum: buildEcology(
    'schematic_vellum',
    'Draft',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'THE COMPASS VECTOR',
  ),
  frost_monolith: buildEcology(
    'frost_monolith',
    'Frost',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'GOLD-VEINED TITAN',
  ),
  // Installment V — Signal Collapse
  splintered_web: buildEcology(
    'splintered_web',
    'Tensile',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'SPLINTERED WEAVER',
  ),
  astrolabe_abyss: buildEcology(
    'astrolabe_abyss',
    'Astrolabe',
    'medusa_tracked',
    'medusa_tracked',
    'medusa_tracked',
    'CELESTIAL PARALLAX',
  ),
  synaptic_cortex: buildEcology(
    'synaptic_cortex',
    'Synapse',
    'medusa_tracked',
    'medusa_tracked',
    'voronoi_construct',
    'CORTEX NODE ZERO',
  ),
  wet_room_finale: buildEcology(
    'wet_room_finale',
    'Ensemble',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'THE INTERLOCUTOR',
  ),
};

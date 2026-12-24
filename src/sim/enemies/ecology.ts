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
import type { EnemyKind } from '../../shared/worldVocab';

export type ScaleTier = 'swarm' | 'core' | 'heavy' | 'elite' | 'boss';

export type BossArchetype =
  | 'ochre_sovereign' // ref-55: Sector I Ochre-Gold Biomechanical Sovereign
  | 'cobalt_leviathan' // ref-56: Sector II Cobalt Mechanical Leviathan
  | 'chrome_dreadnought' // ref-57: Sector III Chrome Swept-Fin Dreadnought
  | 'ink_colossus' // ref-58: Sector IV High-Voltage Ink Colossus
  | 'masked_wraith' // ref-59: Sector V Four-Armed Masked Wraith
  | 'pale_sovereign'; // ref-60 / ref-65–66: Sector V Finale Pale Monochrome Sovereign

export const BOSS_ARCHETYPES: readonly BossArchetype[] = [
  'ochre_sovereign',
  'cobalt_leviathan',
  'chrome_dreadnought',
  'ink_colossus',
  'masked_wraith',
  'pale_sovereign',
] as const;

export interface BossArchetypeSpec {
  readonly id: BossArchetype;
  readonly title: string;
  readonly sector: 1 | 2 | 3 | 4 | 5;
}

export const BOSS_ARCHETYPE_SPECS: Readonly<Record<BossArchetype, BossArchetypeSpec>> = {
  ochre_sovereign: { id: 'ochre_sovereign', title: 'OCHRE SOVEREIGN', sector: 1 },
  cobalt_leviathan: { id: 'cobalt_leviathan', title: 'COBALT LEVIATHAN', sector: 2 },
  chrome_dreadnought: { id: 'chrome_dreadnought', title: 'CHROME DREADNOUGHT', sector: 3 },
  ink_colossus: { id: 'ink_colossus', title: 'INK COLOSSUS', sector: 4 },
  masked_wraith: { id: 'masked_wraith', title: 'MASKED WRAITH', sector: 5 },
  pale_sovereign: { id: 'pale_sovereign', title: 'PALE SOVEREIGN', sector: 5 },
};

/**
 * Pure simulation mapping from all 21 regional tilesets (5 Outpost Hubs + 15 Zones + 1 Finale)
 * to their assigned boss archetype (`ref-55`–`ref-60`).
 */
export const TILESET_BOSS_ARCHETYPES: Readonly<Record<string, BossArchetype>> = {
  // Sector I
  projection_sanctuary: 'ochre_sovereign',
  corroded_noir: 'ochre_sovereign',
  subdeck_media: 'ochre_sovereign',
  cyanotype_vault: 'ochre_sovereign',
  // Sector II
  hub_foundry: 'cobalt_leviathan',
  sodium_lightbox: 'cobalt_leviathan',
  ferrofluid_forge: 'cobalt_leviathan',
  amber_dew: 'cobalt_leviathan',
  // Sector III
  hub_gallery: 'chrome_dreadnought',
  bloom_gallery: 'chrome_dreadnought',
  triptych_monolith: 'chrome_dreadnought',
  polarized_prism: 'chrome_dreadnought',
  // Sector IV
  hub_bleach: 'ink_colossus',
  white_void: 'ink_colossus',
  schematic_vellum: 'ink_colossus',
  frost_monolith: 'ink_colossus',
  // Sector V + Finale
  hub_collapse: 'masked_wraith',
  splintered_web: 'masked_wraith',
  astrolabe_abyss: 'masked_wraith',
  synaptic_cortex: 'masked_wraith',
  wet_room_finale: 'pale_sovereign',
};

/** Returns the assigned hard sci-fi boss archetype for any regional tileset id. */
export function bossArchetypeForTileset(tilesetId: string): BossArchetype {
  return TILESET_BOSS_ARCHETYPES[tilesetId] ?? 'ochre_sovereign';
}

export type VisualArchetype =
  | 'sheared_humanoid' // ref-13: monochrome horizontal scan-band shear
  | 'medusa_tracked' // ref-26: translucent Fresnel medusa + 1px red CV box
  | 'filigree_elite' // ref-24: monochrome + orbiting calligraphic ink filigree
  | BossArchetype
  | 'uv_performer' // ref-41: white-garbed kinetic chassis in UV light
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

/**
 * Health factor of a zone boss on top of the boss body's own health, times the factor of its floor
 * (`bossHpMultiplier`). Target: a player with gear of the zone's level needs 60 to 180 s for a boss.
 * Early zones need less, because early gear deals far less damage; times are measured in
 * `tests/unit/sim/bossFightLength.test.ts`.
 */
const BOSS_HP_MULT = 12;

function buildEcology(
  tilesetId: string,
  prefix: string,
  swarmArch: VisualArchetype,
  coreArch: VisualArchetype,
  heavyArch: VisualArchetype,
  bossName: string,
  bossHpMult: number = BOSS_HP_MULT,
): TilesetEcology {
  return {
    tilesetId,
    swarm: [
      sp(`${prefix}_mite`, `${prefix} Mite`, 'swarm', 'runner', swarmArch, 12, 24, 0.42, 0.22, 1.38),
      sp(`${prefix}_polyp`, `${prefix} Polyp`, 'swarm', 'drone', 'medusa_tracked', 10, 20, 0.48, 0.25, 1.25),
      sp(`${prefix}_shard`, `${prefix} Shard`, 'swarm', 'runner', 'ink_swarm', 14, 30, 0.38, 0.18, 1.45),
    ],
    core: [
      sp(`${prefix}_standin`, `${prefix} Proxy Frame`, 'core', 'standin', coreArch, 3, 5, 0.92, 1.0, 1.0),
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
      sp(`${prefix}_cantor`, `${prefix} Emitter`, 'heavy', 'heretic', heavyArch, 1, 1, 1.42, 2.2, 0.88),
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
        `${prefix} Filigree Enforcer`,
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
        `${prefix} Signal Apex`,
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
    boss: sp(
      `${prefix}_boss`,
      bossName,
      'boss',
      'understudy',
      bossArchetypeForTileset(tilesetId),
      1,
      1,
      2.55,
      bossHpMult,
      0.95,
    ),
  };
}

/** All 16 Zone Tilesets (5 Sectors x 3 Zones + Final Boss Stage) with unique 5-tier rosters. */
export const TILESET_ECOLOGIES: Record<string, TilesetEcology> = {
  // Sector I — Surface & Sub-Deck
  corroded_noir: buildEcology(
    'corroded_noir',
    'Noir',
    'ink_swarm',
    'sheared_humanoid',
    'sheared_humanoid',
    'THE RORSCHACH AUDITOR',
    2.5,
  ),
  subdeck_media: buildEcology(
    'subdeck_media',
    'Sub-Deck',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'DECK-05 SOVEREIGN',
    4,
  ),
  cyanotype_vault: buildEcology(
    'cyanotype_vault',
    'Cyanotype',
    'medusa_tracked',
    'sheared_humanoid',
    'medusa_tracked',
    'PRUSSIAN ARCHITECT',
    6.65,
  ),
  // Sector II — Foundry & Ferrofluid
  sodium_lightbox: buildEcology(
    'sodium_lightbox',
    'Scanline',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'MONOLITH ARBITER',
    10,
  ),
  ferrofluid_forge: buildEcology(
    'ferrofluid_forge',
    'Ferro',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'COPPER-OXIDE PRIME',
    10,
  ),
  amber_dew: buildEcology(
    'amber_dew',
    'Spore',
    'medusa_tracked',
    'medusa_tracked',
    'voronoi_construct',
    'AMBER MANIFOLD',
    10,
  ),
  // Sector III — Gallery & Optic
  bloom_gallery: buildEcology(
    'bloom_gallery',
    'Bloom',
    'medusa_tracked',
    'uv_performer',
    'medusa_tracked',
    'ULTRAVIOLET REGULATOR',
  ),
  triptych_monolith: buildEcology(
    'triptych_monolith',
    'Triptych',
    'ink_swarm',
    'uv_performer',
    'filigree_elite',
    'THE THREE-PANEL WARDEN',
    15,
  ),
  polarized_prism: buildEcology(
    'polarized_prism',
    'Prism',
    'ink_swarm',
    'uv_performer',
    'filigree_elite',
    'RUBY CHEVRON PRIME',
    18,
  ),
  // Sector IV — Blueprint & Bleached Space
  white_void: buildEcology(
    'white_void',
    'Bleach',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'ALABASTER CORAL',
    19,
  ),
  schematic_vellum: buildEcology(
    'schematic_vellum',
    'Draft',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'THE COMPASS VECTOR',
    21,
  ),
  frost_monolith: buildEcology(
    'frost_monolith',
    'Frost',
    'ink_swarm',
    'sheared_humanoid',
    'voronoi_construct',
    'GOLD-VEINED MONOLITH',
    24,
  ),
  // Sector V — Signal Collapse
  splintered_web: buildEcology(
    'splintered_web',
    'Tensile',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'SPLINTERED WEAVER',
    25,
  ),
  astrolabe_abyss: buildEcology(
    'astrolabe_abyss',
    'Astrolabe',
    'medusa_tracked',
    'medusa_tracked',
    'medusa_tracked',
    'CELESTIAL PARALLAX',
    27,
  ),
  synaptic_cortex: buildEcology(
    'synaptic_cortex',
    'Synapse',
    'medusa_tracked',
    'medusa_tracked',
    'voronoi_construct',
    'CORTEX NODE ZERO',
    29,
  ),
  wet_room_finale: buildEcology(
    'wet_room_finale',
    'Ensemble',
    'ink_swarm',
    'sheared_humanoid',
    'filigree_elite',
    'THE PALE SOVEREIGN',
  ),
};

/** Bosses without attacks of their own borrow those of Sector I, but keep their name and identity. */
export function ownBossIdentity<T extends string>(zoneId: string | undefined, archetype: T, name: string) {
  const own = TILESET_ECOLOGIES[zoneId ?? '']?.boss;
  return { bossArchetype: own?.archetype ?? archetype, bossName: own?.name ?? name };
}

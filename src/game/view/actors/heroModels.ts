/**
 * Hero & Outpost Operator GLB Registry for Collex.
 * Catalogs the hero model spec and outpost station/operator GLB mappings.
 */

export interface HeroModelSpec {
  readonly filename: string;
  readonly path: string;
  readonly targetHeight: number;
  readonly materialsSummary: readonly string[];
}

export interface OutpostOperatorGlb {
  readonly key: string;
  readonly filename: string;
  readonly path: string;
  readonly role: 'merchant' | 'gaffer' | 'supervisor' | 'prop' | 'station';
  readonly targetHeight?: number;
}

export const HERO_MODEL_SPEC: HeroModelSpec = {
  filename: 'hero_k04_couture.glb',
  path: '/assets/characters/hero_k04_couture.glb',
  targetHeight: 1.72,
  materialsSummary: [
    'PBR Tailored Silk & Conductive Weave',
    'Anodized Titanium Structural Accents',
    'Emissive Holographic Lumens',
  ],
} as const;

export const OUTPOST_STATION_GLBS: Record<string, OutpostOperatorGlb> = {
  merchant: {
    key: 'merchant',
    filename: 'merchant.glb',
    path: '/assets/characters/merchant.glb',
    role: 'merchant',
    targetHeight: 1.75,
  },
  gaffer: {
    key: 'gaffer',
    filename: 'gaffer.glb',
    path: '/assets/characters/gaffer.glb',
    role: 'gaffer',
    targetHeight: 1.7,
  },
  supervisor: {
    key: 'supervisor',
    filename: 'supervisor.glb',
    path: '/assets/characters/supervisor.glb',
    role: 'supervisor',
    targetHeight: 1.8,
  },
  bench: {
    key: 'bench',
    filename: 'patch_bay_console.glb',
    path: '/assets/landmarks/patch_bay_console.glb',
    role: 'station',
  },
  reforge: {
    key: 'reforge',
    filename: 'biome_hub_terminal_bank.glb',
    path: '/assets/landmarks/biome_hub_terminal_bank.glb',
    role: 'station',
  },
  fabricator: {
    key: 'fabricator',
    filename: 'biome_hub_projection_frame.glb',
    path: '/assets/landmarks/biome_hub_projection_frame.glb',
    role: 'station',
  },
} as const;

import { createRng, deriveSeed } from '../../core';
import { round3 } from '../../math/rounding';
import { SECTOR3_ZONE_CONFIGS, type Sector3ZoneId } from '../sector3Progress';

const HUB_GALLERY_RETURN_ID = 'hub_gallery' as const;

export interface OpticColorGrading {
  readonly zoneId: Sector3ZoneId;
  readonly ambientHex: string;
  readonly keyLightHex: string;
  readonly rimLightHex: string;
  readonly fogHex: string;
  readonly fogDensity: number;
  readonly exposure: number;
  readonly saturation: number;
  readonly contrast: number;
  readonly bloomStrength: number;
  readonly refractionIndex: number;
}

export interface MirrorFloorPhysicsSpec {
  readonly roughness: 0.05;
  readonly metalness: 0.95;
  readonly reflectivity: number;
  readonly frictionCoefficient: number;
}

export const MIRROR_FLOOR_PHYSICS: MirrorFloorPhysicsSpec = Object.freeze({
  roughness: 0.05,
  metalness: 0.95,
  reflectivity: 0.96,
  frictionCoefficient: 0.78,
});

export const BLOOM_GALLERY_COLOR_GRADING: OpticColorGrading = Object.freeze({
  zoneId: 'bloom_gallery',
  ambientHex: '#181424',
  keyLightHex: '#bcb0e6',
  rimLightHex: '#8fa9dc',
  fogHex: '#0f0c1a',
  fogDensity: 0.022,
  exposure: 1.12,
  saturation: 1.28,
  contrast: 1.08,
  bloomStrength: 0.72,
  refractionIndex: 1.48,
});

export const TRIPTYCH_MONOLITH_COLOR_GRADING: OpticColorGrading = Object.freeze({
  zoneId: 'triptych_monolith',
  ambientHex: '#1a1426',
  keyLightHex: '#ffc857',
  rimLightHex: '#9d4edd',
  fogHex: '#120d1d',
  fogDensity: 0.018,
  exposure: 1.06,
  saturation: 1.14,
  contrast: 1.18,
  bloomStrength: 0.58,
  refractionIndex: 1.52,
});

export const POLARIZED_PRISM_COLOR_GRADING: OpticColorGrading = Object.freeze({
  zoneId: 'polarized_prism',
  ambientHex: '#0d0c18',
  keyLightHex: '#ff2a6d',
  rimLightHex: '#05d9e8',
  fogHex: '#090812',
  fogDensity: 0.014,
  exposure: 1.1,
  saturation: 1.24,
  contrast: 1.22,
  bloomStrength: 0.8,
  refractionIndex: 1.66,
});

export interface OpticZoneSpec {
  readonly zoneId: Sector3ZoneId;
  readonly label: string;
  readonly floors: number;
  readonly fixedZoneLevel: number;
  readonly returnHubId: 'hub_gallery';
  readonly colorGrading: OpticColorGrading;
  readonly mirrorFloor: MirrorFloorPhysicsSpec | null;
}

export const OPTIC_ZONE_SPECS: Readonly<Record<Sector3ZoneId, OpticZoneSpec>> = Object.freeze({
  bloom_gallery: Object.freeze({
    zoneId: 'bloom_gallery',
    label: SECTOR3_ZONE_CONFIGS.bloom_gallery.label,
    floors: SECTOR3_ZONE_CONFIGS.bloom_gallery.floors,
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.bloom_gallery.fixedZoneLevel,
    returnHubId: HUB_GALLERY_RETURN_ID,
    colorGrading: BLOOM_GALLERY_COLOR_GRADING,
    mirrorFloor: null,
  }),
  triptych_monolith: Object.freeze({
    zoneId: 'triptych_monolith',
    label: SECTOR3_ZONE_CONFIGS.triptych_monolith.label,
    floors: SECTOR3_ZONE_CONFIGS.triptych_monolith.floors,
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.triptych_monolith.fixedZoneLevel,
    returnHubId: HUB_GALLERY_RETURN_ID,
    colorGrading: TRIPTYCH_MONOLITH_COLOR_GRADING,
    mirrorFloor: null,
  }),
  polarized_prism: Object.freeze({
    zoneId: 'polarized_prism',
    label: SECTOR3_ZONE_CONFIGS.polarized_prism.label,
    floors: SECTOR3_ZONE_CONFIGS.polarized_prism.floors,
    fixedZoneLevel: SECTOR3_ZONE_CONFIGS.polarized_prism.fixedZoneLevel,
    returnHubId: HUB_GALLERY_RETURN_ID,
    colorGrading: POLARIZED_PRISM_COLOR_GRADING,
    mirrorFloor: MIRROR_FLOOR_PHYSICS,
  }),
});

// ============================================================================
// 1. BLOOM GALLERY — Deterministic Flora-Optic Foliage & Canopy Arches
// ============================================================================

export type FloraOpticKind = 'refractive_fern' | 'prism_orchid' | 'lumen_reed';

export const FLORA_OPTIC_KINDS: readonly FloraOpticKind[] = Object.freeze([
  'refractive_fern',
  'prism_orchid',
  'lumen_reed',
]);

const BLOOM_EMISSION_PALETTE = Object.freeze(['#cbb6f2', '#8fb4ec', '#b79be6', '#e8e4f8'] as const);

export interface FloraOpticNode {
  readonly id: string;
  readonly kind: FloraOpticKind;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly height: number;
  readonly blocksMovement: boolean;
  readonly refractionIndex: number;
  readonly emissionColor: string;
  readonly emissionIntensity: number;
  readonly phaseOffsetRad: number;
}

export interface CanopyArchNode {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly spanWidth: number;
  readonly archHeight: number;
  readonly rotationRad: number;
  readonly tintHex: string;
  readonly bioLuminescence: number;
}

export interface BloomGalleryLayoutOptions {
  readonly width?: number;
  readonly height?: number;
  readonly floraCount?: number;
  readonly archCount?: number;
  readonly spawnSafeRadius?: number;
}

export interface BloomGalleryLayout {
  readonly zoneId: 'bloom_gallery';
  readonly seed: number;
  readonly width: number;
  readonly height: number;
  readonly spawnPoint: readonly [number, number];
  readonly colorGrading: OpticColorGrading;
  readonly floraNodes: readonly FloraOpticNode[];
  readonly canopyArches: readonly CanopyArchNode[];
  readonly obstacleCount: number;
  readonly returnHubId: 'hub_gallery';
}

/**
 * Deterministically generates the `bloom_gallery` zone layout, including
 * bio-luminescent canopy arches and refractive optic flora obstacles.
 */
export function generateBloomGalleryLayout(
  seed: number,
  options: BloomGalleryLayoutOptions = {},
): BloomGalleryLayout {
  const width = Math.max(20, Math.floor(options.width ?? 44));
  const height = Math.max(20, Math.floor(options.height ?? 44));
  const targetFloraCount = Math.max(4, Math.floor(options.floraCount ?? 18));
  const targetArchCount = Math.max(2, Math.floor(options.archCount ?? 5));
  const spawnSafeRadius = Math.max(2, options.spawnSafeRadius ?? 4.5);

  const spawnX = width / 2;
  const spawnZ = height - 4;

  const floraRng = createRng(deriveSeed(seed, 'bloom_gallery:flora'));
  const archRng = createRng(deriveSeed(seed, 'bloom_gallery:canopy_arches'));

  const floraNodes: FloraOpticNode[] = [];
  const margin = 3;
  const maxAttempts = targetFloraCount * 16;

  for (let attempt = 0; attempt < maxAttempts && floraNodes.length < targetFloraCount; attempt++) {
    const x = round3(floraRng.range(margin, width - margin));
    const z = round3(floraRng.range(margin, height - margin));

    const dxSpawn = x - spawnX;
    const dzSpawn = z - spawnZ;
    if (dxSpawn * dxSpawn + dzSpawn * dzSpawn < spawnSafeRadius * spawnSafeRadius) {
      continue;
    }

    const kind = floraRng.pick(FLORA_OPTIC_KINDS);
    const radius =
      kind === 'prism_orchid'
        ? round3(floraRng.range(0.95, 1.45))
        : kind === 'refractive_fern'
          ? round3(floraRng.range(0.75, 1.2))
          : round3(floraRng.range(0.45, 0.75));

    let overlaps = false;
    for (const existing of floraNodes) {
      const dx = x - existing.x;
      const dz = z - existing.z;
      const minDist = radius + existing.radius + 1.1;
      if (dx * dx + dz * dz < minDist * minDist) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    const blocksMovement = kind !== 'lumen_reed' || floraNodes.every((n) => !n.blocksMovement);
    const refractionIndex = round3(BLOOM_GALLERY_COLOR_GRADING.refractionIndex + floraRng.range(-0.08, 0.14));
    floraNodes.push({
      id: `bloom_flora_${floraNodes.length + 1}`,
      kind,
      x,
      z,
      radius,
      height: round3(floraRng.range(1.4, 3.8)),
      blocksMovement,
      refractionIndex,
      emissionColor: floraRng.pick(BLOOM_EMISSION_PALETTE),
      emissionIntensity: round3(floraRng.range(0.65, 1.35)),
      phaseOffsetRad: round3(floraRng.range(0, Math.PI * 2)),
    });
  }

  // Guarantee at least one movement-blocking refractive flora obstacle
  if (!floraNodes.some((n) => n.blocksMovement)) {
    floraNodes.push({
      id: `bloom_flora_${floraNodes.length + 1}`,
      kind: 'prism_orchid',
      x: round3(width / 2),
      z: round3(height / 2),
      radius: 1.2,
      height: 2.8,
      blocksMovement: true,
      refractionIndex: BLOOM_GALLERY_COLOR_GRADING.refractionIndex,
      emissionColor: BLOOM_EMISSION_PALETTE[0],
      emissionIntensity: 1.1,
      phaseOffsetRad: 0,
    });
  }

  const canopyArches: CanopyArchNode[] = [];
  const laneSpacing = (height - 10) / targetArchCount;
  for (let i = 0; i < targetArchCount; i++) {
    const baseZ = 5 + laneSpacing * (i + 0.5);
    const jitterX = archRng.range(-3.5, 3.5);
    const jitterZ = archRng.range(-1.0, 1.0);
    canopyArches.push({
      id: `bloom_arch_${i + 1}`,
      x: round3(width / 2 + jitterX),
      z: round3(baseZ + jitterZ),
      spanWidth: round3(archRng.range(6.5, 10.5)),
      archHeight: round3(archRng.range(4.8, 7.2)),
      rotationRad: round3(archRng.range(-0.22, 0.22)),
      tintHex: archRng.pick(BLOOM_EMISSION_PALETTE),
      bioLuminescence: round3(archRng.range(0.75, 1.25)),
    });
  }

  const obstacleCount = floraNodes.filter((n) => n.blocksMovement).length;

  return {
    zoneId: 'bloom_gallery',
    seed: seed | 0,
    width,
    height,
    spawnPoint: Object.freeze([round3(spawnX), round3(spawnZ)] as const),
    colorGrading: BLOOM_GALLERY_COLOR_GRADING,
    floraNodes,
    canopyArches,
    obstacleCount,
    returnHubId: HUB_GALLERY_RETURN_ID,
  };
}

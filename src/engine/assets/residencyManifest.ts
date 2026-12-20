import { getInstallmentManifest } from '../sectors/manifests';
import type { InstallmentId } from '../sectors/types';
import { ANIMS, CHARACTERS, type CharacterId, SURFACES, type SurfaceId } from './manifest';
import type { AssetScope } from './memoryBudget';
import type { AssetTier, StreamProgress } from './streamQueue';

/**
 * GAME.md Quality Bar: boot and first playable view must stay under 5 MB.
 */
export const BOOT_CRITICAL_BUDGET_BYTES = 5 * 1024 * 1024;

/**
 * GAME.md Quality Bar: total per-level download must stay under 25 MB.
 */
export const LEVEL_DOWNLOAD_BUDGET_BYTES = 25 * 1024 * 1024;

export type ResidencyAssetKind = 'texture' | 'model' | 'audio' | 'story';

export interface ResidencyManifestEntry {
  readonly id: string;
  readonly path: string;
  readonly tier: AssetTier;
  readonly scope: AssetScope;
  readonly byteSize: number;
  readonly kind: ResidencyAssetKind;
}

export interface ResidencyManifestSummary {
  readonly totalBytes: number;
  readonly bytesByTier: Record<AssetTier, number>;
  readonly countByTier: Record<AssetTier, number>;
  readonly bootAndCriticalWithinBudget: boolean;
  readonly totalWithinLevelBudget: boolean;
}

interface MeasuredAssetSpec {
  readonly key: string;
  readonly path: string;
  readonly byteSize: number;
  readonly kind: ResidencyAssetKind;
}

interface InstallmentResidencyConfig {
  readonly primaryEnemy: CharacterId;
  readonly zoneEnemies: readonly CharacterId[];
  readonly primaryWeapon: MeasuredAssetSpec;
  readonly zoneProps: readonly MeasuredAssetSpec[];
  readonly bossModels: readonly MeasuredAssetSpec[];
  readonly farSurfaces: readonly SurfaceId[];
  readonly distantLandmarks: readonly MeasuredAssetSpec[];
  readonly storyChapter: MeasuredAssetSpec;
  readonly hubAudio: MeasuredAssetSpec;
  readonly zoneAudio: MeasuredAssetSpec;
  readonly bossAudio: MeasuredAssetSpec;
}

/** Conservative measured compressed byte sizes for shared core assets outside `manifest.ts`. */
const CORE_HERO_MODEL: MeasuredAssetSpec = {
  key: 'hero_k04_couture',
  path: 'assets/characters/hero_k04_couture.glb',
  byteSize: 284_664,
  kind: 'model',
};

const CORE_STORY_INK: MeasuredAssetSpec = {
  key: 'collex_story',
  path: 'story/collex.json',
  byteSize: 321_921,
  kind: 'story',
};

const CORE_BOOT_AUDIO: MeasuredAssetSpec = {
  key: 'boot_ambience',
  path: 'audio/core_rain_ambience.ogg',
  byteSize: 196_608,
  kind: 'audio',
};

const INSTALLMENT_CONFIGS: Record<InstallmentId, InstallmentResidencyConfig> = {
  1: {
    primaryEnemy: 'standin',
    zoneEnemies: ['merchant', 'gaffer', 'runner'],
    primaryWeapon: {
      key: 'arc_baton',
      path: 'assets/weapons/arc_baton.glb',
      byteSize: 95_772,
      kind: 'model',
    },
    zoneProps: [
      {
        key: 'grit_noir_callbox',
        path: 'assets/props/grit_noir_callbox.glb',
        byteSize: 49_152,
        kind: 'model',
      },
      {
        key: 'grit_noir_sump_pump',
        path: 'assets/props/grit_noir_sump_pump.glb',
        byteSize: 52_224,
        kind: 'model',
      },
      {
        key: 'grit_station_workbench',
        path: 'assets/props/grit_station_workbench.glb',
        byteSize: 187_392,
        kind: 'model',
      },
    ],
    bossModels: [
      {
        key: 'boss_01_ochre_sovereign',
        path: 'assets/bosses/boss_01_ochre_sovereign.glb',
        byteSize: 268_412,
        kind: 'model',
      },
    ],
    farSurfaces: ['concrete_floor', 'ph_b5_asphalt_02', 'ph_b6_concrete_floor_worn_02'],
    distantLandmarks: [
      {
        key: 'ph_b3_portable_generator',
        path: 'assets/props/ph_b3_portable_generator.glb',
        byteSize: 442_368,
        kind: 'model',
      },
      {
        key: 'grit_station_telemetry_rack',
        path: 'assets/props/grit_station_telemetry_rack.glb',
        byteSize: 181_248,
        kind: 'model',
      },
    ],
    storyChapter: {
      key: 'act1_chapter',
      path: 'story/act1_sector.json',
      byteSize: 81_920,
      kind: 'story',
    },
    hubAudio: {
      key: 'installment_1_hub_bed',
      path: 'audio/installment_1_hub_bed.ogg',
      byteSize: 229_376,
      kind: 'audio',
    },
    zoneAudio: {
      key: 'installment_1_zone_layers',
      path: 'audio/installment_1_zone_layers.ogg',
      byteSize: 393_216,
      kind: 'audio',
    },
    bossAudio: {
      key: 'installment_1_boss_ambience',
      path: 'audio/installment_1_boss_ambience.ogg',
      byteSize: 327_680,
      kind: 'audio',
    },
  },
  2: {
    primaryEnemy: 'enforcer',
    zoneEnemies: ['merchant', 'supervisor', 'standin'],
    primaryWeapon: {
      key: 'industrial_multitool',
      path: 'assets/weapons/industrial_multitool.glb',
      byteSize: 95_500,
      kind: 'model',
    },
    zoneProps: [
      {
        key: 'grit_b2_oil_drum_cluster',
        path: 'assets/props/grit_b2_oil_drum_cluster.glb',
        byteSize: 55_296,
        kind: 'model',
      },
      {
        key: 'grit_b2_breaker_cabinet',
        path: 'assets/props/grit_b2_breaker_cabinet.glb',
        byteSize: 55_296,
        kind: 'model',
      },
      {
        key: 'grit_station_salvage_press',
        path: 'assets/props/grit_station_salvage_press.glb',
        byteSize: 171_008,
        kind: 'model',
      },
    ],
    bossModels: [
      {
        key: 'boss_02_cobalt_leviathan',
        path: 'assets/bosses/boss_02_cobalt_leviathan.glb',
        byteSize: 247_992,
        kind: 'model',
      },
    ],
    farSurfaces: ['metal_floor', 'ph_b5_rusty_metal_05', 'acg_b3_Metal025'],
    distantLandmarks: [
      {
        key: 'ph_b3_portable_welding_cart',
        path: 'assets/props/ph_b3_portable_welding_cart.glb',
        byteSize: 263_168,
        kind: 'model',
      },
      {
        key: 'grit_b2_rebar_barricade',
        path: 'assets/props/grit_b2_rebar_barricade.glb',
        byteSize: 49_152,
        kind: 'model',
      },
    ],
    storyChapter: {
      key: 'act2_chapter',
      path: 'story/act2_sector.json',
      byteSize: 90_112,
      kind: 'story',
    },
    hubAudio: {
      key: 'installment_2_hub_bed',
      path: 'audio/installment_2_hub_bed.ogg',
      byteSize: 229_376,
      kind: 'audio',
    },
    zoneAudio: {
      key: 'installment_2_zone_layers',
      path: 'audio/installment_2_zone_layers.ogg',
      byteSize: 409_600,
      kind: 'audio',
    },
    bossAudio: {
      key: 'installment_2_boss_ambience',
      path: 'audio/installment_2_boss_ambience.ogg',
      byteSize: 344_064,
      kind: 'audio',
    },
  },
  3: {
    primaryEnemy: 'actor',
    zoneEnemies: ['merchant', 'gaffer', 'heretic'],
    primaryWeapon: {
      key: 'rail_rifle',
      path: 'assets/weapons/rail_rifle.glb',
      byteSize: 101_000,
      kind: 'model',
    },
    zoneProps: [
      {
        key: 'grit_station_supply_locker',
        path: 'assets/props/grit_station_supply_locker.glb',
        byteSize: 165_888,
        kind: 'model',
      },
      {
        key: 'ph_b3_korean_public_payphone_01',
        path: 'assets/props/ph_b3_korean_public_payphone_01.glb',
        byteSize: 223_232,
        kind: 'model',
      },
      {
        key: 'grit_noir_conduit_junction',
        path: 'assets/props/grit_noir_conduit_junction.glb',
        byteSize: 54_272,
        kind: 'model',
      },
    ],
    bossModels: [
      {
        key: 'boss_03_chrome_dreadnought',
        path: 'assets/bosses/boss_03_chrome_dreadnought.glb',
        byteSize: 233_256,
        kind: 'model',
      },
    ],
    farSurfaces: ['acg_b4_Concrete038', 'acg_b5_Tiles125', 'ph_b6_dirty_tiles'],
    distantLandmarks: [
      {
        key: 'ph_b3_industrial_storage_cart',
        path: 'assets/props/ph_b3_industrial_storage_cart.glb',
        byteSize: 250_880,
        kind: 'model',
      },
      {
        key: 'ph_b3_metal_tool_chest',
        path: 'assets/props/ph_b3_metal_tool_chest.glb',
        byteSize: 271_360,
        kind: 'model',
      },
    ],
    storyChapter: {
      key: 'act3_chapter',
      path: 'story/act3_sector.json',
      byteSize: 98_304,
      kind: 'story',
    },
    hubAudio: {
      key: 'installment_3_hub_bed',
      path: 'audio/installment_3_hub_bed.ogg',
      byteSize: 229_376,
      kind: 'audio',
    },
    zoneAudio: {
      key: 'installment_3_zone_layers',
      path: 'audio/installment_3_zone_layers.ogg',
      byteSize: 425_984,
      kind: 'audio',
    },
    bossAudio: {
      key: 'installment_3_boss_ambience',
      path: 'audio/installment_3_boss_ambience.ogg',
      byteSize: 344_064,
      kind: 'audio',
    },
  },
  4: {
    primaryEnemy: 'heretic',
    zoneEnemies: ['supervisor', 'actor', 'enforcer'],
    primaryWeapon: {
      key: 'pneumatic_shotgun',
      path: 'assets/weapons/pneumatic_shotgun.glb',
      byteSize: 94_356,
      kind: 'model',
    },
    zoneProps: [
      {
        key: 'grit_station_telemetry_rack',
        path: 'assets/props/grit_station_telemetry_rack.glb',
        byteSize: 181_248,
        kind: 'model',
      },
      {
        key: 'grit_b2_exhaust_manifold',
        path: 'assets/props/grit_b2_exhaust_manifold.glb',
        byteSize: 52_224,
        kind: 'model',
      },
      {
        key: 'ph_Barrel_02',
        path: 'assets/props/ph_Barrel_02.glb',
        byteSize: 160_768,
        kind: 'model',
      },
    ],
    bossModels: [
      {
        key: 'boss_04_ink_colossus',
        path: 'assets/bosses/boss_04_ink_colossus.glb',
        byteSize: 232_340,
        kind: 'model',
      },
    ],
    farSurfaces: ['linoleum', 'acg_b4_Plaster004', 'ph_b7_interior_tiles'],
    distantLandmarks: [
      {
        key: 'ph_b3_fire_hydrant',
        path: 'assets/props/ph_b3_fire_hydrant.glb',
        byteSize: 283_648,
        kind: 'model',
      },
      {
        key: 'ph_Barrel_01',
        path: 'assets/props/ph_Barrel_01.glb',
        byteSize: 342_016,
        kind: 'model',
      },
    ],
    storyChapter: {
      key: 'act4_chapter',
      path: 'story/act4_sector.json',
      byteSize: 106_496,
      kind: 'story',
    },
    hubAudio: {
      key: 'installment_4_hub_bed',
      path: 'audio/installment_4_hub_bed.ogg',
      byteSize: 229_376,
      kind: 'audio',
    },
    zoneAudio: {
      key: 'installment_4_zone_layers',
      path: 'audio/installment_4_zone_layers.ogg',
      byteSize: 425_984,
      kind: 'audio',
    },
    bossAudio: {
      key: 'installment_4_boss_ambience',
      path: 'audio/installment_4_boss_ambience.ogg',
      byteSize: 360_448,
      kind: 'audio',
    },
  },
  5: {
    primaryEnemy: 'runner',
    zoneEnemies: ['enforcer', 'heretic', 'standin'],
    primaryWeapon: {
      key: 'sonic_pole_cannon',
      path: 'assets/weapons/sonic_pole_cannon.glb',
      byteSize: 108_620,
      kind: 'model',
    },
    zoneProps: [
      {
        key: 'grit_noir_grate_hatch',
        path: 'assets/props/grit_noir_grate_hatch.glb',
        byteSize: 52_224,
        kind: 'model',
      },
      {
        key: 'grit_station_workbench',
        path: 'assets/props/grit_station_workbench.glb',
        byteSize: 187_392,
        kind: 'model',
      },
      {
        key: 'grit_b2_breaker_cabinet',
        path: 'assets/props/grit_b2_breaker_cabinet.glb',
        byteSize: 55_296,
        kind: 'model',
      },
    ],
    bossModels: [
      {
        key: 'boss_05_masked_wraith',
        path: 'assets/bosses/boss_05_masked_wraith.glb',
        byteSize: 216_804,
        kind: 'model',
      },
      {
        key: 'boss_06_pale_sovereign',
        path: 'assets/bosses/boss_06_pale_sovereign.glb',
        byteSize: 223_812,
        kind: 'model',
      },
    ],
    farSurfaces: ['acg_b7_CorrugatedSteel005', 'acg_b7_DiamondPlate006C', 'ph_b7_chipped_concrete'],
    distantLandmarks: [
      {
        key: 'ph_b3_hand_truck',
        path: 'assets/props/ph_b3_hand_truck.glb',
        byteSize: 515_072,
        kind: 'model',
      },
      {
        key: 'grit_station_salvage_press',
        path: 'assets/props/grit_station_salvage_press.glb',
        byteSize: 171_008,
        kind: 'model',
      },
    ],
    storyChapter: {
      key: 'act5_finale_chapter',
      path: 'story/act5_finale.json',
      byteSize: 114_688,
      kind: 'story',
    },
    hubAudio: {
      key: 'installment_5_hub_bed',
      path: 'audio/installment_5_hub_bed.ogg',
      byteSize: 229_376,
      kind: 'audio',
    },
    zoneAudio: {
      key: 'installment_5_zone_layers',
      path: 'audio/installment_5_zone_layers.ogg',
      byteSize: 458_752,
      kind: 'audio',
    },
    bossAudio: {
      key: 'installment_5_boss_ambience',
      path: 'audio/installment_5_boss_ambience.ogg',
      byteSize: 393_216,
      kind: 'audio',
    },
  },
};

function sanitizeByteSize(byteSize: number): number {
  if (!Number.isFinite(byteSize) || byteSize <= 0) return 0;
  return Math.round(byteSize);
}

function makeSurfaceEntry(surfaceId: SurfaceId, tier: AssetTier, scope: AssetScope): ResidencyManifestEntry {
  const surface = SURFACES[surfaceId];
  return {
    id: `${tier}:texture:${surfaceId}`,
    path: surface.color,
    tier,
    scope,
    byteSize: sanitizeByteSize(surface.bytes),
    kind: 'texture',
  };
}

function makeCharacterEntry(
  characterId: CharacterId,
  tier: AssetTier,
  scope: AssetScope,
): ResidencyManifestEntry {
  const character = CHARACTERS[characterId];
  return {
    id: `${tier}:model:${characterId}`,
    path: character.file,
    tier,
    scope,
    byteSize: sanitizeByteSize(character.bytes),
    kind: 'model',
  };
}

function makeSpecEntry(spec: MeasuredAssetSpec, tier: AssetTier, scope: AssetScope): ResidencyManifestEntry {
  return {
    id: `${tier}:${spec.kind}:${spec.key}`,
    path: spec.path,
    tier,
    scope,
    byteSize: sanitizeByteSize(spec.byteSize),
    kind: spec.kind,
  };
}

function resolveSurfaceIds(prefixes: readonly string[]): SurfaceId[] {
  const result: SurfaceId[] = [];
  const seen = new Set<SurfaceId>();
  const allIds = Object.keys(SURFACES) as SurfaceId[];

  for (const prefix of prefixes) {
    if (prefix in SURFACES) {
      const exact = prefix as SurfaceId;
      if (!seen.has(exact)) {
        seen.add(exact);
        result.push(exact);
      }
      continue;
    }
    for (const candidate of allIds) {
      if (candidate.startsWith(prefix) && !seen.has(candidate)) {
        seen.add(candidate);
        result.push(candidate);
      }
    }
  }

  return result;
}

/**
 * Builds a deterministic, byte-sized 4-tier (`boot`, `critical`, `near`, `far`)
 * residency manifest for the requested Installment (1..5).
 */
export function buildInstallmentResidencyManifest(
  installmentId: InstallmentId,
): readonly ResidencyManifestEntry[] {
  const installmentManifest = getInstallmentManifest(installmentId);
  const config = INSTALLMENT_CONFIGS[installmentId];
  const scope: AssetScope = `installment-${installmentId}`;

  const regionalSurfaces = resolveSurfaceIds(installmentManifest.surfacePrefixes);
  const [criticalSurface, ...nearSurfaces] = regionalSurfaces;

  const entries: ResidencyManifestEntry[] = [];

  // 1. boot — menu & core startup runtime shared across all installments
  const mediumAnim = ANIMS.medium;
  entries.push(makeCharacterEntry('auditor', 'boot', 'core'));
  if (mediumAnim) {
    entries.push({
      id: 'boot:model:anim_medium',
      path: mediumAnim.file,
      tier: 'boot',
      scope: 'core',
      byteSize: sanitizeByteSize(mediumAnim.bytes),
      kind: 'model',
    });
  }
  entries.push(
    makeSurfaceEntry('concrete_wall', 'boot', 'core'),
    makeSurfaceEntry('rust', 'boot', 'core'),
    makeSpecEntry(CORE_STORY_INK, 'boot', 'core'),
    makeSpecEntry(CORE_BOOT_AUDIO, 'boot', 'core'),
  );

  // 2. critical — first playable view (hub + immediate spawn corridor)
  entries.push(makeSpecEntry(CORE_HERO_MODEL, 'critical', 'core'));
  if (criticalSurface) {
    entries.push(makeSurfaceEntry(criticalSurface, 'critical', scope));
  }
  entries.push(
    makeCharacterEntry(config.primaryEnemy, 'critical', scope),
    makeSpecEntry(config.primaryWeapon, 'critical', scope),
    makeSpecEntry(config.hubAudio, 'critical', scope),
  );

  // 3. near — active sector zone surfaces, NPCs/enemies, props, story & foley
  for (const surfaceId of nearSurfaces) {
    entries.push(makeSurfaceEntry(surfaceId, 'near', scope));
  }
  for (const enemyId of config.zoneEnemies) {
    entries.push(makeCharacterEntry(enemyId, 'near', scope));
  }
  for (const propSpec of config.zoneProps) {
    entries.push(makeSpecEntry(propSpec, 'near', scope));
  }
  entries.push(
    makeSpecEntry(config.storyChapter, 'near', scope),
    makeSpecEntry(config.zoneAudio, 'near', scope),
  );

  // 4. far — boss arenas, distant zone textures/landmarks, and climax audio
  for (const surfaceId of config.farSurfaces) {
    entries.push(makeSurfaceEntry(surfaceId, 'far', scope));
  }
  for (const bossSpec of config.bossModels) {
    entries.push(makeSpecEntry(bossSpec, 'far', scope));
  }
  for (const landmarkSpec of config.distantLandmarks) {
    entries.push(makeSpecEntry(landmarkSpec, 'far', scope));
  }
  entries.push(makeSpecEntry(config.bossAudio, 'far', scope));

  return entries;
}

/**
 * Summarizes byte totals, counts per residency tier, and GAME.md Quality Bar
 * download budget compliance (`< 5 MB` boot+critical, `< 25 MB` per level).
 */
export function summarizeResidencyManifest(
  entries: readonly ResidencyManifestEntry[],
): ResidencyManifestSummary {
  const bytesByTier: Record<AssetTier, number> = {
    boot: 0,
    critical: 0,
    near: 0,
    far: 0,
  };
  const countByTier: Record<AssetTier, number> = {
    boot: 0,
    critical: 0,
    near: 0,
    far: 0,
  };

  let totalBytes = 0;

  for (const entry of entries) {
    const safeBytes = sanitizeByteSize(entry.byteSize);
    bytesByTier[entry.tier] += safeBytes;
    countByTier[entry.tier] += 1;
    totalBytes += safeBytes;
  }

  const bootAndCriticalBytes = bytesByTier.boot + bytesByTier.critical;

  return {
    totalBytes,
    bytesByTier,
    countByTier,
    bootAndCriticalWithinBudget: bootAndCriticalBytes <= BOOT_CRITICAL_BUDGET_BYTES,
    totalWithinLevelBudget: totalBytes <= LEVEL_DOWNLOAD_BUDGET_BYTES,
  };
}

/**
 * Computes exact byte-accurate loading progress (`loadedBytes / totalManifestBytes`)
 * from a manifest and the set of loaded entry IDs.
 */
export function computeResidencyProgress(
  entries: readonly ResidencyManifestEntry[],
  loadedIds: ReadonlySet<string> | readonly string[],
): StreamProgress {
  const loadedSet = loadedIds instanceof Set ? loadedIds : new Set(loadedIds);
  let loadedBytes = 0;
  let totalBytes = 0;

  for (const entry of entries) {
    const safeBytes = sanitizeByteSize(entry.byteSize);
    totalBytes += safeBytes;
    if (loadedSet.has(entry.id)) {
      loadedBytes += safeBytes;
    }
  }

  const ratio = totalBytes > 0 ? Math.min(1, loadedBytes / totalBytes) : 1;
  return { loadedBytes, totalBytes, ratio };
}

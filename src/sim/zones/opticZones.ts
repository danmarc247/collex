/**
 * Pure simulation Sector III Gallery & Optic combat zones:
 * - `bloom_gallery`: deterministic flora-optic refractive foliage, bio-luminescent canopy arches,
 *   and bloom optic color grading metadata.
 * - `triptych_monolith`: three massive alignment monoliths and synchronized light-wall gate
 *   open/close state machine.
 * - `polarized_prism`: mirror-floor reflective PBR physics spec (`roughness: 0.05`, `metalness: 0.95`)
 *   and optic zone color grading metadata.
 *
 * Pure TypeScript: zero Three.js, zero DOM, zero wall-clock reads, zero unseeded randomness.
 */

import { createRng, deriveSeed } from '../rng';
import { SECTOR3_ZONE_CONFIGS, type Sector3ZoneId } from '../systems/sector3Progress';

export const OPTIC_ZONES_STEP_SECONDS = 1 / 60;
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
  ambientHex: '#211038',
  keyLightHex: '#ff48c4',
  rimLightHex: '#3ef4d8',
  fogHex: '#180c2c',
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

export function getOpticZoneSpec(zoneId: Sector3ZoneId): OpticZoneSpec {
  return OPTIC_ZONE_SPECS[zoneId];
}

// ============================================================================
// 1. BLOOM GALLERY — Deterministic Flora-Optic Foliage & Canopy Arches
// ============================================================================

export type FloraOpticKind = 'refractive_fern' | 'prism_orchid' | 'lumen_reed';

export const FLORA_OPTIC_KINDS: readonly FloraOpticKind[] = Object.freeze([
  'refractive_fern',
  'prism_orchid',
  'lumen_reed',
]);

const BLOOM_EMISSION_PALETTE = Object.freeze(['#ff48c4', '#3ef4d8', '#b56bff', '#72efdd'] as const);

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

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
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

// ============================================================================
// 2. TRIPTYCH MONOLITH — Alignment Monoliths & Synchronized Light-Wall Gate
// ============================================================================

export const TRIPTYCH_MONOLITH_IDS = ['left_panel', 'center_panel', 'right_panel'] as const;
export type MonolithPanelId = (typeof TRIPTYCH_MONOLITH_IDS)[number];

export type LightWallGateStatus = 'closed' | 'synchronizing' | 'open';

export interface TriptychMonolithState {
  readonly id: MonolithPanelId;
  readonly sequenceIndex: 0 | 1 | 2;
  readonly x: number;
  readonly z: number;
  readonly interactionRadius: number;
  readonly aligned: boolean;
  readonly activatedAtTick: number | null;
  readonly pulseIntensity: number;
}

export interface LightWallGateState {
  readonly id: string;
  readonly status: LightWallGateStatus;
  readonly blocksPath: boolean;
  readonly openProgress: number;
  readonly syncTicksRemaining: number;
  readonly autoCloseTicksRemaining: number | null;
}

export type TriptychEvent =
  | {
      readonly type: 'monolithAligned';
      readonly monolithId: MonolithPanelId;
      readonly sequenceStep: number;
      readonly tick: number;
    }
  | {
      readonly type: 'monolithSequenceReset';
      readonly attemptedMonolithId: MonolithPanelId;
      readonly expectedMonolithId: MonolithPanelId;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallSyncStarted';
      readonly gateId: string;
      readonly syncTicks: number;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallOpened';
      readonly gateId: string;
      readonly tick: number;
    }
  | {
      readonly type: 'lightWallClosed';
      readonly gateId: string;
      readonly tick: number;
    };

export interface CreateTriptychOptions {
  readonly gateId?: string;
  readonly syncDurationTicks?: number;
  readonly autoCloseTicks?: number | null;
  readonly shuffleSequence?: boolean;
  /** World positions of the monoliths, replacing the zone's own arena coordinates. */
  readonly positions?: Readonly<Record<MonolithPanelId, readonly [number, number]>>;
}

export interface TriptychMonolithZoneState {
  readonly zoneId: 'triptych_monolith';
  readonly seed: number;
  readonly tick: number;
  readonly colorGrading: OpticColorGrading;
  readonly requiredSequence: readonly MonolithPanelId[];
  readonly nextSequenceIndex: number;
  readonly monoliths: readonly TriptychMonolithState[];
  readonly gate: LightWallGateState;
  readonly syncDurationTicks: number;
  readonly autoCloseTicks: number | null;
}

export interface TriptychTransitionResult {
  readonly state: TriptychMonolithZoneState;
  readonly events: readonly TriptychEvent[];
  readonly gateOpened: boolean;
}

const DEFAULT_MONOLITH_COORDS: Readonly<Record<MonolithPanelId, readonly [number, number]>> = Object.freeze({
  left_panel: Object.freeze([12, 16] as const),
  center_panel: Object.freeze([22, 12] as const),
  right_panel: Object.freeze([32, 16] as const),
});

/**
 * Initializes `triptych_monolith` alignment monoliths and closed light-wall gate state.
 */
export function createTriptychMonolithState(
  seed: number,
  options: CreateTriptychOptions = {},
): TriptychMonolithZoneState {
  const gateId = options.gateId ?? 'triptych_light_wall_gate_1';
  const syncDurationTicks = Math.max(0, Math.floor(options.syncDurationTicks ?? 0));
  const autoCloseTicks =
    options.autoCloseTicks !== undefined && options.autoCloseTicks !== null
      ? Math.max(1, Math.floor(options.autoCloseTicks))
      : null;

  const sequence: MonolithPanelId[] = [...TRIPTYCH_MONOLITH_IDS];
  if (options.shuffleSequence === true) {
    const rng = createRng(deriveSeed(seed, 'triptych_monolith:sequence'));
    rng.shuffle(sequence);
  }

  const monoliths: TriptychMonolithState[] = TRIPTYCH_MONOLITH_IDS.map((id) => {
    const coords = options.positions?.[id] ?? DEFAULT_MONOLITH_COORDS[id];
    const seqIdx = sequence.indexOf(id) as 0 | 1 | 2;
    return {
      id,
      sequenceIndex: seqIdx,
      x: coords[0],
      z: coords[1],
      interactionRadius: 3.0,
      aligned: false,
      activatedAtTick: null,
      pulseIntensity: 0.25,
    };
  });

  return {
    zoneId: 'triptych_monolith',
    seed: seed | 0,
    tick: 0,
    colorGrading: TRIPTYCH_MONOLITH_COLOR_GRADING,
    requiredSequence: sequence,
    nextSequenceIndex: 0,
    monoliths,
    gate: {
      id: gateId,
      status: 'closed',
      blocksPath: true,
      openProgress: 0,
      syncTicksRemaining: 0,
      autoCloseTicksRemaining: null,
    },
    syncDurationTicks,
    autoCloseTicks,
  };
}

/**
 * Activates one of the three alignment monoliths in `triptych_monolith`.
 * - Correct sequence order aligns the monolith and advances progress.
 * - Completing all three monoliths in sequence opens the synchronized light-wall gate
 *   (immediately if `syncDurationTicks === 0`, or after `syncDurationTicks` fixed steps)
 *   and emits a `lightWallOpened` transition success event.
 * - Out-of-order activation resets all monoliths and emits `monolithSequenceReset`.
 */
export function activateTriptychMonolith(
  state: TriptychMonolithZoneState,
  monolithId: MonolithPanelId,
): TriptychTransitionResult {
  if (state.gate.status === 'open' || state.gate.status === 'synchronizing') {
    return { state, events: [], gateOpened: false };
  }

  const expectedId = state.requiredSequence[state.nextSequenceIndex];
  if (!expectedId) {
    return { state, events: [], gateOpened: false };
  }

  if (monolithId !== expectedId) {
    const resetMonoliths = state.monoliths.map((m) => ({
      ...m,
      aligned: false,
      activatedAtTick: null,
      pulseIntensity: 0.25,
    }));
    return {
      state: {
        ...state,
        nextSequenceIndex: 0,
        monoliths: resetMonoliths,
      },
      events: [
        {
          type: 'monolithSequenceReset',
          attemptedMonolithId: monolithId,
          expectedMonolithId: expectedId,
          tick: state.tick,
        },
      ],
      gateOpened: false,
    };
  }

  const nextIndex = state.nextSequenceIndex + 1;
  const updatedMonoliths = state.monoliths.map((m) =>
    m.id === monolithId
      ? {
          ...m,
          aligned: true,
          activatedAtTick: state.tick,
          pulseIntensity: 1.0,
        }
      : m,
  );

  const events: TriptychEvent[] = [
    {
      type: 'monolithAligned',
      monolithId,
      sequenceStep: nextIndex,
      tick: state.tick,
    },
  ];

  if (nextIndex < state.requiredSequence.length) {
    return {
      state: {
        ...state,
        nextSequenceIndex: nextIndex,
        monoliths: updatedMonoliths,
      },
      events,
      gateOpened: false,
    };
  }

  // All 3 monoliths aligned in correct sequence
  if (state.syncDurationTicks === 0) {
    events.push({
      type: 'lightWallOpened',
      gateId: state.gate.id,
      tick: state.tick,
    });
    return {
      state: {
        ...state,
        nextSequenceIndex: nextIndex,
        monoliths: updatedMonoliths,
        gate: {
          ...state.gate,
          status: 'open',
          blocksPath: false,
          openProgress: 1,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: state.autoCloseTicks,
        },
      },
      events,
      gateOpened: true,
    };
  }

  events.push({
    type: 'lightWallSyncStarted',
    gateId: state.gate.id,
    syncTicks: state.syncDurationTicks,
    tick: state.tick,
  });

  return {
    state: {
      ...state,
      nextSequenceIndex: nextIndex,
      monoliths: updatedMonoliths,
      gate: {
        ...state.gate,
        status: 'synchronizing',
        blocksPath: true,
        openProgress: 0,
        syncTicksRemaining: state.syncDurationTicks,
        autoCloseTicksRemaining: null,
      },
    },
    events,
    gateOpened: false,
  };
}

/**
 * Explicitly closes the light-wall gate and resets monolith alignment.
 */
export function closeTriptychLightWall(state: TriptychMonolithZoneState): TriptychTransitionResult {
  if (state.gate.status === 'closed' && state.nextSequenceIndex === 0) {
    return { state, events: [], gateOpened: false };
  }

  const resetMonoliths = state.monoliths.map((m) => ({
    ...m,
    aligned: false,
    activatedAtTick: null,
    pulseIntensity: 0.25,
  }));

  return {
    state: {
      ...state,
      nextSequenceIndex: 0,
      monoliths: resetMonoliths,
      gate: {
        ...state.gate,
        status: 'closed',
        blocksPath: true,
        openProgress: 0,
        syncTicksRemaining: 0,
        autoCloseTicksRemaining: null,
      },
    },
    events: [
      {
        type: 'lightWallClosed',
        gateId: state.gate.id,
        tick: state.tick,
      },
    ],
    gateOpened: false,
  };
}

/**
 * Advances `triptych_monolith` light-wall synchronization and auto-close timers
 * deterministically in fixed 1/60 s steps.
 */
export function stepTriptychMonolithState(
  state: TriptychMonolithZoneState,
  steps = 1,
): TriptychTransitionResult {
  const count = Math.max(0, Math.floor(steps));
  if (count === 0) {
    return { state, events: [], gateOpened: false };
  }

  let current = state;
  const allEvents: TriptychEvent[] = [];
  let gateOpened = false;

  for (let i = 0; i < count; i++) {
    const nextTick = current.tick + 1;
    let nextGate = current.gate;
    let nextMonoliths = current.monoliths;
    let nextSeqIdx = current.nextSequenceIndex;

    if (nextGate.status === 'synchronizing') {
      const remaining = Math.max(0, nextGate.syncTicksRemaining - 1);
      if (remaining === 0) {
        nextGate = {
          ...nextGate,
          status: 'open',
          blocksPath: false,
          openProgress: 1,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: current.autoCloseTicks,
        };
        allEvents.push({
          type: 'lightWallOpened',
          gateId: nextGate.id,
          tick: nextTick,
        });
        gateOpened = true;
      } else {
        const progress =
          current.syncDurationTicks > 0 ? round3(1 - remaining / current.syncDurationTicks) : 1;
        nextGate = {
          ...nextGate,
          syncTicksRemaining: remaining,
          openProgress: progress,
        };
      }
    } else if (nextGate.status === 'open' && nextGate.autoCloseTicksRemaining !== null) {
      const remaining = Math.max(0, nextGate.autoCloseTicksRemaining - 1);
      if (remaining === 0) {
        nextGate = {
          ...nextGate,
          status: 'closed',
          blocksPath: true,
          openProgress: 0,
          syncTicksRemaining: 0,
          autoCloseTicksRemaining: null,
        };
        nextSeqIdx = 0;
        nextMonoliths = current.monoliths.map((m) => ({
          ...m,
          aligned: false,
          activatedAtTick: null,
          pulseIntensity: 0.25,
        }));
        allEvents.push({
          type: 'lightWallClosed',
          gateId: nextGate.id,
          tick: nextTick,
        });
      } else {
        nextGate = {
          ...nextGate,
          autoCloseTicksRemaining: remaining,
        };
      }
    }

    current = {
      ...current,
      tick: nextTick,
      nextSequenceIndex: nextSeqIdx,
      monoliths: nextMonoliths,
      gate: nextGate,
    };
  }

  return {
    state: current,
    events: allEvents,
    gateOpened,
  };
}

/** True while the synchronized light-wall gate blocks player passage. */
export function isTriptychPathBlocked(state: TriptychMonolithZoneState): boolean {
  return state.gate.blocksPath;
}

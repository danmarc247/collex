/**
 * Pure deterministic K-04 XP Telemetry Passive Matrix (`src/sim/systems/passiveMatrix.ts`).
 *
 * Pure headless deterministic simulation (no renderer, DOM, wall clock, or ambient RNG).
 * Provides:
 *  - 3 branching specialization trees: Ballistics/Impact, Arc/Capacitor, Optics/Mobility
 *  - Connected undirected node graph (`root`, `minor`, `notable`, `keystone`)
 *  - Graph-connectivity validation (`allocateNode`, `refundNode`, `validatePassiveMatrixConnectivity`)
 *  - Outpost Scrip respec mechanics (`computeRespecScripCost`, `respecAll`)
 *  - Deterministic stat aggregation (`aggregatePassiveMatrixStats`, `applyPassiveMatrixToStats`)
 *  - Zod persistence schema (`PassiveMatrixSchema`)
 */

import { z } from 'zod';
import { STAT_KEYS, type Stats } from '../items/types';

export const PASSIVE_MATRIX_ROOT_ID = 'core_telemetry' as const;

export const PASSIVE_MATRIX_BRANCHES = ['core', 'ballistics', 'arc', 'optics'] as const;
export type PassiveMatrixBranch = (typeof PASSIVE_MATRIX_BRANCHES)[number];

export const PASSIVE_SPECIALIZATION_BRANCHES = ['ballistics', 'arc', 'optics'] as const;
export type PassiveSpecializationBranch = (typeof PASSIVE_SPECIALIZATION_BRANCHES)[number];

export const PASSIVE_NODE_KINDS = ['root', 'minor', 'notable', 'keystone'] as const;
export type PassiveNodeKind = (typeof PASSIVE_NODE_KINDS)[number];

/** Standard Outpost-04 scrip fee for resetting an allocated passive matrix. */
export const OUTPOST_RESPEC_SCRIP_COST = 100;

/** Deterministic dodge cooldown reduction granted per allocated Optics tier (15% per tier). */
export const OPTICS_DODGE_COOLDOWN_REDUCTION_PER_TIER_PCT = 15;

export interface PassiveBranchDescriptor {
  readonly id: PassiveSpecializationBranch;
  readonly code: string;
  readonly name: string;
  readonly focus: string;
  readonly accentHex: string;
}

export const PASSIVE_BRANCH_DIRECTORY: Readonly<
  Record<PassiveSpecializationBranch, PassiveBranchDescriptor>
> = Object.freeze({
  ballistics: Object.freeze({
    id: 'ballistics',
    code: 'BAL',
    name: 'Ballistics / Impact',
    focus: 'Projectile velocity, impact stagger, and critical multiplier.',
    accentHex: '#e68a3e',
  }),
  arc: Object.freeze({
    id: 'arc',
    code: 'ARC',
    name: 'Arc / Capacitor',
    focus: 'Energy weapon efficiency, capacitor recharge rate, and arc chaining.',
    accentHex: '#3ecbe6',
  }),
  optics: Object.freeze({
    id: 'optics',
    code: 'OPT',
    name: 'Optics / Mobility',
    focus: 'Sensor range, sprint speed, and dodge cooldown recovery.',
    accentHex: '#93e65c',
  }),
});

export const PASSIVE_MODIFIER_KEYS = [
  'projectileVelocityPct',
  'projectileImpactPct',
  'staggerThresholdPct',
  'critMultiplierPct',
  'energyEfficiencyPct',
  'capacitorRechargeRatePct',
  'energyReloadSpeedPct',
  'capacitorRechargeDelayReductionPct',
  'arcChainTargets',
  'arcChainDamagePct',
  'sensorRangePct',
  'sensorRangeMeters',
  'sprintSpeedPct',
  'dodgeCooldownReductionPct',
] as const;

export type PassiveModifierKey = (typeof PASSIVE_MODIFIER_KEYS)[number];
export type PassiveMatrixModifiers = Record<PassiveModifierKey, number>;
export type PartialPassiveMatrixModifiers = Partial<PassiveMatrixModifiers>;

export const ALLOCATABLE_PASSIVE_NODE_IDS = [
  // Ballistics / Impact
  'ballistics_velocity_1',
  'ballistics_impact_2',
  'ballistics_stagger_3',
  'ballistics_crit_2b',
  'ballistics_velocity_3b',
  'ballistics_keystone',
  // Arc / Capacitor
  'arc_efficiency_1',
  'arc_recharge_2',
  'arc_conduit_3',
  'arc_overcharge_2b',
  'arc_chain_3b',
  'arc_capacitor_keystone',
  // Optics / Mobility
  'optics_reflex_1',
  'optics_stride_2',
  'optics_vector_3',
  'optics_sensor_2b',
  'optics_sprint_3b',
  'optics_phantom_keystone',
] as const;

export type AllocatablePassiveNodeId = (typeof ALLOCATABLE_PASSIVE_NODE_IDS)[number];
export type PassiveMatrixNodeId = typeof PASSIVE_MATRIX_ROOT_ID | AllocatablePassiveNodeId;

export const PASSIVE_MATRIX_NODE_IDS: readonly PassiveMatrixNodeId[] = [
  PASSIVE_MATRIX_ROOT_ID,
  ...ALLOCATABLE_PASSIVE_NODE_IDS,
] as const;

export interface PassiveMatrixNode {
  readonly id: PassiveMatrixNodeId;
  readonly branch: PassiveMatrixBranch;
  readonly kind: PassiveNodeKind;
  readonly tier: 0 | 1 | 2 | 3 | 4;
  readonly cost: 0 | 1;
  readonly title: string;
  readonly summary: string;
  readonly x: number;
  readonly y: number;
  readonly neighbors: readonly PassiveMatrixNodeId[];
  readonly stats: Readonly<Stats>;
  readonly matrixMods: Readonly<PartialPassiveMatrixModifiers>;
}

const RAW_NODES: readonly PassiveMatrixNode[] = [
  {
    id: PASSIVE_MATRIX_ROOT_ID,
    branch: 'core',
    kind: 'root',
    tier: 0,
    cost: 0,
    title: 'K-04 Telemetry Core',
    summary: 'Baseline neural telemetry uplink linking Ballistics, Arc, and Optics branches.',
    x: 0,
    y: 0,
    neighbors: ['ballistics_velocity_1', 'arc_efficiency_1', 'optics_reflex_1'],
    stats: {},
    matrixMods: {},
  },

  // -------------------------------------------------------------------------
  // Branch 1: Ballistics / Impact
  // -------------------------------------------------------------------------
  {
    id: 'ballistics_velocity_1',
    branch: 'ballistics',
    kind: 'minor',
    tier: 1,
    cost: 1,
    title: 'Rifled Bore Telemetry',
    summary: '+8% Projectile Velocity, +5% Projectile Impact Multiplier, +5% Stagger, +4% Damage.',
    x: 0,
    y: -1,
    neighbors: [PASSIVE_MATRIX_ROOT_ID, 'ballistics_impact_2', 'ballistics_crit_2b'],
    stats: { staggerPct: 5, damagePct: 4 },
    matrixMods: { projectileVelocityPct: 8, projectileImpactPct: 5 },
  },
  {
    id: 'ballistics_impact_2',
    branch: 'ballistics',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'Kinetic Mass Calibration',
    summary: '+5% Projectile Impact Multiplier, +5% Stagger Threshold, +5% Stagger.',
    x: -0.7,
    y: -2,
    neighbors: ['ballistics_velocity_1', 'ballistics_stagger_3'],
    stats: { staggerPct: 5 },
    matrixMods: { projectileImpactPct: 5, staggerThresholdPct: 5 },
  },
  {
    id: 'ballistics_stagger_3',
    branch: 'ballistics',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Concussive Payload',
    summary:
      '+5% Projectile Impact Multiplier, +5% Stagger Threshold, +10% Critical Multiplier, +8% Stagger.',
    x: -0.7,
    y: -3,
    neighbors: ['ballistics_impact_2', 'ballistics_keystone'],
    stats: { staggerPct: 8, critDamagePct: 10 },
    matrixMods: { projectileImpactPct: 5, staggerThresholdPct: 5, critMultiplierPct: 10 },
  },
  {
    id: 'ballistics_crit_2b',
    branch: 'ballistics',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'Weakpoint Bore Sight',
    summary: '+12% Critical Multiplier, +4% Crit Chance.',
    x: 0.7,
    y: -2,
    neighbors: ['ballistics_velocity_1', 'ballistics_velocity_3b'],
    stats: { critPct: 4, critDamagePct: 12 },
    matrixMods: { critMultiplierPct: 12 },
  },
  {
    id: 'ballistics_velocity_3b',
    branch: 'ballistics',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Linear Accelerator Rails',
    summary: '+12% Projectile Velocity, +8% Damage, +5% Attack Speed.',
    x: 0.7,
    y: -3,
    neighbors: ['ballistics_crit_2b', 'ballistics_keystone'],
    stats: { damagePct: 8, attackSpeedPct: 5 },
    matrixMods: { projectileVelocityPct: 12 },
  },
  {
    id: 'ballistics_keystone',
    branch: 'ballistics',
    kind: 'keystone',
    tier: 4,
    cost: 1,
    title: 'Hypervelocity Breaker',
    summary:
      '+20% Projectile Velocity, +20% Projectile Impact Multiplier, +15% Stagger Threshold, +25% Critical Multiplier.',
    x: 0,
    y: -4,
    neighbors: ['ballistics_stagger_3', 'ballistics_velocity_3b'],
    stats: { damagePct: 12, critDamagePct: 25, staggerPct: 15 },
    matrixMods: {
      projectileVelocityPct: 20,
      projectileImpactPct: 20,
      staggerThresholdPct: 15,
      critMultiplierPct: 25,
    },
  },

  // -------------------------------------------------------------------------
  // Branch 2: Arc / Capacitor
  // -------------------------------------------------------------------------
  {
    id: 'arc_efficiency_1',
    branch: 'arc',
    kind: 'minor',
    tier: 1,
    cost: 1,
    title: 'Low-Loss Busbars',
    summary: '+8% Energy Weapon Efficiency, +10 Max Energy.',
    x: 0.87,
    y: 0.5,
    neighbors: [PASSIVE_MATRIX_ROOT_ID, 'arc_recharge_2', 'arc_overcharge_2b'],
    stats: { caffeine: 10 },
    matrixMods: { energyEfficiencyPct: 8 },
  },
  {
    id: 'arc_recharge_2',
    branch: 'arc',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'Capacitor Bank Array',
    summary: '+12% Capacitor Recharge Rate, +7% Energy Weapon Efficiency, +10 Max Energy.',
    x: 1.38,
    y: 1.6,
    neighbors: ['arc_efficiency_1', 'arc_conduit_3'],
    stats: { caffeine: 10 },
    matrixMods: { capacitorRechargeRatePct: 12, energyEfficiencyPct: 7 },
  },
  {
    id: 'arc_conduit_3',
    branch: 'arc',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Arc Conduit Cascade',
    summary: '+18% Capacitor Recharge Rate, +1 Arc Chain Target, +15% Arc Chain Damage, +6% Attack Speed.',
    x: 2.25,
    y: 2.1,
    neighbors: ['arc_recharge_2', 'arc_capacitor_keystone'],
    stats: { attackSpeedPct: 6, damagePct: 6 },
    matrixMods: { capacitorRechargeRatePct: 18, arcChainTargets: 1, arcChainDamagePct: 15 },
  },
  {
    id: 'arc_overcharge_2b',
    branch: 'arc',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'High-Tension Coils',
    summary: '+10% Energy Weapon Efficiency, +15 Max Energy, +6% Damage.',
    x: 2.08,
    y: 0.4,
    neighbors: ['arc_efficiency_1', 'arc_chain_3b'],
    stats: { caffeine: 15, damagePct: 6 },
    matrixMods: { energyEfficiencyPct: 10 },
  },
  {
    id: 'arc_chain_3b',
    branch: 'arc',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Forked Discharge Matrix',
    summary: '+1 Arc Chain Target, +20% Arc Chain Damage, +5% Crit Chance, +8% Damage.',
    x: 2.95,
    y: 0.9,
    neighbors: ['arc_overcharge_2b', 'arc_capacitor_keystone'],
    stats: { critPct: 5, damagePct: 8 },
    matrixMods: { arcChainTargets: 1, arcChainDamagePct: 20 },
  },
  {
    id: 'arc_capacitor_keystone',
    branch: 'arc',
    kind: 'keystone',
    tier: 4,
    cost: 1,
    title: 'Capacitor Keystone',
    summary:
      '+25% Energy Weapon Reload Speed, -20% Capacitor Recharge Delay, +2 Arc Chain Targets, +25% Arc Chain Damage.',
    x: 3.46,
    y: 2.0,
    neighbors: ['arc_conduit_3', 'arc_chain_3b'],
    stats: { caffeine: 25, attackSpeedPct: 10 },
    matrixMods: {
      energyReloadSpeedPct: 25,
      capacitorRechargeDelayReductionPct: 20,
      arcChainTargets: 2,
      arcChainDamagePct: 25,
    },
  },

  // -------------------------------------------------------------------------
  // Branch 3: Optics / Mobility
  // -------------------------------------------------------------------------
  {
    id: 'optics_reflex_1',
    branch: 'optics',
    kind: 'minor',
    tier: 1,
    cost: 1,
    title: 'Kinetic Thruster Triggers',
    summary: '-15% Dodge Cooldown (Tier 1), +5% Sprint Speed, +10% Sensor Range (+1.5m).',
    x: -0.87,
    y: 0.5,
    neighbors: [PASSIVE_MATRIX_ROOT_ID, 'optics_stride_2', 'optics_sensor_2b'],
    stats: { moveSpeedPct: 5, detection: 1.5, cooldownPct: 15 },
    matrixMods: {
      sprintSpeedPct: 5,
      sensorRangePct: 10,
      sensorRangeMeters: 1.5,
      dodgeCooldownReductionPct: 15,
    },
  },
  {
    id: 'optics_stride_2',
    branch: 'optics',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'Servo Stride Dampers',
    summary: '-15% Dodge Cooldown (Tier 2), +8% Sprint Speed, +8% Dodge Distance.',
    x: -2.08,
    y: 0.4,
    neighbors: ['optics_reflex_1', 'optics_vector_3'],
    stats: { moveSpeedPct: 8, dodgeDistancePct: 8, cooldownPct: 15 },
    matrixMods: { sprintSpeedPct: 8, dodgeCooldownReductionPct: 15 },
  },
  {
    id: 'optics_vector_3',
    branch: 'optics',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Vector Optics Suite',
    summary: '-15% Dodge Cooldown (Tier 3), +12% Sprint Speed, +15% Sensor Range (+3m).',
    x: -2.95,
    y: 0.9,
    neighbors: ['optics_stride_2', 'optics_phantom_keystone'],
    stats: { moveSpeedPct: 10, detection: 3, cooldownPct: 15 },
    matrixMods: {
      sprintSpeedPct: 12,
      sensorRangePct: 15,
      sensorRangeMeters: 3,
      dodgeCooldownReductionPct: 15,
    },
  },
  {
    id: 'optics_sensor_2b',
    branch: 'optics',
    kind: 'minor',
    tier: 2,
    cost: 1,
    title: 'Telemetry Rangefinder',
    summary: '+15% Sensor Range (+3m), +4% Crit Chance. Contributes Tier 2 Optics Dodge Recovery.',
    x: -1.38,
    y: 1.6,
    neighbors: ['optics_reflex_1', 'optics_sprint_3b'],
    stats: { detection: 3, critPct: 4 },
    matrixMods: { sensorRangePct: 15, sensorRangeMeters: 3 },
  },
  {
    id: 'optics_sprint_3b',
    branch: 'optics',
    kind: 'notable',
    tier: 3,
    cost: 1,
    title: 'Overdrive Servo Loop',
    summary:
      '+15% Sprint Speed, +12% Move Speed, +10% Dodge Distance. Contributes Tier 3 Optics Dodge Recovery.',
    x: -2.25,
    y: 2.1,
    neighbors: ['optics_sensor_2b', 'optics_phantom_keystone'],
    stats: { moveSpeedPct: 12, dodgeDistancePct: 10 },
    matrixMods: { sprintSpeedPct: 15 },
  },
  {
    id: 'optics_phantom_keystone',
    branch: 'optics',
    kind: 'keystone',
    tier: 4,
    cost: 1,
    title: 'Phantom Telemetry Rig',
    summary: '-15% Dodge Cooldown (Tier 4), +20% Sprint Speed, +25% Sensor Range (+5m), +15% Dodge Distance.',
    x: -3.46,
    y: 2.0,
    neighbors: ['optics_vector_3', 'optics_sprint_3b'],
    stats: { moveSpeedPct: 15, dodgeDistancePct: 15, detection: 5, cooldownPct: 15 },
    matrixMods: {
      sprintSpeedPct: 20,
      sensorRangePct: 25,
      sensorRangeMeters: 5,
      dodgeCooldownReductionPct: 15,
    },
  },
];

export const PASSIVE_MATRIX_NODES: readonly PassiveMatrixNode[] = Object.freeze(
  RAW_NODES.map((node) =>
    Object.freeze({
      ...node,
      neighbors: Object.freeze([...node.neighbors]),
      stats: Object.freeze({ ...node.stats }),
      matrixMods: Object.freeze({ ...node.matrixMods }),
    }),
  ),
);

const NODE_MAP_RECORD: Record<string, PassiveMatrixNode> = {};
for (const node of PASSIVE_MATRIX_NODES) {
  NODE_MAP_RECORD[node.id] = node;
}

export const PASSIVE_MATRIX_NODE_MAP: Readonly<Record<PassiveMatrixNodeId, PassiveMatrixNode>> =
  Object.freeze(NODE_MAP_RECORD as Record<PassiveMatrixNodeId, PassiveMatrixNode>);

const edgePairs: (readonly [PassiveMatrixNodeId, PassiveMatrixNodeId])[] = [];
const seenEdges = new Set<string>();
for (const node of PASSIVE_MATRIX_NODES) {
  for (const neighbor of node.neighbors) {
    const key = node.id < neighbor ? `${node.id}::${neighbor}` : `${neighbor}::${node.id}`;
    if (!seenEdges.has(key)) {
      seenEdges.add(key);
      edgePairs.push(Object.freeze([node.id, neighbor] as const));
    }
  }
}

export const PASSIVE_MATRIX_EDGES: readonly (readonly [PassiveMatrixNodeId, PassiveMatrixNodeId])[] =
  Object.freeze(edgePairs);

// ---------------------------------------------------------------------------
// State, Creation & Persistence Schema
// ---------------------------------------------------------------------------

export interface PassiveMatrixState {
  readonly allocatedNodeIds: readonly AllocatablePassiveNodeId[];
  readonly availablePoints: number;
  readonly totalPointsEarned: number;
  readonly respecCount: number;
}

export const DEFAULT_PASSIVE_MATRIX_STATE: PassiveMatrixState = Object.freeze({
  allocatedNodeIds: Object.freeze([]),
  availablePoints: 0,
  totalPointsEarned: 0,
  respecCount: 0,
});

export function isPassiveMatrixNodeId(id: string): id is PassiveMatrixNodeId {
  return Object.hasOwn(NODE_MAP_RECORD, id);
}

export function isAllocatablePassiveNodeId(id: string): id is AllocatablePassiveNodeId {
  return id !== PASSIVE_MATRIX_ROOT_ID && isPassiveMatrixNodeId(id);
}

export function getPassiveMatrixNode(id: string): PassiveMatrixNode | undefined {
  return isPassiveMatrixNodeId(id) ? PASSIVE_MATRIX_NODE_MAP[id] : undefined;
}

export function getSpentSkillPoints(allocatedNodeIds: readonly string[]): number {
  let spent = 0;
  for (const id of allocatedNodeIds) {
    if (isAllocatablePassiveNodeId(id)) {
      spent += PASSIVE_MATRIX_NODE_MAP[id].cost;
    }
  }
  return spent;
}

export interface ConnectivityValidationResult {
  readonly valid: boolean;
  readonly reason: 'ok' | 'unknown_node' | 'root_not_allocatable' | 'duplicate_node' | 'disconnected_nodes';
  readonly invalidNodeIds: readonly string[];
}

/**
 * Validates that every node in `allocatedNodeIds` is a valid non-root node, contains no duplicates,
 * and forms a connected subgraph reachable from `PASSIVE_MATRIX_ROOT_ID`.
 */
export function validatePassiveMatrixConnectivity(
  allocatedNodeIds: readonly string[],
): ConnectivityValidationResult {
  const seen = new Set<AllocatablePassiveNodeId>();
  for (const id of allocatedNodeIds) {
    if (id === PASSIVE_MATRIX_ROOT_ID) {
      return { valid: false, reason: 'root_not_allocatable', invalidNodeIds: [id] };
    }
    if (!isAllocatablePassiveNodeId(id)) {
      return { valid: false, reason: 'unknown_node', invalidNodeIds: [id] };
    }
    if (seen.has(id)) {
      return { valid: false, reason: 'duplicate_node', invalidNodeIds: [id] };
    }
    seen.add(id);
  }

  if (seen.size === 0) {
    return { valid: true, reason: 'ok', invalidNodeIds: [] };
  }

  const visited = new Set<PassiveMatrixNodeId>([PASSIVE_MATRIX_ROOT_ID]);
  const queue: PassiveMatrixNodeId[] = [PASSIVE_MATRIX_ROOT_ID];
  let head = 0;
  while (head < queue.length) {
    const currentId = queue[head++];
    if (!currentId) continue;
    const node = PASSIVE_MATRIX_NODE_MAP[currentId];
    for (const neighbor of node.neighbors) {
      if (visited.has(neighbor)) continue;
      if (neighbor === PASSIVE_MATRIX_ROOT_ID || seen.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  const disconnected: string[] = [];
  for (const id of seen) {
    if (!visited.has(id)) {
      disconnected.push(id);
    }
  }

  if (disconnected.length > 0) {
    return { valid: false, reason: 'disconnected_nodes', invalidNodeIds: disconnected };
  }

  return { valid: true, reason: 'ok', invalidNodeIds: [] };
}

const AllocatableNodeIdSchema = z.enum(ALLOCATABLE_PASSIVE_NODE_IDS);

export const PassiveMatrixSchema: z.ZodType<PassiveMatrixState> = z
  .object({
    allocatedNodeIds: z.array(AllocatableNodeIdSchema),
    availablePoints: z.number().int().min(0),
    totalPointsEarned: z.number().int().min(0),
    respecCount: z.number().int().min(0),
  })
  .superRefine((val, ctx) => {
    const connectivity = validatePassiveMatrixConnectivity(val.allocatedNodeIds);
    if (!connectivity.valid) {
      ctx.addIssue({
        code: 'custom',
        path: ['allocatedNodeIds'],
        message: `Invalid passive matrix graph (${connectivity.reason}): ${connectivity.invalidNodeIds.join(', ')}`,
      });
    }
    const spent = getSpentSkillPoints(val.allocatedNodeIds);
    if (spent + val.availablePoints !== val.totalPointsEarned) {
      ctx.addIssue({
        code: 'custom',
        path: ['totalPointsEarned'],
        message: `Skill point conservation mismatch: spent (${spent}) + available (${val.availablePoints}) !== total (${val.totalPointsEarned})`,
      });
    }
  });

export interface CreatePassiveMatrixOptions {
  readonly allocatedNodeIds?: readonly string[];
  readonly availablePoints?: number;
  readonly totalPointsEarned?: number;
  readonly respecCount?: number;
}

/**
 * Creates a validated deterministic `PassiveMatrixState`.
 * Normalizes optional `'core_telemetry'` entries and verifies graph connectivity.
 */
export function createPassiveMatrixState(options: CreatePassiveMatrixOptions = {}): PassiveMatrixState {
  const rawAllocated = (options.allocatedNodeIds ?? []).filter((id) => id !== PASSIVE_MATRIX_ROOT_ID);
  const connectivity = validatePassiveMatrixConnectivity(rawAllocated);
  if (!connectivity.valid) {
    throw new Error(
      `Invalid initial passive matrix allocation (${connectivity.reason}): ${connectivity.invalidNodeIds.join(', ')}`,
    );
  }
  const allocatedNodeIds = [...rawAllocated] as AllocatablePassiveNodeId[];
  const spent = getSpentSkillPoints(allocatedNodeIds);
  const availablePoints = Math.max(0, Math.floor(options.availablePoints ?? 0));
  const totalPointsEarned =
    options.totalPointsEarned !== undefined
      ? Math.max(spent + availablePoints, Math.floor(options.totalPointsEarned))
      : spent + availablePoints;
  const respecCount = Math.max(0, Math.floor(options.respecCount ?? 0));

  return {
    allocatedNodeIds,
    availablePoints,
    totalPointsEarned,
    respecCount,
  };
}

export function parsePassiveMatrixState(raw: unknown): PassiveMatrixState {
  return PassiveMatrixSchema.parse(raw);
}

// ---------------------------------------------------------------------------
// Point Progression
// ---------------------------------------------------------------------------

/** Adds non-negative integer skill points to the unallocated pool. */
export function grantSkillPoints(state: PassiveMatrixState, points: number): PassiveMatrixState {
  if (!Number.isFinite(points)) return state;
  const delta = Math.floor(points);
  if (delta <= 0) return state;
  return {
    ...state,
    availablePoints: state.availablePoints + delta,
    totalPointsEarned: state.totalPointsEarned + delta,
  };
}

/**
 * Deterministically aligns total skill points earned to a character level
 * (`max(0, floor(level) - 1)` points per level-up, 1 point per level above 1).
 * Never revokes points below already-spent nodes.
 */
export function syncSkillPointsToLevel(
  state: PassiveMatrixState,
  level: number,
  pointsPerLevel = 1,
): PassiveMatrixState {
  if (!Number.isFinite(level) || !Number.isFinite(pointsPerLevel)) return state;
  const safeLevel = Math.max(1, Math.floor(level));
  const rate = Math.max(0, Math.floor(pointsPerLevel));
  const spent = getSpentSkillPoints(state.allocatedNodeIds);
  const earnedFromLevel = (safeLevel - 1) * rate;
  const nextTotal = Math.max(state.totalPointsEarned, earnedFromLevel, spent);
  const nextAvailable = Math.max(0, nextTotal - spent);
  if (nextTotal === state.totalPointsEarned && nextAvailable === state.availablePoints) {
    return state;
  }
  return {
    ...state,
    availablePoints: nextAvailable,
    totalPointsEarned: nextTotal,
  };
}

// ---------------------------------------------------------------------------
// Graph Queries, Allocation, Refund & Outpost Respec
// ---------------------------------------------------------------------------

export function isNodeAllocated(state: PassiveMatrixState, nodeId: string): boolean {
  if (nodeId === PASSIVE_MATRIX_ROOT_ID) return true;
  return isAllocatablePassiveNodeId(nodeId) && state.allocatedNodeIds.includes(nodeId);
}

export function getAllocatedCountByBranch(
  state: PassiveMatrixState,
): Record<PassiveSpecializationBranch, number> {
  const counts: Record<PassiveSpecializationBranch, number> = {
    ballistics: 0,
    arc: 0,
    optics: 0,
  };
  for (const id of state.allocatedNodeIds) {
    const node = PASSIVE_MATRIX_NODE_MAP[id];
    if (node.branch !== 'core') {
      counts[node.branch] += 1;
    }
  }
  return counts;
}

export function getAllocatedKeystones(state: PassiveMatrixState): AllocatablePassiveNodeId[] {
  const keystones: AllocatablePassiveNodeId[] = [];
  for (const id of state.allocatedNodeIds) {
    if (PASSIVE_MATRIX_NODE_MAP[id].kind === 'keystone') {
      keystones.push(id);
    }
  }
  return keystones;
}

export function getAvailableFrontierNodes(state: PassiveMatrixState): AllocatablePassiveNodeId[] {
  const active = new Set<PassiveMatrixNodeId>([PASSIVE_MATRIX_ROOT_ID, ...state.allocatedNodeIds]);
  const frontier: AllocatablePassiveNodeId[] = [];
  for (const id of ALLOCATABLE_PASSIVE_NODE_IDS) {
    if (active.has(id)) continue;
    const node = PASSIVE_MATRIX_NODE_MAP[id];
    if (node.neighbors.some((n) => active.has(n))) {
      frontier.push(id);
    }
  }
  return frontier;
}

export type AllocateRejectionReason =
  'unknown_node' | 'root_already_active' | 'already_allocated' | 'insufficient_points' | 'not_connected';

export type AllocateCheckResult =
  | { readonly ok: true; readonly node: PassiveMatrixNode }
  | { readonly ok: false; readonly reason: AllocateRejectionReason };

export function canAllocateNode(state: PassiveMatrixState, nodeId: string): AllocateCheckResult {
  if (!isPassiveMatrixNodeId(nodeId)) {
    return { ok: false, reason: 'unknown_node' };
  }
  if (nodeId === PASSIVE_MATRIX_ROOT_ID) {
    return { ok: false, reason: 'root_already_active' };
  }
  if (state.allocatedNodeIds.includes(nodeId)) {
    return { ok: false, reason: 'already_allocated' };
  }
  const node = PASSIVE_MATRIX_NODE_MAP[nodeId];
  if (state.availablePoints < node.cost) {
    return { ok: false, reason: 'insufficient_points' };
  }
  const active = new Set<PassiveMatrixNodeId>([PASSIVE_MATRIX_ROOT_ID, ...state.allocatedNodeIds]);
  const connected = node.neighbors.some((neighbor) => active.has(neighbor));
  if (!connected) {
    return { ok: false, reason: 'not_connected' };
  }
  return { ok: true, node };
}

export type AllocateNodeResult =
  | {
      readonly ok: true;
      readonly state: PassiveMatrixState;
      readonly node: PassiveMatrixNode;
      readonly pointsSpent: number;
    }
  | {
      readonly ok: false;
      readonly reason: AllocateRejectionReason;
      readonly state: PassiveMatrixState;
      readonly pointsSpent: 0;
    };

/**
 * Deterministically allocates `nodeId` if it exists, is unallocated, the player has
 * enough available points, and at least one adjacent node is already active.
 */
export function allocateNode(state: PassiveMatrixState, nodeId: string): AllocateNodeResult {
  const check = canAllocateNode(state, nodeId);
  if (!check.ok) {
    return { ok: false, reason: check.reason, state, pointsSpent: 0 };
  }
  const nextState: PassiveMatrixState = {
    ...state,
    allocatedNodeIds: [...state.allocatedNodeIds, check.node.id as AllocatablePassiveNodeId],
    availablePoints: state.availablePoints - check.node.cost,
  };
  return {
    ok: true,
    state: nextState,
    node: check.node,
    pointsSpent: check.node.cost,
  };
}

export type RefundRejectionReason =
  'unknown_node' | 'cannot_refund_root' | 'not_allocated' | 'would_disconnect_graph';

export type RefundCheckResult =
  | { readonly ok: true; readonly node: PassiveMatrixNode }
  | {
      readonly ok: false;
      readonly reason: RefundRejectionReason;
      readonly orphanedNodeIds: readonly AllocatablePassiveNodeId[];
    };

export function canRefundNode(state: PassiveMatrixState, nodeId: string): RefundCheckResult {
  if (!isPassiveMatrixNodeId(nodeId)) {
    return { ok: false, reason: 'unknown_node', orphanedNodeIds: [] };
  }
  if (nodeId === PASSIVE_MATRIX_ROOT_ID) {
    return { ok: false, reason: 'cannot_refund_root', orphanedNodeIds: [] };
  }
  if (!state.allocatedNodeIds.includes(nodeId)) {
    return { ok: false, reason: 'not_allocated', orphanedNodeIds: [] };
  }
  const remaining = state.allocatedNodeIds.filter((id) => id !== nodeId);
  const connectivity = validatePassiveMatrixConnectivity(remaining);
  if (!connectivity.valid) {
    return {
      ok: false,
      reason: 'would_disconnect_graph',
      orphanedNodeIds: connectivity.invalidNodeIds as AllocatablePassiveNodeId[],
    };
  }
  return { ok: true, node: PASSIVE_MATRIX_NODE_MAP[nodeId] };
}

export type RefundNodeResult =
  | {
      readonly ok: true;
      readonly state: PassiveMatrixState;
      readonly node: PassiveMatrixNode;
      readonly refundedPoints: number;
    }
  | {
      readonly ok: false;
      readonly reason: RefundRejectionReason;
      readonly state: PassiveMatrixState;
      readonly refundedPoints: 0;
      readonly orphanedNodeIds: readonly AllocatablePassiveNodeId[];
    };

/**
 * Refunds a single allocated node if removing it leaves every remaining allocated node
 * connected to `core_telemetry`.
 */
export function refundNode(state: PassiveMatrixState, nodeId: string): RefundNodeResult {
  const check = canRefundNode(state, nodeId);
  if (!check.ok) {
    return {
      ok: false,
      reason: check.reason,
      state,
      refundedPoints: 0,
      orphanedNodeIds: check.orphanedNodeIds,
    };
  }
  const nextState: PassiveMatrixState = {
    ...state,
    allocatedNodeIds: state.allocatedNodeIds.filter((id) => id !== check.node.id),
    availablePoints: state.availablePoints + check.node.cost,
  };
  return {
    ok: true,
    state: nextState,
    node: check.node,
    refundedPoints: check.node.cost,
  };
}

export interface RespecCostOptions {
  readonly baseCost?: number;
}

/**
 * Deterministic Outpost respec scrip cost (`0` when no points are allocated, otherwise `100` Scrip).
 */
export function computeRespecScripCost(state: PassiveMatrixState, options: RespecCostOptions = {}): number {
  const spent = getSpentSkillPoints(state.allocatedNodeIds);
  if (spent === 0) return 0;
  const base = options.baseCost ?? OUTPOST_RESPEC_SCRIP_COST;
  if (!Number.isFinite(base) || base < 0) return OUTPOST_RESPEC_SCRIP_COST;
  return Math.round(base);
}

export interface RespecAllOptions extends RespecCostOptions {
  readonly atOutpost?: boolean;
}

export type RespecRejectionReason =
  'not_at_outpost' | 'invalid_scrip' | 'nothing_to_respec' | 'insufficient_scrip';

export type RespecAllResult =
  | {
      readonly ok: true;
      readonly state: PassiveMatrixState;
      readonly scripSpent: number;
      readonly remainingScrip: number;
      readonly refundedPoints: number;
      readonly stats: PassiveMatrixStatProjection;
    }
  | {
      readonly ok: false;
      readonly reason: RespecRejectionReason;
      readonly state: PassiveMatrixState;
      readonly scripSpent: 0;
      readonly remainingScrip: number;
      readonly requiredScrip: number;
    };

/**
 * Resets all allocated nodes at an Outpost in exchange for Scrip, returning all spent skill
 * points to `availablePoints` and restoring aggregated stats to baseline.
 */
export function respecAll(
  state: PassiveMatrixState,
  currentScrip: number,
  options: RespecAllOptions = {},
): RespecAllResult {
  const safeScrip = Number.isFinite(currentScrip) ? currentScrip : 0;
  if (options.atOutpost === false) {
    return {
      ok: false,
      reason: 'not_at_outpost',
      state,
      scripSpent: 0,
      remainingScrip: safeScrip,
      requiredScrip: computeRespecScripCost(state, options),
    };
  }
  if (typeof currentScrip !== 'number' || !Number.isFinite(currentScrip) || currentScrip < 0) {
    return {
      ok: false,
      reason: 'invalid_scrip',
      state,
      scripSpent: 0,
      remainingScrip: safeScrip,
      requiredScrip: computeRespecScripCost(state, options),
    };
  }
  const spent = getSpentSkillPoints(state.allocatedNodeIds);
  if (spent === 0) {
    return {
      ok: false,
      reason: 'nothing_to_respec',
      state,
      scripSpent: 0,
      remainingScrip: currentScrip,
      requiredScrip: 0,
    };
  }
  const cost = computeRespecScripCost(state, options);
  if (currentScrip < cost) {
    return {
      ok: false,
      reason: 'insufficient_scrip',
      state,
      scripSpent: 0,
      remainingScrip: currentScrip,
      requiredScrip: cost,
    };
  }

  const nextState: PassiveMatrixState = {
    allocatedNodeIds: [],
    availablePoints: state.totalPointsEarned,
    totalPointsEarned: state.totalPointsEarned,
    respecCount: state.respecCount + 1,
  };
  return {
    ok: true,
    state: nextState,
    scripSpent: cost,
    remainingScrip: currentScrip - cost,
    refundedPoints: spent,
    stats: aggregatePassiveMatrixStats(nextState),
  };
}

// ---------------------------------------------------------------------------
// Deterministic Stat Aggregation
// ---------------------------------------------------------------------------

export interface PassiveMatrixMultipliers {
  readonly projectileVelocityMultiplier: number;
  readonly projectileImpactMultiplier: number;
  readonly staggerThresholdMultiplier: number;
  readonly critMultiplierBonus: number;
  readonly energyEfficiencyMultiplier: number;
  readonly capacitorRechargeRateMultiplier: number;
  readonly energyReloadSpeedMultiplier: number;
  readonly capacitorRechargeDelayMultiplier: number;
  readonly arcChainDamageMultiplier: number;
  readonly sensorRangeMultiplier: number;
  readonly sprintSpeedMultiplier: number;
  readonly dodgeCooldownMultiplier: number;
}

export interface PassiveMatrixStatProjection {
  readonly sheetStats: Readonly<Stats>;
  readonly modifiers: Readonly<PassiveMatrixModifiers>;
  readonly multipliers: Readonly<PassiveMatrixMultipliers>;
  readonly allocatedCount: number;
  readonly spentPoints: number;
  readonly opticsTiersAllocated: number;
  readonly branchCounts: Readonly<Record<PassiveSpecializationBranch, number>>;
  readonly unlockedKeystones: readonly AllocatablePassiveNodeId[];
}

function roundStat(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

function emptyModifiers(): PassiveMatrixModifiers {
  return {
    projectileVelocityPct: 0,
    projectileImpactPct: 0,
    staggerThresholdPct: 0,
    critMultiplierPct: 0,
    energyEfficiencyPct: 0,
    capacitorRechargeRatePct: 0,
    energyReloadSpeedPct: 0,
    capacitorRechargeDelayReductionPct: 0,
    arcChainTargets: 0,
    arcChainDamagePct: 0,
    sensorRangePct: 0,
    sensorRangeMeters: 0,
    sprintSpeedPct: 0,
    dodgeCooldownReductionPct: 0,
  };
}

/**
 * Deterministically aggregates all allocated passive matrix nodes into:
 *  - `sheetStats` compatible with `src/sim/items/types.ts` `Stats`
 *  - `modifiers` for matrix-specific telemetry stats
 *  - `multipliers` for direct combat/movement/capacitor math
 */
export function aggregatePassiveMatrixStats(state: PassiveMatrixState): PassiveMatrixStatProjection {
  const sheetStats: Stats = {};
  const modifiers = emptyModifiers();
  const opticsTiers = new Set<number>();
  const branchCounts: Record<PassiveSpecializationBranch, number> = {
    ballistics: 0,
    arc: 0,
    optics: 0,
  };
  const unlockedKeystones: AllocatablePassiveNodeId[] = [];
  let spentPoints = 0;

  for (const id of state.allocatedNodeIds) {
    if (!isAllocatablePassiveNodeId(id)) continue;
    const node = PASSIVE_MATRIX_NODE_MAP[id];
    spentPoints += node.cost;
    if (node.branch !== 'core') {
      branchCounts[node.branch] += 1;
    }
    if (node.kind === 'keystone') {
      unlockedKeystones.push(id);
    }
    if (node.branch === 'optics' && node.tier > 0) {
      opticsTiers.add(node.tier);
    }

    for (const key of STAT_KEYS) {
      if (key === 'cooldownPct') continue;
      const val = node.stats[key];
      if (val !== undefined) {
        sheetStats[key] = roundStat((sheetStats[key] ?? 0) + val);
      }
    }

    for (const key of PASSIVE_MODIFIER_KEYS) {
      if (key === 'dodgeCooldownReductionPct') continue;
      const val = node.matrixMods[key];
      if (val !== undefined) {
        modifiers[key] = roundStat(modifiers[key] + val);
      }
    }
  }

  // Optics tier mastery: deterministic 15% dodge cooldown reduction per allocated Optics node tier.
  const opticsTiersAllocated = opticsTiers.size;
  const dodgeCooldownReductionPct = Math.min(
    75,
    opticsTiersAllocated * OPTICS_DODGE_COOLDOWN_REDUCTION_PER_TIER_PCT,
  );
  modifiers.dodgeCooldownReductionPct = dodgeCooldownReductionPct;
  if (dodgeCooldownReductionPct > 0) {
    sheetStats.cooldownPct = dodgeCooldownReductionPct;
  }

  const multipliers: PassiveMatrixMultipliers = Object.freeze({
    projectileVelocityMultiplier: roundStat(1 + modifiers.projectileVelocityPct / 100),
    projectileImpactMultiplier: roundStat(1 + modifiers.projectileImpactPct / 100),
    staggerThresholdMultiplier: roundStat(1 + modifiers.staggerThresholdPct / 100),
    critMultiplierBonus: roundStat(modifiers.critMultiplierPct / 100),
    energyEfficiencyMultiplier: roundStat(1 + modifiers.energyEfficiencyPct / 100),
    capacitorRechargeRateMultiplier: roundStat(1 + modifiers.capacitorRechargeRatePct / 100),
    energyReloadSpeedMultiplier: roundStat(1 + modifiers.energyReloadSpeedPct / 100),
    capacitorRechargeDelayMultiplier: roundStat(
      Math.max(0.1, 1 - modifiers.capacitorRechargeDelayReductionPct / 100),
    ),
    arcChainDamageMultiplier: roundStat(1 + modifiers.arcChainDamagePct / 100),
    sensorRangeMultiplier: roundStat(1 + modifiers.sensorRangePct / 100),
    sprintSpeedMultiplier: roundStat(1 + modifiers.sprintSpeedPct / 100),
    dodgeCooldownMultiplier: roundStat(Math.max(0.2, 1 - dodgeCooldownReductionPct / 100)),
  });

  return {
    sheetStats: Object.freeze(sheetStats),
    modifiers: Object.freeze(modifiers),
    multipliers,
    allocatedCount: state.allocatedNodeIds.length,
    spentPoints,
    opticsTiersAllocated,
    branchCounts: Object.freeze(branchCounts),
    unlockedKeystones: Object.freeze(unlockedKeystones),
  };
}

/**
 * Adds the passive matrix's aggregated `sheetStats` onto `targetStats` and returns the applied delta.
 */
export function applyPassiveMatrixToStats(targetStats: Stats, state: PassiveMatrixState): Readonly<Stats> {
  const projection = aggregatePassiveMatrixStats(state);
  for (const key of STAT_KEYS) {
    const val = projection.sheetStats[key];
    if (val !== undefined) {
      targetStats[key] = roundStat((targetStats[key] ?? 0) + val);
    }
  }
  return projection.sheetStats;
}

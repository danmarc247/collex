import { describe, expect, it } from 'vitest';
import type { Stats } from '../../../src/sim/items/types';
import {
  ALLOCATABLE_PASSIVE_NODE_IDS,
  aggregatePassiveMatrixStats,
  allocateNode,
  applyPassiveMatrixToStats,
  canAllocateNode,
  canRefundNode,
  computeRespecScripCost,
  createPassiveMatrixState,
  DEFAULT_PASSIVE_MATRIX_STATE,
  getAllocatedCountByBranch,
  getAllocatedKeystones,
  getAvailableFrontierNodes,
  getPassiveMatrixNode,
  getSpentSkillPoints,
  grantSkillPoints,
  isNodeAllocated,
  OUTPOST_RESPEC_SCRIP_COST,
  PASSIVE_BRANCH_DIRECTORY,
  PASSIVE_MATRIX_EDGES,
  PASSIVE_MATRIX_NODE_MAP,
  PASSIVE_MATRIX_NODES,
  PASSIVE_MATRIX_ROOT_ID,
  PASSIVE_SPECIALIZATION_BRANCHES,
  PassiveMatrixSchema,
  parsePassiveMatrixState,
  refundNode,
  respecAll,
  syncSkillPointsToLevel,
  validatePassiveMatrixConnectivity,
} from '../../../src/sim/systems/passiveMatrix';

describe('passiveMatrix', () => {
  it('defines a symmetric, fully connected 3-branch passive graph rooted at core_telemetry', () => {
    expect(PASSIVE_SPECIALIZATION_BRANCHES).toEqual(['ballistics', 'arc', 'optics']);
    expect(PASSIVE_MATRIX_NODES.length).toBe(1 + ALLOCATABLE_PASSIVE_NODE_IDS.length);
    expect(PASSIVE_MATRIX_NODE_MAP[PASSIVE_MATRIX_ROOT_ID].kind).toBe('root');
    expect(PASSIVE_MATRIX_NODE_MAP[PASSIVE_MATRIX_ROOT_ID].cost).toBe(0);

    for (const branch of PASSIVE_SPECIALIZATION_BRANCHES) {
      expect(PASSIVE_BRANCH_DIRECTORY[branch].id).toBe(branch);
      const branchNodes = PASSIVE_MATRIX_NODES.filter((n) => n.branch === branch);
      expect(branchNodes.some((n) => n.kind === 'minor')).toBe(true);
      expect(branchNodes.some((n) => n.kind === 'notable')).toBe(true);
      expect(branchNodes.some((n) => n.kind === 'keystone')).toBe(true);
    }

    // Symmetry, no self-loops, no duplicate neighbors
    for (const node of PASSIVE_MATRIX_NODES) {
      const seen = new Set<string>();
      for (const neighborId of node.neighbors) {
        expect(neighborId).not.toBe(node.id);
        expect(seen.has(neighborId)).toBe(false);
        seen.add(neighborId);
        const neighbor = getPassiveMatrixNode(neighborId);
        expect(neighbor).toBeDefined();
        expect(neighbor?.neighbors).toContain(node.id);
      }
    }

    expect(PASSIVE_MATRIX_EDGES.length).toBeGreaterThan(0);

    // Every allocatable node is reachable from root when the full graph is allocated
    const fullCheck = validatePassiveMatrixConnectivity(ALLOCATABLE_PASSIVE_NODE_IDS);
    expect(fullCheck).toEqual({ valid: true, reason: 'ok', invalidNodeIds: [] });
  });

  it('matches Ballistics specialization spec: 3 allocated points grant +15% projectile impact and +10% stagger threshold', () => {
    let state = createPassiveMatrixState({ availablePoints: 3 });

    const r1 = allocateNode(state, 'ballistics_velocity_1');
    expect(r1.ok).toBe(true);
    state = r1.state;

    const r2 = allocateNode(state, 'ballistics_impact_2');
    expect(r2.ok).toBe(true);
    state = r2.state;

    const r3 = allocateNode(state, 'ballistics_stagger_3');
    expect(r3.ok).toBe(true);
    state = r3.state;

    expect(state.availablePoints).toBe(0);
    expect(getSpentSkillPoints(state.allocatedNodeIds)).toBe(3);

    const stats = aggregatePassiveMatrixStats(state);
    expect(stats.modifiers.projectileImpactPct).toBe(15);
    expect(stats.multipliers.projectileImpactMultiplier).toBe(1.15);
    expect(stats.modifiers.staggerThresholdPct).toBe(10);
    expect(stats.multipliers.staggerThresholdMultiplier).toBe(1.1);
    expect(stats.modifiers.projectileVelocityPct).toBe(8);
    expect(stats.modifiers.critMultiplierPct).toBe(10);
    expect(stats.branchCounts.ballistics).toBe(3);
  });

  it('matches Arc specialization spec: unlocking Capacitor Keystone grants +25% reload speed and -20% recharge delay', () => {
    let state = createPassiveMatrixState({ availablePoints: 4 });

    for (const id of ['arc_efficiency_1', 'arc_recharge_2', 'arc_conduit_3', 'arc_capacitor_keystone']) {
      const res = allocateNode(state, id);
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.availablePoints).toBe(0);
    expect(getAllocatedKeystones(state)).toEqual(['arc_capacitor_keystone']);

    const stats = aggregatePassiveMatrixStats(state);
    expect(stats.modifiers.energyReloadSpeedPct).toBe(25);
    expect(stats.multipliers.energyReloadSpeedMultiplier).toBe(1.25);
    expect(stats.modifiers.capacitorRechargeDelayReductionPct).toBe(20);
    expect(stats.multipliers.capacitorRechargeDelayMultiplier).toBe(0.8);
    expect(stats.modifiers.energyEfficiencyPct).toBe(15);
    expect(stats.modifiers.capacitorRechargeRatePct).toBe(30);
    expect(stats.modifiers.arcChainTargets).toBe(3);
    expect(stats.modifiers.arcChainDamagePct).toBe(40);
  });

  it('matches Optics specialization spec: dodge cooldown decreases deterministically by 15% per allocated node tier', () => {
    let state = createPassiveMatrixState({ availablePoints: 6 });

    // Tier 1 -> 15% reduction (0.85x)
    state = allocateNode(state, 'optics_reflex_1').state;
    let stats = aggregatePassiveMatrixStats(state);
    expect(stats.opticsTiersAllocated).toBe(1);
    expect(stats.modifiers.dodgeCooldownReductionPct).toBe(15);
    expect(stats.multipliers.dodgeCooldownMultiplier).toBe(0.85);
    expect(stats.sheetStats.cooldownPct).toBe(15);

    // Tier 2 -> 30% reduction (0.70x)
    state = allocateNode(state, 'optics_stride_2').state;
    stats = aggregatePassiveMatrixStats(state);
    expect(stats.opticsTiersAllocated).toBe(2);
    expect(stats.modifiers.dodgeCooldownReductionPct).toBe(30);
    expect(stats.multipliers.dodgeCooldownMultiplier).toBe(0.7);
    expect(stats.sheetStats.cooldownPct).toBe(30);

    // Allocating the second Tier 2 side node still counts Tier 2 once (30%), while adding sensor range & crit
    state = allocateNode(state, 'optics_sensor_2b').state;
    stats = aggregatePassiveMatrixStats(state);
    expect(stats.opticsTiersAllocated).toBe(2);
    expect(stats.modifiers.dodgeCooldownReductionPct).toBe(30);
    expect(stats.modifiers.sensorRangeMeters).toBe(4.5);
    expect(stats.sheetStats.detection).toBe(4.5);
    expect(stats.sheetStats.critPct).toBe(4);

    // Tier 3 -> 45% reduction (0.55x)
    state = allocateNode(state, 'optics_vector_3').state;
    stats = aggregatePassiveMatrixStats(state);
    expect(stats.opticsTiersAllocated).toBe(3);
    expect(stats.modifiers.dodgeCooldownReductionPct).toBe(45);
    expect(stats.multipliers.dodgeCooldownMultiplier).toBe(0.55);

    // Tier 4 Keystone -> 60% reduction (0.40x)
    state = allocateNode(state, 'optics_phantom_keystone').state;
    stats = aggregatePassiveMatrixStats(state);
    expect(stats.opticsTiersAllocated).toBe(4);
    expect(stats.modifiers.dodgeCooldownReductionPct).toBe(60);
    expect(stats.multipliers.dodgeCooldownMultiplier).toBe(0.4);
  });

  it('validates graph connectivity on allocateNode and refundNode including diamond cycles', () => {
    let state = createPassiveMatrixState({ availablePoints: 6 });

    // Frontier at baseline contains only tier-1 nodes adjacent to core_telemetry
    expect(getAvailableFrontierNodes(state)).toEqual([
      'ballistics_velocity_1',
      'arc_efficiency_1',
      'optics_reflex_1',
    ]);
    expect(isNodeAllocated(state, PASSIVE_MATRIX_ROOT_ID)).toBe(true);

    // Disconnected node rejected
    const disconnected = allocateNode(state, 'ballistics_impact_2');
    expect(disconnected.ok).toBe(false);
    if (!disconnected.ok) {
      expect(disconnected.reason).toBe('not_connected');
    }

    // Root and unknown rejected
    expect(canAllocateNode(state, PASSIVE_MATRIX_ROOT_ID)).toEqual({
      ok: false,
      reason: 'root_already_active',
    });
    expect(canAllocateNode(state, 'non_existent_node')).toEqual({
      ok: false,
      reason: 'unknown_node',
    });

    // Allocate a full diamond in Ballistics leading to keystone:
    // velocity_1 -> impact_2 -> stagger_3 -> keystone <- velocity_3b <- crit_2b <- velocity_1
    for (const id of [
      'ballistics_velocity_1',
      'ballistics_impact_2',
      'ballistics_stagger_3',
      'ballistics_crit_2b',
      'ballistics_velocity_3b',
      'ballistics_keystone',
    ]) {
      const res = allocateNode(state, id);
      expect(res.ok).toBe(true);
      state = res.state;
    }

    // Duplicate allocation rejected
    expect(canAllocateNode(state, 'ballistics_velocity_1')).toEqual({
      ok: false,
      reason: 'already_allocated',
    });

    // Insufficient points rejected for Arc tier 1
    expect(canAllocateNode(state, 'arc_efficiency_1')).toEqual({
      ok: false,
      reason: 'insufficient_points',
    });

    // Cannot refund root or unallocated node
    expect(canRefundNode(state, PASSIVE_MATRIX_ROOT_ID).ok).toBe(false);
    expect(canRefundNode(state, 'arc_efficiency_1').ok).toBe(false);

    // Cannot refund ballistics_velocity_1 because the whole branch depends on it
    const bridgeRefund = refundNode(state, 'ballistics_velocity_1');
    expect(bridgeRefund.ok).toBe(false);
    if (!bridgeRefund.ok) {
      expect(bridgeRefund.reason).toBe('would_disconnect_graph');
      expect(bridgeRefund.orphanedNodeIds).toContain('ballistics_keystone');
    }

    // Can refund ONE side of the diamond (ballistics_stagger_3) because keystone stays connected via velocity_3b
    const sideRefund = refundNode(state, 'ballistics_stagger_3');
    expect(sideRefund.ok).toBe(true);
    state = sideRefund.state;
    expect(state.availablePoints).toBe(1);

    // Now refunding the remaining path (ballistics_velocity_3b) would orphan ballistics_keystone
    const secondBridgeRefund = refundNode(state, 'ballistics_velocity_3b');
    expect(secondBridgeRefund.ok).toBe(false);
    if (!secondBridgeRefund.ok) {
      expect(secondBridgeRefund.reason).toBe('would_disconnect_graph');
      expect(secondBridgeRefund.orphanedNodeIds).toEqual(['ballistics_keystone']);
    }

    // Refunding the keystone leaf first frees velocity_3b
    const keystoneRefund = refundNode(state, 'ballistics_keystone');
    expect(keystoneRefund.ok).toBe(true);
    state = keystoneRefund.state;
    expect(refundNode(state, 'ballistics_velocity_3b').ok).toBe(true);
  });

  it('matches Outpost respec spec: 12 allocated points and 500 Scrip resets for 100 Scrip leaving 400 Scrip and baseline stats', () => {
    let state = createPassiveMatrixState({ availablePoints: 12 });
    const twelveNodes = [
      'ballistics_velocity_1',
      'ballistics_impact_2',
      'ballistics_stagger_3',
      'ballistics_keystone',
      'arc_efficiency_1',
      'arc_recharge_2',
      'arc_conduit_3',
      'arc_capacitor_keystone',
      'optics_reflex_1',
      'optics_stride_2',
      'optics_vector_3',
      'optics_phantom_keystone',
    ] as const;

    for (const id of twelveNodes) {
      const res = allocateNode(state, id);
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.availablePoints).toBe(0);
    expect(state.totalPointsEarned).toBe(12);
    expect(getAllocatedCountByBranch(state)).toEqual({ ballistics: 4, arc: 4, optics: 4 });
    expect(computeRespecScripCost(state)).toBe(OUTPOST_RESPEC_SCRIP_COST);
    expect(OUTPOST_RESPEC_SCRIP_COST).toBe(100);

    // Reject if insufficient scrip, not at outpost, or invalid scrip
    const poorRespec = respecAll(state, 99);
    expect(poorRespec.ok).toBe(false);
    if (!poorRespec.ok) {
      expect(poorRespec.reason).toBe('insufficient_scrip');
      expect(poorRespec.remainingScrip).toBe(99);
      expect(poorRespec.requiredScrip).toBe(100);
    }

    const fieldRespec = respecAll(state, 500, { atOutpost: false });
    expect(fieldRespec.ok).toBe(false);
    if (!fieldRespec.ok) {
      expect(fieldRespec.reason).toBe('not_at_outpost');
    }

    const badScripRespec = respecAll(state, -10);
    expect(badScripRespec.ok).toBe(false);
    if (!badScripRespec.ok) {
      expect(badScripRespec.reason).toBe('invalid_scrip');
    }

    // Valid Outpost respec with 500 Scrip
    const res = respecAll(state, 500);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.scripSpent).toBe(100);
      expect(res.remainingScrip).toBe(400);
      expect(res.refundedPoints).toBe(12);
      expect(res.state.allocatedNodeIds).toEqual([]);
      expect(res.state.availablePoints).toBe(12);
      expect(res.state.totalPointsEarned).toBe(12);
      expect(res.state.respecCount).toBe(1);
      expect(res.stats).toEqual(aggregatePassiveMatrixStats(DEFAULT_PASSIVE_MATRIX_STATE));
      expect(res.stats.sheetStats).toEqual({});
      expect(res.stats.multipliers.projectileImpactMultiplier).toBe(1);
      expect(res.stats.multipliers.dodgeCooldownMultiplier).toBe(1);
      expect(res.stats.multipliers.energyReloadSpeedMultiplier).toBe(1);
    }

    // Respecing an already-empty matrix rejects cleanly without charging scrip
    if (res.ok) {
      expect(computeRespecScripCost(res.state)).toBe(0);
      const emptyRespec = respecAll(res.state, 400);
      expect(emptyRespec.ok).toBe(false);
      if (!emptyRespec.ok) {
        expect(emptyRespec.reason).toBe('nothing_to_respec');
        expect(emptyRespec.remainingScrip).toBe(400);
      }
    }
  });

  it('supports deterministic level point syncing and sheet stat merging', () => {
    let state = createPassiveMatrixState();
    state = syncSkillPointsToLevel(state, 4);
    expect(state.totalPointsEarned).toBe(3);
    expect(state.availablePoints).toBe(3);

    state = allocateNode(state, 'ballistics_velocity_1').state;
    state = grantSkillPoints(state, 2);
    expect(state.totalPointsEarned).toBe(5);
    expect(state.availablePoints).toBe(4);

    // Syncing to a lower level never revokes already-earned points
    const syncedLower = syncSkillPointsToLevel(state, 2);
    expect(syncedLower).toEqual(state);

    const sheet: Stats = { damagePct: 10, staggerPct: 5 };
    const delta = applyPassiveMatrixToStats(sheet, state);
    expect(delta).toEqual({ damagePct: 4, staggerPct: 5 });
    expect(sheet).toEqual({ damagePct: 14, staggerPct: 10 });
  });

  it('validates persistence with PassiveMatrixSchema', () => {
    let state = createPassiveMatrixState({ availablePoints: 5 });
    state = allocateNode(state, 'arc_efficiency_1').state;
    state = allocateNode(state, 'arc_recharge_2').state;

    const roundTrip = parsePassiveMatrixState(JSON.parse(JSON.stringify(state)));
    expect(roundTrip).toEqual(state);

    // Rejects unknown node IDs
    expect(
      PassiveMatrixSchema.safeParse({
        allocatedNodeIds: ['not_a_real_node'],
        availablePoints: 0,
        totalPointsEarned: 1,
        respecCount: 0,
      }).success,
    ).toBe(false);

    // Rejects duplicate node IDs
    expect(
      PassiveMatrixSchema.safeParse({
        allocatedNodeIds: ['arc_efficiency_1', 'arc_efficiency_1'],
        availablePoints: 0,
        totalPointsEarned: 2,
        respecCount: 0,
      }).success,
    ).toBe(false);

    // Rejects disconnected graph in persistence payload
    expect(
      PassiveMatrixSchema.safeParse({
        allocatedNodeIds: ['arc_capacitor_keystone'],
        availablePoints: 0,
        totalPointsEarned: 1,
        respecCount: 0,
      }).success,
    ).toBe(false);

    // Rejects point conservation mismatch
    expect(
      PassiveMatrixSchema.safeParse({
        allocatedNodeIds: ['arc_efficiency_1'],
        availablePoints: 4,
        totalPointsEarned: 10,
        respecCount: 0,
      }).success,
    ).toBe(false);
  });
});

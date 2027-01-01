import { createSutra } from '@yantra-core/sutra';
import * as YUKA from 'yuka';
import { createRng, deriveSeed, markUsed } from '../core';
import type { Sense } from '../world/perception';
import {
  CALLSIGN_CODES,
  CALLSIGN_PREFIX,
  generateHubNpcBark,
  HUB_NPC_CONSTANTS,
  HUB_NPC_ROLES,
  type HubNpcAnchor,
  type HubNpcAnchorsInput,
  type HubNpcRole,
  type HubNpcSimSnapshot,
  type HubNpcState,
} from './hubBarks';
import { isNpcPurelyFunctional, type PostFinaleNpcContext } from './hubInteractionRouter';
import { STATION_OF_ROLE } from './postStoryCast';

export {
  generateHubNpcBark,
  HUB_NPC_CONSTANTS,
  HUB_NPC_ROLES,
  type HubNpcAnchor,
  type HubNpcAnchorsInput,
  type HubNpcRole,
  type HubNpcSimSnapshot,
  type HubNpcSnapshot,
  type HubNpcState,
} from './hubBarks';

interface HubNpcOperator {
  route?: import('./routines').Routine;
  sense?: Sense;
  readonly id: HubNpcRole;
  readonly callsign: string;
  x: number;
  z: number;
  readonly consoleYaw: number;
  readonly turnSide: 1 | -1;
  readonly ambientIntervalS: number;
  readonly vehicle: YUKA.Vehicle;
  readonly seekBehavior: YUKA.SeekBehavior;
  facingYaw: number;
  distanceToPlayer: number;
  state: HubNpcState;
  utilityScore: number;
  ambientCharge: number;
  barkCooldown: number;
  barkTimer: number;
  barkCount: number;
  lastBark: string;
  lastBarkTick: number;
  purelyFunctional: boolean;
}

export interface HubNpcSim {
  readonly seed: number;
  tick: number;
  readonly entityManager: YUKA.EntityManager;
  readonly operators: readonly HubNpcOperator[];
}

interface SutraEvalResult {
  nextState: HubNpcState;
  triggerNewBark: boolean;
}

function buildHubNpcSutraTree() {
  const rules = createSutra();

  rules.addCondition('isActiveBark', (d) => (d.barkTimer as number) > 0);
  rules.addCondition(
    'shouldTriggerBark',
    (d) =>
      (d.barkTimer as number) <= 0 &&
      (d.barkCooldown as number) <= 0 &&
      (d.utilityScore as number) >= HUB_NPC_CONSTANTS.barkUtilityThreshold,
  );
  rules.addCondition('inGreetRange', (d) => (d.dist as number) <= HUB_NPC_CONSTANTS.greetRadius);
  rules.addCondition('inNoticeRange', (d) => (d.dist as number) <= HUB_NPC_CONSTANTS.noticeRadius);

  rules.on('barking_hold', (_d, _n, gs) => {
    const out = gs as SutraEvalResult;
    out.nextState = 'barking';
    out.triggerNewBark = false;
  });
  rules.on('barking_start', (_d, _n, gs) => {
    const out = gs as SutraEvalResult;
    if (out.nextState === 'idle_console') {
      out.nextState = 'barking';
      out.triggerNewBark = true;
    }
  });
  rules.on('greet_ready', (_d, _n, gs) => {
    const out = gs as SutraEvalResult;
    if (out.nextState === 'idle_console') {
      out.nextState = 'greet_ready';
    }
  });
  rules.on('notice_player', (_d, _n, gs) => {
    const out = gs as SutraEvalResult;
    if (out.nextState === 'idle_console') {
      out.nextState = 'notice_player';
    }
  });

  const order: readonly [condition: string, action: string][] = [
    ['isActiveBark', 'barking_hold'],
    ['shouldTriggerBark', 'barking_start'],
    ['inGreetRange', 'greet_ready'],
    ['inNoticeRange', 'notice_player'],
  ];
  for (const [condition, action] of order) {
    // biome-ignore lint/suspicious/noThenProperty: "then" is the key Sutra's rule schema requires; the object is never awaited
    rules.addAction({ if: condition, then: [{ action }] });
  }

  return rules;
}

const hubNpcSutraTree = buildHubNpcSutraTree();

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function createOperator(
  seed: number,
  role: HubNpcRole,
  index: number,
  anchorInput: HubNpcAnchor | undefined,
  entityManager: YUKA.EntityManager,
): HubNpcOperator {
  const def = HUB_NPC_CONSTANTS.defaultAnchors[role];
  const x = anchorInput?.x ?? def.x;
  const z = anchorInput?.z ?? def.z;
  const consoleYaw = normalizeYaw(anchorInput?.consoleYaw ?? def.consoleYaw);

  const opRng = createRng(deriveSeed(seed, `hub-op-${role}`));
  const code = opRng.pick(CALLSIGN_CODES);
  const callsign = `${CALLSIGN_PREFIX[role]}-${code}`;
  const ambientIntervalS = opRng.range(4.2, 5.8);

  const vehicle = new YUKA.Vehicle();
  vehicle.position.set(x, 0, z);
  vehicle.velocity.set(Math.sin(consoleYaw), 0, Math.cos(consoleYaw));
  vehicle.maxSpeed = 1;
  vehicle.maxForce = HUB_NPC_CONSTANTS.maxTurnForce;

  const seekBehavior = new YUKA.SeekBehavior(
    new YUKA.Vector3(x + Math.sin(consoleYaw) * 2, 0, z + Math.cos(consoleYaw) * 2),
  );
  seekBehavior.weight = HUB_NPC_CONSTANTS.seekWeight;
  vehicle.steering.add(seekBehavior);
  entityManager.add(vehicle);

  return {
    id: role,
    callsign,
    x,
    z,
    consoleYaw,
    turnSide: index % 2 === 0 ? 1 : -1,
    ambientIntervalS,
    vehicle,
    seekBehavior,
    facingYaw: consoleYaw,
    distanceToPlayer: Number.POSITIVE_INFINITY,
    state: 'idle_console',
    utilityScore: 0,
    ambientCharge: 0,
    barkCooldown: 0,
    barkTimer: 0,
    barkCount: 0,
    lastBark: '',
    lastBarkTick: -1,
    purelyFunctional: false,
  };
}

/**
 * Creates the deterministic Hub I (`Outpost-04`) NPC simulation for the 3 operators.
 */
export function createHubNpcSim(seed: number, anchors?: HubNpcAnchorsInput): HubNpcSim {
  const normalizedSeed = seed | 0;
  const entityManager = new YUKA.EntityManager();
  const operators = HUB_NPC_ROLES.map((role, index) =>
    createOperator(normalizedSeed, role, index, anchors?.[role], entityManager),
  );
  return {
    seed: normalizedSeed,
    tick: 0,
    entityManager,
    operators,
  };
}

/**
 * Sets whether a hub operator is in post-finale purely functional (zero-lore) mode,
 * suppressing ambient radio/console barks while keeping console orientation active.
 */
export function setHubNpcPurelyFunctional(sim: HubNpcSim, role: HubNpcRole, purelyFunctional: boolean): void {
  const op = sim.operators.find((entry) => entry.id === role);
  if (!op) return;
  op.purelyFunctional = purelyFunctional;
  if (purelyFunctional) {
    op.barkTimer = 0;
    op.ambientCharge = 0;
    if (op.state === 'barking') {
      op.state = 'idle_console';
    }
  }
}

/** Synchronizes every hub operator's purely functional (zero-lore) flag from post-finale progress. */
export function syncHubNpcPostFinaleMode(sim: HubNpcSim, ctx: PostFinaleNpcContext): void {
  for (const op of sim.operators) {
    setHubNpcPurelyFunctional(sim, op.id, isNpcPurelyFunctional(STATION_OF_ROLE[op.id], ctx));
  }
}

function updateOperatorSeekTarget(op: HubNpcOperator, playerX: number, playerZ: number): void {
  const dx = playerX - op.x;
  const dz = playerZ - op.z;
  const dist = Math.hypot(dx, dz);
  op.distanceToPlayer = dist;

  op.vehicle.position.set(op.x, 0, op.z);

  const yaw = op.sense
    ? op.sense.startle || op.sense.band !== 'unaware'
      ? op.sense.targetYaw
      : op.consoleYaw
    : dist > HUB_NPC_CONSTANTS.noticeRadius
      ? op.consoleYaw
      : dist > 1e-4
        ? Math.atan2(dx, dz)
        : op.facingYaw;
  let dirX = Math.sin(yaw);
  let dirZ = Math.cos(yaw);

  // Prevent collinear 180-degree steering collapse by adding a deterministic lateral arc bias.
  const vx = op.vehicle.velocity.x;
  const vz = op.vehicle.velocity.z;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 1e-5) {
    const dot = (vx / vLen) * dirX + (vz / vLen) * dirZ;
    if (dot < -0.96) {
      const perpX = -dirZ * op.turnSide * 0.35;
      const perpZ = dirX * op.turnSide * 0.35;
      const nudgedLen = Math.hypot(dirX + perpX, dirZ + perpZ) || 1;
      dirX = (dirX + perpX) / nudgedLen;
      dirZ = (dirZ + perpZ) / nudgedLen;
    }
  }

  op.seekBehavior.target.set(op.x + dirX * 2, 0, op.z + dirZ * 2);
}

function computeAttentionUtility(
  op: HubNpcOperator,
  playerX: number,
  playerZ: number,
  isNearNotice: boolean,
): number {
  const dist = Math.hypot(playerX - op.x, playerZ - op.z);
  const clampedNorm = Math.min(1, Math.max(0, dist / HUB_NPC_CONSTANTS.noticeRadius));
  const proximityUtility = isNearNotice ? 1 - clampedNorm : 0;

  let facingAlignment = 0;
  if (isNearNotice) {
    const dx = playerX - op.x;
    const dz = playerZ - op.z;
    const desiredYaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : op.facingYaw;
    const yawError = Math.abs(normalizeYaw(desiredYaw - op.facingYaw));
    facingAlignment = (1 + Math.cos(yawError)) * 0.5;
  }

  const cooldownReady = op.barkCooldown <= 0 ? 1 : 0;
  const attention = 0.7 * proximityUtility + 0.3 * facingAlignment;
  const combined = 0.42 * attention + 0.65 * op.ambientCharge;
  return Math.min(1, Math.max(0, cooldownReady * combined));
}

function stepSingleTick(sim: HubNpcSim, playerX: number, playerZ: number): void {
  const dt = HUB_NPC_CONSTANTS.fixedStepS;
  sim.tick += 1;

  for (const op of sim.operators) {
    if (op.route?.away) continue;
    updateOperatorSeekTarget(op, playerX, playerZ);
  }

  markUsed('yuka');
  sim.entityManager.update(dt);

  const sutraResult: SutraEvalResult = { nextState: 'idle_console', triggerNewBark: false };

  for (const op of sim.operators) {
    if (op.route?.away) {
      op.barkTimer = 0;
      op.state = 'idle_console';
      op.vehicle.velocity.set(Math.sin(op.facingYaw), 0, Math.cos(op.facingYaw));
      continue;
    }
    // Keep operators stationed at their consoles; use Yuka Vehicle velocity purely for smooth orientation.
    op.vehicle.position.set(op.x, 0, op.z);
    const speed = Math.hypot(op.vehicle.velocity.x, op.vehicle.velocity.z);
    if (speed > 1e-6) {
      op.vehicle.velocity.set(op.vehicle.velocity.x / speed, 0, op.vehicle.velocity.z / speed);
      op.facingYaw = Math.atan2(op.vehicle.velocity.x, op.vehicle.velocity.z);
    } else {
      op.vehicle.velocity.set(Math.sin(op.consoleYaw), 0, Math.cos(op.consoleYaw));
      op.facingYaw = op.consoleYaw;
    }

    if (op.barkTimer > 0) {
      op.barkTimer = Math.max(0, op.barkTimer - dt);
    }
    if (op.barkCooldown > 0) {
      op.barkCooldown = Math.max(0, op.barkCooldown - dt);
    }

    if (op.sense && (op.sense.startle || (op.sense.band !== 'alert' && op.sense.awareness > 0))) {
      op.ambientCharge = 0;
      op.barkTimer = 0;
      op.state = 'idle_console';
      continue;
    }
    const isNearNotice = op.sense
      ? op.sense.band === 'alert'
      : op.distanceToPlayer <= HUB_NPC_CONSTANTS.noticeRadius;
    if (op.purelyFunctional) {
      op.barkTimer = 0;
      op.ambientCharge = 0;
      op.utilityScore = 0;
    } else {
      if (op.barkCooldown <= 0 && op.barkTimer <= 0) {
        const rateScale = isNearNotice ? 1.4 : 1.0;
        op.ambientCharge = Math.min(1, op.ambientCharge + (dt * rateScale) / op.ambientIntervalS);
      }

      op.utilityScore = computeAttentionUtility(op, playerX, playerZ, isNearNotice);
    }

    markUsed('@yantra-core/sutra');
    sutraResult.nextState = 'idle_console';
    sutraResult.triggerNewBark = false;
    hubNpcSutraTree.tick(
      {
        dist: op.sense ? (isNearNotice ? 0 : Infinity) : op.distanceToPlayer,
        barkTimer: op.purelyFunctional ? 0 : op.barkTimer,
        barkCooldown: op.purelyFunctional ? HUB_NPC_CONSTANTS.barkCooldownS : op.barkCooldown,
        utilityScore: op.purelyFunctional ? 0 : op.utilityScore,
      },
      sutraResult,
    );

    op.state = sutraResult.nextState;
    if (sutraResult.triggerNewBark && !op.purelyFunctional) {
      op.lastBark = generateHubNpcBark(sim.seed, op.id, op.barkCount);
      op.barkCount += 1;
      op.lastBarkTick = sim.tick;
      op.barkTimer = HUB_NPC_CONSTANTS.barkDurationS;
      op.barkCooldown = HUB_NPC_CONSTANTS.barkCooldownS;
      op.ambientCharge = 0;
      op.utilityScore = 0;
    }
  }
}

export function stepHubNpcs(
  sim: HubNpcSim,
  playerX: number,
  playerZ: number,
  dt = HUB_NPC_CONSTANTS.fixedStepS,
): void {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const steps = dt <= HUB_NPC_CONSTANTS.fixedStepS + 1e-6 ? 1 : Math.round(dt / HUB_NPC_CONSTANTS.fixedStepS);
  for (let i = 0; i < steps; i++) {
    stepSingleTick(sim, playerX, playerZ);
  }
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the Hub I NPC simulation state.
 */
export function snapshotHubNpcs(sim: HubNpcSim): HubNpcSimSnapshot {
  const operators = Object.freeze(
    sim.operators.map((op) =>
      Object.freeze({
        id: op.id,
        callsign: op.callsign,
        x: op.x,
        z: op.z,
        consoleYaw: op.consoleYaw,
        facingYaw: op.facingYaw,
        distanceToPlayer: op.distanceToPlayer,
        state: op.state,
        utilityScore: op.utilityScore,
        barkCooldown: op.barkCooldown,
        barkTimer: op.barkTimer,
        barkCount: op.barkCount,
        lastBark: op.lastBark,
        lastBarkTick: op.lastBarkTick,
        purelyFunctional: op.purelyFunctional,
      }),
    ),
  );

  return Object.freeze({
    seed: sim.seed,
    tick: sim.tick,
    elapsedS: sim.tick * HUB_NPC_CONSTANTS.fixedStepS,
    operators,
  });
}

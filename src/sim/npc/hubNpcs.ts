/**
 * Pure headless Hub I (Outpost-04) NPC AI & Ambient Behaviour Simulation (`src/sim/npc/`).
 *
 * Zero Three.js, zero DOM, 100% deterministic per seed (`pure-rand`, fixed `1/60 s` step):
 *  - **Yuka** (`yuka`): `EntityManager` + `Vehicle` + `SeekBehavior` steering each operator's
 *    facing orientation smoothly toward K-04 within `4.5 m` and back to their console heading
 *    when K-04 departs, plus proximity attention utility scoring in `[0, 1]`.
 *  - **Sutra** (`@yantra-core/sutra`): declarative rule tree driving clean transitions across
 *    `'idle_console' | 'notice_player' | 'greet_ready' | 'barking'`.
 *  - **Tracery** (`tracery-grammar`): seeded hard sci-fi Outpost-04 console/radio barks with
 *    deterministic cooldown gating.
 */
import { createSutra } from '@yantra-core/sutra';
import tracery from 'tracery-grammar';
import * as YUKA from 'yuka';
import { createRng, deriveSeed } from '../rng';
import { markUsed } from '../usage';
import { isNpcPurelyFunctional, type PostFinaleNpcContext } from './hubInteractionRouter';

export const HUB_NPC_ROLES = ['quartermaster', 'optics_tech', 'telemetry_archivist'] as const;

export type HubNpcRole = (typeof HUB_NPC_ROLES)[number];

export type HubNpcState = 'idle_console' | 'notice_player' | 'greet_ready' | 'barking';

export interface HubNpcAnchor {
  readonly x: number;
  readonly z: number;
  /** Console-facing yaw in radians (`0` = `+Z`, `Math.atan2(dx, dz)`). */
  readonly consoleYaw?: number;
}

export type HubNpcAnchorsInput = Partial<Record<HubNpcRole, HubNpcAnchor>>;

export interface HubNpcSnapshot {
  readonly id: HubNpcRole;
  readonly callsign: string;
  readonly x: number;
  readonly z: number;
  readonly consoleYaw: number;
  readonly facingYaw: number;
  readonly distanceToPlayer: number;
  readonly state: HubNpcState;
  readonly utilityScore: number;
  readonly barkCooldown: number;
  readonly barkTimer: number;
  readonly barkCount: number;
  readonly lastBark: string;
  readonly lastBarkTick: number;
  readonly purelyFunctional: boolean;
}

export interface HubNpcSimSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly elapsedS: number;
  readonly operators: readonly HubNpcSnapshot[];
}

export const HUB_NPC_CONSTANTS = {
  fixedStepS: 1 / 60,
  noticeRadius: 4.5,
  greetRadius: 2.2,
  barkDurationS: 2.0,
  barkCooldownS: 8.0,
  barkUtilityThreshold: 0.62,
  seekWeight: 4.5,
  maxTurnForce: 5.5,
  defaultAnchors: {
    quartermaster: { x: 14.5, z: 10.5, consoleYaw: Math.PI / 2 },
    optics_tech: { x: 23.5, z: 32.5, consoleYaw: Math.PI },
    telemetry_archivist: { x: 4.5, z: 17.5, consoleYaw: Math.PI / 2 },
  } as Readonly<Record<HubNpcRole, Required<HubNpcAnchor>>>,
} as const;

const CALLSIGN_PREFIX: Readonly<Record<HubNpcRole, string>> = {
  quartermaster: 'QM-04',
  optics_tech: 'OPT-04',
  telemetry_archivist: 'ARC-04',
};

const CALLSIGN_CODES = ['A7', 'C2', 'E9', 'F4', 'K8', 'M3', 'R5', 'V6'] as const;

const HUB_BARK_GRAMMAR: Record<string, string[]> = {
  quartermasterOrigin: [
    '#qmPrefix# // #qmStock# #qmCondition#. #qmDirective#',
    'Requisition bus #busId#: #qmStock# #qmCondition#. #qmDirective#',
  ],
  optics_techOrigin: [
    '#optPrefix# // #optSensor# #optFault#. #optFix#',
    'Bench #busId#: #optSensor# #optFault#. #optFix#',
  ],
  telemetry_archivistOrigin: [
    '#arcPrefix# // #arcSignal# #arcZone#. #arcNote#',
    'Archive #busId#: #arcSignal# #arcZone#. #arcNote#',
  ],
  busId: ['NX-04', 'K4-19', 'RX-72', 'SL-08', 'V3-44', 'T9-11'],
  qmPrefix: ['SUPPLY BUS', 'LOCKER MANIFEST', 'ORDNANCE CRATE', 'OUTPOST-04 STORES'],
  qmStock: [
    'Sintered carbide shims',
    'Oilcloth-wrapped rail cells',
    'Sodium-cooled capacitors',
    'Titanium ballast plates',
    'Hydraulic seal kits',
  ],
  qmCondition: [
    'logged at 84% tolerance',
    'quarantined behind bulkhead seal',
    'cleared for K-04 requisition',
    'scarred from 240V arc discharge',
    'pressurized in inert nitrogen',
  ],
  qmDirective: [
    'Keep dry seals intact below sub-deck.',
    'Unit K-04 cleared for gear draw.',
    'Verify serial stamps before transit.',
    'Do not overload the primary conduit.',
  ],
  optPrefix: ['OPTICS BENCH', 'COLLIMATOR FEED', 'LIDAR RING', 'SENSOR BAY'],
  optSensor: [
    'Sodium flood emitter',
    'UV prism housing',
    'Infrared targeting reticle',
    'Dielectric rangefinder lens',
    'Cryo-shuttered optic array',
  ],
  optFault: [
    'drifting 0.4 milliradians off zero',
    'hazed by condensate vapor',
    'recalibrating against the hex floor',
    'showing thermal shimmer along rail B',
    'holding nominal lock in rain',
  ],
  optFix: [
    'Purging moisture from the housing.',
    'Manual shim alignment complete.',
    'K-04 visor sync remains within spec.',
    'Hold steady while the sweep finishes.',
  ],
  arcPrefix: ['TELEMETRY LOG', 'SUB-DECK RELAY', 'CIPHER BUFFER', 'CONDUIT MONITOR'],
  arcSignal: [
    'Encrypted packet burst',
    'Barometric drop of 12 kPa',
    'Residual 180V ground current',
    'Unregistered chassis ping',
    'Checksum drift across node 04',
  ],
  arcZone: [
    'in Lower Hex Basin',
    'along Sodium Corridor 07',
    'past Foundry Sump 14',
    'under Cryo-Bulkhead 11',
    'near Transit Ring 02',
  ],
  arcNote: [
    'Routing packet trace to Outpost-04 vault.',
    'Maintain perimeter discipline, Unit K-04.',
    'Signal cadence repeats every 60 ticks.',
    'Archival ledger stamped and verified.',
  ],
};

const BARK_RULE_BY_ROLE: Readonly<Record<HubNpcRole, string>> = {
  quartermaster: '#quartermasterOrigin#',
  optics_tech: '#optics_techOrigin#',
  telemetry_archivist: '#telemetry_archivistOrigin#',
};

/**
 * Generates a deterministic hard sci-fi Outpost-04 ambient radio/console bark
 * via `tracery-grammar` + `pure-rand`.
 */
export function generateHubNpcBark(seed: number, role: HubNpcRole, barkIndex: number): string {
  const barkSeed = deriveSeed(seed, `hub-bark-${role}-${barkIndex}`);
  const rng = createRng(barkSeed);
  tracery.setRng(() => rng.next());
  const grammar = tracery.createGrammar(HUB_BARK_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(BARK_RULE_BY_ROLE[role]);
}

interface HubNpcOperator {
  readonly id: HubNpcRole;
  readonly callsign: string;
  readonly x: number;
  readonly z: number;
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

/**
 * Synchronizes every hub operator's purely functional (zero-lore) flag from post-finale progress.
 */
export function syncHubNpcPostFinaleMode(sim: HubNpcSim, ctx: PostFinaleNpcContext): void {
  for (const op of sim.operators) {
    setHubNpcPurelyFunctional(sim, op.id, isNpcPurelyFunctional(op.id, ctx));
  }
}

function updateOperatorSeekTarget(op: HubNpcOperator, playerX: number, playerZ: number): void {
  const dx = playerX - op.x;
  const dz = playerZ - op.z;
  const dist = Math.hypot(dx, dz);
  op.distanceToPlayer = dist;

  op.vehicle.position.set(op.x, 0, op.z);

  const isNearNotice = dist <= HUB_NPC_CONSTANTS.noticeRadius;
  let dirX: number;
  let dirZ: number;
  if (isNearNotice) {
    if (dist > 1e-4) {
      dirX = dx / dist;
      dirZ = dz / dist;
    } else {
      dirX = Math.sin(op.facingYaw);
      dirZ = Math.cos(op.facingYaw);
    }
  } else {
    dirX = Math.sin(op.consoleYaw);
    dirZ = Math.cos(op.consoleYaw);
  }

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
    updateOperatorSeekTarget(op, playerX, playerZ);
  }

  markUsed('yuka');
  sim.entityManager.update(dt);

  const sutraResult: SutraEvalResult = { nextState: 'idle_console', triggerNewBark: false };

  for (const op of sim.operators) {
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

    const isNearNotice = op.distanceToPlayer <= HUB_NPC_CONSTANTS.noticeRadius;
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
        dist: op.distanceToPlayer,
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

/**
 * Advances the Hub I NPC simulation in deterministic `1/60 s` fixed steps.
 */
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

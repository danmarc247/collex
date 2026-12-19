/**
 * Pure headless Zone 1 (`corroded_noir`) Field Encounters Simulation (`src/sim/npc/`).
 *
 * Zero Three.js, zero DOM, 100% deterministic per seed (`pure-rand`, fixed `1/60 s` step):
 *  - **Wall Intercom Call-Boxes** (`ph_b3_korean_public_payphone_01.glb`):
 *    `'idle' | 'ringing' | 'answered'` — rings once when K-04 enters `<= 4.5 m`, and
 *    interacting emits 3 deterministic gritty hard sci-fi transmission lines via
 *    `tracery-grammar`.
 *  - **Non-Hostile Sump-Pump Mechanic** (behind locked grate beside `grit_ventilation_shaft.glb`):
 *    uses `yuka` (`EntityManager` + `Vehicle` + `SeekBehavior`) for smooth facing toward K-04
 *    and `@yantra-core/sutra` for state transitions across
 *    `'guarded' | 'weapon_lowered_wait' | 'trusted_trade' | 'completed'`.
 */
import { createSutra } from '@yantra-core/sutra';
import tracery from 'tracery-grammar';
import * as YUKA from 'yuka';
import { createRng, deriveSeed } from '../rng';
import { markUsed } from '../usage';

export const INTERCOM_STATES = ['idle', 'ringing', 'answered'] as const;
export type IntercomState = (typeof INTERCOM_STATES)[number];

export const SUMP_MECHANIC_STATES = ['guarded', 'weapon_lowered_wait', 'trusted_trade', 'completed'] as const;
export type SumpMechanicState = (typeof SUMP_MECHANIC_STATES)[number];

export const FIELD_ENCOUNTER_CONSTANTS = {
  fixedStepS: 1 / 60,
  intercomRingRadius: 4.5,
  intercomLineCount: 3,
  mechanicPatienceRadius: 3.5,
  mechanicAttackAlertRadius: 6.0,
  mechanicNoticeRadius: 6.0,
  mechanicPatienceSteps: 180,
  seekWeight: 4.5,
  maxTurnForce: 5.5,
  intercomAssetId: 'ph_b3_korean_public_payphone_01.glb',
  mechanicLandmarkAssetId: 'grit_ventilation_shaft.glb',
  mechanicRewardItem: 'cipher_key',
} as const;

export interface IntercomAnchor {
  readonly id: string;
  readonly x: number;
  readonly z: number;
}

export interface SumpMechanicAnchor {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Default grate-facing yaw in radians (`0` = `+Z`, `Math.atan2(dx, dz)`). */
  readonly defaultYaw?: number;
}

export interface FieldEncountersConfig {
  readonly intercoms?: readonly IntercomAnchor[];
  readonly mechanics?: readonly SumpMechanicAnchor[];
}

export interface StepFieldEncountersInput {
  readonly playerX: number;
  readonly playerZ: number;
  readonly playerAttacked?: boolean;
  readonly hasPellTip?: boolean;
  readonly dt?: number;
}

export interface IntercomSnapshot {
  readonly id: string;
  readonly assetId: typeof FIELD_ENCOUNTER_CONSTANTS.intercomAssetId;
  readonly x: number;
  readonly z: number;
  readonly distanceToPlayer: number;
  readonly state: IntercomState;
  readonly transmissionLines: readonly string[];
  readonly answeredTick: number;
}

export interface SumpMechanicSnapshot {
  readonly id: string;
  readonly landmarkAssetId: typeof FIELD_ENCOUNTER_CONSTANTS.mechanicLandmarkAssetId;
  readonly x: number;
  readonly z: number;
  readonly defaultYaw: number;
  readonly facingYaw: number;
  readonly distanceToPlayer: number;
  readonly state: SumpMechanicState;
  readonly patienceSteps: number;
  readonly patienceRequiredSteps: number;
  readonly patienceProgress: number;
  readonly rewardUnlocked: boolean;
  readonly rewardClaimed: boolean;
  readonly rewardItem: typeof FIELD_ENCOUNTER_CONSTANTS.mechanicRewardItem;
  readonly claimedTick: number;
}

export interface FieldEncountersSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly elapsedS: number;
  readonly intercoms: readonly IntercomSnapshot[];
  readonly mechanics: readonly SumpMechanicSnapshot[];
}

export interface IntercomInteractResult {
  readonly ok: boolean;
  readonly intercomId: string;
  readonly state: IntercomState;
  readonly lines: readonly string[];
  readonly alreadyAnswered: boolean;
  readonly reason?: 'not_found' | 'out_of_range' | 'already_answered';
}

export interface MechanicTradeResult {
  readonly ok: boolean;
  readonly mechanicId: string;
  readonly state: SumpMechanicState;
  readonly reward: typeof FIELD_ENCOUNTER_CONSTANTS.mechanicRewardItem | null;
  readonly reason?: 'not_found' | 'not_ready' | 'already_claimed';
}

const DEFAULT_INTERCOMS: readonly IntercomAnchor[] = [
  { id: 'intercom_corroded_01', x: 9.5, z: 14.0 },
  { id: 'intercom_corroded_02', x: 26.0, z: 22.5 },
];

const DEFAULT_MECHANICS: readonly SumpMechanicAnchor[] = [
  { id: 'sump_mechanic_01', x: 18.0, z: 28.0, defaultYaw: 0 },
];

const INTERCOM_TRANSMISSION_GRAMMAR: Record<string, string[]> = {
  line1Origin: [
    'CARRIER LOCK #channel# // #station# — #line1Status#.',
    'RELAY #channel# [#station#]: #line1Status#.',
  ],
  line2Origin: [
    '#hazardSubject# #hazardAction# #sectorRef#.',
    'Sensor sweep logs #hazardSubject# #hazardAction# #sectorRef#.',
  ],
  line3Origin: ['#directiveLead# #directiveOrder#', 'PROTOCOL #code#: #directiveOrder#'],
  channel: ['B3-07', 'D9-14', 'K4-02', 'N6-31', 'R1-88', 'V8-05'],
  code: ['CN-11', 'DR-04', 'MK-72', 'SP-09', 'TX-40', 'VX-19'],
  station: [
    'Bulkhead Call-Box 03',
    'Drainage Spine Relay',
    'Foundry Sump Junction',
    'Sub-Deck Transit Pillar',
    'Sodium Corridor Terminal',
    'Intake Manifold Post',
  ],
  line1Status: [
    'copper trunk degraded under corrosive condensate',
    '240V arc interference detected along armored conduit',
    'barometric hatch lock holding at 38 kPa differential',
    'sodium ballast pulsing on fourteen-second fault cycle',
    'backplane impedance spiked after upper sump surge',
  ],
  hazardSubject: [
    'Unregistered chassis patrols',
    'Pressurized ferric slurry',
    'Standing condensate pools',
    'Autonomic sentry sweepers',
    'Residual voltage leaks',
  ],
  hazardAction: [
    'converging near the grated intake of',
    'flooding the lower concrete lip of',
    'sweeping the blind corridor past',
    'arcing across oxidized floor bolts in',
    'tripping acoustic relays beside',
  ],
  sectorRef: [
    'Foundry Sump 14',
    'Lower Hex Basin',
    'Ventilation Shaft 09',
    'Overflow Conduit C',
    'Sector One Cistern',
  ],
  directiveLead: [
    'Maintain perimeter discipline, Unit K-04.',
    'Verify grate clearances before cycling valve locks.',
    'Do not discharge ordnance near pressurized sump seals.',
    'Route salvage cipher keys through Outpost-04 vault.',
  ],
  directiveOrder: [
    'Hold low profile until sodium floodlights cycle dark.',
    'Keep dry seals intact along sub-deck grates.',
    'Acknowledge mechanical lockouts before forcing bulkhead doors.',
    'Forward telemetry checksum on next uplink.',
  ],
};

function generateSingleTransmissionLine(
  seed: number,
  intercomId: string,
  lineIndex: number,
  rule: string,
): string {
  markUsed('tracery-grammar');
  const lineSeed = deriveSeed(seed, `field-intercom-${intercomId}-line-${lineIndex}`);
  const rng = createRng(lineSeed);
  tracery.setRng(() => rng.next());
  const grammar = tracery.createGrammar(INTERCOM_TRANSMISSION_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(rule);
}

/**
 * Generates 3 deterministic gritty hard sci-fi transmission lines for a wall intercom call-box
 * using `tracery-grammar` + `pure-rand`.
 */
export function generateIntercomTransmission(
  seed: number,
  intercomId: string,
): readonly [string, string, string] {
  const line1 = generateSingleTransmissionLine(seed, intercomId, 0, '#line1Origin#');
  const line2 = generateSingleTransmissionLine(seed, intercomId, 1, '#line2Origin#');
  const line3 = generateSingleTransmissionLine(seed, intercomId, 2, '#line3Origin#');
  return Object.freeze([line1, line2, line3] as const);
}

interface IntercomEntity {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  distanceToPlayer: number;
  state: IntercomState;
  transmissionLines: readonly string[];
  answeredTick: number;
}

interface SumpMechanicEntity {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly defaultYaw: number;
  readonly turnSide: 1 | -1;
  readonly vehicle: YUKA.Vehicle;
  readonly seekBehavior: YUKA.SeekBehavior;
  facingYaw: number;
  distanceToPlayer: number;
  state: SumpMechanicState;
  patienceSteps: number;
  rewardUnlocked: boolean;
  rewardClaimed: boolean;
  claimedTick: number;
}

export interface FieldEncountersSim {
  readonly seed: number;
  tick: number;
  readonly entityManager: YUKA.EntityManager;
  readonly intercoms: readonly IntercomEntity[];
  readonly mechanics: readonly SumpMechanicEntity[];
}

interface MechanicSutraEvalResult {
  nextState: SumpMechanicState;
  resolved: boolean;
}

function buildMechanicSutraTree() {
  const rules = createSutra();

  rules.addCondition('isCompleted', (d) => Boolean(d.rewardClaimed));
  rules.addCondition('isAttackedNearGrate', (d) => Boolean(d.attackedNearGrate));
  rules.addCondition(
    'isTrustedTrade',
    (d) =>
      !d.attackedNearGrate &&
      ((d.patienceSteps as number) >= FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps ||
        (Boolean(d.inPatienceRange) && Boolean(d.hasPellTip))),
  );
  rules.addCondition(
    'isWeaponLoweredWait',
    (d) => !d.attackedNearGrate && Boolean(d.inPatienceRange) && (d.patienceSteps as number) > 0,
  );

  rules.on('set_completed', (_d, _n, gs) => {
    const out = gs as MechanicSutraEvalResult;
    if (!out.resolved) {
      out.nextState = 'completed';
      out.resolved = true;
    }
  });
  rules.on('set_guarded', (_d, _n, gs) => {
    const out = gs as MechanicSutraEvalResult;
    if (!out.resolved) {
      out.nextState = 'guarded';
      out.resolved = true;
    }
  });
  rules.on('set_trusted_trade', (_d, _n, gs) => {
    const out = gs as MechanicSutraEvalResult;
    if (!out.resolved) {
      out.nextState = 'trusted_trade';
      out.resolved = true;
    }
  });
  rules.on('set_weapon_lowered_wait', (_d, _n, gs) => {
    const out = gs as MechanicSutraEvalResult;
    if (!out.resolved) {
      out.nextState = 'weapon_lowered_wait';
      out.resolved = true;
    }
  });

  const order: readonly [condition: string, action: string][] = [
    ['isCompleted', 'set_completed'],
    ['isAttackedNearGrate', 'set_guarded'],
    ['isTrustedTrade', 'set_trusted_trade'],
    ['isWeaponLoweredWait', 'set_weapon_lowered_wait'],
  ];
  for (const [condition, action] of order) {
    // biome-ignore lint/suspicious/noThenProperty: "then" is the key Sutra's rule schema requires; the object is never awaited
    rules.addAction({ if: condition, then: [{ action }] });
  }

  return rules;
}

const mechanicSutraTree = buildMechanicSutraTree();

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function createIntercomEntity(anchor: IntercomAnchor): IntercomEntity {
  return {
    id: anchor.id,
    x: anchor.x,
    z: anchor.z,
    distanceToPlayer: Number.POSITIVE_INFINITY,
    state: 'idle',
    transmissionLines: Object.freeze([]),
    answeredTick: -1,
  };
}

function createMechanicEntity(
  anchor: SumpMechanicAnchor,
  index: number,
  entityManager: YUKA.EntityManager,
): SumpMechanicEntity {
  const defaultYaw = normalizeYaw(anchor.defaultYaw ?? 0);
  const vehicle = new YUKA.Vehicle();
  vehicle.position.set(anchor.x, 0, anchor.z);
  vehicle.velocity.set(Math.sin(defaultYaw), 0, Math.cos(defaultYaw));
  vehicle.maxSpeed = 1;
  vehicle.maxForce = FIELD_ENCOUNTER_CONSTANTS.maxTurnForce;

  const seekBehavior = new YUKA.SeekBehavior(
    new YUKA.Vector3(anchor.x + Math.sin(defaultYaw) * 2, 0, anchor.z + Math.cos(defaultYaw) * 2),
  );
  seekBehavior.weight = FIELD_ENCOUNTER_CONSTANTS.seekWeight;
  vehicle.steering.add(seekBehavior);
  entityManager.add(vehicle);

  return {
    id: anchor.id,
    x: anchor.x,
    z: anchor.z,
    defaultYaw,
    turnSide: index % 2 === 0 ? 1 : -1,
    vehicle,
    seekBehavior,
    facingYaw: defaultYaw,
    distanceToPlayer: Number.POSITIVE_INFINITY,
    state: 'guarded',
    patienceSteps: 0,
    rewardUnlocked: false,
    rewardClaimed: false,
    claimedTick: -1,
  };
}

/**
 * Creates the deterministic Zone 1 (`corroded_noir`) field encounters simulation.
 */
export function createFieldEncountersSim(seed: number, config?: FieldEncountersConfig): FieldEncountersSim {
  const normalizedSeed = seed | 0;
  const entityManager = new YUKA.EntityManager();
  const intercomAnchors = config?.intercoms ?? DEFAULT_INTERCOMS;
  const mechanicAnchors = config?.mechanics ?? DEFAULT_MECHANICS;

  const intercoms = intercomAnchors.map(createIntercomEntity);
  const mechanics = mechanicAnchors.map((anchor, index) =>
    createMechanicEntity(anchor, index, entityManager),
  );

  return {
    seed: normalizedSeed,
    tick: 0,
    entityManager,
    intercoms,
    mechanics,
  };
}

function updateMechanicSeekTarget(mech: SumpMechanicEntity, playerX: number, playerZ: number): void {
  const dx = playerX - mech.x;
  const dz = playerZ - mech.z;
  const dist = Math.hypot(dx, dz);
  mech.distanceToPlayer = dist;
  mech.vehicle.position.set(mech.x, 0, mech.z);

  const shouldFacePlayer = dist <= FIELD_ENCOUNTER_CONSTANTS.mechanicNoticeRadius;
  let dirX: number;
  let dirZ: number;
  if (shouldFacePlayer) {
    if (dist > 1e-4) {
      dirX = dx / dist;
      dirZ = dz / dist;
    } else {
      dirX = Math.sin(mech.facingYaw);
      dirZ = Math.cos(mech.facingYaw);
    }
  } else {
    dirX = Math.sin(mech.defaultYaw);
    dirZ = Math.cos(mech.defaultYaw);
  }

  // Break collinear 180-degree steering collapse with a deterministic lateral arc bias.
  const vx = mech.vehicle.velocity.x;
  const vz = mech.vehicle.velocity.z;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 1e-5) {
    const dot = (vx / vLen) * dirX + (vz / vLen) * dirZ;
    if (dot < -0.96) {
      const perpX = -dirZ * mech.turnSide * 0.35;
      const perpZ = dirX * mech.turnSide * 0.35;
      const nudgedLen = Math.hypot(dirX + perpX, dirZ + perpZ) || 1;
      dirX = (dirX + perpX) / nudgedLen;
      dirZ = (dirZ + perpZ) / nudgedLen;
    }
  }

  mech.seekBehavior.target.set(mech.x + dirX * 2, 0, mech.z + dirZ * 2);
}

function evaluateMechanicState(data: Record<string, unknown>): SumpMechanicState {
  markUsed('@yantra-core/sutra');
  const sutraResult: MechanicSutraEvalResult = { nextState: 'guarded', resolved: false };
  mechanicSutraTree.tick(data, sutraResult);
  return sutraResult.nextState;
}

function stepSingleTick(sim: FieldEncountersSim, input: StepFieldEncountersInput): void {
  const dt = FIELD_ENCOUNTER_CONSTANTS.fixedStepS;
  sim.tick += 1;

  const { playerX, playerZ } = input;
  const playerAttacked = Boolean(input.playerAttacked);
  const hasPellTip = Boolean(input.hasPellTip);

  for (const box of sim.intercoms) {
    const dist = Math.hypot(playerX - box.x, playerZ - box.z);
    box.distanceToPlayer = dist;
    if (box.state === 'idle' && dist <= FIELD_ENCOUNTER_CONSTANTS.intercomRingRadius) {
      box.state = 'ringing';
    }
  }

  for (const mech of sim.mechanics) {
    updateMechanicSeekTarget(mech, playerX, playerZ);
  }

  markUsed('yuka');
  sim.entityManager.update(dt);

  for (const mech of sim.mechanics) {
    // Keep the mechanic behind the grate; use Yuka Vehicle velocity strictly for smooth facing.
    mech.vehicle.position.set(mech.x, 0, mech.z);
    const speed = Math.hypot(mech.vehicle.velocity.x, mech.vehicle.velocity.z);
    if (speed > 1e-6) {
      mech.vehicle.velocity.set(mech.vehicle.velocity.x / speed, 0, mech.vehicle.velocity.z / speed);
      mech.facingYaw = Math.atan2(mech.vehicle.velocity.x, mech.vehicle.velocity.z);
    } else {
      mech.vehicle.velocity.set(Math.sin(mech.defaultYaw), 0, Math.cos(mech.defaultYaw));
      mech.facingYaw = mech.defaultYaw;
    }

    const inPatienceRange = mech.distanceToPlayer <= FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceRadius;
    const attackedNearGrate =
      playerAttacked && mech.distanceToPlayer <= FIELD_ENCOUNTER_CONSTANTS.mechanicAttackAlertRadius;

    if (!mech.rewardClaimed) {
      if (attackedNearGrate) {
        mech.patienceSteps = 0;
        mech.rewardUnlocked = false;
      } else if (inPatienceRange) {
        if (hasPellTip) {
          mech.patienceSteps = FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps;
        } else if (mech.patienceSteps < FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps) {
          mech.patienceSteps += 1;
        }
      }
    }

    const nextState = evaluateMechanicState({
      rewardClaimed: mech.rewardClaimed,
      attackedNearGrate,
      inPatienceRange,
      patienceSteps: mech.patienceSteps,
      hasPellTip,
    });

    mech.state = nextState;
    if (nextState === 'trusted_trade' || nextState === 'completed') {
      mech.rewardUnlocked = true;
    }
  }
}

/**
 * Advances the Zone 1 (`corroded_noir`) field encounters simulation in deterministic `1/60 s` steps.
 */
export function stepFieldEncounters(sim: FieldEncountersSim, input: StepFieldEncountersInput): void {
  const dt = input.dt ?? FIELD_ENCOUNTER_CONSTANTS.fixedStepS;
  if (!Number.isFinite(dt) || dt <= 0) return;
  const steps =
    dt <= FIELD_ENCOUNTER_CONSTANTS.fixedStepS + 1e-6
      ? 1
      : Math.round(dt / FIELD_ENCOUNTER_CONSTANTS.fixedStepS);
  for (let i = 0; i < steps; i++) {
    stepSingleTick(sim, input);
  }
}

/**
 * Interacts with a wall intercom call-box. Transitions `'ringing'` (or `'idle'` within range) to
 * `'answered'` and returns 3 deterministic hard sci-fi transmission lines.
 */
export function interactFieldEncounter(sim: FieldEncountersSim, intercomId: string): IntercomInteractResult {
  const box = sim.intercoms.find((item) => item.id === intercomId);
  if (!box) {
    return Object.freeze({
      ok: false,
      intercomId,
      state: 'idle',
      lines: Object.freeze([]),
      alreadyAnswered: false,
      reason: 'not_found',
    });
  }

  if (box.state === 'answered') {
    return Object.freeze({
      ok: false,
      intercomId: box.id,
      state: box.state,
      lines: box.transmissionLines,
      alreadyAnswered: true,
      reason: 'already_answered',
    });
  }

  const canAnswer =
    box.state === 'ringing' ||
    (box.state === 'idle' && box.distanceToPlayer <= FIELD_ENCOUNTER_CONSTANTS.intercomRingRadius);

  if (!canAnswer) {
    return Object.freeze({
      ok: false,
      intercomId: box.id,
      state: box.state,
      lines: Object.freeze([]),
      alreadyAnswered: false,
      reason: 'out_of_range',
    });
  }

  const lines = generateIntercomTransmission(sim.seed, box.id);
  box.state = 'answered';
  box.transmissionLines = lines;
  box.answeredTick = sim.tick;

  return Object.freeze({
    ok: true,
    intercomId: box.id,
    state: box.state,
    lines,
    alreadyAnswered: false,
  });
}

/**
 * Claims the sump-pump mechanic's one-time `'cipher_key'` reward once state reaches `'trusted_trade'`.
 */
export function claimMechanicTrade(sim: FieldEncountersSim, mechanicId: string): MechanicTradeResult {
  const mech = sim.mechanics.find((item) => item.id === mechanicId);
  if (!mech) {
    return Object.freeze({
      ok: false,
      mechanicId,
      state: 'guarded',
      reward: null,
      reason: 'not_found',
    });
  }

  if (mech.rewardClaimed || mech.state === 'completed') {
    return Object.freeze({
      ok: false,
      mechanicId: mech.id,
      state: mech.state,
      reward: null,
      reason: 'already_claimed',
    });
  }

  if (mech.state !== 'trusted_trade' || !mech.rewardUnlocked) {
    return Object.freeze({
      ok: false,
      mechanicId: mech.id,
      state: mech.state,
      reward: null,
      reason: 'not_ready',
    });
  }

  mech.rewardClaimed = true;
  mech.state = 'completed';
  mech.claimedTick = sim.tick;

  return Object.freeze({
    ok: true,
    mechanicId: mech.id,
    state: mech.state,
    reward: FIELD_ENCOUNTER_CONSTANTS.mechanicRewardItem,
  });
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the Zone 1 field encounters simulation.
 */
export function snapshotFieldEncounters(sim: FieldEncountersSim): FieldEncountersSnapshot {
  const intercoms = Object.freeze(
    sim.intercoms.map((box) =>
      Object.freeze({
        id: box.id,
        assetId: FIELD_ENCOUNTER_CONSTANTS.intercomAssetId,
        x: box.x,
        z: box.z,
        distanceToPlayer: box.distanceToPlayer,
        state: box.state,
        transmissionLines: box.transmissionLines,
        answeredTick: box.answeredTick,
      }),
    ),
  );

  const mechanics = Object.freeze(
    sim.mechanics.map((mech) =>
      Object.freeze({
        id: mech.id,
        landmarkAssetId: FIELD_ENCOUNTER_CONSTANTS.mechanicLandmarkAssetId,
        x: mech.x,
        z: mech.z,
        defaultYaw: mech.defaultYaw,
        facingYaw: mech.facingYaw,
        distanceToPlayer: mech.distanceToPlayer,
        state: mech.state,
        patienceSteps: mech.patienceSteps,
        patienceRequiredSteps: FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps,
        patienceProgress: Math.min(
          1,
          Math.max(0, mech.patienceSteps / FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps),
        ),
        rewardUnlocked: mech.rewardUnlocked,
        rewardClaimed: mech.rewardClaimed,
        rewardItem: FIELD_ENCOUNTER_CONSTANTS.mechanicRewardItem,
        claimedTick: mech.claimedTick,
      }),
    ),
  );

  return Object.freeze({
    seed: sim.seed,
    tick: sim.tick,
    elapsedS: sim.tick * FIELD_ENCOUNTER_CONSTANTS.fixedStepS,
    intercoms,
    mechanics,
  });
}

/**
 * Pure headless Outpost-04 (`projection_sanctuary`) Living NPC Routines & Proximity Barks (`src/sim/npc/`).
 *
 * Zero Three.js, zero DOM, zero wall-clock or unseeded RNG reads; 100% deterministic per seed
 * in fixed `1/60 s` ticks:
 *  - **Named Hub Triad** (`pell`, `solis`, `kroll`): maintenance, optics calibration, and telemetry
 *    waypoint schedules across Outpost-04.
 *  - **Ambient Outpost Crew** (`sump_sweeper`, `offshift_runner`, `crate_courier`): shift-dependent
 *    patrol loops and rest-bench idle routines (`alpha` | `beta` | `gamma`).
 *  - **Yuka** (`yuka`): `EntityManager` + `Vehicle` + `ArriveBehavior` for waypoint traversal and
 *    `SeekBehavior` for smooth orientation toward K-04 within `3.5 m` (and back to schedule heading).
 *  - **Sutra** (`@yantra-core/sutra`): declarative rule tree governing `'dwelling' | 'moving' | 'paused_facing'`
 *    transitions and cooldown-gated proximity barks.
 *  - **Tracery** (`tracery-grammar`): seeded proximity barks with strict hard sci-fi tone at
 *    `kband == 0` and subtle deadpan slips at `kband >= 1`.
 */
import { createSutra } from '@yantra-core/sutra';
import tracery from 'tracery-grammar';
import * as YUKA from 'yuka';
import { createRng, deriveSeed } from '../rng';
import { markUsed } from '../usage';

export const HUB_TRIAD_IDS = ['pell', 'solis', 'kroll'] as const;
export type HubTriadId = (typeof HUB_TRIAD_IDS)[number];

export const AMBIENT_CREW_IDS = ['sump_sweeper', 'offshift_runner', 'crate_courier'] as const;
export type AmbientCrewId = (typeof AMBIENT_CREW_IDS)[number];

export const HUB_ROUTINE_NPC_IDS = [...HUB_TRIAD_IDS, ...AMBIENT_CREW_IDS] as const;
export type HubRoutineNpcId = (typeof HUB_ROUTINE_NPC_IDS)[number];

export type HubNpcCategory = 'triad' | 'ambient';

export const HUB_SHIFT_CYCLES = ['alpha', 'beta', 'gamma'] as const;
export type HubShiftCycle = (typeof HUB_SHIFT_CYCLES)[number];

export type HubKband = 0 | 1 | 2;

export const HUB_ROUTINE_STATES = ['dwelling', 'moving', 'paused_facing'] as const;
export type HubRoutineState = (typeof HUB_ROUTINE_STATES)[number];

export const HUB_ROUTINE_CONSTANTS = {
  fixedStepS: 1 / 60,
  proximityRadius: 3.5,
  arriveTolerance: 0.12,
  arriveDeceleration: 0.9,
  barkDurationS: 2.5,
  barkCooldownS: 10.0,
  seekWeight: 4.5,
  defaultTurnForce: 6.0,
  triadMoveSpeed: 1.35,
  ambientMoveSpeed: 1.45,
} as const;

export interface HubWaypoint {
  readonly x: number;
  readonly z: number;
  /** Heading in radians (`0` = `+Z`, `Math.atan2(dx, dz)`) assumed while dwelling here. */
  readonly yaw: number;
  readonly activity: string;
  readonly dwellS: number;
}

export interface HubRoutineSchedule {
  readonly waypoints: readonly HubWaypoint[];
  readonly moveSpeed?: number;
}

export interface CreateHubRoutinesOptions {
  readonly shiftCycle?: HubShiftCycle;
  readonly schedules?: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>;
  readonly barkCooldownS?: number;
  readonly proximityRadius?: number;
}

export interface StepHubRoutinesInput {
  readonly playerX: number;
  readonly playerZ: number;
  readonly dt?: number;
  readonly kband?: HubKband;
  readonly know?: number;
  readonly shiftCycle?: HubShiftCycle;
}

export interface HubRoutineBarkEvent {
  readonly npcId: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly text: string;
  readonly kband: HubKband;
  readonly tick: number;
  readonly x: number;
  readonly z: number;
}

export interface HubRoutineNpcSnapshot {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly shiftCycle: HubShiftCycle;
  readonly x: number;
  readonly z: number;
  readonly facingYaw: number;
  readonly targetYaw: number;
  readonly distanceToPlayer: number;
  readonly inProximity: boolean;
  readonly paused: boolean;
  readonly state: HubRoutineState;
  readonly activity: string;
  readonly waypointIndex: number;
  readonly waypointCount: number;
  readonly dwellRemainingS: number;
  readonly barkCooldown: number;
  readonly barkTimer: number;
  readonly barkCount: number;
  readonly lastBark: string;
  readonly lastBarkKband: HubKband | null;
  readonly lastBarkTick: number;
}

export interface HubRoutinesSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly elapsedS: number;
  readonly shiftCycle: HubShiftCycle;
  readonly npcs: readonly HubRoutineNpcSnapshot[];
  readonly recentBarks: readonly HubRoutineBarkEvent[];
}

const NPC_METADATA: Readonly<
  Record<HubRoutineNpcId, { readonly category: HubNpcCategory; readonly displayName: string }>
> = {
  pell: { category: 'triad', displayName: 'Pell Hargreave' },
  solis: { category: 'triad', displayName: 'Dr. Maren Solis' },
  kroll: { category: 'triad', displayName: 'Vesper Kroll' },
  sump_sweeper: { category: 'ambient', displayName: 'Sump-Deck Sweeper' },
  offshift_runner: { category: 'ambient', displayName: 'Off-Shift Runner' },
  crate_courier: { category: 'ambient', displayName: 'Crate Courier' },
};

const TRIAD_DEFAULT_SCHEDULES: Readonly<Record<HubTriadId, HubRoutineSchedule>> = {
  pell: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 14.5, z: 10.5, yaw: Math.PI / 2, activity: 'sorting_crates', dwellS: 3.2 },
      { x: 13.5, z: 12.5, yaw: Math.PI * 0.75, activity: 'checking_manifest', dwellS: 2.4 },
      { x: 16.5, z: 11.5, yaw: 0, activity: 'inspecting_seals', dwellS: 2.4 },
    ],
  },
  solis: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 23.5, z: 32.5, yaw: Math.PI, activity: 'calibrating_optics', dwellS: 3.2 },
      { x: 21.5, z: 30.5, yaw: Math.PI / 2, activity: 'aligning_collimator', dwellS: 2.4 },
      { x: 25.5, z: 30.5, yaw: -Math.PI / 2, activity: 'logging_photometry', dwellS: 2.4 },
    ],
  },
  kroll: {
    moveSpeed: HUB_ROUTINE_CONSTANTS.triadMoveSpeed,
    waypoints: [
      { x: 4.5, z: 17.5, yaw: Math.PI / 2, activity: 'logging_console', dwellS: 3.2 },
      { x: 7.5, z: 15.5, yaw: Math.PI / 4, activity: 'tracing_downlink', dwellS: 2.4 },
      { x: 7.5, z: 19.5, yaw: (3 * Math.PI) / 4, activity: 'checking_interlock', dwellS: 2.4 },
    ],
  },
};

const AMBIENT_SHIFT_SCHEDULES: Readonly<
  Record<AmbientCrewId, Readonly<Record<HubShiftCycle, HubRoutineSchedule>>>
> = {
  sump_sweeper: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 18.5, z: 14.5, yaw: Math.PI / 2, activity: 'sweeping_west_sump', dwellS: 2.0 },
        { x: 18.5, z: 19.5, yaw: 0, activity: 'clearing_drain_grate', dwellS: 2.0 },
        { x: 21.5, z: 21.5, yaw: -Math.PI / 2, activity: 'checking_pump_gauge', dwellS: 1.8 },
      ],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 30.5, z: 15.5, yaw: Math.PI / 2, activity: 'sweeping_causeway_channel', dwellS: 2.0 },
        { x: 35.5, z: 17.5, yaw: 0, activity: 'flushing_east_grate', dwellS: 2.0 },
        { x: 30.5, z: 19.5, yaw: -Math.PI / 2, activity: 'testing_slurry_valve', dwellS: 1.8 },
      ],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 21.5, z: 4.5, yaw: Math.PI, activity: 'servicing_rig_alcove', dwellS: 4.0 },
        { x: 22.5, z: 5.5, yaw: Math.PI / 2, activity: 'draining_mop_tank', dwellS: 3.0 },
      ],
    },
  },
  offshift_runner: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 26.5, z: 5.5, yaw: -Math.PI / 2, activity: 'bench_rest', dwellS: 4.0 }],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 14.5, z: 23.5, yaw: Math.PI / 4, activity: 'bench_rest', dwellS: 4.0 }],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 20.5, z: 12.5, yaw: Math.PI / 2, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 26.5, z: 12.5, yaw: 0, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 26.5, z: 22.5, yaw: -Math.PI / 2, activity: 'recovery_walk', dwellS: 1.0 },
        { x: 20.5, z: 22.5, yaw: Math.PI, activity: 'recovery_walk', dwellS: 1.0 },
      ],
    },
  },
  crate_courier: {
    alpha: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 15.5, z: 11.5, yaw: 0, activity: 'loading_supply_crate', dwellS: 2.2 },
        { x: 14.5, z: 17.5, yaw: 0, activity: 'hauling_conduit_case', dwellS: 0.8 },
        { x: 15.5, z: 24.5, yaw: Math.PI, activity: 'unloading_tool_bay', dwellS: 2.2 },
      ],
    },
    beta: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [
        { x: 16.5, z: 11.5, yaw: Math.PI / 2, activity: 'stamping_gate_crate', dwellS: 2.2 },
        { x: 28.5, z: 15.5, yaw: Math.PI / 2, activity: 'crossing_rotunda_deck', dwellS: 0.8 },
        { x: 39.5, z: 17.5, yaw: Math.PI / 2, activity: 'staging_airlock_freight', dwellS: 2.2 },
      ],
    },
    gamma: {
      moveSpeed: HUB_ROUTINE_CONSTANTS.ambientMoveSpeed,
      waypoints: [{ x: 30.5, z: 24.5, yaw: -Math.PI / 4, activity: 'crate_standby', dwellS: 4.0 }],
    },
  },
};

/**
 * Grounded hard sci-fi proximity bark grammar for `kband == 0`.
 * Strictly contains zero film-set, theatrical, or meta terminology.
 */
const GROUNDED_BARK_GRAMMAR: Record<string, string[]> = {
  pellOrigin: [
    'Requisition manifest #batchId#: #pellItem# logged at #pellTolerance#. Keep your dry seals fastened.',
    'Supply locker #batchId# verified. #pellItem# awaiting Unit K-04 draw before transit.',
    'Boiler manifold holding steady. #pellItem# packed in oilcloth for sub-deck sweep.',
  ],
  solisOrigin: [
    'Collimator bench #batchId# locked at 400 nanometers. #solisCheck# before entering runoff fog.',
    'Optics bay active, Unit K-04. #solisCheck#; condensate collects along the quartz prism every hour.',
    'Visor calibration nominal on bench #batchId#. #solisCheck# and keep gloves off the emitter glass.',
  ],
  krollOrigin: [
    'Telemetry bus #batchId# active. #krollNote#; maintain helmet transponder lock past the bulkhead.',
    'Archive console #batchId# logging clean downlink packets. #krollNote# before unlatching Gate Four.',
    'Sub-deck relay #batchId# shows twelve percent moisture drag. #krollNote# on approach.',
  ],
  sump_sweeperOrigin: [
    'Drain grate #batchId# running heavy with ferric condensate. #crewNote# near the wet channel.',
    'Sump pump #batchId# cycled twice this hour. #crewNote# along the lower deck seam.',
  ],
  offshift_runnerOrigin: [
    'Off-shift bench #batchId# is dry enough to catch breath. #crewNote# while the air scrubbers cycle.',
    'Just cleared sub-deck sweep #batchId#. #crewNote#; boiler pressure drops near the east sluice.',
  ],
  crate_courierOrigin: [
    'Hauling sealed ballast #batchId# to the relay bay. #crewNote# near the loading strip.',
    'Manifest #batchId# clears three carbide canisters for Gate Four. #crewNote# in the corridor.',
  ],
  batchId: ['NX-04', 'K4-19', 'RX-72', 'SL-08', 'V3-44', 'T9-11'],
  pellItem: [
    'Sintered carbide shims',
    'Sodium-cooled capacitors',
    'Titanium ballast plates',
    'Hydraulic collar gaskets',
  ],
  pellTolerance: ['84 percent tolerance', 'nominal pressure', 'zero moisture bleed', 'spec clearance'],
  solisCheck: [
    'Hold steady for dielectric prism sweep',
    'Check your pauldron ceramic seam',
    'Verify infrared reticle alignment',
    'Purge residual vapor from the housing',
  ],
  krollNote: [
    'Barometric differential holds at 38 kPa',
    'Copper intercom trunks remain corroded below deck',
    'Gate hydraulics are pressurized and nominal',
    'Backup radio carrier repeats every sixty ticks',
  ],
  crewNote: [
    'Watch footing on the slick concrete',
    'Sodium floodlamps flicker on the fourteen-second relay',
    'Check boot seals against caustic runoff',
    'Keep clear of the overhead pressure valves',
  ],
};

/**
 * Subtle deadpan slip grammar for `kband >= 1` (`1` = uneasy, `2` = certain).
 */
const SLIP_BARK_GRAMMAR: Record<string, string[]> = {
  pell_1: [
    'Checking your prop—uh, hardware manifest #batchId#. Three ration crates arrived with identical dent marks.',
    'Marking the floor tally for locker #batchId#... odd, the stencil ink never seems to smudge.',
  ],
  pell_2: [
    'Central never empties these ballast crates, K-04. Overnight they just swap the painted serial lids.',
    'Signed the same requisition sheet four shifts running. The carbon copy fills itself out before I touch it.',
  ],
  solis_1: [
    'Zeroing your hit-zone bounds... sorry, aligning your visor collimator on bench #batchId#.',
    'Adjusting frame luminance tolerance... I mean checking the sodium lamp ballast.',
  ],
  solis_2: [
    'Drilled an anchor bolt into Corridor Wall Nine yesterday and punched straight into hollow lath framing.',
    'The overhead sodium rigging hangs from open rafters above those concrete ceiling panels.',
  ],
  kroll_1: [
    'Flushing your telemetry script—sorry, clearing the downlink relay buffer on bus #batchId#.',
    'Telemetry terminal predicted your sector tally four minutes before you stepped off the lift.',
  ],
  kroll_2: [
    'The lift shaft never travels laterally between sectors. It just rotates the same modular chambers outside the hatch.',
    'Bulkhead latch #batchId# was never mechanically bolted. The timer only trains units to wait for clearance.',
  ],
  sump_sweeper_1: [
    'Sweeping the same chalked puddle marks from last shift... drainage meter says the floor is bone dry.',
    'Three grates in this channel terminate in solid masonry two inches past the grille.',
  ],
  sump_sweeper_2: [
    'Lifted grate #batchId# an hour ago. No sump pipe underneath—just painted plywood bracing.',
    'Water pump hums on a sixty-second loop even with the main power breaker pulled.',
  ],
  offshift_runner_1: [
    'These rest bench bolts stop short of any structural beam. Best not to lean back too hard.',
    'Counted four identical scuff trails down Corridor Seven before anyone walked it this shift.',
  ],
  offshift_runner_2: [
    'Off-shift klaxon runs off a magnetic loop—sorry, an automated shift relay.',
    'Whenever the corridor lights dim, you can hear footsteps pacing behind the hollow north partition.',
  ],
  crate_courier_1: [
    'Hauling the same four sealed cases from Bay 1 to Bay 5. Half of them feel packed with dry foam.',
    'Manifest #batchId# lists this corridor as pressurized exterior scaffolding.',
  ],
  crate_courier_2: [
    'Checked inside crate #batchId# when the latch slipped. Just numbered sandbags for weight.',
    'Bay 7 manifest marks an exterior cargo dock, though there is only painted sheetrock behind the gate.',
  ],
  batchId: ['NX-04', 'K4-19', 'RX-72', 'SL-08', 'V3-44', 'T9-11'],
};

/** Maps `know()` value in `[0, 100]` to Outpost-04 knowledge band (`0 | 1 | 2`). */
export function computeKband(know: number): HubKband {
  if (!Number.isFinite(know) || know < 25) return 0;
  if (know < 55) return 1;
  return 2;
}

/** Returns the canonical deterministic schedule for `npcId` under `shiftCycle`. */
export function getShiftSchedule(npcId: HubRoutineNpcId, shiftCycle: HubShiftCycle): HubRoutineSchedule {
  if (npcId === 'pell' || npcId === 'solis' || npcId === 'kroll') {
    return TRIAD_DEFAULT_SCHEDULES[npcId];
  }
  return AMBIENT_SHIFT_SCHEDULES[npcId][shiftCycle];
}

/**
 * Generates a deterministic proximity bark via `tracery-grammar` + `pure-rand`.
 * `kband == 0` is strictly 100% grounded hard sci-fi; `kband >= 1` introduces subtle deadpan slips.
 */
export function generateRoutineBark(
  seed: number,
  npcId: HubRoutineNpcId,
  barkIndex: number,
  kband: HubKband = 0,
): string {
  markUsed('tracery-grammar');
  const barkSeed = deriveSeed(seed, `hub-routine-bark-${npcId}-${kband}-${barkIndex}`);
  const rng = createRng(barkSeed);
  tracery.setRng(() => rng.next());

  if (kband === 0) {
    const grammar = tracery.createGrammar(GROUNDED_BARK_GRAMMAR);
    grammar.addModifiers(tracery.baseEngModifiers);
    return grammar.flatten(`#${npcId}Origin#`);
  }

  const grammar = tracery.createGrammar(SLIP_BARK_GRAMMAR);
  grammar.addModifiers(tracery.baseEngModifiers);
  return grammar.flatten(`#${npcId}_${kband}#`);
}

interface HubRoutineNpcRuntime {
  readonly id: HubRoutineNpcId;
  readonly category: HubNpcCategory;
  readonly displayName: string;
  readonly turnSide: 1 | -1;
  readonly locomotionVehicle: YUKA.Vehicle;
  readonly arriveBehavior: YUKA.ArriveBehavior;
  readonly facingVehicle: YUKA.Vehicle;
  readonly seekBehavior: YUKA.SeekBehavior;
  shiftCycle: HubShiftCycle;
  waypoints: readonly HubWaypoint[];
  moveSpeed: number;
  x: number;
  z: number;
  facingYaw: number;
  targetYaw: number;
  distanceToPlayer: number;
  inProximity: boolean;
  paused: boolean;
  state: HubRoutineState;
  waypointIndex: number;
  dwellRemainingS: number;
  barkCooldown: number;
  barkTimer: number;
  barkCount: number;
  lastBark: string;
  lastBarkKband: HubKband | null;
  lastBarkTick: number;
}

export interface HubRoutinesSim {
  readonly seed: number;
  tick: number;
  shiftCycle: HubShiftCycle;
  readonly proximityRadius: number;
  readonly barkCooldownS: number;
  readonly entityManager: YUKA.EntityManager;
  readonly npcs: readonly HubRoutineNpcRuntime[];
  readonly customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>;
  recentBarks: HubRoutineBarkEvent[];
}

interface RoutineSutraEval {
  state: HubRoutineState;
  paused: boolean;
  facePlayer: boolean;
  triggerBark: boolean;
}

function buildHubRoutineSutraTree() {
  const rules = createSutra();

  rules.addCondition('inProximity', (d) => Boolean(d.inProximity));
  rules.addCondition(
    'shouldStayDwelling',
    (d) => !d.inProximity && (Boolean(d.singleWaypoint) || (d.dwellRemainingS as number) > 0),
  );
  rules.addCondition(
    'shouldTriggerProximityBark',
    (d) => Boolean(d.inProximity) && (d.barkTimer as number) <= 0 && (d.barkCooldown as number) <= 0,
  );

  rules.on('enter_paused_facing', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    out.state = 'paused_facing';
    out.paused = true;
    out.facePlayer = true;
  });

  rules.on('enter_dwelling', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    if (!out.paused) {
      out.state = 'dwelling';
    }
  });

  rules.on('enter_moving', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    if (!out.paused && out.state !== 'dwelling') {
      out.state = 'moving';
    }
  });

  rules.on('emit_proximity_bark', (_d, _n, gs) => {
    const out = gs as RoutineSutraEval;
    out.triggerBark = true;
  });

  const branches: readonly [string, string][] = [
    ['inProximity', 'enter_paused_facing'],
    ['shouldStayDwelling', 'enter_dwelling'],
    ['shouldTriggerProximityBark', 'emit_proximity_bark'],
  ];

  for (const [cond, action] of branches) {
    // biome-ignore lint/suspicious/noThenProperty: Sutra's rule AST requires the "then" property
    rules.addAction({ if: cond, then: [{ action }] });
  }

  return rules;
}

const hubRoutineSutraTree = buildHubRoutineSutraTree();

function normalizeYaw(yaw: number): number {
  return Math.atan2(Math.sin(yaw), Math.cos(yaw));
}

function resolveSchedule(
  npcId: HubRoutineNpcId,
  shiftCycle: HubShiftCycle,
  customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>,
): { readonly waypoints: readonly HubWaypoint[]; readonly moveSpeed: number } {
  const custom = customSchedules[npcId];
  const base = custom ?? getShiftSchedule(npcId, shiftCycle);
  if (base.waypoints.length === 0) {
    throw new Error(`Hub routine schedule for ${npcId} requires at least one waypoint`);
  }
  const defaultSpeed =
    NPC_METADATA[npcId].category === 'triad'
      ? HUB_ROUTINE_CONSTANTS.triadMoveSpeed
      : HUB_ROUTINE_CONSTANTS.ambientMoveSpeed;
  return {
    waypoints: base.waypoints,
    moveSpeed: base.moveSpeed ?? defaultSpeed,
  };
}

function createNpcRuntime(
  seed: number,
  npcId: HubRoutineNpcId,
  index: number,
  shiftCycle: HubShiftCycle,
  customSchedules: Partial<Record<HubRoutineNpcId, HubRoutineSchedule>>,
  entityManager: YUKA.EntityManager,
): HubRoutineNpcRuntime {
  const meta = NPC_METADATA[npcId];
  const schedule = resolveSchedule(npcId, shiftCycle, customSchedules);
  const startWp = schedule.waypoints[0] as HubWaypoint;
  const rng = createRng(deriveSeed(seed, `hub-routine-init-${npcId}`));
  const initialDwell =
    schedule.waypoints.length > 1 ? startWp.dwellS * rng.range(0.45, 0.95) : startWp.dwellS;
  const startYaw = normalizeYaw(startWp.yaw);

  const locomotionVehicle = new YUKA.Vehicle();
  locomotionVehicle.position.set(startWp.x, 0, startWp.z);
  locomotionVehicle.velocity.set(0, 0, 0);
  locomotionVehicle.maxSpeed = schedule.moveSpeed;
  locomotionVehicle.maxForce = schedule.moveSpeed * 4.5;

  const arriveBehavior = new YUKA.ArriveBehavior(
    new YUKA.Vector3(startWp.x, 0, startWp.z),
    HUB_ROUTINE_CONSTANTS.arriveDeceleration,
    HUB_ROUTINE_CONSTANTS.arriveTolerance,
  );
  arriveBehavior.active = false;
  locomotionVehicle.steering.add(arriveBehavior);
  entityManager.add(locomotionVehicle);

  const facingVehicle = new YUKA.Vehicle();
  facingVehicle.position.set(startWp.x, 0, startWp.z);
  facingVehicle.velocity.set(Math.sin(startYaw), 0, Math.cos(startYaw));
  facingVehicle.maxSpeed = 1;
  facingVehicle.maxForce = HUB_ROUTINE_CONSTANTS.defaultTurnForce;

  const seekBehavior = new YUKA.SeekBehavior(
    new YUKA.Vector3(startWp.x + Math.sin(startYaw) * 2, 0, startWp.z + Math.cos(startYaw) * 2),
  );
  seekBehavior.weight = HUB_ROUTINE_CONSTANTS.seekWeight;
  facingVehicle.steering.add(seekBehavior);
  entityManager.add(facingVehicle);

  return {
    id: npcId,
    category: meta.category,
    displayName: meta.displayName,
    turnSide: index % 2 === 0 ? 1 : -1,
    locomotionVehicle,
    arriveBehavior,
    facingVehicle,
    seekBehavior,
    shiftCycle,
    waypoints: schedule.waypoints,
    moveSpeed: schedule.moveSpeed,
    x: startWp.x,
    z: startWp.z,
    facingYaw: startYaw,
    targetYaw: startYaw,
    distanceToPlayer: Number.POSITIVE_INFINITY,
    inProximity: false,
    paused: false,
    state: 'dwelling',
    waypointIndex: 0,
    dwellRemainingS: initialDwell,
    barkCooldown: 0,
    barkTimer: 0,
    barkCount: 0,
    lastBark: '',
    lastBarkKband: null,
    lastBarkTick: -1,
  };
}

/**
 * Creates the deterministic Outpost-04 Living NPC Routines simulation (`pell`, `solis`, `kroll`,
 * plus `sump_sweeper`, `offshift_runner`, `crate_courier`).
 */
export function createHubRoutinesSim(seed: number, options?: CreateHubRoutinesOptions): HubRoutinesSim {
  const normalizedSeed = seed | 0;
  const shiftCycle = options?.shiftCycle ?? 'alpha';
  const proximityRadius = options?.proximityRadius ?? HUB_ROUTINE_CONSTANTS.proximityRadius;
  const barkCooldownS = options?.barkCooldownS ?? HUB_ROUTINE_CONSTANTS.barkCooldownS;
  const customSchedules = options?.schedules ?? {};
  const entityManager = new YUKA.EntityManager();

  const npcs = HUB_ROUTINE_NPC_IDS.map((npcId, index) =>
    createNpcRuntime(normalizedSeed, npcId, index, shiftCycle, customSchedules, entityManager),
  );

  return {
    seed: normalizedSeed,
    tick: 0,
    shiftCycle,
    proximityRadius,
    barkCooldownS,
    entityManager,
    npcs,
    customSchedules,
    recentBarks: [],
  };
}

function applyShiftCycleIfChanged(sim: HubRoutinesSim, nextShift: HubShiftCycle): void {
  if (sim.shiftCycle === nextShift) return;
  sim.shiftCycle = nextShift;
  for (const npc of sim.npcs) {
    npc.shiftCycle = nextShift;
    const schedule = resolveSchedule(npc.id, nextShift, sim.customSchedules);
    npc.waypoints = schedule.waypoints;
    npc.moveSpeed = schedule.moveSpeed;
    npc.waypointIndex = 0;
    const wp = npc.waypoints[0] as HubWaypoint;
    npc.x = wp.x;
    npc.z = wp.z;
    npc.dwellRemainingS = wp.dwellS;
    npc.state = 'dwelling';
    npc.paused = false;
    npc.locomotionVehicle.position.set(wp.x, 0, wp.z);
    npc.locomotionVehicle.velocity.set(0, 0, 0);
    npc.locomotionVehicle.maxSpeed = schedule.moveSpeed;
    npc.locomotionVehicle.maxForce = schedule.moveSpeed * 4.5;
    npc.arriveBehavior.active = false;
    npc.arriveBehavior.target.set(wp.x, 0, wp.z);
    const yaw = normalizeYaw(wp.yaw);
    npc.facingYaw = yaw;
    npc.targetYaw = yaw;
    npc.facingVehicle.position.set(wp.x, 0, wp.z);
    npc.facingVehicle.velocity.set(Math.sin(yaw), 0, Math.cos(yaw));
  }
}

function steerFacingTarget(npc: HubRoutineNpcRuntime, desiredYaw: number): void {
  npc.targetYaw = normalizeYaw(desiredYaw);
  let dirX = Math.sin(npc.targetYaw);
  let dirZ = Math.cos(npc.targetYaw);

  // Prevent collinear 180-degree steering collapse with a deterministic lateral bias.
  const vx = npc.facingVehicle.velocity.x;
  const vz = npc.facingVehicle.velocity.z;
  const vLen = Math.hypot(vx, vz);
  if (vLen > 1e-5) {
    const dot = (vx / vLen) * dirX + (vz / vLen) * dirZ;
    if (dot < -0.96) {
      const perpX = -dirZ * npc.turnSide * 0.35;
      const perpZ = dirX * npc.turnSide * 0.35;
      const nudgedLen = Math.hypot(dirX + perpX, dirZ + perpZ) || 1;
      dirX = (dirX + perpX) / nudgedLen;
      dirZ = (dirZ + perpZ) / nudgedLen;
    }
  }

  npc.facingVehicle.position.set(npc.x, 0, npc.z);
  npc.seekBehavior.target.set(npc.x + dirX * 2, 0, npc.z + dirZ * 2);
}

function stepSingleTick(
  sim: HubRoutinesSim,
  playerX: number,
  playerZ: number,
  kband: HubKband,
  emitted: HubRoutineBarkEvent[],
): void {
  const dt = HUB_ROUTINE_CONSTANTS.fixedStepS;
  sim.tick += 1;

  const evalResults: RoutineSutraEval[] = [];
  markUsed('@yantra-core/sutra');

  for (const npc of sim.npcs) {
    if (npc.barkTimer > 0) {
      npc.barkTimer = Math.max(0, npc.barkTimer - dt);
    }
    if (npc.barkCooldown > 0) {
      npc.barkCooldown = Math.max(0, npc.barkCooldown - dt);
    }

    const dxP = playerX - npc.x;
    const dzP = playerZ - npc.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    npc.distanceToPlayer = distToPlayer;
    npc.inProximity = distToPlayer <= sim.proximityRadius;

    const evalState: RoutineSutraEval = {
      state: 'moving',
      paused: false,
      facePlayer: false,
      triggerBark: false,
    };

    hubRoutineSutraTree.tick(
      {
        inProximity: npc.inProximity,
        singleWaypoint: npc.waypoints.length <= 1,
        dwellRemainingS: npc.dwellRemainingS,
        barkTimer: npc.barkTimer,
        barkCooldown: npc.barkCooldown,
      },
      evalState,
    );

    npc.state = evalState.state;
    npc.paused = evalState.paused;
    evalResults.push(evalState);

    const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;

    if (evalState.state === 'moving') {
      npc.arriveBehavior.active = true;
      npc.arriveBehavior.target.set(wp.x, 0, wp.z);
      npc.locomotionVehicle.position.set(npc.x, 0, npc.z);
    } else {
      npc.arriveBehavior.active = false;
      npc.locomotionVehicle.position.set(npc.x, 0, npc.z);
      npc.locomotionVehicle.velocity.set(0, 0, 0);
    }

    let desiredYaw = wp.yaw;
    if (evalState.facePlayer) {
      desiredYaw = distToPlayer > 1e-4 ? Math.atan2(dxP, dzP) : npc.facingYaw;
    } else if (evalState.state === 'moving') {
      const dxW = wp.x - npc.x;
      const dzW = wp.z - npc.z;
      if (Math.hypot(dxW, dzW) > 1e-4) {
        desiredYaw = Math.atan2(dxW, dzW);
      }
    }

    steerFacingTarget(npc, desiredYaw);
  }

  markUsed('yuka');
  sim.entityManager.update(dt);

  for (let i = 0; i < sim.npcs.length; i++) {
    const npc = sim.npcs[i] as HubRoutineNpcRuntime;
    const evalState = evalResults[i] as RoutineSutraEval;
    const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;

    if (evalState.state === 'moving') {
      npc.x = npc.locomotionVehicle.position.x;
      npc.z = npc.locomotionVehicle.position.z;

      const distToWp = Math.hypot(wp.x - npc.x, wp.z - npc.z);
      if (distToWp <= HUB_ROUTINE_CONSTANTS.arriveTolerance) {
        npc.x = wp.x;
        npc.z = wp.z;
        npc.locomotionVehicle.position.set(wp.x, 0, wp.z);
        npc.locomotionVehicle.velocity.set(0, 0, 0);
        npc.arriveBehavior.active = false;
        npc.dwellRemainingS = wp.dwellS;
        npc.state = 'dwelling';
      }
    } else if (evalState.state === 'dwelling' && npc.waypoints.length > 1) {
      npc.dwellRemainingS = Math.max(0, npc.dwellRemainingS - dt);
      if (npc.dwellRemainingS <= 0) {
        npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
      }
    }

    // Update smooth facingYaw from facingVehicle unit velocity.
    npc.facingVehicle.position.set(npc.x, 0, npc.z);
    const fSpeed = Math.hypot(npc.facingVehicle.velocity.x, npc.facingVehicle.velocity.z);
    if (fSpeed > 1e-6) {
      npc.facingVehicle.velocity.set(
        npc.facingVehicle.velocity.x / fSpeed,
        0,
        npc.facingVehicle.velocity.z / fSpeed,
      );
      npc.facingYaw = Math.atan2(npc.facingVehicle.velocity.x, npc.facingVehicle.velocity.z);
    } else {
      npc.facingVehicle.velocity.set(Math.sin(npc.targetYaw), 0, Math.cos(npc.targetYaw));
      npc.facingYaw = npc.targetYaw;
    }

    if (evalState.triggerBark) {
      const barkText = generateRoutineBark(sim.seed, npc.id, npc.barkCount, kband);
      npc.lastBark = barkText;
      npc.lastBarkKband = kband;
      npc.lastBarkTick = sim.tick;
      npc.barkCount += 1;
      npc.barkTimer = HUB_ROUTINE_CONSTANTS.barkDurationS;
      npc.barkCooldown = sim.barkCooldownS;

      const event: HubRoutineBarkEvent = Object.freeze({
        npcId: npc.id,
        category: npc.category,
        displayName: npc.displayName,
        text: barkText,
        kband,
        tick: sim.tick,
        x: npc.x,
        z: npc.z,
      });
      emitted.push(event);
    }
  }
}

/**
 * Advances Outpost-04 living NPC routines in deterministic `1/60 s` fixed steps.
 * Returns all cooldown-gated proximity barks emitted during this call.
 */
export function stepHubRoutines(
  sim: HubRoutinesSim,
  input: StepHubRoutinesInput,
): readonly HubRoutineBarkEvent[] {
  if (input.shiftCycle !== undefined) {
    applyShiftCycleIfChanged(sim, input.shiftCycle);
  }

  const dt = input.dt ?? HUB_ROUTINE_CONSTANTS.fixedStepS;
  if (!Number.isFinite(dt) || dt <= 0) {
    return Object.freeze([]);
  }

  const kband: HubKband = input.kband ?? computeKband(input.know ?? 0);
  const steps =
    dt <= HUB_ROUTINE_CONSTANTS.fixedStepS + 1e-6 ? 1 : Math.round(dt / HUB_ROUTINE_CONSTANTS.fixedStepS);
  const emitted: HubRoutineBarkEvent[] = [];

  for (let i = 0; i < steps; i++) {
    stepSingleTick(sim, input.playerX, input.playerZ, kband, emitted);
  }

  sim.recentBarks = emitted;
  return Object.freeze(emitted);
}

/**
 * Returns a deeply frozen, timestamp-free snapshot of the Outpost-04 living NPC routines simulation.
 */
export function snapshotHubRoutines(sim: HubRoutinesSim): HubRoutinesSnapshot {
  const npcs = Object.freeze(
    sim.npcs.map((npc) => {
      const wp = npc.waypoints[npc.waypointIndex] as HubWaypoint;
      return Object.freeze({
        id: npc.id,
        category: npc.category,
        displayName: npc.displayName,
        shiftCycle: npc.shiftCycle,
        x: npc.x,
        z: npc.z,
        facingYaw: npc.facingYaw,
        targetYaw: npc.targetYaw,
        distanceToPlayer: npc.distanceToPlayer,
        inProximity: npc.inProximity,
        paused: npc.paused,
        state: npc.state,
        activity: npc.paused ? 'attending_k04' : wp.activity,
        waypointIndex: npc.waypointIndex,
        waypointCount: npc.waypoints.length,
        dwellRemainingS: npc.dwellRemainingS,
        barkCooldown: npc.barkCooldown,
        barkTimer: npc.barkTimer,
        barkCount: npc.barkCount,
        lastBark: npc.lastBark,
        lastBarkKband: npc.lastBarkKband,
        lastBarkTick: npc.lastBarkTick,
      });
    }),
  );

  return Object.freeze({
    seed: sim.seed,
    tick: sim.tick,
    elapsedS: sim.tick * HUB_ROUTINE_CONSTANTS.fixedStepS,
    shiftCycle: sim.shiftCycle,
    npcs,
    recentBarks: Object.freeze([...sim.recentBarks]),
  });
}

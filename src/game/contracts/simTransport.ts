/**
 * Transport-agnostic simulation seam (`src/game/contracts/simTransport.ts`).
 *
 * Isolates client/HUD interaction with `src/sim/` behind a minimal command + frame-step +
 * readonly-snapshot boundary so local execution (`LocalSimTransport`) can later swap to a
 * remote server transport (hybrid offline/online) without rewriting HUD code.
 */
import type { CommandResult, TickResult } from '../../shared/input';
import { transactHub } from '../../sim/commands';
import { createSim, destroySim } from '../../sim/create';
import { isDebugCommand } from '../../sim/debugSandbox';
import { placeName } from '../../sim/level';
import { createWorldObserver, type WorldObservation } from '../../sim/observations';
import { type ExtendedSaveData, type SaveExtras, toSave } from '../../sim/save';
import { step } from '../../sim/step';
import {
  type ChassisProfileId,
  getActiveChassisProfile,
  repairSignatures,
  type SimInternal,
  signForBeat,
} from '../../sim/systems';
import type { Actions, Command } from '../../sim/world/actions';
import type { SimEvent } from '../../sim/world/events';
import type { Sim, SimOptions } from '../../sim/world/sim';
import { Enemy, type FlowState, Health, Inventory, IsPlayer, Player, Run } from '../../sim/world/traits';

export type SimTransportMode = 'local' | 'remote';

/**
 * Serializable, plain-data readonly projection of simulation state required by the HUD.
 * Contains only JSON-safe primitives so it can cross local or remote transport boundaries verbatim.
 */
export interface SimHudReadonlySnapshot {
  readonly flow: FlowState;
  readonly level: number;
  readonly xp: number;
  readonly xpNext: number;
  readonly hp: number;
  readonly hpMax: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly stims: number;
  readonly zoneName: string;
  readonly floor: number;
  readonly totalFloors: number;
  readonly bossActive: boolean;
  readonly finaleBossDefeated: boolean;
  readonly chassisProfileId: ChassisProfileId;
}

/** Alias matching the transport contract name for direct consumers of `simTransport.ts`. */
export type HudReadonlySnapshot = SimHudReadonlySnapshot;

/** Transport-agnostic boundary between client/HUD layers and simulation execution. */
export interface SimTransport {
  readonly mode: SimTransportMode;
  /** Trusted game and review queue. Never accepts raw panel input. */
  dispatchCommand(cmd: Command): void;
  /** Trusted story callbacks, deliberately separate from player commands. */
  storyBeat(beatId: string): boolean;
  restoreStory(seen: ReadonlySet<string>): void;
  transact(cmd: Command, receive?: (event: SimEvent) => void): CommandResult;
  save(extras?: SaveExtras): ExtendedSaveData;
  advance(actions: Actions, dt?: number): TickResult<SimEvent>;
  stepFrame(actions: Actions, dt?: number): readonly SimEvent[];
  getHudSnapshot(): HudReadonlySnapshot;
  getWorldSnapshot(): WorldObservation;
  dispose(): void;
}

export interface LocalSimTransportOptions {
  /** Optional resolver for zone display name (defaults to `placeName(run.scene, run.depth)`). */
  readonly resolveZoneName?: (sim: Sim) => string;
  /** Optional resolver for active floor & total floor counts (defaults to `run.depth`). */
  readonly resolveFloors?: (sim: Sim) => { readonly floor: number; readonly totalFloors: number };
}

type SimWithProgressionExtensions = Sim & {
  readonly finaleBossDefeated?: boolean;
};

const EMPTY_EVENTS: readonly SimEvent[] = Object.freeze([]);

function hasActiveBoss(sim: Sim): boolean {
  for (const entity of sim.world.query(Enemy, Health)) {
    const enemy = entity.get(Enemy);
    const health = entity.get(Health);
    if (!enemy || !health) continue;
    if (health.hp <= 0 || enemy.state === 'dead') continue;
    const isBoss = enemy.kind === 'understudy' || Boolean((enemy as { boss?: boolean }).boss);
    if (isBoss && (enemy.awake || health.hp < health.max)) {
      return true;
    }
  }
  return false;
}

function projectHudSnapshot(sim: Sim, options?: LocalSimTransportOptions): HudReadonlySnapshot {
  const r = sim.world.get(Run);
  const inv = sim.world.get(Inventory);
  const playerEntity = sim.world.queryFirst(IsPlayer, Player, Health);
  const playerTrait = playerEntity?.get(Player);
  const healthTrait = playerEntity?.get(Health);

  const scene = r?.scene ?? 'hub';
  const depth = r?.depth ?? 0;
  const zoneName = options?.resolveZoneName
    ? options.resolveZoneName(sim)
    : placeName(scene, depth, sim.level.tilesetId);
  const resolvedFloors = options?.resolveFloors
    ? options.resolveFloors(sim)
    : (() => {
        const floor = depth > 0 ? depth : 1;
        return { floor, totalFloors: Math.max(1, floor) };
      })();

  const finaleBossDefeated = Boolean((sim as SimWithProgressionExtensions).finaleBossDefeated);

  return {
    flow: r?.flow ?? 'playing',
    level: r?.level ?? 1,
    xp: r?.xp ?? 0,
    xpNext: r?.xpNext ?? 100,
    hp: healthTrait?.hp ?? 0,
    hpMax: healthTrait?.max ?? 0,
    energy: playerTrait?.energy ?? 0,
    energyMax: playerTrait?.energyMax ?? 0,
    scrip: inv?.currencies.scrip ?? 0,
    tape: inv?.currencies.tape ?? 0,
    redactions: inv?.currencies.redactions ?? 0,
    stims: inv?.stims ?? 0,
    zoneName,
    floor: resolvedFloors.floor,
    totalFloors: resolvedFloors.totalFloors,
    bossActive: hasActiveBoss(sim),
    finaleBossDefeated,
    chassisProfileId: getActiveChassisProfile(sim),
  };
}

/**
 * Zero-overhead local `SimTransport` wrapping `step(sim, actions, dt)` in-process.
 * Reading `getHudSnapshot()` is strictly read-only and never mutates simulation state.
 * Calling `dispose()` detaches the transport without destroying the caller-owned `Sim`.
 */
export function createLocalSimTransport(sim: Sim, options?: LocalSimTransportOptions): SimTransport {
  const pendingCommands: Command[] = [];
  const commandBuf: Command[] = [];
  const eventsBuf: SimEvent[] = [];
  const tickOut: { events: readonly SimEvent[]; targetCleared: boolean } = {
    events: EMPTY_EVENTS,
    targetCleared: false,
  };
  let inputScratch: Actions | null = null;
  let disposed = false;
  let transactionId = 0;

  return {
    mode: 'local',
    getWorldSnapshot: createWorldObserver(sim),

    storyBeat(beatId) {
      return !disposed && signForBeat(sim, beatId);
    },

    restoreStory(seen) {
      if (!disposed) repairSignatures(sim, seen);
    },

    transact(cmd, receive) {
      const id = ++transactionId;
      if (disposed) return { id, ok: false };
      const offset = sim.events.length;
      const ok = transactHub(sim as SimInternal, cmd);
      for (const event of sim.events.splice(offset)) receive?.(event);
      return { id, ok };
    },

    dispatchCommand(cmd: Command): void {
      if (disposed) return;
      pendingCommands.push(cmd);
    },

    save(extras) {
      if (disposed) throw new Error('Cannot save a disposed simulation');
      return extras ? toSave(sim, extras) : toSave(sim);
    },

    advance(actions, dt) {
      if (disposed) {
        tickOut.events = EMPTY_EVENTS;
        tickOut.targetCleared = false;
        return tickOut;
      }
      commandBuf.length = 0;
      for (let i = 0; i < pendingCommands.length; i++) commandBuf.push(pendingCommands[i] as Command);
      pendingCommands.length = 0;
      const actionCmds = actions.commands;
      for (let i = 0; i < actionCmds.length; i++) commandBuf.push(actionCmds[i] as Command);
      if (!inputScratch) inputScratch = { ...actions, commands: commandBuf };
      else {
        Object.assign(inputScratch, actions);
        inputScratch.commands = commandBuf;
      }
      step(sim, inputScratch, dt);
      const evs = sim.events;
      if (evs.length === 0) {
        tickOut.events = EMPTY_EVENTS;
      } else {
        eventsBuf.length = evs.length;
        for (let i = 0; i < evs.length; i++) eventsBuf[i] = evs[i] as SimEvent;
        tickOut.events = eventsBuf;
      }
      tickOut.targetCleared = !!actions.moveTo && !inputScratch.moveTo;
      return tickOut;
    },

    stepFrame(actions, dt) {
      return this.advance(actions, dt).events;
    },

    getHudSnapshot(): HudReadonlySnapshot {
      return projectHudSnapshot(sim, options);
    },

    dispose(): void {
      disposed = true;
      pendingCommands.length = 0;
      commandBuf.length = 0;
      eventsBuf.length = 0;
    },
  };
}

const sessions = new WeakMap<Sim, SimTransport>();

/** One shared clock and transaction sequence per live world, including review sessions. */
export function localSession(sim: Sim): SimTransport {
  let session = sessions.get(sim);
  if (!session) {
    session = createLocalSimTransport(sim);
    sessions.set(sim, session);
  }
  return session;
}

/** Start or restore the world before the first review or gameplay command. */
export function startLocalSession(options: SimOptions): Sim {
  const sim = createSim(options);
  localSession(sim);
  return sim;
}

export function destroyLocalSession(sim: Sim): void {
  sessions.get(sim)?.dispose();
  sessions.delete(sim);
  destroySim(sim);
}

/** Only ordinary gameplay input may enter from a HUD control. Story and review use their own queues. */
export function playerCommands(
  enqueue: (command: Command) => void,
  purchase?: (cmd: Extract<Command, { type: 'buy' | 'buyback' }>) => void,
): (command: Command) => void {
  return (command) => {
    if (
      isDebugCommand(command) ||
      command.type === 'god_mode' ||
      command.type === 'finale' ||
      command.type === 'apply_ailment'
    )
      return;
    if (purchase && (command.type === 'buy' || command.type === 'buyback')) purchase(command);
    else enqueue(command);
  };
}

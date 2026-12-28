/**
 * Deterministic input replay recording, serialization, schema validation, and playback.
 * Pure simulation code: no DOM, renderer, wall-clock, or ambient randomness.
 */
import { z } from 'zod';
import { STATION_KINDS, THEMES, type Theme } from '../shared/worldVocab';
import { activeSector } from './content/registry';
import { type Actions, type Command, noActions } from './world/actions';
import type { Sim, SimOptions } from './world/sim';
import { Clock, Run } from './world/traits';

export const REPLAY_VERSION = 1 as const;
export const DEFAULT_MAX_REPLAY_FRAMES = 36_000;

export interface ReplayHeader {
  seed: number;
  scene: Theme;
  depth: number;
  zoneId?: string;
}

export interface ReplayFrame {
  step: number;
  actions: Actions;
}

export interface ReplayRecord {
  version: 1;
  seed: number;
  scene: Theme;
  depth: number;
  zoneId?: string;
  totalSteps: number;
  frames: ReplayFrame[];
}

export interface ReplayRecorder {
  record(step: number, actions: Actions): void;
  finish(totalSteps: number): ReplayRecord;
  frameCount(): number;
}

export interface ReplayResult<TSim extends Sim = Sim> {
  totalSteps: number;
  finalTick: number;
  sim: TSim;
}

const FiniteNumber = z.number().finite();

const MoveToSchema = z.object({
  x: FiniteNumber,
  z: FiniteNumber,
  smooth: z.boolean().optional(),
});

const CommandSchema = z.looseObject({
  type: z.string().min(1),
}) as unknown as z.ZodType<Command>;

const ReplayActionsSchema: z.ZodType<Actions> = z.object({
  moveX: FiniteNumber,
  moveZ: FiniteNumber,
  aimX: FiniteNumber,
  aimZ: FiniteNumber,
  attack: z.boolean(),
  dodge: z.boolean(),
  interact: z.boolean(),
  autoPickupScrip: z.boolean().optional(),
  openStation: z.enum(STATION_KINDS).nullable().optional(),
  skill1: z.boolean(),
  skill2: z.boolean(),
  skill3: z.boolean(),
  skill4: z.boolean(),
  waypointTravel: z.boolean().optional(),
  moveTo: MoveToSchema.nullable(),
  commands: z.array(CommandSchema),
});

export const ReplayFrameSchema: z.ZodType<ReplayFrame> = z.object({
  step: z.number().int().min(0),
  actions: ReplayActionsSchema,
});

export const ReplayRecordSchema: z.ZodType<ReplayRecord> = z
  .object({
    version: z.literal(REPLAY_VERSION),
    seed: z.number().int(),
    scene: z.enum(THEMES),
    depth: z.number().int().min(0),
    zoneId: z.string().min(1).optional(),
    totalSteps: z.number().int().min(0),
    frames: z.array(ReplayFrameSchema).max(DEFAULT_MAX_REPLAY_FRAMES),
  })
  .refine(
    (record) => {
      let prevStep = -1;
      for (let i = 0; i < record.frames.length; i++) {
        const frame = record.frames[i];
        if (!frame || frame.step <= prevStep || frame.step >= record.totalSteps) return false;
        prevStep = frame.step;
      }
      return true;
    },
    { message: 'frames must have strictly increasing step indices within [0, totalSteps)' },
  );

function moveToEqual(a: Actions['moveTo'], b: Actions['moveTo']): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.x === b.x && a.z === b.z && (a.smooth ?? false) === (b.smooth ?? false);
}

function continuousActionsEqual(a: Actions, b: Actions): boolean {
  return (
    a.moveX === b.moveX &&
    a.moveZ === b.moveZ &&
    a.aimX === b.aimX &&
    a.aimZ === b.aimZ &&
    a.attack === b.attack &&
    a.dodge === b.dodge &&
    a.interact === b.interact &&
    a.autoPickupScrip === b.autoPickupScrip &&
    (a.openStation ?? null) === (b.openStation ?? null) &&
    a.skill1 === b.skill1 &&
    a.skill2 === b.skill2 &&
    a.skill3 === b.skill3 &&
    a.skill4 === b.skill4 &&
    (a.waypointTravel ?? false) === (b.waypointTravel ?? false) &&
    moveToEqual(a.moveTo, b.moveTo)
  );
}

function cloneActions(actions: Actions): Actions {
  const cmds = actions.commands;
  const cloned: Actions = {
    moveX: actions.moveX,
    moveZ: actions.moveZ,
    aimX: actions.aimX,
    aimZ: actions.aimZ,
    attack: actions.attack,
    dodge: actions.dodge,
    interact: actions.interact,
    skill1: actions.skill1,
    skill2: actions.skill2,
    skill3: actions.skill3,
    skill4: actions.skill4,
    moveTo: actions.moveTo
      ? {
          x: actions.moveTo.x,
          z: actions.moveTo.z,
          ...(actions.moveTo.smooth !== undefined ? { smooth: actions.moveTo.smooth } : {}),
        }
      : null,
    commands: cmds && cmds.length > 0 ? structuredClone(cmds) : [],
  };
  if (actions.autoPickupScrip !== undefined) cloned.autoPickupScrip = actions.autoPickupScrip;
  if (actions.openStation !== undefined) cloned.openStation = actions.openStation;
  if (actions.waypointTravel !== undefined) cloned.waypointTravel = actions.waypointTravel;
  return cloned;
}

/** Extracts the replay header from a live simulation without leaking ECS access to game code. */
export function replayHeaderFromSim(sim: Sim): ReplayHeader {
  const clock = sim.world?.get(Clock);
  const run = sim.world?.get(Run);
  const depth = run?.depth ?? sim.level.depth ?? 0;
  const header: ReplayHeader = {
    seed: clock?.seed ?? sim.level.seed ?? 0,
    scene: run?.scene ?? sim.level.theme,
    depth,
  };
  if (sim.level.zoneId === 'zone0_prologue' || sim.level.zoneId === 'wet_room_finale') {
    header.zoneId = sim.level.zoneId;
  } else if (activeSector(sim)) {
    const zoneId = sim.level.zoneId ?? sim.level.tilesetId;
    if (zoneId) header.zoneId = zoneId;
  } else if (sim.level.zoneId && depth > 0) {
    header.zoneId = sim.level.zoneId;
  }
  return header;
}

/**
 * Delta-encoding replay recorder. Appends a frame only when continuous actions differ from the
 * previous recorded frame or when one-shot `commands` are present.
 */
export function createReplayRecorder(
  header: ReplayHeader,
  maxFrames = DEFAULT_MAX_REPLAY_FRAMES,
): ReplayRecorder {
  const cap = Math.max(0, Math.min(DEFAULT_MAX_REPLAY_FRAMES, Math.floor(maxFrames)));
  const frames: ReplayFrame[] = [];
  let lastContinuous: Actions | null = null;

  return {
    record(step, actions) {
      if (frames.length >= cap) return;
      const hasCommands = (actions.commands?.length ?? 0) > 0;
      if (lastContinuous !== null && !hasCommands && continuousActionsEqual(lastContinuous, actions)) {
        return;
      }
      const snapshot = cloneActions(actions);
      frames.push({ step, actions: snapshot });
      lastContinuous = snapshot;
    },
    finish(totalSteps) {
      const record: ReplayRecord = {
        version: REPLAY_VERSION,
        seed: header.seed,
        scene: header.scene,
        depth: header.depth,
        totalSteps: Math.max(0, Math.floor(totalSteps)),
        frames: frames.map((frame) => ({ step: frame.step, actions: cloneActions(frame.actions) })),
      };
      if (header.zoneId) record.zoneId = header.zoneId;
      return record;
    },
    frameCount() {
      return frames.length;
    },
  };
}

export function serializeReplay(record: ReplayRecord): string {
  return JSON.stringify(record);
}

export function parseReplay(json: string): ReplayRecord {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid replay JSON: ${message}`);
  }
  const parsed = ReplayRecordSchema.safeParse(raw);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid replay record: ${detail}`);
  }
  return parsed.data;
}

/**
 * Replays steps `0 .. record.totalSteps - 1` deterministically. Holds continuous inputs between
 * delta frames and clears one-shot `commands` on subsequent steps. Caller owns `sim` lifecycle.
 */
export function runReplay<TSim extends Sim = Sim>(
  record: ReplayRecord,
  createSimFn: (opts: SimOptions) => TSim,
  stepFn: (sim: TSim, actions: Actions) => void,
  onStep?: (stepIndex: number, sim: TSim) => void,
): ReplayResult<TSim> {
  const sim = createSimFn({
    seed: record.seed,
    scene: record.scene,
    depth: record.depth,
    ...(record.zoneId !== undefined ? { zoneId: record.zoneId } : {}),
  });
  let current: Actions = noActions();
  let frameIdx = 0;
  for (let s = 0; s < record.totalSteps; s++) {
    while (frameIdx < record.frames.length && (record.frames[frameIdx]?.step ?? -1) < s) {
      frameIdx++;
    }
    const nextFrame = record.frames[frameIdx];
    if (nextFrame && nextFrame.step === s) {
      current = cloneActions(nextFrame.actions);
      frameIdx++;
    } else {
      current.commands = [];
    }
    stepFn(sim, cloneActions(current));
    onStep?.(s, sim);
  }
  const finalTick = sim.world?.get(Clock)?.tick ?? record.totalSteps;
  return { totalSteps: record.totalSteps, finalTick, sim };
}

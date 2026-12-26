import { describe, expect, test } from 'vitest';
import { createLiveReplayRecorder } from '../../../src/game/game/replayRecorder';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  createReplayRecorder,
  parseReplay,
  ReplayRecordSchema,
  replayHeaderFromSim,
  runReplay,
  serializeReplay,
} from '../../../src/sim/replay';
import { step } from '../../../src/sim/step';
import { summarize, summarizeForHooks } from '../../../src/sim/summary';
import { type Actions, noActions } from '../../../src/sim/world/actions';

describe('deterministic input replay', () => {
  // Scenario: Recorded action stream replays bit-for-bit deterministically and rejects malformed payloads
  test('records a 120-step combat/movement session with delta compression and replays bit-for-bit identically', () => {
    const totalSteps = 120;
    const liveSim = createSim({ seed: 7, scene: 'tenement' });
    let liveSummary: ReturnType<typeof summarize>;
    let liveHookSnapshot: ReturnType<typeof summarizeForHooks>;
    let serialized: string;
    let recordedFramesCount = 0;

    try {
      const recorder = createReplayRecorder(replayHeaderFromSim(liveSim));
      const a: Actions = noActions();
      const startX = liveSim.level.start.x;
      const startZ = liveSim.level.start.z;

      for (let i = 0; i < totalSteps; i++) {
        if (i < 30) {
          a.moveX = 1;
          a.moveZ = 0;
          a.attack = false;
          a.aimX = startX + 4;
          a.aimZ = startZ;
        } else if (i < 60) {
          a.moveX = 0;
          a.moveZ = 1;
          a.attack = true;
          a.aimX = startX + 2;
          a.aimZ = startZ + 4;
        } else if (i < 90) {
          a.moveX = -0.5;
          a.moveZ = 0.5;
          a.attack = true;
          a.aimX = startX - 3;
          a.aimZ = startZ + 2;
        } else {
          a.moveX = 0;
          a.moveZ = -1;
          a.attack = false;
          a.aimX = startX;
          a.aimZ = startZ - 5;
        }

        a.dodge = i === 15 || i === 75;
        a.skill1 = i === 45;
        a.commands = [];
        if (i === 5) {
          a.commands.push({ type: 'spawn_enemy', kind: 'standin', count: 2, radius: 2.5 });
        }
        if (i === 50) {
          a.commands.push({ type: 'grant_currencies', scrip: 25 });
        }

        recorder.record(i, a);
        step(liveSim, a);
        // Mutate caller object after recording to verify deep-clone isolation.
        a.moveX = 999;
        a.commands.push({ type: 'full_heal' });
      }

      const record = recorder.finish(totalSteps);
      recordedFramesCount = record.frames.length;
      expect(record.version).toBe(1);
      expect(record.seed).toBe(7);
      expect(record.scene).toBe('tenement');
      expect(record.totalSteps).toBe(totalSteps);
      expect(recordedFramesCount).toBeLessThan(totalSteps);
      expect(recordedFramesCount).toBeGreaterThan(4);

      serialized = serializeReplay(record);
      liveSummary = summarize(liveSim);
      liveHookSnapshot = summarizeForHooks(liveSim);
    } finally {
      destroySim(liveSim);
    }

    const parsed = parseReplay(serialized);
    expect(parsed.frames.length).toBe(recordedFramesCount);

    const replayed = runReplay(parsed, createSim, step);
    try {
      expect(replayed.totalSteps).toBe(totalSteps);
      expect(replayed.finalTick).toBe(totalSteps);
      expect(summarize(replayed.sim)).toEqual(liveSummary);
      expect(summarizeForHooks(replayed.sim)).toEqual(liveHookSnapshot);
    } finally {
      destroySim(replayed.sim);
    }
  });

  test('parseReplay and ReplayRecordSchema reject malformed JSON, wrong version, negative totalSteps, and non-finite inputs', () => {
    expect(() => parseReplay('{not valid json')).toThrow(/Invalid replay JSON/);

    const base = {
      version: 1,
      seed: 7,
      scene: 'tenement',
      depth: 0,
      totalSteps: 10,
      frames: [{ step: 0, actions: noActions() }],
    };

    expect(() => parseReplay(JSON.stringify({ ...base, version: 2 }))).toThrow(/Invalid replay record/);
    expect(() => parseReplay(JSON.stringify({ ...base, totalSteps: -1 }))).toThrow(/Invalid replay record/);
    expect(() => parseReplay(JSON.stringify({ ...base, scene: 'unknown_scene' }))).toThrow(
      /Invalid replay record/,
    );
    expect(() =>
      parseReplay(
        JSON.stringify({
          ...base,
          frames: [{ step: 0, actions: { ...noActions(), moveX: null } }],
        }),
      ),
    ).toThrow(/Invalid replay record/);

    const nonFinite = {
      ...base,
      frames: [{ step: 0, actions: { ...noActions(), aimX: Number.NaN } }],
    };
    expect(ReplayRecordSchema.safeParse(nonFinite).success).toBe(false);

    const infiniteMove = {
      ...base,
      frames: [{ step: 0, actions: { ...noActions(), moveZ: Number.POSITIVE_INFINITY } }],
    };
    expect(ReplayRecordSchema.safeParse(infiniteMove).success).toBe(false);
  });

  test('live replay recorder is idle by default, captures when started, and resets cleanly', () => {
    const live = createLiveReplayRecorder();
    expect(live.active).toBe(false);
    expect(live.exportJson()).toBeNull();
    live.capture(0, noActions());
    expect(live.exportJson()).toBeNull();

    const sim = createSim({ seed: 11, scene: 'hub' });
    try {
      live.start(sim);
      expect(live.active).toBe(true);
      const a = noActions();
      a.moveX = 0.5;
      live.capture(0, a);
      live.capture(1, a);
      const json = live.exportJson();
      expect(json).not.toBeNull();
      const parsed = parseReplay(json as string);
      expect(parsed.seed).toBe(11);
      expect(parsed.scene).toBe('hub');
      expect(parsed.totalSteps).toBe(2);
      expect(parsed.frames.length).toBe(1);
    } finally {
      destroySim(sim);
    }

    live.reset();
    expect(live.active).toBe(false);
    expect(live.exportJson()).toBeNull();
  });
});

import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createSimPhasePipeline,
  SIM_STAGE_ORDER,
  type SimPhase,
  type SimPhaseStage,
} from '../../../src/sim/pipeline';

interface TestContext {
  log: string[];
  value: number;
}

function makePhase(
  id: string,
  stage: SimPhaseStage,
  order: number,
  logTarget?: string[],
  onDispose?: () => void,
): SimPhase<TestContext> {
  return {
    id,
    stage,
    order,
    run(ctx) {
      ctx.log.push(id);
      ctx.value += 1;
    },
    ...(onDispose || logTarget
      ? {
          dispose() {
            logTarget?.push(`dispose:${id}`);
            onDispose?.();
          },
        }
      : {}),
  };
}

describe('SimPhasePipeline', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('executes phases in strict stage, order, then lexicographical id order regardless of registration order', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    const stages: SimPhaseStage[] = [
      'pre_input',
      'commands',
      'movement',
      'ai',
      'combat',
      'status',
      'world',
      'post',
    ];

    expect(stages.map((stage) => SIM_STAGE_ORDER[stage])).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

    // Register out of stage, order, and id order.
    pipeline.register(makePhase('post-b', 'post', 10));
    pipeline.register(makePhase('combat-beta', 'combat', 0));
    pipeline.register(makePhase('combat-alpha', 'combat', 0));
    pipeline.register(makePhase('combat-early', 'combat', -5));
    pipeline.register(makePhase('pre-1', 'pre_input', 0));
    pipeline.register(makePhase('world-1', 'world', 2.5));
    pipeline.register(makePhase('ai-1', 'ai', 1));
    pipeline.register(makePhase('commands-1', 'commands', 0));
    pipeline.register(makePhase('status-1', 'status', 0));
    pipeline.register(makePhase('movement-1', 'movement', 0));
    pipeline.register(makePhase('combat-Upper', 'combat', 0));

    const expectedIds = [
      'pre-1',
      'commands-1',
      'movement-1',
      'ai-1',
      'combat-early',
      'combat-Upper',
      'combat-alpha',
      'combat-beta',
      'status-1',
      'world-1',
      'post-b',
    ];

    expect(pipeline.listPhases()).toEqual([
      { id: 'pre-1', stage: 'pre_input', order: 0 },
      { id: 'commands-1', stage: 'commands', order: 0 },
      { id: 'movement-1', stage: 'movement', order: 0 },
      { id: 'ai-1', stage: 'ai', order: 1 },
      { id: 'combat-early', stage: 'combat', order: -5 },
      { id: 'combat-Upper', stage: 'combat', order: 0 },
      { id: 'combat-alpha', stage: 'combat', order: 0 },
      { id: 'combat-beta', stage: 'combat', order: 0 },
      { id: 'status-1', stage: 'status', order: 0 },
      { id: 'world-1', stage: 'world', order: 2.5 },
      { id: 'post-b', stage: 'post', order: 10 },
    ]);

    const ctx: TestContext = { log: [], value: 0 };
    pipeline.runAll(ctx);

    expect(ctx.log).toEqual(expectedIds);
    expect(ctx.value).toBe(expectedIds.length);
  });

  test('does not re-sort on repeated runAll calls unless invalidated by register or unregister', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    pipeline.register(makePhase('b', 'world', 2));
    pipeline.register(makePhase('a', 'world', 1));

    const sortSpy = vi.spyOn(Array.prototype, 'sort');

    const ctx: TestContext = { log: [], value: 0 };
    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(1);

    pipeline.runAll(ctx);
    pipeline.runAll(ctx);
    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(1);
    expect(ctx.log).toEqual(['a', 'b', 'a', 'b', 'a', 'b', 'a', 'b']);

    // Registering invalidates the cache, so the next runAll sorts once again.
    pipeline.register(makePhase('c', 'world', 0));
    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(2);

    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(2);

    // Unregistering also invalidates the cache for the next runAll.
    expect(pipeline.unregister('b')).toBe(true);
    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(3);

    pipeline.runAll(ctx);
    expect(sortSpy).toHaveBeenCalledTimes(3);
  });

  test('rejects duplicate phase ids and invalid phase definitions without corrupting existing registrations', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    const original = makePhase('physics-step', 'movement', 1);
    pipeline.register(original);

    expect(() => pipeline.register(makePhase('physics-step', 'post', 99))).toThrow(/duplicate/i);
    expect(() => pipeline.register(makePhase('   ', 'pre_input', 0))).toThrow();
    expect(() => pipeline.register(makePhase('bad-order', 'pre_input', Number.NaN))).toThrow();
    expect(() => pipeline.register(makePhase('inf-order', 'pre_input', Number.POSITIVE_INFINITY))).toThrow();

    expect(pipeline.listPhases()).toEqual([{ id: 'physics-step', stage: 'movement', order: 1 }]);

    const ctx: TestContext = { log: [], value: 0 };
    pipeline.runAll(ctx);
    expect(ctx.log).toEqual(['physics-step']);
  });

  test('supports dynamic unregister, invokes dispose(), and handles unregister handles safely', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    const disposed: string[] = [];

    const stopA = pipeline.register(makePhase('a', 'commands', 1, disposed));
    const stopB = pipeline.register(makePhase('b', 'commands', 2, disposed));

    // Direct unregister invokes dispose once and returns true, then false if repeated.
    expect(pipeline.unregister('a')).toBe(true);
    expect(pipeline.unregister('a')).toBe(false);
    expect(pipeline.unregister('missing')).toBe(false);
    expect(disposed).toEqual(['dispose:a']);

    // Stale handle from 'a' is a no-op even after re-registering 'a'.
    const stopA2 = pipeline.register(makePhase('a', 'commands', 3, disposed));
    stopA();
    expect(disposed).toEqual(['dispose:a']);
    expect(pipeline.listPhases().map((p) => p.id)).toEqual(['b', 'a']);

    // Calling returned handle unregisters and disposes; repeating handle is idempotent.
    stopB();
    stopB();
    expect(disposed).toEqual(['dispose:a', 'dispose:b']);
    expect(pipeline.listPhases().map((p) => p.id)).toEqual(['a']);

    const ctx: TestContext = { log: [], value: 0 };
    pipeline.runAll(ctx);
    expect(ctx.log).toEqual(['a']);

    stopA2();
    expect(disposed).toEqual(['dispose:a', 'dispose:b', 'dispose:a']);
    expect(pipeline.listPhases()).toEqual([]);
  });

  test('dispose() tears down all registered phases in reverse registration order and clears the pipeline', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    const events: string[] = [];

    // Registration order: first (post) -> second (pre_input) -> third (combat) -> fourth (ai)
    // Execution order would be: second -> fourth -> third -> first
    pipeline.register(makePhase('first', 'post', 10, events));
    pipeline.register(makePhase('second', 'pre_input', 1, events));
    pipeline.register(makePhase('third', 'combat', 5, events));
    pipeline.register(makePhase('fourth', 'ai', 2, events));

    // Unregister and re-register 'second' so it becomes the most recently registered phase.
    expect(pipeline.unregister('second')).toBe(true);
    expect(events).toEqual(['dispose:second']);
    events.length = 0;

    pipeline.register(makePhase('second', 'pre_input', 1, events));

    pipeline.dispose();
    expect(events).toEqual(['dispose:second', 'dispose:fourth', 'dispose:third', 'dispose:first']);
    expect(pipeline.listPhases()).toEqual([]);

    // Pipeline is cleared; running or disposing again does nothing.
    const ctx: TestContext = { log: [], value: 0 };
    pipeline.runAll(ctx);
    expect(ctx.log).toEqual([]);

    events.length = 0;
    pipeline.dispose();
    expect(events).toEqual([]);
  });

  test('dispose() still disposes remaining phases in reverse order and clears pipeline if a dispose hook throws', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    const events: string[] = [];

    pipeline.register(makePhase('p1', 'pre_input', 0, events));
    pipeline.register(
      makePhase('p2', 'commands', 0, events, () => {
        throw new Error('boom');
      }),
    );
    pipeline.register(makePhase('p3', 'post', 0, events));

    expect(() => pipeline.dispose()).toThrow('boom');
    expect(events).toEqual(['dispose:p3', 'dispose:p2', 'dispose:p1']);
    expect(pipeline.listPhases()).toEqual([]);
  });

  test('listPhases() returns a snapshot that does not mutate internal pipeline state', () => {
    const pipeline = createSimPhasePipeline<TestContext>();
    pipeline.register(makePhase('only', 'world', 0));

    const snapshot = pipeline.listPhases() as { id: string; stage: SimPhaseStage; order: number }[];
    snapshot.push({ id: 'injected', stage: 'post', order: 99 });
    if (snapshot[0]) {
      snapshot[0].id = 'mutated';
    }

    expect(pipeline.listPhases()).toEqual([{ id: 'only', stage: 'world', order: 0 }]);
  });
});

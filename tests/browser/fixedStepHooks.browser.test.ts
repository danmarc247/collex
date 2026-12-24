import { afterEach, expect, test, vi } from 'vitest';
import { createScreenFeedback } from '../../src/game/game/screenFeedback';
import { createSimSteps } from '../../src/game/game/simSteps';
import { createTestHooks } from '../../src/game/game/testHooks';
import { createSim, destroySim } from '../../src/sim/create';
import { applyAilmentBuildup } from '../../src/sim/systems/ailments';
import { getSkillLoadout } from '../../src/sim/systems/skills';
import { type Command, noActions } from '../../src/sim/world/actions';

const sims: ReturnType<typeof createSim>[] = [];
afterEach(() => {
  for (const sim of sims.splice(0)) destroySim(sim);
});
function session(fatalSignal?: AbortSignal) {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
  sims.push(sim);
  const queue: Command[] = [];
  const present = vi.fn(),
    setNamed = vi.fn();
  const hubAccess = { openNearStation: () => false, levelChanged: vi.fn() };
  const steps = createSimSteps({
    sim,
    queue,
    hubAccess,
    persist: vi.fn(),
    modules: { narrator: null },
    terminal: { tryActivate: () => false },
    levels: { travelling: false, travel: vi.fn() },
  });
  const hooks = createTestHooks({
    fatalSignal,
    store: { getState: () => ({ collapsePhase: 'idle' }) },
    sim,
    steps,
    present,
    rig: { setNamed },
    hero: { at: () => ({ x: 0, z: 0 }) },
    levels: { rebuilding: false },
    playerInput: { takeSkills: vi.fn() },
    hubAccess,
    autoplay: { enabled: false },
    flow: { state: 'playing' },
    viewport: { scale: 1 },
    scene: { traverse: () => {} },
    pipeline: { samples: 0 },
    renderer: {
      info: { memory: { geometries: 0, textures: 0 }, render: { calls: 0, drawCalls: 0, triangles: 0 } },
      getDrawingBufferSize: () => ({ x: 1, y: 1 }),
      getPixelRatio: () => 1,
    },
    backend: 'webgl',
  } as unknown as Parameters<typeof createTestHooks>[0]);
  return { hooks, steps, queue, present, setNamed, sim };
}
// Scenario: Exact stepping
test('step(120) advances exactly 120 ticks without presenting', () => {
  const { hooks, present } = session();
  const before = hooks.snapshot().tick;
  hooks.step(120);
  expect(hooks.snapshot().tick - before).toBe(120);
  expect(present).not.toHaveBeenCalled();
});
test('a frame advances one tick and presents exactly once', async () => {
  const { hooks, present } = session();
  const before = hooks.snapshot().tick;
  await hooks.frame();
  expect(hooks.snapshot().tick - before).toBe(1);
  expect(present).toHaveBeenCalledExactlyOnceWith(1, 1 / 60);
});
test('two seconds of idle browser time advance no simulation tick', async () => {
  const { hooks, present } = session();
  const before = hooks.snapshot();
  await new Promise((resolve) => setTimeout(resolve, 2000));
  expect(hooks.snapshot()).toEqual(before);
  expect(present).not.toHaveBeenCalled();
});
// Scenario: Same steps, same snapshot
test('fresh simulations produce identical snapshots across different frame times', async () => {
  const run = async () => {
    const { hooks } = session();
    hooks.setActions({ moveX: 1 });
    hooks.step(45);
    await hooks.frame();
    return hooks.snapshot();
  };
  expect(await run()).toEqual(await run());
});
// Scenario: Unknown name
test('unknown camera rejects before any view mutation or frame', async () => {
  const { hooks, setNamed, present } = session();
  await expect(hooks.setCamera('not-a-view')).rejects.toThrow('unknown camera: not-a-view');
  await expect(hooks.setCamera('sideways')).rejects.toThrow('unknown camera: sideways');
  expect(setNamed).not.toHaveBeenCalled();
  expect(present).not.toHaveBeenCalled();
});
test('Dodge fires once: a dodge set through the hook starts exactly one dodge', () => {
  const { hooks } = session();
  hooks.setActions({ dodge: true });
  let dodges = 0;
  let dodging = false;
  // Long enough for the dodge to end and cool down, so that a held flag would start a second one.
  for (let i = 0; i < 180; i++) {
    hooks.step(1);
    const now = hooks.snapshot().player?.state === 'dodge';
    if (now && !dodging) dodges++;
    dodging = now;
  }
  expect(dodges).toBe(1);
});
test('the three queued commands are consumed once', () => {
  const { steps, queue } = session();
  queue.push({ type: 'pickup_item' }, { type: 'pickup_item' }, { type: 'pickup_item' });
  const a = noActions();
  steps.run(a);
  expect(queue).toEqual([]);
  expect(a.commands).toEqual([]);
});
test('test mode ignores boss death feedback and preserves the next 30 simulation steps', async () => {
  const replay = async (withDeath: boolean) => {
    const { hooks, present } = session();
    const addShake = vi.fn();
    const feedback = createScreenFeedback({ rig: { addShake }, reducedMotion: () => false, testMode: true });
    present.mockImplementationOnce(() =>
      feedback.handle(
        withDeath ? [{ type: 'death', entity: 17, kind: 'understudy', x: 1, z: 2, elite: true }] : [],
      ),
    );
    await hooks.frame();
    expect(present).toHaveBeenCalledOnce();
    expect(addShake).not.toHaveBeenCalled();
    expect(feedback.holds(1 / 60)).toBe(false);
    const before = hooks.snapshot().tick;
    hooks.setActions({ moveX: 1 });
    hooks.step(30);
    expect(hooks.snapshot().tick - before).toBe(30);
    return hooks.snapshot();
  };
  expect(await replay(true)).toEqual(await replay(false));
});

test('device loss cancels a pending benchmark frame without advancing simulation', async () => {
  const controller = new AbortController();
  const { hooks, present } = session(controller.signal);
  const before = hooks.snapshot().tick;
  const cancelled = vi.spyOn(window, 'cancelAnimationFrame');
  try {
    const pending = hooks.bench(3);
    const failure = new Error('device lost');
    controller.abort(failure);
    await expect(pending).rejects.toBe(failure);
    expect(cancelled).toHaveBeenCalledOnce();
    await expect(hooks.bench(0)).rejects.toBe(failure);
    await expect(hooks.frame()).rejects.toBe(failure);
    expect(() => hooks.step(5)).toThrow('device lost');
    expect(hooks.snapshot().tick).toBe(before);
    expect(present).not.toHaveBeenCalled();
  } finally {
    cancelled.mockRestore();
  }
});

test.each(['bench', 'frame', 'setCamera'] as const)('loss during presentation rejects %s', async (method) => {
  const controller = new AbortController();
  const { hooks, present } = session(controller.signal);
  present.mockImplementationOnce(() => controller.abort(new Error('renderer unavailable')));
  const run =
    method === 'bench' ? hooks.bench(1) : method === 'frame' ? hooks.frame() : hooks.setCamera('top');
  await expect(run).rejects.toThrow('renderer unavailable');
  expect(present).toHaveBeenCalledOnce();
});

test('debug snapshots copy active skill slots, hit lists and ailment timers', () => {
  const { hooks, sim } = session();
  const live = getSkillLoadout(sim);
  live.slots[0].skillId = 'arc_discharge';
  live.slots[0].cooldownSteps = 37;
  live.hitEntities.push(12);
  applyAilmentBuildup(sim, 'burn', 120, 'test');
  const first = hooks.snapshot().player;
  if (!first) throw new Error('Missing K-04');
  expect(first.activeSkills.slots[0]).toMatchObject({ skillId: 'arc_discharge', cooldownSteps: 37 });
  expect(first.ailments.burn.active).toBe(true);
  first.activeSkills.slots[0].cooldownSteps = 0;
  first.activeSkills.hitEntities.length = 0;
  const second = hooks.snapshot().player;
  expect(second?.activeSkills.slots[0].cooldownSteps).toBe(37);
  expect(second?.activeSkills.hitEntities).toEqual([12]);
  expect(second?.ailments.burn.remainingSteps).toBeGreaterThan(0);
});

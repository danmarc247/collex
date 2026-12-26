/** Scenarios that need the real game in Chromium on WebGL 2. */
import Stats from 'stats-gl';
import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { loadViews } from '../../src/game/boot/registry';
import { createGame } from '../../src/game/game';
import type { Game, GameOptions } from '../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { ensureBuiltInSectorsRegistered } from '../../src/sim/sectors/registerBuiltInSectors';
import { Npc, Player, Position, PrevPosition } from '../../src/sim/world/traits';
import { type LiveGame, withLiveGame } from './fixtures/liveGame';

/** The game with the options of one page address, and no modules but the level and actor views. */
async function withGame(
  options: Partial<GameOptions>,
  check: (game: Game, hud: HTMLElement) => Promise<void>,
): Promise<void> {
  ensureBuiltInSectorsRegistered();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:320px;height:180px';
  const hud = document.createElement('div');
  document.body.append(canvas, hud);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  let game: Game | undefined;
  try {
    await renderer.init();
    const views = await loadViews({ warn: () => {} });
    game = await createGame({
      canvas,
      hudRoot: hud,
      renderer,
      backend: 'webgl2',
      testMode: false,
      useSaves: false,
      seed: 7,
      scene: 'hub',
      settings: { ...DEFAULT_SETTINGS },
      rawSave: undefined,
      loadedSlot: null,
      modules: { audio: null, narrator: null, views },
      showFps: false,
      quality: 'low',
      onFatal: (reason) => {
        throw reason;
      },
      ...options,
    });
    await check(game, hud);
  } finally {
    game?.dispose();
    renderer.dispose();
    canvas.remove();
    hud.remove();
  }
}

const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
};

// Scenario: Normal URL
// Scenario: Normal boot
test('without ?test=1 the title menu has its first button focused and the stats overlay is updated', async () => {
  // Files share one storage: a character that another file left would take the focus.
  localStorage.clear();
  const update = vi.spyOn(Stats.prototype, 'update');
  try {
    await withGame({}, async (game, hud) => {
      expect(game.snapshot().flow).toBe('title');
      await vi.waitFor(() =>
        expect(document.activeElement?.getAttribute('data-testid')).toBe('roster-create-0'),
      );
      expect(hud.contains(document.activeElement)).toBe(true);
      await vi.waitFor(() => expect(document.querySelector('[data-testid=stats-overlay]')).not.toBeNull());
      const overlay = document.querySelector<HTMLElement>('[data-testid=stats-overlay]');
      expect(overlay?.style).toMatchObject({ position: 'fixed', right: '12px', bottom: '12px' });
      expect(overlay?.style.display).not.toBe('none');
      const calls = update.mock.calls.length;
      await frames(3);
      expect(update.mock.calls.length).toBeGreaterThan(calls);
    });
  } finally {
    update.mockRestore();
  }
});

// Scenario: Option off
test('the FPS readout shows the frame rate only when the game option showFps is on', async () => {
  for (const showFps of [false, true])
    await withGame({ showFps }, async (_, hud) => {
      const fps = () => hud.querySelector<HTMLElement>('.fps');
      if (showFps) await vi.waitFor(() => expect(fps()?.textContent).toMatch(/^\d+ fps$/));
      else await frames(10);
      expect(fps()?.hidden).toBe(!showFps);
    });
});

// Scenario: Test URL
test('with ?test=1 the flow is playing at once and no stats overlay is mounted', async () => {
  await withGame({ testMode: true }, async (game) => {
    expect(game.snapshot().flow).toBe('playing');
    await frames(3);
    expect(document.querySelector('[data-testid=stats-overlay]')).toBeNull();
  });
});

// Scenario: Collapse preview
test('?collapse=1 starts play and runs the collapse at once', async () => {
  await withGame({ testMode: true, testTitle: true, collapsePreview: true }, async (game, hud) => {
    expect(game.snapshot().flow).toBe('playing');
    await game.frame();
    expect(hud.querySelector('[data-collapse]')?.getAttribute('data-collapse')).toBe('on');
  });
});

// Scenario: Snapshot content
test('a snapshot holds the simulation summary, flow, backend, draw calls and triangles, no timing', async () => {
  await withLiveGame('hub', async ({ game }) => {
    const snapshot = game.snapshot();
    expect(snapshot).toMatchObject({ seed: 7, tick: 1, scene: 'hub', flow: 'playing', backend: 'webgl2' });
    expect(snapshot.drawCalls).toBeGreaterThan(0);
    expect(snapshot.triangles).toBeGreaterThan(0);
    const names: string[] = [];
    JSON.stringify(snapshot, (key, value) => {
      names.push(key);
      return value;
    });
    expect(
      names.filter((key) => /Ms$|Millis/.test(key) || /fps|frameTime|timestamp|elapsed/i.test(key)),
    ).toEqual([]);
  });
});

// Scenario: Idle page
test('a test-mode game that nothing steps keeps its tick while frames pass', async () => {
  await withLiveGame('hub', async ({ game }) => {
    const before = game.snapshot().tick;
    await frames(20);
    expect(game.snapshot().tick).toBe(before);
  });
});

// Scenario: Probe
test('probe names the nearest living enemy, every station with its distance, the exit and the open station', async () => {
  await withLiveGame('tenement', async ({ game, sim }) => {
    const probe = game.probe();
    const hero = game.snapshot().player;
    if (!hero) throw new Error('missing hero');
    expect(probe.enemy).toMatchObject({ awake: expect.any(Boolean) });
    expect(probe.enemy?.dist).toBeCloseTo(
      Math.hypot((probe.enemy?.x ?? 0) - hero.x, (probe.enemy?.z ?? 0) - hero.z),
      0,
    );
    expect(probe.stations).toHaveLength(sim.level.stations.length);
    for (const s of probe.stations) expect(s.dist).toBeCloseTo(Math.hypot(s.x - hero.x, s.z - hero.z), 0);
    expect(probe.exitOpen).toBe(false);
    expect(probe.openStation).toBeNull();
  });
});

/** Every object from `node` up to the scene is visible. */
const drawn = (node: THREE.Object3D): boolean => node.visible && (!node.parent || drawn(node.parent));

async function place(live: LiveGame, x: number, z: number): Promise<void> {
  const hero = live.sim.world.queryFirst(Player, Position);
  hero?.set(Position, { x, z });
  hero?.set(PrevPosition, { x, z });
  await live.game.frame();
}

// Scenario: Reading the terminal
test('while the terminal is read, K-04 and crew within 3 m are not drawn, and they are back after', async () => {
  await withLiveGame('hub', async (live) => {
    const { game, sim, scene } = live;
    const terminal = game.probe().worldTerminal;
    if (!terminal) throw new Error('no terminal');
    // A crew member beside the terminal.
    const npc = sim.world.queryFirst(Npc);
    const pose = npc?.get(Npc);
    if (!npc || !pose) throw new Error('no crew');
    npc.set(Npc, { ...pose, x: terminal.x + 1, z: terminal.z + 1 });
    await place(live, terminal.x, terminal.z + 1.6);
    const body = scene.getObjectByName('k04_body');
    const crew = scene.getObjectByName('hub_npcs')?.children ?? [];
    if (!body) throw new Error('no hero figure');
    const visibleCrew = () => crew.filter(drawn);
    const before = visibleCrew();
    const near = () => {
      const at = game.snapshot().player;
      if (!at) throw new Error('no hero');
      return before.filter((c) => {
        const p = c.getWorldPosition(new THREE.Vector3());
        return Math.hypot(p.x - at.x, p.z - at.z) <= 3;
      });
    };
    expect(drawn(body)).toBe(true);
    expect(near().length).toBeGreaterThan(0);

    game.setActions({ interact: true });
    await game.frame();
    expect(game.probe().worldTerminal?.captured).toBe(true);
    await game.frame();
    expect(drawn(body)).toBe(false);
    for (const c of near()) expect(drawn(c)).toBe(false);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
    await game.frame();
    await game.frame();
    expect(game.probe().worldTerminal?.captured).toBe(false);
    expect(drawn(body)).toBe(true);
    expect(visibleCrew()).toEqual(before);
  });
});

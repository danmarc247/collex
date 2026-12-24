import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { INSPECTION_PAD_SPOT } from '../../../src/game/contracts/inspectionPad';
import { TELEMETRY_WALL_SPOT } from '../../../src/game/contracts/telemetryWall';
import { createHubAccess, type HubAccess } from '../../../src/game/game/hubAccess';
import { createHudStore, type Hud } from '../../../src/game/hud';
import { createSim, destroySim } from '../../../src/sim/create';
import { deployPrologueZone0, travelToSectorHub } from '../../../src/sim/systems/flow';
import { loadLevel } from '../../../src/sim/systems/flowState';
import type { SimInternal } from '../../../src/sim/systems/internal';
import type { Command } from '../../../src/sim/world/actions';
import { createShiftIntro } from '../../../src/sim/world/shiftIntro';
import type { Sim } from '../../../src/sim/world/sim';
import { Player, Position, Run } from '../../../src/sim/world/traits';
import { must } from '../sim/helpers';

describe('stations and shortcuts of the outpost', () => {
  let sim: Sim;
  let access: HubAccess;
  let captured = false;
  const commands: Command[] = [];
  let talk: object | null = null;
  const store = createHudStore();
  const hud = {
    capturesInput: () => false,
    setOutpostPanelCallbacks: vi.fn(),
    toggleCalibrationBench: vi.fn(),
    updateCalibrationBench: vi.fn(),
    toggleStash: vi.fn(),
    toggleBounties: vi.fn(),
    toggleTelemetryWall: vi.fn(),
    toggleInventory: vi.fn(),
  };
  const press = (code: string) =>
    window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }));

  beforeEach(() => {
    vi.stubGlobal('window', new EventTarget());
    captured = false;
    talk = null;
    commands.length = 0;
    store.setState({ openStation: null });
    sim = createSim({ seed: 7, scene: 'hub' });
    access = createHubAccess({
      sim,
      hud: hud as unknown as Hud,
      store,
      modules: { audio: null, narrator: { conversation: () => talk, resume: () => talk !== null } as never },
      known: { seenBeatIds: ['beat'] },
      command: (cmd) => commands.push(cmd),
      bark: () => {},
      inputCaptured: () => captured,
      persist: () => {},
    });
  });
  afterEach(() => {
    access.dispose();
    destroySim(sim);
    vi.unstubAllGlobals();
  });

  test('a fresh arrival follows Kroll and Pell through the real station router', () => {
    sim.shiftIntro = createShiftIntro();
    deployPrologueZone0(sim);
    travelToSectorHub(sim, 'projection_sanctuary');
    expect(sim.shiftIntro?.beat).toBe('kroll_briefing');
    press('KeyB');
    expect(sim.shiftIntro?.beat).toBe('gear_draw');
    press('KeyV');
    expect(sim.shiftIntro?.beat).toBe('gate_deploy');
  });

  test('the Foundry guides a new campaign once and never a direct arrival', () => {
    const enter = (depth: number) => loadLevel(sim as SimInternal, 'hub', depth);
    sim.shiftIntro = createShiftIntro();
    deployPrologueZone0(sim);
    enter(0);
    press('KeyB');
    press('KeyV');
    loadLevel(sim as SimInternal, 'tenement', 1);
    expect(sim.shiftIntro.complete).toBe(true);
    enter(1);
    expect(sim.shiftIntro.beat).toBe('kroll_briefing');
    press('KeyB');
    expect(sim.shiftIntro.beat).toBe('gear_draw');
    press('KeyV');
    expect(sim.shiftIntro.beat).toBe('gate_deploy');
    enter(0);
    enter(1);
    expect(sim.shiftIntro.complete).toBe(true);
  });
  test('direct entry into the Foundry has no guidance', () => {
    loadLevel(sim as SimInternal, 'hub', 1);
    expect(sim.shiftIntro?.complete).toBe(true);
  });

  test('a panel stays open at its station and closes when the hero walks away or travels', () => {
    access.setPanel('merchant');
    expect(access.leftOpenPanel({ scene: 'hub', nearStation: 'merchant' })).toBe(false);
    expect(access.leftOpenPanel({ scene: 'hub', nearStation: '' })).toBe(true);
    expect(access.leftOpenPanel({ scene: 'tenement', nearStation: 'merchant' })).toBe(true);
    access.setPanel(null);
    expect(access.leftOpenPanel({ scene: 'hub', nearStation: '' })).toBe(false);
  });

  test('P delegates each cycle to the live bay before and after outpost travel', () => {
    press('KeyP');
    press('KeyP');
    expect(commands).toEqual([
      { type: 'proving_mode', mode: 'cycle' },
      { type: 'proving_mode', mode: 'cycle' },
    ]);
    access.levelChanged('hub');
    press('KeyP');
    expect(commands.at(-1)).toEqual({ type: 'proving_mode', mode: 'cycle' });
  });

  test('Outpost key bound to an action: it no longer triggers the service', () => {
    const { settings } = store.getState();
    store.setState({ settings: { ...settings, bindings: { ...settings.bindings, stim: ['KeyP'] } } });
    press('KeyP');
    expect(commands).toEqual([]);
    store.setState({ settings });
    press('KeyP');
    expect(commands).toHaveLength(1);
  });

  test('shortcuts wait while a menu is open, and are gone after dispose', () => {
    captured = true;
    press('KeyP');
    captured = false;
    access.dispose();
    press('KeyP');
    expect(commands).toEqual([]);
  });

  test('a service waits for its talk, and opens at once when the player closes the talk for later', () => {
    const atMerchant = () => {
      store.setState({ openStation: null });
      sim.world.set(Run, { ...must(sim.world.get(Run)), nearStation: 'merchant' });
      expect(access.openNearStation()).toBe(true);
      access.talkShown(talk);
      return store.getState().openStation;
    };
    talk = {};
    expect(atMerchant()).toBeNull();
    access.talkPostponed();
    access.talkShown(talk);
    expect(store.getState().openStation).toBe('merchant');

    expect(atMerchant()).toBeNull();
    talk = null;
    access.talkShown(talk);
    expect(store.getState().openStation).toBe('merchant');
  });

  test('the telemetry wall opens with the interact key in front of it, and with L in every outpost', () => {
    hud.toggleTelemetryWall.mockClear();
    expect(access.openNearStation()).toBe(false);
    press('KeyL');
    expect(hud.toggleTelemetryWall).toHaveBeenCalledTimes(1);
    sim.world.queryFirst(Player)?.set(Position, { x: TELEMETRY_WALL_SPOT.x, z: TELEMETRY_WALL_SPOT.z + 0.8 });
    expect(access.openNearStation()).toBe(true);
    expect(hud.toggleTelemetryWall).toHaveBeenCalledTimes(2);
    expect(hud.toggleTelemetryWall).toHaveBeenLastCalledWith(true);
    loadLevel(sim as SimInternal, 'hub', 2);
    press('KeyL');
    expect(hud.toggleTelemetryWall).toHaveBeenCalledTimes(3);
    loadLevel(sim as SimInternal, 'tenement', 1);
    press('KeyL');
    expect(hud.toggleTelemetryWall).toHaveBeenCalledTimes(3);
  });

  test('the pad opens the character sheet, although Dr. Solis is in reach there', () => {
    const stand = (x: number) => {
      sim.world.queryFirst(Player)?.set(Position, { x, z: INSPECTION_PAD_SPOT.z });
      sim.world.set(Run, { ...must(sim.world.get(Run)), nearStation: 'gaffer' });
      hud.toggleInventory.mockClear();
      expect(access.openNearStation()).toBe(true);
      return hud.toggleInventory.mock.calls;
    };
    hud.toggleCalibrationBench.mockClear();
    expect(stand(INSPECTION_PAD_SPOT.x)).toEqual([[true]]);
    access.talkShown(null);
    expect(hud.toggleCalibrationBench).not.toHaveBeenCalled();
    expect(stand(INSPECTION_PAD_SPOT.x + 1.5)).toEqual([]);
    access.talkShown(null);
    expect(hud.toggleCalibrationBench).toHaveBeenLastCalledWith(true);
  });

  test('a new level closes every panel; talks of the save are known', () => {
    access.setPanel('gaffer');
    access.levelChanged('tenement');
    expect(store.getState().openStation).toBeNull();
    for (const close of [
      hud.toggleStash,
      hud.toggleBounties,
      hud.toggleTelemetryWall,
      hud.toggleCalibrationBench,
    ]) {
      expect(close).toHaveBeenLastCalledWith(false);
    }
    expect([...access.seenBeatIds]).toEqual(['beat']);
  });
});

import { expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { createHubLabels } from '../../../src/game/hudSync/hubLabels';
import { loadUiOptionsSync, storeUiOptionsSync } from '../../../src/game/storage';

import { createShiftIntro, shiftGreeting, shiftTravel } from '../../../src/sim/world/shiftIntro';

test('legacy settings default to always and the contextual choice persists independently', () => {
  let data = '{"enemyNameplates":false}';
  const storage = {
    getItem: () => data,
    setItem: (_: string, value: string) => {
      data = value;
    },
  };
  const settings = loadUiOptionsSync(storage);
  expect(settings.hubNameplates).toBe('always');
  storeUiOptionsSync({ ...settings, hubNameplates: 'contextual' }, storage);
  expect(loadUiOptionsSync(storage)).toMatchObject({ enemyNameplates: false, hubNameplates: 'contextual' });
});

test('hub plates follow the pointer, proximity and scene', () => {
  const pointer = { inside: false, x: 0, y: 0 };
  const read = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), pointer);
  const stations = [
    { kind: 'gate', x: 200, z: 0 },
    { kind: 'merchant', x: 320, z: 0 },
    { kind: 'gaffer', x: 500, z: 0 },
  ] as const;
  const rig = {} as CameraRig;
  const vp = { w: 400, h: 400 };
  const names = (hub = true, near = '', always = false) =>
    read(stations, hub, near, always, rig, vp).map((l) => l.kind);
  expect(names(true, '', true)).toEqual(['gate', 'merchant']);
  expect(names()).toEqual([]);
  pointer.inside = true;
  expect(names()).toEqual(['gate']);
  expect(names(true, 'merchant')).toEqual(['gate', 'merchant']);
  pointer.inside = false;
  expect(names(true, 'merchant')).toEqual(['merchant']);
  expect(names(false, 'merchant', true)).toEqual([]);
});

test('moving crew follow hover and proximity without becoming stations', () => {
  const pointer = { inside: false, x: 0, y: 0 };
  const read = createHubLabels((_, x, y) => ({ x: x * 20, y: 200 - y * 30, ok: true }), pointer);
  const courier = { id: 'crate_courier' as const, x: 10, z: 0 };
  const crew = [courier];
  const focus = { x: 0, z: 0 };
  const names = () => read([], true, '', false, {} as CameraRig, { w: 400, h: 400 }, crew, focus);
  expect(names()).toHaveLength(0);
  pointer.inside = true;
  expect(names()[0]).toMatchObject({ name: 'Crate Courier', x: 200 });
  courier.x = 2;
  pointer.inside = false;
  expect(names()[0]).toMatchObject({ name: 'Crate Courier', x: 40 });
});

test('the first gate points off screen only in always mode and clears the arrow on return', () => {
  const read = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
  const gate = { kind: 'gate' as const, x: 500, z: 0 };
  const labels = (always: boolean, first: boolean) =>
    read([gate], true, '', always, {} as CameraRig, { w: 400, h: 400 }, undefined, undefined, first);
  expect(labels(true, true)[0]?.direction).toBe('→');
  expect(labels(false, true)).toHaveLength(0);
  expect(labels(true, false)).toHaveLength(0);
  gate.x = 200;
  expect(labels(true, true)[0]?.direction).toBe('');
});

test('fresh outpost contacts advance in order and never restart on return or direct entry', () => {
  const init = createShiftIntro();
  const arrived = shiftTravel(init, true, true);
  expect(arrived.beat).toBe('kroll_briefing');
  expect(shiftGreeting(arrived, 'gaffer')).toBe(arrived);
  const next = shiftGreeting(arrived, 'supervisor');
  expect(next.beat).toBe('gear_draw');
  expect(shiftGreeting(next, 'merchant').beat).toBe('gate_deploy');
  for (const state of [init, arrived, next, createShiftIntro({ skipIntro: true })]) {
    const away = shiftTravel(state, false, false);
    expect(shiftTravel(away, true, false).complete).toBe(true);
  }
  expect(shiftTravel(init, true, false).complete).toBe(true);
});

test('guidance follows a moving talkable NPC even in contextual mode and clears on reuse', () => {
  const read = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
  const crew = [
    { id: 'kroll' as const, x: 100, z: 0 },
    { id: 'crate_courier' as const, x: 150, z: 0 },
  ];
  const labels = (always: boolean, guide?: 'kroll_briefing' | 'gear_draw') =>
    read([], true, '', always, {} as CameraRig, { w: 400, h: 400 }, crew, undefined, false, guide);
  expect(labels(false, 'kroll_briefing')[0]).toMatchObject({ speaker: true, footY: 200 });
  crew[0] = { id: 'kroll', x: 230, z: 0 };
  expect(labels(false, 'kroll_briefing')[0]?.x).toBe(230);
  expect(labels(false, 'gear_draw')).toHaveLength(0);
  expect(labels(true)[1]?.speaker).toBe(false);
  expect(labels(true)[0]?.footY).toBeUndefined();
});

test('after Pell, contextual mode keeps the gate beam on screen and points to distant gates', () => {
  const read = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), undefined);
  const gate = { kind: 'gate' as const, x: 500, z: 0 };
  const labels = () =>
    read(
      [gate, { kind: 'merchant', x: 200, z: 0 }],
      true,
      '',
      false,
      {} as CameraRig,
      { w: 400, h: 400 },
      undefined,
      undefined,
      false,
      'gate_deploy',
    );
  expect(labels()).toMatchObject([{ kind: 'gate', footY: 200, direction: '→' }]);
  gate.x = 200;
  expect(labels()).toMatchObject([{ kind: 'gate', footY: 200, direction: '' }]);
});

test('first arrival keeps available contacts and gate visible, with exactly one guide', () => {
  const pointer = { inside: false, x: 0, y: 0 };
  const read = createHubLabels((_, x, y) => ({ x, y: 200 - y * 30, ok: true }), pointer);
  const crew = [
    { id: 'kroll' as const, x: 100, z: 0 },
    { id: 'pell' as const, x: 200, z: 0 },
    { id: 'solis' as const, x: 300, z: 0 },
  ];
  const labels = (always: boolean, beat: 'kroll_briefing' | 'gear_draw' | 'gate_deploy', x = 0) =>
    read(
      [
        { kind: 'gate', x: 350, z: 0 },
        { kind: 'merchant', x: 180, z: 0 },
      ],
      true,
      '',
      always,
      {} as CameraRig,
      { w: 400, h: 400 },
      crew,
      { x, z: 0 },
      true,
      beat,
      undefined,
      1,
      0,
    );
  for (const beat of ['kroll_briefing', 'gear_draw', 'gate_deploy'] as const) {
    const shown = labels(true, beat);
    expect(shown.map((l) => l.x)).toEqual([350, 100, 200]);
    expect(shown.filter((l) => l.footY !== undefined)).toHaveLength(1);
    expect(labels(false, beat)).toHaveLength(1);
  }
  expect(labels(false, 'kroll_briefing', 200)).toHaveLength(2);
  pointer.inside = true;
  expect(labels(false, 'kroll_briefing').map((l) => l.x)).toEqual([100, 200]);
});

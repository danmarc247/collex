import { expect, test } from 'vitest';
import type { CameraRig } from '../../../src/game/camera';
import { createHubLabels } from '../../../src/game/hudSync/hubLabels';
import { loadUiOptionsSync, storeUiOptionsSync } from '../../../src/game/storage';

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

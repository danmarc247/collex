import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { Labels } from '../../../src/game/view/actors/labels';
import { FLOATS, LOOT_LABEL_RANGE } from '../../../src/game/view/actors/tuning';
import type { DropVisual } from '../../../src/game/view/fx/drops';
import type { SimEvent } from '../../../src/sim/world/events';

function makeTestCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  cam.position.set(0, 10, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

describe('Labels zero-allocation scratch buffers', () => {
  test('does not use .slice() in floats() or loot() and imports only from three/webgpu', () => {
    const srcPath = join(import.meta.dirname, '../../../src/game/view/actors/labels.ts');
    const source = readFileSync(srcPath, 'utf8');

    expect(source).toMatch(/from\s+['"]three\/webgpu['"]/);
    expect(source).not.toMatch(/from\s+['"]three['"]/);

    const floatsStart = source.indexOf('floats():');
    const clearStart = source.indexOf('clear():', floatsStart);
    const accessors = source.slice(floatsStart, clearStart);
    expect(accessors).not.toMatch(/\.slice\(/);
  });

  test('floats() reuses the same scratch array reference across frames and updates length in place', () => {
    const labels = new Labels();
    const cam = makeTestCamera();
    const player = { x: 0, z: 0, ok: true };
    const noDrops: DropVisual[] = [];
    const itemName = (id: number) => `Item #${id}`;

    const initialRef = labels.floats();
    expect(initialRef).toEqual([]);

    const hitEvents: SimEvent[] = [
      { type: 'hit', target: 1, x: 0, z: 0, amount: 42, crit: false, player: false, killed: false },
      { type: 'hit', target: 2, x: 1, z: -1, amount: 99, crit: true, player: false, killed: true },
    ];
    labels.onEvents(hitEvents, 1.0, player);
    labels.update(1.0, cam, 1280, 720, noDrops, 0, 0, itemName);

    const frame1Ref = labels.floats();
    expect(frame1Ref).toBe(initialRef);
    expect(frame1Ref).toHaveLength(2);
    expect(frame1Ref[0]).toMatchObject({ id: 1, text: '42', style: 'hit' });
    expect(frame1Ref[1]).toMatchObject({ id: 2, text: '99', style: 'crit' });
    expect(Number.isFinite(frame1Ref[0]?.x)).toBe(true);
    expect(Number.isFinite(frame1Ref[0]?.y)).toBe(true);

    // Steady-state frame with same number of live floats reuses both array and FloatText pool entries (LIFO).
    const firstEntryFrame1 = frame1Ref[0];
    const secondEntryFrame1 = frame1Ref[1];
    labels.onEvents([], 1.1, player);
    labels.update(1.1, cam, 1280, 720, noDrops, 0, 0, itemName);

    const frame2Ref = labels.floats();
    expect(frame2Ref).toBe(initialRef);
    expect(frame2Ref).toHaveLength(2);
    expect(frame2Ref[0]).toBe(secondEntryFrame1);
    expect(frame2Ref[1]).toBe(firstEntryFrame1);
    expect(frame2Ref[0]).toMatchObject({ id: 1, text: '42', style: 'hit' });
    expect(frame2Ref[1]).toMatchObject({ id: 2, text: '99', style: 'crit' });

    // Growing frame adds a third float without replacing the returned array reference.
    const pickupEvent: SimEvent[] = [{ type: 'pickup', what: 'scrip', amount: 15, item: null, x: -1, z: 0 }];
    labels.onEvents(pickupEvent, 1.2, player);
    labels.update(1.2, cam, 1280, 720, noDrops, 0, 0, itemName);

    const frame3Ref = labels.floats();
    expect(frame3Ref).toBe(initialRef);
    expect(frame3Ref).toHaveLength(3);
    expect(frame3Ref[2]).toMatchObject({ id: 3, text: '+15 scrip', style: 'pickup' });

    // Shrinking frame after first two floats expire truncates length in place.
    const afterExpire = 1.0 + FLOATS.life + 0.05;
    labels.onEvents([], afterExpire, player);
    labels.update(afterExpire, cam, 1280, 720, noDrops, 0, 0, itemName);

    const frame4Ref = labels.floats();
    expect(frame4Ref).toBe(initialRef);
    expect(frame4Ref).toHaveLength(1);
    expect(frame4Ref[0]).toMatchObject({ id: 3, text: '+15 scrip', style: 'pickup' });

    // Clearing all floats truncates back to 0 on the same reference.
    labels.clear();
    labels.update(afterExpire + 0.016, cam, 1280, 720, noDrops, 0, 0, itemName);

    const frame5Ref = labels.floats();
    expect(frame5Ref).toBe(initialRef);
    expect(frame5Ref).toHaveLength(0);
  });

  test('loot() reuses the same scratch array reference across frames and updates length in place', () => {
    const labels = new Labels();
    const cam = makeTestCamera();
    const itemName = (id: number) => `Drop ${id}`;

    const initialRef = labels.loot();
    expect(initialRef).toEqual([]);

    const twoDrops: DropVisual[] = [
      { id: 10, x: 0, y: 0, z: 0, tier: 2, what: 'item' },
      { id: 11, x: 2, y: 0, z: -1, tier: 4, what: 'item' },
      { id: 12, x: LOOT_LABEL_RANGE + 5, y: 0, z: 0, tier: 3, what: 'item' },
    ];
    labels.update(1.0, cam, 1280, 720, twoDrops, 0, 0, itemName);

    const frame1Ref = labels.loot();
    expect(frame1Ref).toBe(initialRef);
    expect(frame1Ref).toHaveLength(2);
    expect(frame1Ref[0]).toMatchObject({ id: 10, name: 'Drop 10', tier: 2 });
    expect(frame1Ref[1]).toMatchObject({ id: 11, name: 'Drop 11', tier: 4 });

    // Steady-state frame reuses both the array reference and LootLabel pool entries (LIFO).
    const firstLootFrame1 = frame1Ref[0];
    const secondLootFrame1 = frame1Ref[1];
    labels.update(1.016, cam, 1280, 720, twoDrops, 0, 0, itemName);

    const frame2Ref = labels.loot();
    expect(frame2Ref).toBe(initialRef);
    expect(frame2Ref).toHaveLength(2);
    expect(frame2Ref[0]).toBe(secondLootFrame1);
    expect(frame2Ref[1]).toBe(firstLootFrame1);
    expect(frame2Ref[0]).toMatchObject({ id: 10, name: 'Drop 10', tier: 2 });
    expect(frame2Ref[1]).toMatchObject({ id: 11, name: 'Drop 11', tier: 4 });

    // Shrinking to 1 drop updates length in place without allocating a new array.
    const oneDrop: DropVisual[] = [{ id: 11, x: 2, y: 0, z: -1, tier: 4, what: 'item' }];
    labels.update(1.032, cam, 1280, 720, oneDrop, 0, 0, itemName);

    const frame3Ref = labels.loot();
    expect(frame3Ref).toBe(initialRef);
    expect(frame3Ref).toHaveLength(1);
    expect(frame3Ref[0]).toMatchObject({ id: 11, name: 'Drop 11', tier: 4 });

    // Empty drops truncates to 0 on the same reference.
    labels.update(1.048, cam, 1280, 720, [], 0, 0, itemName);
    const frame4Ref = labels.loot();
    expect(frame4Ref).toBe(initialRef);
    expect(frame4Ref).toHaveLength(0);
  });

  test('external mutation of returned scratch buffers does not corrupt internal pools', () => {
    const labels = new Labels();
    const cam = makeTestCamera();
    const player = { x: 0, z: 0, ok: true };
    const drops: DropVisual[] = [{ id: 7, x: 0, y: 0, z: 0, tier: 1, what: 'item' }];

    labels.onEvents(
      [{ type: 'hit', target: 1, x: 0, z: 0, amount: 12, crit: false, player: false, killed: false }],
      2.0,
      player,
    );
    labels.update(2.0, cam, 800, 600, drops, 0, 0, (id) => `Prop ${id}`);

    const floatsArr = labels.floats();
    const lootArr = labels.loot();
    expect(floatsArr).toHaveLength(1);
    expect(lootArr).toHaveLength(1);

    // Mutate returned scratch arrays directly.
    floatsArr.length = 0;
    lootArr.length = 0;

    labels.update(2.05, cam, 800, 600, drops, 0, 0, (id) => `Prop ${id}`);
    expect(labels.floats()).toBe(floatsArr);
    expect(labels.floats()).toHaveLength(1);
    expect(labels.floats()[0]).toMatchObject({ id: 1, text: '12', style: 'hit' });

    expect(labels.loot()).toBe(lootArr);
    expect(labels.loot()).toHaveLength(1);
    expect(labels.loot()[0]).toMatchObject({ id: 7, name: 'Prop 7', tier: 1 });
  });
});

test('the 25th damage number retires the oldest and a burst keeps only the newest 24', () => {
  const labels = new Labels();
  const cam = makeTestCamera();
  const player = { x: 0, z: 0, ok: true };
  for (let amount = 1; amount <= 60; amount++) {
    labels.onEvents(
      [{ type: 'hit', amount, target: 1, x: 0, z: 0, crit: false, player: false, killed: false }],
      1,
      player,
    );
    labels.update(1, cam, 1280, 720, [], 0, 0, String);
    expect(labels.floats().map((f) => Number(f.text))).toEqual(
      Array.from({ length: Math.min(amount, 24) }, (_, i) => Math.max(1, amount - 23) + i),
    );
  }
});

test('compliance +2 and friction +8 project signed labels with distinct styles', () => {
  const labels = new Labels();
  labels.onEvents(
    [
      { type: 'compliance', delta: 2, reason: 'kill' },
      { type: 'friction', delta: 8, reason: 'kill' },
    ],
    1,
    { x: 0, z: 0, ok: true },
  );
  labels.update(1, makeTestCamera(), 1280, 720, [], 0, 0, String);
  expect(labels.floats()).toMatchObject([
    { style: 'compliance', text: expect.stringMatching(/^\+2 /) },
    { style: 'friction', text: expect.stringMatching(/^\+8 /) },
  ]);
});

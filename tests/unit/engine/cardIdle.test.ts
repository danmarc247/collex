/** The loading screen may go only when the card has built every shader. */
import { readFileSync } from 'node:fs';
import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { cardIdle } from '../../../src/engine/cardIdle';

const renderer = (backend: object) => ({ backend }) as unknown as THREE.WebGPURenderer;

test('waits until the card is done', async () => {
  let done!: () => void;
  const work = new Promise<void>((resolve) => {
    done = resolve;
  });
  const seen: string[] = [];
  const waiting = cardIdle(renderer({ device: { queue: { onSubmittedWorkDone: () => work } } })).then(() =>
    seen.push('idle'),
  );
  await Promise.resolve();
  expect(seen).toEqual([]);
  done();
  await waiting;
  expect(seen).toEqual(['idle']);
});

test('has nothing to wait for on WebGL 2 or without a device', async () => {
  await cardIdle(renderer({}));
  await cardIdle(renderer({ device: null }));
});

test('the warm-up asks for all shaders at once, then draws, then waits for the card', () => {
  const look = readFileSync('src/engine/look.ts', 'utf8');
  const warm = look.slice(look.indexOf('async warm()'), look.indexOf('render: () =>'));
  const order = ['.compileAsync(', 'p.render()', 'await cardIdle(renderer)', 'shaders.keep()'].map((step) =>
    warm.indexOf(step),
  );
  expect(order).not.toContain(-1);
  expect(order).toEqual([...order].sort((a, b) => a - b));
  // Not only on WebGL 2: there the browser builds them one by one anyway.
  expect(warm).not.toContain('isWebGL)');
});

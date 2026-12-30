import { expect, test } from 'vitest';
import { drawFirstFade } from '../../src/game/game/firstFade';

test('the first fade is drawn once per page, out of sight, and leaves nothing behind', async () => {
  const root = document.createElement('div');
  document.body.append(root);
  const done = drawFirstFade(root);
  const specks = [...root.children] as HTMLElement[];
  expect(specks).toHaveLength(3);
  for (const speck of specks) {
    expect(Number(getComputedStyle(speck).opacity)).toBeLessThanOrEqual(0.01);
    expect(getComputedStyle(speck).pointerEvents).toBe('none');
  }
  // One program is for groups of layers, the second for a round canvas drawn pixel by pixel, the third for one colour.
  expect(specks[0]?.children).toHaveLength(2);
  const canvas = root.querySelector('canvas');
  expect(canvas?.clientWidth).toBe(canvas?.width);
  expect(getComputedStyle(canvas as HTMLElement).borderRadius).toBe('50%');
  await done;
  expect(root.children).toHaveLength(0);
  const again = drawFirstFade(root);
  expect(root.children).toHaveLength(0);
  await again;
  root.remove();
});

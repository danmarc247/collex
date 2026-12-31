import { expect, it, vi } from 'vitest';
import { finishEntryAssets, trackEntryAsset } from '../../../src/game/view/entryAssets';

it('waits through dependent loads and the last texture upload before compilation', async () => {
  let file!: () => void;
  let texture!: () => void;
  const sequence: string[] = [];
  trackEntryAsset(
    new Promise((resolve) => {
      file = resolve;
    }),
  );
  const done = finishEntryAssets(() => {
    sequence.push('attach');
    if (sequence.length === 1)
      trackEntryAsset(
        new Promise((resolve) => {
          texture = resolve;
        }),
      );
    else if (sequence.length === 2) trackEntryAsset(Promise.resolve());
  }).then(() => sequence.push('compile'));
  await Promise.resolve();
  expect(sequence).toEqual([]);
  file();
  await vi.waitFor(() => expect(sequence).toEqual(['attach']));
  texture();
  await done;
  expect(sequence).toEqual(['attach', 'attach', 'attach', 'compile']);
  expect(await finishEntryAssets(() => {})).toBe(false);
});

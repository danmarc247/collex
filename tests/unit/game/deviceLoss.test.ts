import { expect, test, vi } from 'vitest';
import { LOSS_PAUSE_MS, restartAfterDeviceLoss } from '../../../src/game/boot/deviceLoss';

function setup(flow: string | undefined = 'playing') {
  const kept = new Map<string, string>();
  let time = 1_000_000;
  const save = vi.fn(async () => {});
  const reloadAndStart = vi.fn(async (saved: Promise<void>) => saved);
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
  const lose = () =>
    restartAfterDeviceLoss({ flow: () => flow, save, reloadAndStart, storage, now: () => time });
  const wait = (ms: number) => {
    time += ms;
  };
  return { save, reloadAndStart, storage, lose, wait };
}

// Scenario: Graphics device lost during play
test('a lost device in play saves and starts the same character again', async () => {
  const { lose, save, reloadAndStart } = setup();
  await lose();
  expect(save).toHaveBeenCalledOnce();
  expect(reloadAndStart).toHaveBeenCalledOnce();
});

// Scenario: Graphics device lost twice
test('lost again within a minute: saved, but the fault screen stays', async () => {
  const { lose, save, reloadAndStart, wait } = setup();
  await lose();
  wait(LOSS_PAUSE_MS - 1);
  await lose();
  expect(save).toHaveBeenCalledTimes(2);
  expect(reloadAndStart).toHaveBeenCalledOnce();
  wait(LOSS_PAUSE_MS);
  await lose();
  expect(reloadAndStart).toHaveBeenCalledTimes(2);
});

test.each([['title'], [undefined]])('nothing is played (%s): no save and no restart', async (flow) => {
  const kit = setup();
  await restartAfterDeviceLoss({ ...kit, flow: () => flow, now: () => 1 });
  expect(kit.save).not.toHaveBeenCalled();
  expect(kit.reloadAndStart).not.toHaveBeenCalled();
});

test('blocked storage: saved, no restart that could repeat for ever', async () => {
  const kit = setup();
  const storage = {
    getItem: () => null,
    setItem() {
      throw new Error('blocked');
    },
  };
  await restartAfterDeviceLoss({ ...kit, storage, flow: () => 'playing', now: () => 1 });
  expect(kit.save).toHaveBeenCalledOnce();
  expect(kit.reloadAndStart).not.toHaveBeenCalled();
});

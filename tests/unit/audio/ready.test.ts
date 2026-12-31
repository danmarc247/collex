import { expect, test, vi } from 'vitest';
import { readySounds } from '../../../src/engine/audio/ready';

test('the loading screen waits for the echo, every generated sound and every recording', async () => {
  const done: string[] = [];
  let left = 5;
  let loading = 3;
  let placed = 4;
  await readySounds(
    {
      echo: [() => done.push('room'), () => done.push('hall')],
      make: () => {
        done.push('sound');
        return --left > 0;
      },
      samples: {
        open: () => done.push('open'),
        stats: () => ({ decoded: 0, loading: loading > 0 ? loading-- : 0 }),
        warm: () => placed > 0 && --placed > 0,
      },
    },
    () => false,
  );
  expect(done.slice(0, 3)).toEqual(['open', 'room', 'hall']);
  expect(done.filter((d) => d === 'sound')).toHaveLength(5);
  expect([left, loading, placed]).toEqual([0, 0, 0]);
});

test('it stops on disposal and waits for slow recordings to finish before play', async () => {
  const make = vi.fn(() => true);
  await readySounds({ echo: [() => {}], make }, () => true);
  expect(make).not.toHaveBeenCalled();
  const now = vi.spyOn(performance, 'now');
  let t = 0;
  now.mockImplementation(() => {
    t += 500;
    return t;
  });
  let remaining = 15;
  const stats = () => ({ decoded: 0, loading: Math.max(0, remaining--) });
  await readySounds(
    { echo: [], make: () => false, samples: { open() {}, stats, warm: () => false } },
    () => false,
  );
  now.mockRestore();
  expect(remaining).toBeLessThan(0);
});

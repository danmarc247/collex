/** Debug, Inspector: what the graphics card holds, by the pass or scene that made it. */
import { afterEach, expect, test } from 'vitest';
import { type GpuMemoryReport, gameBus } from '../../src/engine/bus';
import { createMemoryPanel } from '../../src/game/hud/debug/memoryPanel';

let panel: ReturnType<typeof createMemoryPanel> | undefined;
afterEach(() => {
  panel?.dispose();
  panel?.el.remove();
});
const part = (id: string) => panel?.el.querySelector<HTMLElement>(`[data-testid=${id}]`);

test('the table lists every creator with its memory and reads again when asked', () => {
  let asked = 0;
  const row = { creator: 'world', count: 3, textureBytes: 2_500_000, bufferBytes: 750_000 };
  const off = gameBus.on('debug:memory-query', () => {
    asked++;
    const report: GpuMemoryReport = { bytes: 3_250_000 * asked, rows: [{ ...row, count: 3 * asked }] };
    gameBus.emit('debug:memory', report);
  });
  panel = createMemoryPanel();
  document.body.append(panel.el);
  expect(part('dbg-memory-total')?.textContent).toBe('3.25 MB in textures and buffers');
  const cells = () => [...(part('dbg-memory-rows')?.querySelectorAll('td') ?? [])].map((c) => c.textContent);
  expect(cells()).toEqual(['world', '3', '2.50', '0.75']);
  part('dbg-memory-read')?.click();
  expect(cells()).toEqual(['world', '6', '2.50', '0.75']);
  panel.dispose();
  gameBus.emit('debug:memory', { bytes: 0, rows: [] });
  expect(cells()).toHaveLength(4);
  off();
});

test('without a running game the panel says so', () => {
  panel = createMemoryPanel();
  expect(part('dbg-memory-total')?.textContent).toBe('No game answered.');
});

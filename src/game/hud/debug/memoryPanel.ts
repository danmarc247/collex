/** Debug: what the graphics card holds, by the pass or scene that made it. Read when asked, not every frame. */
import { type GpuMemoryReport, gameBus } from '../../../engine/bus';
import { h } from '../dom';

const megabytes = (bytes: number): string => (bytes / 1e6).toFixed(2);

export function createMemoryPanel(): { el: HTMLElement; dispose(): void } {
  const body = h('tbody', { 'data-testid': 'dbg-memory-rows' });
  const total = h('span', {
    class: 'mono small',
    'data-testid': 'dbg-memory-total',
    text: 'No game answered.',
  });
  const read = h('button', {
    type: 'button',
    class: 'dbg-btn',
    'data-testid': 'dbg-memory-read',
    text: 'READ AGAIN',
  });
  const show = (report: GpuMemoryReport): void => {
    total.textContent = `${megabytes(report.bytes)} MB in textures and buffers`;
    body.replaceChildren(
      ...report.rows.map((r) =>
        h(
          'tr',
          {},
          ...[r.creator, String(r.count), megabytes(r.textureBytes), megabytes(r.bufferBytes)].map((text) =>
            h('td', { text }),
          ),
        ),
      ),
    );
  };
  const off = gameBus.on('debug:memory', show);
  const ask = (): void => gameBus.emit('debug:memory-query');
  read.addEventListener('click', ask);
  const head = ['MADE BY', 'ITEMS', 'TEXTURES MB', 'BUFFERS MB'].map((text) => h('th', { text }));
  const el = h(
    'div',
    { 'data-testid': 'dbg-memory' },
    h('h4', { class: 'dbg-group-title', text: 'GRAPHICS MEMORY BY PASS AND SCENE' }),
    h('div', { class: 'dbg-card-head' }, total, read),
    h('table', { class: 'dbgx-stress-table mono' }, h('thead', {}, h('tr', {}, ...head)), body),
  );
  ask();
  return { el, dispose: off };
}

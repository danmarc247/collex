import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';

let host: HTMLElement;
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
const settings = vi.fn();
const restart = vi.fn();
const flow = vi.fn();

beforeEach(() => {
  for (const f of [settings, restart, flow]) f.mockReset();
  store = createHudStore();
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0';
  document.body.append(host);
  hud = createHud(host, store, {
    command() {},
    flow,
    openStation() {},
    toggleInventory() {},
    settings,
    restart,
    uiSound() {},
  });
  store.setState({ flow: 'playing' });
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

const find = (id: string) => {
  const el = host.querySelector<HTMLElement>(`[data-testid=${id}]`);
  if (!el) throw new Error(`missing ${id}`);
  return el;
};
const height = (id: string) => find(id).getBoundingClientRect().height;

test('the question appears over running play, inside the picture, and takes neither focus nor input', () => {
  expect(height('slow-notice-play')).toBe(0);
  store.setState({ slowGame: { lower: 'low' } });
  const box = find('slow-notice-play').getBoundingClientRect();
  expect(box.height).toBeGreaterThan(40);
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(window.innerWidth);
  expect(find('slow-notice-text-play').textContent).toContain('quality to Low?');
  expect(hud.capturesInput()).toBe(false);
  expect(host.contains(document.activeElement)).toBe(false);
  expect(settings).not.toHaveBeenCalled();
});

test('a click on LOWER QUALITY sets the offered tier and starts again', () => {
  store.setState({ slowGame: { lower: 'low' } });
  const button = find('slow-notice-lower-play');
  const { x, y, width, height: tall } = button.getBoundingClientRect();
  expect(document.elementFromPoint(x + width / 2, y + tall / 2)).toBe(button);
  button.click();
  expect(settings.mock.calls).toEqual([[{ quality: 'low' }]]);
  expect(restart).toHaveBeenCalledOnce();
});

test('NOT NOW changes nothing, and the question stays away', () => {
  store.setState({ slowGame: { lower: 'low' } });
  find('slow-notice-later-play').click();
  store.setState({ flow: 'paused' });
  expect(height('slow-notice-pause')).toBe(0);
  store.setState({ flow: 'playing' });
  expect(height('slow-notice-play')).toBe(0);
  expect(settings).not.toHaveBeenCalled();
  expect(restart).not.toHaveBeenCalled();
});

test('a controller answers in the pause menu', () => {
  store.setState({ slowGame: { lower: 'minimal' } });
  store.setState({ flow: 'paused' });
  expect(height('slow-notice-play')).toBe(0);
  expect(height('slow-notice-pause')).toBeGreaterThan(40);
  for (let i = 0; i < 12 && document.activeElement !== find('slow-notice-lower-pause'); i++)
    hud.menuAction('next');
  expect(document.activeElement).toBe(find('slow-notice-lower-pause'));
  hud.menuAction('activate');
  expect(settings.mock.calls).toEqual([[{ quality: 'minimal' }]]);
  expect(restart).toHaveBeenCalledOnce();
});

test('the keyboard answers in the pause menu, and RESUME stays first', async () => {
  store.setState({ slowGame: { lower: 'low' } });
  store.setState({ flow: 'paused' });
  await vi.waitFor(() => expect(document.activeElement).toBe(find('pause-resume')));
  for (let i = 0; i < 12 && document.activeElement !== find('slow-notice-later-pause'); i++)
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
  expect(document.activeElement).toBe(find('slow-notice-later-pause'));
  find('slow-notice-later-pause').click();
  expect(height('slow-notice-pause')).toBe(0);
  expect(settings).not.toHaveBeenCalled();
});

test('on the lowest tier it only names the browser setting', () => {
  store.setState({ slowGame: { lower: null } });
  expect(find('slow-notice-text-play').textContent).toContain('hardware acceleration');
  expect(height('slow-notice-lower-play')).toBe(0);
  find('slow-notice-later-play').click();
  expect(height('slow-notice-play')).toBe(0);
  expect(settings).not.toHaveBeenCalled();
});

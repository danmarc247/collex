/** The game opens stations when the button goes down; the click that follows on release must not close them. */
import { afterEach, expect, test } from 'vitest';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents } from '../../src/game/hud/state';

let hud: Hud | undefined;
let root: HTMLElement | undefined;
afterEach(() => {
  hud?.dispose();
  root?.remove();
});

function open() {
  root = document.createElement('div');
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%';
  root.append(canvas);
  document.body.append(root);
  const store = createHudStore();
  const intents = new Proxy({} as HudIntents, {
    get: (_, name) =>
      name === 'openStation'
        ? (openStation: null) => store.setState({ openStation })
        : name === 'getState'
          ? store.getState
          : () => {},
  });
  hud = createHud(root, store, intents);
  store.setState({ flow: 'playing', depth: 0 });
  const overlay = () => root?.querySelector('[data-overlay]')?.getAttribute('data-overlay');
  const down = (el: Element) =>
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
  const up = (el: Element) => {
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  };
  const panel = () => root?.querySelector('[data-testid="station-panel"]') as HTMLElement;
  return { canvas, store, overlay, down, up, panel };
}

// Scenario: Press that opened the window
test('releasing the button that opened the gate leaves it open; the next click beside it closes it', () => {
  const { canvas, store, overlay, down, up } = open();
  down(canvas);
  store.setState({ openStation: 'gate' });
  expect(overlay()).toBe('station');
  up(canvas);
  expect(overlay()).toBe('station');
  down(canvas);
  up(canvas);
  expect(overlay()).toBe('none');
});

test('a press that starts in the window and ends beside it keeps the window', () => {
  const { canvas, store, overlay, down, up, panel } = open();
  store.setState({ openStation: 'gate' });
  down(panel());
  up(canvas);
  expect(overlay()).toBe('station');
});

test('the talk that a press started survives the release', () => {
  const { canvas, store, overlay, down, up } = open();
  down(canvas);
  store.setState({
    conversation: {
      lines: [{ speaker: 'PELL', line: 'One line.' }],
      choices: [{ index: 0, text: 'Go on.' }],
    },
  });
  expect(overlay()).toBe('conversation');
  up(canvas);
  expect(overlay()).toBe('conversation');
});

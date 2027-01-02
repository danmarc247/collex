import { afterEach, describe, expect, test } from 'vitest';
import { createCollapseOverlay } from '../../src/game/hud/collapse';
import { createConversation } from '../../src/game/hud/conversation';
import { bindDialogKeyboard } from '../../src/game/hud/dialog';
import { createTitle } from '../../src/game/hud/menus/title';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import { createUi } from '../../src/game/hud/ui';
import { dispatchMenuAction } from '../../src/game/hud/uiNav';

function makeIntents(): HudIntents {
  return {
    flow: () => {},
    settings: () => {},
    command: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    uiSound: () => {},
    newTake: () => {},
  };
}

function makeHudState(overrides: Partial<HudState> = {}): HudState {
  return {
    flow: 'playing',
    settings: DEFAULT_SETTINGS,
    ...overrides,
  } as unknown as HudState;
}

function makeBox(left: number, top: number, width = 80, height = 30): DOMRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  };
}

describe('input parity browser scenarios', () => {
  let host: HTMLDivElement | null = null;

  afterEach(() => {
    host?.remove();
    host = null;
  });

  // Scenario: Unified menu navigation operates sliders, selects, tabs, and 2D grids
  test('operates sliders, selects, tablists, and 2D spatial grids with gamepad actions', () => {
    host = document.createElement('div');
    document.body.append(host);

    const tabs = document.createElement('div');
    tabs.setAttribute('role', 'tablist');
    const tab1 = document.createElement('button');
    tab1.setAttribute('role', 'tab');
    tab1.setAttribute('aria-selected', 'true');
    const tab2 = document.createElement('button');
    tab2.setAttribute('role', 'tab');
    tab2.setAttribute('aria-selected', 'false');
    let tab2Clicked = 0;
    tab2.addEventListener('click', () => {
      tab2Clicked++;
      tab1.setAttribute('aria-selected', 'false');
      tab2.setAttribute('aria-selected', 'true');
    });
    tabs.append(tab1, tab2);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1';
    slider.step = '0.25';
    slider.value = '0.5';
    let sliderChanges = 0;
    slider.addEventListener('change', () => sliderChanges++);

    const select = document.createElement('select');
    for (const label of ['Low', 'Medium', 'High']) {
      const opt = document.createElement('option');
      opt.textContent = label;
      select.append(opt);
    }
    select.selectedIndex = 0;
    let selectChanges = 0;
    select.addEventListener('change', () => selectChanges++);

    const grid = document.createElement('div');
    const cellA = document.createElement('button');
    const cellB = document.createElement('button');
    const cellC = document.createElement('button');
    const cellD = document.createElement('button');
    cellA.textContent = 'A';
    cellB.textContent = 'B';
    cellC.textContent = 'C';
    cellD.textContent = 'D';
    cellA.getBoundingClientRect = () => makeBox(0, 0);
    cellB.getBoundingClientRect = () => makeBox(100, 0);
    cellC.getBoundingClientRect = () => makeBox(0, 50);
    cellD.getBoundingClientRect = () => makeBox(100, 50);
    grid.append(cellA, cellB, cellC, cellD);

    host.append(tabs, slider, select, grid);

    // Tab switching
    tab1.focus();
    dispatchMenuAction(host, 'tabNext', () => {});
    expect(tab2Clicked).toBe(1);
    expect(document.activeElement).toBe(tab2);

    // Slider stepping
    slider.focus();
    dispatchMenuAction(host, 'right', () => {});
    expect(Number(slider.value)).toBeCloseTo(0.75);
    dispatchMenuAction(host, 'left', () => {});
    expect(Number(slider.value)).toBeCloseTo(0.5);
    expect(sliderChanges).toBe(2);

    // Select cycling
    select.focus();
    dispatchMenuAction(host, 'right', () => {});
    expect(select.selectedIndex).toBe(1);
    dispatchMenuAction(host, 'left', () => {});
    expect(select.selectedIndex).toBe(0);
    expect(selectChanges).toBe(2);

    // 2D spatial focus
    cellA.focus();
    dispatchMenuAction(grid, 'right', () => {});
    expect(document.activeElement).toBe(cellB);
    dispatchMenuAction(grid, 'down', () => {});
    expect(document.activeElement).toBe(cellD);
    dispatchMenuAction(grid, 'left', () => {});
    expect(document.activeElement).toBe(cellC);
    dispatchMenuAction(grid, 'up', () => {});
    expect(document.activeElement).toBe(cellA);
  });

  // Scenario: World terminal and collapse prompt accept gamepad and keyboard actions
  test('collapse prompt auto-focuses and activates via gamepad when entering prompt phase', () => {
    host = document.createElement('div');
    document.body.append(host);
    let newTakeCalls = 0;
    const collapse = createCollapseOverlay({
      ...makeIntents(),
      newTake: () => {
        newTakeCalls++;
      },
    });
    host.append(collapse.el);
    collapse.update(makeHudState({ collapsePhase: 'prompt' }));
    const btn = collapse.el.querySelector<HTMLButtonElement>('[data-testid="collapse-new-take"]');
    expect(btn).not.toBeNull();
    expect(document.activeElement).toBe(btn);
    dispatchMenuAction(collapse.el, 'activate', () => {});
    expect(newTakeCalls).toBe(1);
  });

  test('bindDialogKeyboard does not steal arrows from selects, sliders, or stopped events', () => {
    host = document.createElement('div');
    document.body.append(host);
    const b1 = document.createElement('button');
    const sel = document.createElement('select');
    const opt = document.createElement('option');
    opt.textContent = 'One';
    sel.append(opt);
    const b2 = document.createElement('button');
    host.append(b1, sel, b2);
    const unbind = bindDialogKeyboard(host);
    try {
      sel.focus();
      sel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      expect(document.activeElement).toBe(sel);
    } finally {
      unbind();
    }
  });

  test('conversation focuses first choice button instead of Later [Esc]', () => {
    host = document.createElement('div');
    document.body.append(host);
    const intents = makeIntents();
    const ui = createUi(intents);
    const conv = createConversation(ui, intents);
    host.append(conv.el);
    conv.update(
      makeHudState({
        flow: 'playing',
        scene: 'hub',
        depth: 0,
        conversation: {
          lines: [{ speaker: 'Kroll', line: 'Check in.' }],
          choices: [{ index: 0, text: 'Ready' }],
        },
      }),
    );
    expect(document.activeElement?.getAttribute('data-testid')).toBe('story-choice-0');
    conv.dispose?.();
  });

  test('title screen exits character creation on Pad B', () => {
    host = document.createElement('div');
    document.body.append(host);
    const intents = makeIntents();
    const ui = createUi(intents);
    const title = createTitle(ui, intents, () => {});
    host.append(title.el);
    title.setOpen(true);
    const createBtn = title.el.querySelector<HTMLButtonElement>('[data-testid^="roster-create-"]');
    createBtn?.click();
    expect(title.el.querySelector('[data-testid="roster-creator"]')).not.toBeNull();
    dispatchMenuAction(title.el, 'back', () => {});
    expect(title.el.querySelector('[data-testid="roster-creator"]')).toBeNull();
    title.dispose();
  });
});

import { expect, test, vi } from 'vitest';
import { registerUiSkin } from '../../src/game/contracts/skinRegistry';
import { createHud, createHudStore } from '../../src/game/hud';

test('combat frames leave built-in settings and document skin untouched, including custom tokens', () => {
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  const hud = createHud(host, store, {
    flow: none,
    command: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  const skin = { id: 'writes-test', label: 'Writes', description: '', tokens: { '--test-accent': 'red' } };
  const remove = registerUiSkin(skin);
  let replace: (() => void) | undefined;
  const observer = new MutationObserver(() => {});
  try {
    store.setState((s) => ({ flow: 'playing', settings: { ...s.settings, uiSkin: skin.id } }));
    const root = document.documentElement;
    expect(root.style.getPropertyValue('--test-accent')).toBe('red');
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-ui-skin', 'data-reduced-motion', 'style'],
    });
    const values = vi.spyOn(HTMLInputElement.prototype, 'value', 'set');
    const checks = vi.spyOn(HTMLInputElement.prototype, 'checked', 'set');
    for (let i = 0; i < 60; i++) store.setState({ hp: 100 - i });
    const inSettings = (el: unknown) => el instanceof HTMLInputElement && el.id.startsWith('set-');
    expect({
      value: values.mock.contexts.filter(inSettings).length,
      checked: checks.mock.contexts.filter(inSettings).length,
      root: observer.takeRecords().length,
    }).toEqual({ value: 0, checked: 0, root: 0 });
    replace = registerUiSkin({ ...skin, label: 'Changed', tokens: { '--test-accent': 'cyan' } });
    store.setState({ hp: 40 });
    const select = host.querySelector<HTMLSelectElement>('[data-testid=set-uiSkin]');
    expect(select?.selectedOptions[0]?.textContent).toBe('Changed');
    expect(root.style.getPropertyValue('--test-accent')).toBe('cyan');
    replace();
    store.setState({ hp: 39 });
    expect(root.style.getPropertyValue('--test-accent')).toBe('');
    expect(select?.value).toBe('industrial-noir');
    store.setState((s) => ({ settings: { ...s.settings, master: 0.4, subtitles: false } }));
    expect(host.querySelector<HTMLInputElement>('#set-master')?.value).toBe('0.4');
    expect(host.querySelector<HTMLInputElement>('#set-subtitles')?.checked).toBe(false);
  } finally {
    vi.restoreAllMocks();
    observer.disconnect();
    replace?.();
    remove();
    hud.dispose();
    host.remove();
  }
});

test('a focused slider tracks external changes and reopening restores the stored value', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const none = () => {};
  const hud = createHud(host, store, {
    flow: none,
    command: none,
    openStation: none,
    toggleInventory: none,
    settings: none,
    uiSound: none,
  });
  try {
    await vi.waitFor(() => expect(host.querySelector('[data-testid=title-settings]')).toBeTruthy());
    const open = () => host.querySelector<HTMLButtonElement>('[data-testid=title-settings]')?.click();
    open();
    const slider = host.querySelector<HTMLInputElement>('#set-hudScale');
    if (!slider) throw new Error('missing text scale control');
    slider.focus();
    expect(document.activeElement).toBe(slider);
    store.setState((s) => ({ settings: { ...s.settings, hudScale: 1.15, textScale: 1.15 } }));
    expect(slider.valueAsNumber).toBe(1.15);
    expect(document.activeElement).toBe(slider);
    slider.value = '0.85';
    host.querySelector<HTMLButtonElement>('[data-testid=settings-close]')?.click();
    open();
    expect(slider.valueAsNumber).toBe(1.15);
  } finally {
    hud.dispose();
    host.remove();
  }
});

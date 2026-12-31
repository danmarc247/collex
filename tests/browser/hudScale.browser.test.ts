import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHud, createHudStore } from '../../src/game/hud';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';

const frame = () => new Promise(requestAnimationFrame);
afterEach(async () => {
  await page.viewport(1280, 720);
});
test.each([
  [640, 360, 'auto', 0.85, 0.7, 'compact'],
  [640, 360, 'auto', 1, 0.8, 'compact'],
  [1280, 720, 'auto', 1, 1, 'full'],
  [1280, 720, 'auto', 1.3, 1.3, 'compact'],
  [1920, 1080, 'auto', 1, 1.3, 'full'],
  [2560, 1440, 'auto', 1, 1.5, 'full'],
  [3840, 2160, 'auto', 1, 1.9, 'full'],
  [3840, 2160, 1.2, 1, 1.2, 'full'],
  [1280, 720, 1.4, 1.15, 1.61, 'compact'],
  [1280, 720, 2, 1.3, 2.6, 'compact'],
] as const)('HUD at %ix%i with %s and %f text', async (w, h, uiScale, textScale, scale, layout) => {
  await page.viewport(w, h);
  const host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  const idle = () => {};
  const hud = createHud(host, store, {
    flow: idle,
    command: idle,
    openStation: idle,
    toggleInventory: idle,
    settings: idle,
    uiSound: idle,
  });
  try {
    store.setState({
      settings: { ...DEFAULT_SETTINGS, uiScale, textScale, hudScale: textScale, reducedMotion: true },
    });
    const root = host.querySelector<HTMLElement>('.hud');
    if (!root) throw new Error('HUD missing');
    expect(root.style.getPropertyValue('--hud-scale')).toBe(String(scale));
    expect(parseFloat(getComputedStyle(root).fontSize)).toBeCloseTo(Math.max(12, scale * 14));
    expect(root.dataset.hud).toBe(layout);
    expect(root.dataset.hudCompact).toBe(String(layout === 'compact'));
    const select = host.querySelector<HTMLSelectElement>('[data-testid=set-uiScale]');
    expect(select?.value).toBe(String(uiScale));
    const checkCurrencyNames = () => {
      const labels = root.querySelectorAll('.currencies .cur-name');
      expect(labels).toHaveLength(3);
      for (const label of labels) {
        const style = getComputedStyle(label);
        expect(style.position).toBe('absolute');
        expect(style.clipPath).toBe('inset(50%)');
        expect(style.display).not.toBe('none');
        expect(label.textContent?.trim()).toBeTruthy();
        expect(label.parentElement?.title).toBe(label.textContent);
      }
    };
    checkCurrencyNames();
    store.setState((s) => ({ settings: { ...s.settings, compactHud: true } }));
    expect(root.dataset.hudCompact).toBe('true');
    checkCurrencyNames();
    const mutations: MutationRecord[] = [];
    const observer = new MutationObserver((records) => mutations.push(...records));
    observer.observe(root, { attributes: true, attributeFilter: ['style', 'data-hud'] });
    for (let i = 0; i < 20; i++) window.dispatchEvent(new Event('resize'));
    await frame();
    observer.disconnect();
    expect(mutations).toHaveLength(0);
    await page.viewport(1920, 1080);
    await expect
      .poll(() => root.style.getPropertyValue('--hud-scale'))
      .toBe(String(Math.round((uiScale === 'auto' ? 1.3 : uiScale) * textScale * 1000) / 1000));
  } finally {
    hud.dispose();
    host.remove();
  }
});

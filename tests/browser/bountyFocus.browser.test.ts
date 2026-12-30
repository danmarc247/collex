import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { createHubBountyPanel } from '../../src/game/hud/hubBountyPanel';
import { enterPanel } from '../../src/game/hud/menuMotion';
import { buildSector1ThreatDossier, createHubBountiesState } from '../../src/sim/systems/hubBounties';

test('Escape closes the bounty panel and restores the opener in the same event', () => {
  const opener = document.createElement('button');
  document.body.append(opener);
  const panel = createHubBountyPanel({ onClose: () => panel.setVisible(false) }, document.body);
  try {
    opener.focus();
    panel.setVisible(true);
    expect(panel.el.contains(document.activeElement)).toBe(true);
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, bubbles: true });
    document.activeElement?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(panel.el.hidden).toBe(true);
    expect(document.activeElement).toBe(opener);
  } finally {
    panel.dispose();
    opener.remove();
  }
});

test('the populated dispatch opens with the shared entrance and readable text', async () => {
  const panel = createHubBountyPanel({}, document.body);
  try {
    const state = createHubBountiesState(77, 1, { level: 3 });
    panel.update(state, buildSector1ThreatDossier(state));
    panel.setVisible(true);
    enterPanel(panel.el);
    const blocks = panel.el.getAnimations({ subtree: true });
    expect(blocks.length).toBeGreaterThan(1);
    for (const block of blocks) block.finish();
    expect(getComputedStyle(panel.el).opacity).toBe('1');
    const textNodes = [...panel.el.querySelectorAll<HTMLElement>('*')].filter(
      (el) =>
        el.getClientRects().length &&
        [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()),
    );
    expect(textNodes.length).toBeGreaterThan(10);
    for (const el of textNodes)
      expect(parseFloat(getComputedStyle(el).fontSize), el.textContent ?? '').toBeGreaterThanOrEqual(12);
    const shots = import.meta.env.VITE_REVIEW_SHOTS;
    if (shots) {
      await page.viewport(1280, 720);
      await page.screenshot({ path: `${shots}/dispatch.png` });
    }
  } finally {
    panel.dispose();
  }
});

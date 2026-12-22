import { expect, test } from 'vitest';
import { createHubBountyPanel } from '../../src/game/hud/hubBountyPanel';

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

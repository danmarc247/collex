/** The unread count of the guide must look like a badge before the guide itself was ever opened. */
import { expect, test } from 'vitest';
import '../../src/game/hud/skinTokens.css';
import '../../src/game/hud/hud.css';

test('the unread count stands apart from the words Field Guide', () => {
  const hud = document.createElement('div');
  hud.className = 'hud';
  const badge = document.createElement('span');
  badge.className = 'pause-guide-badge';
  badge.textContent = '7';
  hud.append(badge);
  document.body.append(hud);
  const style = getComputedStyle(badge);
  expect(Number.parseFloat(style.marginLeft)).toBeGreaterThanOrEqual(4);
  expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  hud.remove();
});

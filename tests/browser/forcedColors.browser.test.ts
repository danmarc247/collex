import { expect, test } from 'vitest';
import '../../src/game/hud/skinTokens.css';

test('Meters under forced colours: fills and tracks keep their colour, text follows the system', () => {
  const rule = [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .find((r): r is CSSMediaRule => r instanceof CSSMediaRule && r.conditionText.includes('forced-colors'));
  const keep = rule?.cssRules[0] as CSSStyleRule;
  expect(keep.style.getPropertyValue('forced-color-adjust')).toBe('none');

  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML =
    '<i class="ebar-fill"></i><i class="ebar-track"></i><canvas></canvas><p class="label">HP</p>';
  document.body.append(hud);
  expect([...hud.children].map((el) => el.matches(keep.selectorText))).toEqual([true, true, true, false]);
  hud.remove();
});

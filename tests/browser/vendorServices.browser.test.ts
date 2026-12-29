import { expect, test } from 'vitest';
import { focusables } from '../../src/game/contracts/dom';
import { section } from '../../src/game/hud/stations/common';
import { vendorServices } from '../../src/game/hud/stations/vendorServices';

test('Vendor services', () => {
  const root = document.createElement('div');
  document.body.append(root);
  try {
    const build = () => [
      section('Stock', document.createElement('button')),
      section('Repair', document.createElement('button')),
    ];
    const services = vendorServices();
    root.replaceChildren(...services.group(build()));
    const headings = root.querySelectorAll('summary');
    expect(headings).toHaveLength(2);
    expect(focusables(root).map((e) => e.tagName)).toEqual(['SUMMARY', 'BUTTON', 'SUMMARY']);
    headings[1]?.click();
    expect(root.querySelectorAll('details[open]')).toHaveLength(1);
    expect(root.querySelector('details[open] summary')?.textContent).toBe('Repair');
    root.replaceChildren(...services.group(build()));
    expect(root.querySelector('details[open] summary')?.textContent).toBe('Repair');
  } finally {
    root.remove();
  }
});

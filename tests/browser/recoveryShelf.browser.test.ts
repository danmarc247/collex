import { expect, test } from 'vitest';
import { buildStashPanelViewModel } from '../../src/game/contracts/outpostSnapshots';
import { createStashPanel } from '../../src/game/hud/stashPanel';
import { createRng } from '../../src/sim/core';
import { createSim, destroySim } from '../../src/sim/create';
import { generateItem } from '../../src/sim/items';
import { step } from '../../src/sim/step';
import { noActions } from '../../src/sim/world/actions';
import { Inventory } from '../../src/sim/world/traits';

test('a recovered item can be focused and moved from the locker into the bag for free', () => {
  const sim = createSim({ scene: 'hub', seed: 7 });
  const panel = createStashPanel(
    { onRecover: (itemId) => step(sim, { ...noActions(), commands: [{ type: 'recovery_take', itemId }] }) },
    document.body,
  );
  try {
    const bag = sim.world.get(Inventory);
    if (!bag) throw new Error('missing inventory');
    const item = generateItem(createRng(7), bag, { tier: 4, level: 1, kind: 'boots' });
    bag.recovery = [item];
    const price = bag.currencies.scrip;
    panel.update(buildStashPanelViewModel(sim));
    panel.setVisible(true);
    const slot = panel.el.querySelector<HTMLButtonElement>('[data-testid="recovery-slot-0"]');
    if (!slot) throw new Error('missing shelf button');
    expect(slot.getBoundingClientRect().width).toBeGreaterThan(0);
    const badge = slot.querySelector('.stash-slot-lock');
    if (!badge) throw new Error('missing lock badge');
    expect(getComputedStyle(badge).display).toBe('none');
    expect(slot.getAttribute('aria-label')).toContain('for free');
    slot.focus();
    expect(document.activeElement).toBe(slot);
    slot.click();
    panel.update(buildStashPanelViewModel(sim));
    expect(slot.getBoundingClientRect().width).toBe(0);
    expect(bag.items).toContainEqual(item);
    expect(bag.currencies.scrip).toBe(price);
  } finally {
    panel.dispose();
    destroySim(sim);
  }
});

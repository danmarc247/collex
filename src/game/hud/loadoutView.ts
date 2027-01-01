/** Skills panel. Changes go through onAssignSkill and onSwapSlots. */
import type { SkillSlotIndex } from '../../sim/systems';
import { clear, h, setAttr, setHidden, setText } from './dom';
import { createFixedTiles, loadoutKeys } from './skillLoadoutTiles';
import { renderSkillModifiers } from './skillModifiers';
import { renderSkillNumbers, skillNumbers } from './skillNumbers';
import {
  resolveSkillModifiers,
  type SkillCatalogItem,
  type SkillProviderContext,
} from './skillProviderRegistry';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
export function createLoadoutView() {
  // Header
  const titleEl = h('h2', { class: 'slc-title', text: 'Skills' });
  const profileBadgeEl = h('span', {
    class: 'slc-profile-badge',
    'data-testid': 'skill-loadout-profile-badge',
    text: 'Vanguard Breacher',
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'slc-close-btn',
    'data-testid': 'skill-loadout-close',
    'aria-label': 'Close [Esc] Skill Loadout Configurator',
    text: 'CLOSE [ESC]',
  });
  const headerEl = h(
    'div',
    { class: 'slc-header' },
    h('div', { class: 'slc-title-group' }, titleEl, profileBadgeEl),
    closeBtn,
  );

  const fixed = createFixedTiles();
  const { primaryNameEl, secondaryNameEl, dashNameEl } = fixed;

  // Interactive Slots 1..4
  interface SlotButtonRef {
    readonly index: SkillSlotIndex;
    readonly button: HTMLButtonElement;
    readonly glyphEl: HTMLElement;
    readonly nameEl: HTMLElement;
    readonly keyEl: HTMLElement;
  }

  const slotRefs: SlotButtonRef[] = SLOT_INDICES.map((idx) => {
    const keycap = h('kbd', { class: 'slc-keycap', text: String(idx + 1) });
    const glyphEl = h('span', { class: 'slc-slot-glyph', 'aria-hidden': 'true', text: '' });
    const nameEl = h('span', { class: 'slc-slot-name', text: 'EMPTY' });
    const button = h(
      'button',
      {
        type: 'button',
        class: 'slc-slot-tile is-interactive is-empty',
        'data-slot': String(idx),
        'data-testid': `skill-loadout-slot-${idx}`,
        'data-skill-id': '',
        'aria-pressed': idx === 0 ? 'true' : 'false',
      },
      h('div', { class: 'slc-slot-top' }, keycap, glyphEl),
      nameEl,
    );
    return { index: idx, button, glyphEl, nameEl, keyEl: keycap };
  });
  const updateKeys = loadoutKeys(fixed, slotRefs);

  const activeBarEl = h(
    'div',
    {
      class: 'slc-active-bar',
      role: 'group',
      'aria-label': 'Active Skill Bar Mirror',
      'data-testid': 'skill-loadout-active-bar',
    },
    h('div', { class: 'slc-bar-group' }, ...fixed.tiles),
    h('div', { class: 'slc-bar-divider', 'aria-hidden': 'true' }),
    h('div', { class: 'slc-bar-group' }, ...slotRefs.map((r) => r.button)),
  );

  // Pool Pane (left)
  const tabsEl = h('div', {
    class: 'slc-tabs',
    role: 'tablist',
    'aria-label': 'Skill Categories',
    'data-testid': 'skill-loadout-tabs',
  });
  const gridEl = h('div', {
    class: 'slc-grid',
    role: 'tabpanel',
    'data-testid': 'skill-loadout-pool',
  });
  const poolPaneEl = h('div', { class: 'slc-pool-pane' }, tabsEl, gridEl);

  // Inspector Pane (right)
  const inspectorGlyphEl = h('span', {
    class: 'slc-inspector-glyph',
    'data-testid': 'skill-inspector-glyph',
    'aria-hidden': 'true',
    text: '◆',
  });
  const inspectorNameEl = h('h3', {
    class: 'slc-inspector-name',
    'data-testid': 'skill-inspector-name',
    text: 'Select a Skill',
  });
  const inspectorSourceEl = h('div', {
    class: 'slc-inspector-source',
    'data-testid': 'skill-inspector-source',
    text: '',
  });
  const inspectorLockBannerEl = h('div', {
    class: 'slc-lock-banner',
    role: 'status',
    'data-testid': 'skill-inspector-lock-reason',
    text: '',
  });
  setHidden(inspectorLockBannerEl, true);

  const inspectorDescEl = h('p', {
    class: 'slc-inspector-desc',
    'data-testid': 'skill-inspector-desc',
    text: '',
  });
  const metricsEl = h('div', { class: 'slc-metrics', 'data-testid': 'skill-inspector-metrics' });
  const tagsEl = h('div', { class: 'slc-tags', 'data-testid': 'skill-inspector-tags' });

  const assignBtn = h('button', {
    type: 'button',
    class: 'slc-btn is-primary',
    'data-testid': 'skill-inspector-assign',
    text: 'Assign to Slot 1',
  });
  const swapBtn = h('button', {
    type: 'button',
    class: 'slc-btn',
    'data-testid': 'skill-loadout-swap-slot',
    text: 'Swap Slot 1',
  });
  const clearSlotBtn = h('button', {
    type: 'button',
    class: 'slc-btn',
    'data-testid': 'skill-loadout-clear-slot',
    text: 'Clear Slot 1',
  });
  const actionsEl = h('div', { class: 'slc-actions' }, assignBtn, swapBtn, clearSlotBtn);

  const modifierListEl = h('div', {
    class: 'slc-modifier-list',
    'data-testid': 'skill-inspector-modifiers',
  });
  const modifiersSectionEl = h(
    'div',
    { class: 'slc-modifiers-section' },
    h('h4', { class: 'slc-section-heading', text: 'Augmentations' }),
    modifierListEl,
  );

  const inspectorPaneEl = h(
    'div',
    { class: 'slc-inspector-pane', 'data-testid': 'skill-loadout-inspector' },
    h(
      'div',
      { class: 'slc-inspector-head' },
      h(
        'div',
        { class: 'slc-inspector-title-row' },
        inspectorGlyphEl,
        h('div', {}, inspectorNameEl, inspectorSourceEl),
      ),
    ),
    inspectorLockBannerEl,
    inspectorDescEl,
    metricsEl,
    tagsEl,
    actionsEl,
    modifiersSectionEl,
  );

  const bodyEl = h('div', { class: 'slc-body' }, poolPaneEl, inspectorPaneEl);

  const dialogEl = h(
    'div',
    {
      class: 'slc-dialog',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Skill Loadout Configurator',
      'data-testid': 'skill-loadout-dialog',
      tabindex: -1,
    },
    headerEl,
    activeBarEl,
    bodyEl,
  );

  const el = h(
    'div',
    {
      class: 'slc-backdrop',
      'data-testid': 'skill-loadout-panel',
      'data-open': 'false',
    },
    dialogEl,
  );
  setHidden(el, true);
  function fillInspector(
    item: SkillCatalogItem | null,
    selectedSlot: SkillSlotIndex,
    swapSourceSlot: SkillSlotIndex | null,
    lastBoundSlots: readonly (string | null)[],
    lastCtx: SkillProviderContext | null,
  ): void {
    const slotNum = selectedSlot + 1;
    const slotOccupied = lastBoundSlots[selectedSlot] !== null;

    setText(
      swapBtn,
      swapSourceSlot === null ? `Swap Slot ${slotNum}` : `Cancel Swap (Slot ${swapSourceSlot + 1})`,
    );
    setText(clearSlotBtn, `Clear Slot ${slotNum}`);
    setAttr(clearSlotBtn, 'aria-disabled', slotOccupied ? null : 'true');

    if (!item) {
      setText(inspectorGlyphEl, '◆');
      setText(inspectorNameEl, 'Select a Skill');
      setText(inspectorSourceEl, '');
      setHidden(inspectorLockBannerEl, true);
      setText(inspectorDescEl, 'Choose a skill to see what it does.');
      clear(metricsEl);
      clear(tagsEl);
      clear(modifierListEl);
      setText(assignBtn, `Assign to Slot ${slotNum}`);
      setAttr(assignBtn, 'aria-disabled', 'true');
      return;
    }

    setText(inspectorGlyphEl, item.glyph);
    setText(inspectorNameEl, item.name);
    setText(
      inspectorSourceEl,
      item.sourceLabel ?? (item.source === 'chassis' ? 'Chassis Profile' : 'Item-Granted'),
    );

    if (!item.eligible) {
      const msg =
        item.reason ??
        (item.unlockLevel
          ? `Requires Level ${item.unlockLevel}`
          : `Requires equipped gear granting ${item.name}`);
      setText(inspectorLockBannerEl, msg);
      setHidden(inspectorLockBannerEl, false);
    } else {
      setText(inspectorLockBannerEl, '');
      setHidden(inspectorLockBannerEl, true);
    }

    setText(inspectorDescEl, item.description);

    // Core telemetry metrics
    clear(metricsEl);
    if (lastCtx) renderSkillNumbers(metricsEl, skillNumbers(item, lastCtx));

    // Tags (damage/ailment + paint synergy)
    clear(tagsEl);
    for (const tag of item.tags) {
      tagsEl.append(h('span', { class: 'slc-tag', text: tag }));
    }
    if (item.paintTag && item.paintTag !== 'NONE') {
      tagsEl.append(h('span', { class: 'slc-tag is-paint', text: `PAINT: ${item.paintTag}` }));
    }

    // Assign action button
    const boundIdx = lastBoundSlots.indexOf(item.skillId);
    const assignLabel =
      boundIdx >= 0 && boundIdx !== selectedSlot ? `Swap to Slot ${slotNum}` : `Assign to Slot ${slotNum}`;
    setText(assignBtn, assignLabel);
    setAttr(assignBtn, 'aria-disabled', item.eligible ? null : 'true');

    renderSkillModifiers(modifierListEl, lastCtx ? resolveSkillModifiers(item.skillId, lastCtx) : []);
  }

  return {
    profileBadgeEl,
    closeBtn,
    updateKeys,
    activeBarEl,
    tabsEl,
    gridEl,
    assignBtn,
    swapBtn,
    clearSlotBtn,
    modifiersSectionEl,
    inspectorPaneEl,
    dialogEl,
    el,
    slotRefs,
    primaryNameEl,
    secondaryNameEl,
    dashNameEl,
    fillInspector,
  };
}

/** Skills panel. Changes go through onAssignSkill and onSwapSlots. */
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  DEFAULT_CHASSIS_PROFILE_ID,
  type SkillSlotIndex,
} from '../../sim/systems';
import { catalogue, skillBadge } from './skillCatalogue';
import './skillLoadoutPanel.css';
import { clear, focusFirst, h, setAttr, setHidden, setText, toggleClass, trapTab } from './dom';
import { beginChange, enterPanel, spotOf, switchTab, travel } from './menuMotion';
import {
  createLoadoutDirtyGuard,
  isHudState,
  normalizePanelState,
  resolveSlotDisplayName,
  type SkillLoadoutPanelState,
} from './skillLoadoutSignature';
import { createFixedTiles, loadoutKeys } from './skillLoadoutTiles';
import { renderSkillModifiers } from './skillModifiers';
import { renderSkillNumbers, skillCooldownText, skillNumbers } from './skillNumbers';
import {
  getSkillGlyph,
  type ResolvedSkillCategory,
  resolveSkillCategories,
  resolveSkillModifiers,
  type SkillCatalogItem,
  type SkillProviderContext,
} from './skillProviderRegistry';
import type { HudState } from './state';
import { refuse } from './ui';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];

const SELECTED_TAB = '.slc-tab[aria-selected="true"]';
/** With another skill its numbers count and its texts cross-fade. */
const INSPECTOR_CHANGES = {
  values: { box: '.slc-metric', name: 'data-metric', text: '.slc-metric-val' },
  texts: '.slc-inspector-title-row, .slc-inspector-desc',
};

export type SkillLoadoutUiSound = 'hover' | 'click' | 'open' | 'close' | 'deny' | 'equip' | 'tab';

export interface SkillLoadoutPanelOptions {
  readonly root?: HTMLElement | null;
  readonly onAssignSkill: (slot: SkillSlotIndex, skillId: string | null) => void;
  readonly onSwapSlots: (slotA: SkillSlotIndex, slotB: SkillSlotIndex) => void;
  readonly onClose: () => void;
  readonly onUiSound?: (name: SkillLoadoutUiSound) => void;
}

export type { SkillLoadoutPanelState } from './skillLoadoutSignature';

export interface SkillLoadoutPanel {
  readonly el: HTMLElement;
  readonly dialogEl: HTMLElement;
  update(state: SkillLoadoutPanelState | HudState, openOverride?: boolean): void;
  isOpen(): boolean;
  getSelectedSlot(): SkillSlotIndex;
  getSelectedSkillId(): string | null;
  dispose(): void;
}

/**
 * Creates the standalone skinnable Skill Loadout Configurator modal panel.
 * Short-circuits with zero DOM writes when closed or when loadout inputs are unchanged.
 */
export function createSkillLoadoutPanel(options: SkillLoadoutPanelOptions): SkillLoadoutPanel {
  const { root, onAssignSkill, onSwapSlots, onClose, onUiSound } = options;

  let disposed = false;
  let open = false;
  let selectedSlot: SkillSlotIndex = 0;
  let swapSourceSlot: SkillSlotIndex | null = null;
  let showAll = false;
  let activeCategoryId: string | null = null;
  let selectedSkillId: string | null = null;
  let lastCategories: readonly ResolvedSkillCategory[] = [];
  let lastCtx: SkillProviderContext | null = null;
  let lastBoundSlots: [string | null, string | null, string | null, string | null] = [null, null, null, null];
  const dirtyGuard = createLoadoutDirtyGuard();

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
    h('h4', { class: 'slc-section-heading', text: 'Augmentation & Modifier Nodes' }),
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

  if (root) root.append(el);

  function findCatalogItem(skillId: string | null): SkillCatalogItem | null {
    if (!skillId) return null;
    for (const cat of lastCategories) {
      const found = cat.skills.find((s) => s.skillId === skillId);
      if (found) return found;
    }
    return null;
  }

  function renderSlotButtons(): void {
    for (const ref of slotRefs) {
      const boundId = lastBoundSlots[ref.index];
      const name = resolveSlotDisplayName(boundId);
      const isSelected = selectedSlot === ref.index;
      const isSwapSource = swapSourceSlot === ref.index;

      toggleClass(ref.button, 'is-empty', boundId === null);
      toggleClass(ref.button, 'is-selected', isSelected);
      toggleClass(ref.button, 'is-swap-source', isSwapSource);
      setAttr(ref.button, 'aria-pressed', isSelected ? 'true' : 'false');
      setAttr(ref.button, 'data-skill-id', boundId ?? '');
      setText(ref.glyphEl, boundId ? getSkillGlyph(boundId) : '');
      setText(ref.nameEl, name);
    }
  }

  function renderInspector(): void {
    const moved = beginChange(inspectorPaneEl, INSPECTOR_CHANGES);
    fillInspector();
    moved();
  }

  /** Runs `change` and lets the mark go from the chosen element to the one chosen after it. */
  function withMark(host: HTMLElement, chosen: string, change: () => void): void {
    // The small DOM stubs of the unit tests cannot be searched.
    const find = () => host.querySelector?.<HTMLElement>(chosen);
    const from = spotOf(find());
    change();
    travel(from, find());
  }

  function fillInspector(): void {
    const item = findCatalogItem(selectedSkillId);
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

  function renderCategoryTabsAndGrid(): void {
    const activeEl = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    const focusedCategoryId =
      activeEl && tabsEl.contains(activeEl) ? activeEl.getAttribute('data-category-id') : null;
    const focusedSkillId =
      activeEl && gridEl.contains(activeEl) ? activeEl.getAttribute('data-skill-id') : null;
    let focusTarget: HTMLElement | null = null;

    clear(tabsEl);
    clear(gridEl);

    if (lastCategories.length === 0) return;
    if (!activeCategoryId || !lastCategories.some((c) => c.id === activeCategoryId)) {
      activeCategoryId = lastCategories[0]?.id ?? null;
    }

    for (const cat of lastCategories) {
      const isSelected = cat.id === activeCategoryId;
      const tabBtn = h('button', {
        type: 'button',
        class: 'slc-tab',
        role: 'tab',
        'aria-selected': isSelected ? 'true' : 'false',
        'data-category-id': cat.id,
        'data-testid': `skill-category-tab-${cat.id}`,
        text: `${cat.label} (${cat.skills.length})`,
      });
      tabBtn.addEventListener('click', () => {
        if (disposed) return;
        const from = activeCategoryId === cat.id ? null : spotOf(tabsEl.querySelector?.(SELECTED_TAB));
        activeCategoryId = cat.id;
        showAll = false;
        onUiSound?.('tab');
        renderCategoryTabsAndGrid();
        switchTab(from, tabsEl.querySelector?.<HTMLElement>(SELECTED_TAB), gridEl);
      });
      if (focusedCategoryId !== null && cat.id === focusedCategoryId) focusTarget = tabBtn;
      tabsEl.append(tabBtn);
    }

    const activeCat = lastCategories.find((c) => c.id === activeCategoryId) ?? lastCategories[0];
    if (!activeCat) {
      focusTarget?.focus({ preventScroll: true });
      return;
    }

    const { visible, next } = catalogue(activeCat, tabsEl, showAll, () => {
      showAll = !showAll;
      onUiSound?.('tab');
      renderCategoryTabsAndGrid();
    });
    for (const skill of visible) {
      const boundIdx = lastBoundSlots.indexOf(skill.skillId);
      const isSelected = selectedSkillId === skill.skillId;
      const badgeEl = skillBadge(skill, boundIdx, next);
      const card = h(
        'button',
        {
          type: 'button',
          class: `slc-skill-card${isSelected ? ' is-selected' : ''}${skill.eligible ? '' : ' is-locked'}`,
          'data-testid': `skill-card-${skill.skillId}`,
          'data-skill-id': skill.skillId,
          'data-category-id': activeCat.id,
          'data-eligible': skill.eligible ? 'true' : 'false',
          'data-source': skill.source,
          'aria-pressed': isSelected ? 'true' : 'false',
        },
        h(
          'div',
          { class: 'slc-card-head' },
          h(
            'span',
            { class: 'slc-card-title' },
            h('span', { 'aria-hidden': 'true', text: skill.glyph }),
            h('span', { text: skill.name }),
          ),
          badgeEl,
        ),
        h(
          'div',
          { class: 'slc-card-meta' },
          h('span', { text: `${skill.energyCost} EN` }),
          h('span', { text: lastCtx ? skillCooldownText(skill, lastCtx) : '' }),
        ),
      );

      card.addEventListener('click', () => {
        if (disposed) return;
        selectedSkillId = skill.skillId;
        onUiSound?.('click');
        withMark(gridEl, '.slc-skill-card.is-selected', renderCategoryTabsAndGrid);
        renderInspector();
      });

      card.addEventListener('dblclick', () => {
        if (disposed) return;
        selectedSkillId = skill.skillId;
        if (!skill.eligible) {
          refuse(card, onUiSound);
          renderInspector();
          return;
        }
        onUiSound?.('equip');
        onAssignSkill(selectedSlot, skill.skillId);
      });

      if (focusedSkillId !== null && skill.skillId === focusedSkillId) focusTarget = card;
      gridEl.append(card);
    }

    focusTarget?.focus({ preventScroll: true });
  }

  // Event wiring
  const handleBackdropClick = (e: MouseEvent): void => {
    if (disposed) return;
    if (e.target === el) {
      onUiSound?.('close');
      onClose();
    }
  };

  const handleCloseClick = (): void => {
    if (disposed) return;
    onUiSound?.('close');
    onClose();
  };

  const handleKeyDown = (e: KeyboardEvent): void => {
    if (disposed || !open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onUiSound?.('close');
      onClose();
      return;
    }
    if (e.key === 'Tab') {
      trapTab(dialogEl, e);
    }
  };

  const handleAssignClick = (): void => {
    if (disposed) return;
    const item = findCatalogItem(selectedSkillId);
    if (!item?.eligible) {
      refuse(assignBtn, onUiSound);
      return;
    }
    swapSourceSlot = null;
    onUiSound?.('equip');
    onAssignSkill(selectedSlot, item.skillId);
  };

  const handleSwapBtnClick = (): void => {
    if (disposed) return;
    swapSourceSlot = swapSourceSlot === null ? selectedSlot : null;
    onUiSound?.('click');
    renderSlotButtons();
    renderInspector();
  };

  const handleClearSlotClick = (): void => {
    if (disposed) return;
    if (lastBoundSlots[selectedSlot] === null) {
      refuse(clearSlotBtn, onUiSound);
      return;
    }
    swapSourceSlot = null;
    onUiSound?.('click');
    onAssignSkill(selectedSlot, null);
  };

  const slotCleanups: (() => void)[] = [];
  for (const ref of slotRefs) {
    const onSlotClick = (e: MouseEvent): void => {
      if (disposed) return;
      if (swapSourceSlot !== null) {
        const from = swapSourceSlot;
        swapSourceSlot = null;
        if (from !== ref.index) {
          selectedSlot = ref.index;
          onUiSound?.('equip');
          onSwapSlots(from, ref.index);
        }
        renderSlotButtons();
        renderInspector();
        return;
      }
      if (e.shiftKey && selectedSlot !== ref.index) {
        const from = selectedSlot;
        selectedSlot = ref.index;
        onUiSound?.('equip');
        onSwapSlots(from, ref.index);
        renderSlotButtons();
        renderInspector();
        return;
      }
      selectedSlot = ref.index;
      const boundId = lastBoundSlots[ref.index];
      if (boundId) selectedSkillId = boundId;
      onUiSound?.('click');
      withMark(activeBarEl, '.slc-slot-tile.is-selected', renderSlotButtons);
      renderCategoryTabsAndGrid();
      renderInspector();
    };

    const onSlotKeyDown = (e: KeyboardEvent): void => {
      if (disposed) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = ((ref.index + 1) % 4) as SkillSlotIndex;
        slotRefs[next]?.button.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = ((ref.index + 3) % 4) as SkillSlotIndex;
        slotRefs[prev]?.button.focus();
      }
    };

    ref.button.addEventListener('click', onSlotClick);
    ref.button.addEventListener('keydown', onSlotKeyDown);
    slotCleanups.push(() => {
      ref.button.removeEventListener('click', onSlotClick);
      ref.button.removeEventListener('keydown', onSlotKeyDown);
    });
  }

  el.addEventListener('click', handleBackdropClick);
  closeBtn.addEventListener('click', handleCloseClick);
  dialogEl.addEventListener('keydown', handleKeyDown);
  assignBtn.addEventListener('click', handleAssignClick);
  swapBtn.addEventListener('click', handleSwapBtnClick);
  clearSlotBtn.addEventListener('click', handleClearSlotClick);

  function update(rawState: SkillLoadoutPanelState | HudState, openOverride?: boolean): void {
    if (disposed) return;
    const nextOpen =
      openOverride !== undefined ? openOverride : isHudState(rawState) ? false : Boolean(rawState.open);

    // Zero closed-state overhead: short-circuit immediately when already closed.
    if (!nextOpen && !open) return;

    if (!nextOpen && open) {
      open = false;
      swapSourceSlot = null;
      dirtyGuard.reset();
      setHidden(el, true);
      setAttr(el, 'data-open', 'false');
      return;
    }

    const wasClosed = !open;
    open = true;
    const state = normalizePanelState(rawState, true);
    updateKeys(isHudState(rawState) ? rawState.settings : undefined);

    if (wasClosed) {
      setHidden(el, false);
      setAttr(el, 'data-open', 'true');
    }

    const simple = isHudState(rawState) && (rawState.training ?? 30) < 21;
    setHidden(modifiersSectionEl, simple);
    setHidden(profileBadgeEl, simple);
    const dirty = dirtyGuard.check(state);
    if (!wasClosed && !dirty) return;

    const profileId: ChassisProfileId = state.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID;
    const profileDef = CHASSIS_PROFILES[profileId] ?? CHASSIS_PROFILES[DEFAULT_CHASSIS_PROFILE_ID];
    const characterLevel = state.characterLevel ?? 1;

    setText(profileBadgeEl, `${profileDef.name} // LV ${characterLevel}`);
    setText(primaryNameEl, state.weaponClassName ?? 'PRIMARY');
    setText(secondaryNameEl, state.secondaryLabel ?? 'STAND AND ATTACK');
    setText(dashNameEl, state.dashLabel ?? 'DODGE');

    lastBoundSlots = [
      state.slots[0]?.skillId ?? null,
      state.slots[1]?.skillId ?? null,
      state.slots[2]?.skillId ?? null,
      state.slots[3]?.skillId ?? null,
    ];

    lastCtx = {
      characterLevel,
      chassisProfileId: profileId,
      equipped: state.equipped ?? {},
      sovereignCatalysts: state.sovereignCatalysts,
      boundSlots: lastBoundSlots,
      eligibilityBySkillId: state.eligibilityBySkillId,
    };

    lastCategories = resolveSkillCategories(lastCtx);
    if (simple)
      lastCategories = lastCategories
        .map((c) => ({ ...c, skills: c.skills.filter((skill) => skill.eligible) }))
        .filter((c) => c.skills.length > 0);

    if (!selectedSkillId || !findCatalogItem(selectedSkillId)) {
      selectedSkillId = lastBoundSlots[selectedSlot] ?? lastCategories[0]?.skills[0]?.skillId ?? null;
    }

    renderSlotButtons();
    renderCategoryTabsAndGrid();
    renderInspector();

    if (wasClosed) {
      enterPanel(dialogEl);
      focusFirst(dialogEl);
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    el.removeEventListener('click', handleBackdropClick);
    closeBtn.removeEventListener('click', handleCloseClick);
    dialogEl.removeEventListener('keydown', handleKeyDown);
    assignBtn.removeEventListener('click', handleAssignClick);
    swapBtn.removeEventListener('click', handleSwapBtnClick);
    clearSlotBtn.removeEventListener('click', handleClearSlotClick);
    for (const cleanup of slotCleanups) cleanup();
    if (typeof el.remove === 'function') {
      el.remove();
    }
  }

  return {
    el,
    dialogEl,
    update,
    isOpen: () => open,
    getSelectedSlot: () => selectedSlot,
    getSelectedSkillId: () => selectedSkillId,
    dispose,
  };
}

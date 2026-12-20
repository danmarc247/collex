/**
 * Skinnable & Expandable Skill Loadout Configurator Panel (`src/game/hud/skillLoadoutPanel.ts`).
 *
 * Pure HUD view component: never mutates ECS or simulation state directly.
 * Emits all loadout changes via `onAssignSkill` / `onSwapSlots` callbacks.
 */
import './skillLoadoutPanel.css';
import {
  CHASSIS_PROFILES,
  type ChassisProfileId,
  DEFAULT_CHASSIS_PROFILE_ID,
} from '../../sim/systems/chassisProfiles';
import {
  type EquippedItemsMap,
  SKILL_DEFS,
  type SkillEligibilityResult,
  type SkillId,
  type SkillSlotIndex,
} from '../../sim/systems/skills';
import { clear, focusFirst, h, setAttr, setHidden, setText, toggleClass, trapTab } from './dom';
import type { SkillBarSlotSource } from './skillBar';
import {
  getSkillGlyph,
  type ResolvedSkillCategory,
  resolveSkillCategories,
  resolveSkillModifiers,
  type SkillCatalogItem,
  type SkillProviderContext,
} from './skillProviderRegistry';
import type { HudState } from './state';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];

export type SkillLoadoutUiSound = 'hover' | 'click' | 'open' | 'close' | 'deny' | 'equip' | 'tab';

export interface SkillLoadoutPanelOptions {
  readonly root?: HTMLElement | null;
  readonly onAssignSkill: (slot: SkillSlotIndex, skillId: string | null) => void;
  readonly onSwapSlots: (slotA: SkillSlotIndex, slotB: SkillSlotIndex) => void;
  readonly onClose: () => void;
  readonly onUiSound?: (name: SkillLoadoutUiSound) => void;
}

export interface SkillLoadoutPanelState {
  readonly open: boolean;
  readonly slots: readonly (SkillBarSlotSource | null | undefined)[];
  readonly activeSlot?: number;
  readonly energy?: number;
  readonly characterLevel?: number;
  readonly chassisProfileId?: ChassisProfileId;
  readonly equipped?: EquippedItemsMap;
  readonly weaponClassName?: string;
  readonly secondaryLabel?: string;
  readonly dashLabel?: string;
  readonly eligibilityBySkillId?: Readonly<Record<string, SkillEligibilityResult>>;
}

export interface SkillLoadoutPanel {
  readonly el: HTMLElement;
  readonly dialogEl: HTMLElement;
  update(state: SkillLoadoutPanelState | HudState, openOverride?: boolean): void;
  isOpen(): boolean;
  getSelectedSlot(): SkillSlotIndex;
  getSelectedSkillId(): string | null;
  dispose(): void;
}

function isHudState(input: SkillLoadoutPanelState | HudState): input is HudState {
  return 'flow' in input && 'scene' in input && 'currencies' in input;
}

function normalizePanelState(
  input: SkillLoadoutPanelState | HudState,
  openOverride?: boolean,
): SkillLoadoutPanelState {
  if (!isHudState(input)) {
    return openOverride === undefined ? input : { ...input, open: openOverride };
  }
  const skills = input.skills;
  const slots = skills && 'slots' in skills && Array.isArray(skills.slots) ? skills.slots : [];
  const weaponClass = input.character?.weaponClass ?? input.equipped?.weapon?.weaponClass ?? 'Primary';
  return {
    open: openOverride ?? false,
    slots,
    activeSlot: skills && 'activeSlot' in skills ? skills.activeSlot : -1,
    energy: input.energy,
    characterLevel: input.character?.level ?? 1,
    chassisProfileId: DEFAULT_CHASSIS_PROFILE_ID,
    equipped: input.equipped as unknown as EquippedItemsMap,
    weaponClassName: weaponClass.toUpperCase(),
    secondaryLabel: 'HEAVY / ALT',
    dashLabel: 'DODGE',
  };
}

function formatCooldownSec(steps: number): string {
  const sec = steps / 60;
  return Number.isInteger(sec) ? `${sec}s` : `${sec.toFixed(1)}s`;
}

function resolveSlotDisplayName(skillId: string | null): string {
  if (!skillId) return 'EMPTY';
  if (Object.hasOwn(SKILL_DEFS, skillId)) {
    return SKILL_DEFS[skillId as SkillId].name;
  }
  return skillId;
}

/**
 * Creates the standalone skinnable Skill Loadout Configurator modal panel.
 * Short-circuits with zero DOM writes when closed.
 */
export function createSkillLoadoutPanel(options: SkillLoadoutPanelOptions): SkillLoadoutPanel {
  const { root, onAssignSkill, onSwapSlots, onClose, onUiSound } = options;

  let disposed = false;
  let open = false;
  let selectedSlot: SkillSlotIndex = 0;
  let swapSourceSlot: SkillSlotIndex | null = null;
  let activeCategoryId: string | null = null;
  let selectedSkillId: string | null = null;
  let lastCategories: readonly ResolvedSkillCategory[] = [];
  let lastCtx: SkillProviderContext | null = null;
  let lastBoundSlots: [string | null, string | null, string | null, string | null] = [null, null, null, null];

  // Header
  const titleEl = h('h2', { class: 'slc-title', text: 'Skill Loadout Configurator' });
  const profileBadgeEl = h('span', {
    class: 'slc-profile-badge',
    'data-testid': 'skill-loadout-profile-badge',
    text: 'Vanguard Breacher',
  });
  const closeBtn = h('button', {
    type: 'button',
    class: 'slc-close-btn',
    'data-testid': 'skill-loadout-close',
    'aria-label': 'Close Skill Loadout Configurator',
    text: 'CLOSE [ESC]',
  });
  const headerEl = h(
    'div',
    { class: 'slc-header' },
    h('div', { class: 'slc-title-group' }, titleEl, profileBadgeEl),
    closeBtn,
  );

  // Read-only Primary / Secondary / Dash tiles
  const primaryNameEl = h('span', { class: 'slc-slot-name', text: 'PRIMARY' });
  const primaryTile = h(
    'div',
    {
      class: 'slc-slot-tile is-readonly',
      'data-testid': 'skill-loadout-primary',
      'aria-label': 'Primary Attack (LMB)',
    },
    h('div', { class: 'slc-slot-top' }, h('kbd', { class: 'slc-keycap', text: 'LMB' })),
    primaryNameEl,
  );

  const secondaryNameEl = h('span', { class: 'slc-slot-name', text: 'HEAVY / ALT' });
  const secondaryTile = h(
    'div',
    {
      class: 'slc-slot-tile is-readonly',
      'data-testid': 'skill-loadout-secondary',
      'aria-label': 'Secondary Action (RMB)',
    },
    h('div', { class: 'slc-slot-top' }, h('kbd', { class: 'slc-keycap', text: 'RMB' })),
    secondaryNameEl,
  );

  const dashNameEl = h('span', { class: 'slc-slot-name', text: 'DODGE' });
  const dashTile = h(
    'div',
    {
      class: 'slc-slot-tile is-readonly',
      'data-testid': 'skill-loadout-dash',
      'aria-label': 'Dash / Dodge (SPC)',
    },
    h('div', { class: 'slc-slot-top' }, h('kbd', { class: 'slc-keycap', text: 'SPC' })),
    dashNameEl,
  );

  // Interactive Slots 1..4
  interface SlotButtonRef {
    readonly index: SkillSlotIndex;
    readonly button: HTMLButtonElement;
    readonly glyphEl: HTMLElement;
    readonly nameEl: HTMLElement;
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
        'aria-label': `Hotbar Slot ${idx + 1}: Empty`,
      },
      h('div', { class: 'slc-slot-top' }, keycap, glyphEl),
      nameEl,
    );
    return { index: idx, button, glyphEl, nameEl };
  });

  const activeBarEl = h(
    'div',
    {
      class: 'slc-active-bar',
      role: 'group',
      'aria-label': 'Active Skill Bar Mirror',
      'data-testid': 'skill-loadout-active-bar',
    },
    h('div', { class: 'slc-bar-group' }, primaryTile, secondaryTile, dashTile),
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
      setAttr(ref.button, 'aria-label', `Hotbar Slot ${ref.index + 1}: ${name}`);
      setText(ref.glyphEl, boundId ? getSkillGlyph(boundId) : '');
      setText(ref.nameEl, name);
    }
  }

  function renderInspector(): void {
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
      setText(
        inspectorDescEl,
        'Select any skill from the pool or active bar to inspect telemetry and modifiers.',
      );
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
    const metricEntries: readonly [string, string][] = [
      ['Energy', `${item.energyCost} EN`],
      ['Cooldown', formatCooldownSec(item.cooldownSteps)],
      ['Charges', String(item.maxCharges)],
      ['Range / AoE', item.aoeRadius ? `${item.aoeRadius.toFixed(1)}m AoE` : `${item.range.toFixed(1)}m`],
      ['Damage', `${item.damageMult.toFixed(2)}x`],
      ['Cancel', item.dodgeCancelable ? 'Dodge-Cancel' : 'Committed'],
    ];
    for (const [label, val] of metricEntries) {
      metricsEl.append(
        h(
          'div',
          { class: 'slc-metric' },
          h('span', { class: 'slc-metric-label', text: label }),
          h('span', { class: 'slc-metric-val', text: val }),
        ),
      );
    }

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

    // Augmentation & Modifier nodes from registered providers
    clear(modifierListEl);
    const modifiers = lastCtx ? resolveSkillModifiers(item.skillId, lastCtx) : [];
    if (modifiers.length === 0) {
      modifierListEl.append(
        h('div', { class: 'slc-modifier-summary', text: 'No augmentation modifiers registered.' }),
      );
    } else {
      for (const node of modifiers) {
        const statusText = node.active ? 'ACTIVE' : (node.unlockHint ?? 'LOCKED');
        modifierListEl.append(
          h(
            'div',
            {
              class: `slc-modifier-node ${node.active ? 'is-active' : 'is-inactive'}`,
              'data-modifier-id': node.id,
              'data-modifier-source': node.source,
              'data-modifier-active': node.active ? 'true' : 'false',
            },
            h(
              'div',
              { class: 'slc-modifier-top' },
              h('span', { text: `${node.name} [${node.source.toUpperCase()}]` }),
              h('span', { class: 'slc-badge', text: statusText }),
            ),
            h('p', { class: 'slc-modifier-summary', text: node.summary }),
          ),
        );
      }
    }
  }

  function renderCategoryTabsAndGrid(): void {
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
        activeCategoryId = cat.id;
        onUiSound?.('tab');
        renderCategoryTabsAndGrid();
      });
      tabsEl.append(tabBtn);
    }

    const activeCat = lastCategories.find((c) => c.id === activeCategoryId) ?? lastCategories[0];
    if (!activeCat) return;

    for (const skill of activeCat.skills) {
      const boundIdx = lastBoundSlots.indexOf(skill.skillId);
      const isSelected = selectedSkillId === skill.skillId;
      const badgeEl =
        boundIdx >= 0
          ? h('span', { class: 'slc-badge is-bound', text: `SLOT ${boundIdx + 1}` })
          : !skill.eligible
            ? h('span', {
                class: 'slc-badge is-locked',
                text: skill.unlockLevel ? `LV ${skill.unlockLevel}` : 'LOCKED',
              })
            : null;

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
          h('span', { text: formatCooldownSec(skill.cooldownSteps) }),
        ),
      );

      card.addEventListener('click', () => {
        if (disposed) return;
        selectedSkillId = skill.skillId;
        onUiSound?.('click');
        renderCategoryTabsAndGrid();
        renderInspector();
      });

      card.addEventListener('dblclick', () => {
        if (disposed) return;
        selectedSkillId = skill.skillId;
        if (!skill.eligible) {
          onUiSound?.('deny');
          renderInspector();
          return;
        }
        onUiSound?.('equip');
        onAssignSkill(selectedSlot, skill.skillId);
      });

      gridEl.append(card);
    }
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
      onUiSound?.('deny');
      return;
    }
    swapSourceSlot = null;
    onUiSound?.('equip');
    onAssignSkill(selectedSlot, item.skillId);
  };

  const handleSwapBtnClick = (): void => {
    if (disposed) return;
    if (swapSourceSlot === null) {
      swapSourceSlot = selectedSlot;
      onUiSound?.('click');
    } else {
      swapSourceSlot = null;
      onUiSound?.('click');
    }
    renderSlotButtons();
    renderInspector();
  };

  const handleClearSlotClick = (): void => {
    if (disposed) return;
    if (lastBoundSlots[selectedSlot] === null) {
      onUiSound?.('deny');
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
      renderSlotButtons();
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
      setHidden(el, true);
      setAttr(el, 'data-open', 'false');
      return;
    }

    const wasClosed = !open;
    open = true;
    const state = normalizePanelState(rawState, true);

    if (wasClosed) {
      setHidden(el, false);
      setAttr(el, 'data-open', 'true');
    }

    const profileId: ChassisProfileId = state.chassisProfileId ?? DEFAULT_CHASSIS_PROFILE_ID;
    const profileDef = CHASSIS_PROFILES[profileId] ?? CHASSIS_PROFILES[DEFAULT_CHASSIS_PROFILE_ID];
    const characterLevel = state.characterLevel ?? 1;

    setText(profileBadgeEl, `${profileDef.name} // LV ${characterLevel}`);
    setText(primaryNameEl, state.weaponClassName ?? 'PRIMARY');
    setText(secondaryNameEl, state.secondaryLabel ?? 'HEAVY / ALT');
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
      boundSlots: lastBoundSlots,
      eligibilityBySkillId: state.eligibilityBySkillId,
    };

    lastCategories = resolveSkillCategories(lastCtx);

    if (!selectedSkillId || !findCatalogItem(selectedSkillId)) {
      selectedSkillId = lastBoundSlots[selectedSlot] ?? lastCategories[0]?.skills[0]?.skillId ?? null;
    }

    renderSlotButtons();
    renderCategoryTabsAndGrid();
    renderInspector();

    if (wasClosed) {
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

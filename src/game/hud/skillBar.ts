/**
 * Read-only Item-Granted 1-2-3-4 Active Skill Bar HUD Component (`src/game/hud/skillBar.ts`).
 *
 * Renders 4 clickable skill slots labeled `<kbd>1</kbd>`..`<kbd>4</kbd>` from a view model
 * or `SkillLoadoutState` snapshot without mutating ECS or simulation state.
 * Emits slot activations solely via `onActivate(slotIndex)`.
 */
import type { ItemSlot } from '../../sim/items/types';
import {
  SKILL_DEFS,
  type SkillId,
  type SkillLoadoutState,
  type SkillPhase,
  type SkillSlotIndex,
  type SkillSlotState,
  type SkillSourceSlot,
} from '../../sim/systems/skills';
import { h, setAttr, setHidden, setStyle, setText, toggleClass } from './dom';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
const SKILL_BAR_STYLE_TESTID = 'skill-bar-style';

const SOURCE_SLOT_LABELS: Readonly<Record<SkillSourceSlot, string>> = Object.freeze({
  weapon: 'Weapon',
  head: 'Headgear',
  chest: 'Rig Frame',
  gloves: 'Gloves',
  boots: 'Boots',
  lanyard: 'Lanyard',
  lens: 'Lens Module',
  cue: 'Cue Core',
});

export interface SkillBarEquippedItemRef {
  readonly id: number;
  readonly name?: string;
  readonly sockets?: {
    readonly lens?: { readonly id: number; readonly name?: string } | null;
    readonly cue?: { readonly id: number; readonly name?: string } | null;
  } | null;
}

export interface SkillBarSlotInput {
  readonly skillId: SkillId | null;
  readonly name?: string;
  readonly code?: string;
  readonly sourceItemId?: number | null;
  readonly sourceItemName?: string | null;
  readonly sourceSlot?: SkillSourceSlot | null;
  readonly charges?: number;
  readonly maxCharges?: number;
  readonly cooldownSteps?: number;
  readonly rechargeSteps?: number;
  readonly cooldownPct?: number;
  readonly energyCost?: number;
  readonly ready?: boolean;
  readonly phase?: SkillPhase;
  readonly activePhase?: SkillPhase;
  readonly channeling?: boolean;
}

export type SkillBarSlotSource = SkillBarSlotInput | SkillSlotState;

export interface SkillBarViewModel {
  readonly slots: readonly (SkillBarSlotSource | null | undefined)[];
  readonly energy?: number;
  readonly activeSlot?: number;
  readonly itemNames?: Readonly<Record<number, string>> | ReadonlyMap<number, string>;
  readonly equipped?: Partial<Record<ItemSlot, SkillBarEquippedItemRef | null>>;
}

export type SkillBarInput = SkillBarViewModel | SkillLoadoutState | null | undefined;

export interface SkillBarOptions {
  readonly onActivate: (slotIndex: SkillSlotIndex) => void;
  readonly root?: HTMLElement | null;
}

export interface SkillBar {
  readonly el: HTMLElement;
  update(viewModel: SkillBarInput): void;
  dispose(): void;
}

interface SlotRefs {
  readonly index: SkillSlotIndex;
  readonly wrap: HTMLElement;
  readonly button: HTMLButtonElement;
  readonly keyEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly sweepEl: HTMLElement;
  readonly chargesEl: HTMLElement;
  readonly tooltipEl: HTMLElement;
  hasSkill: boolean;
  cleanup: () => void;
}

const SKILL_BAR_CSS = `
.skill-bar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 10px;
  background: #000000;
  border: 1px solid #3a3d45;
  border-left: 2px solid #f5f5f7;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 14px;
  color: #f5f5f7;
  box-sizing: border-box;
  user-select: none;
}
.skill-bar *,
.skill-bar *::before,
.skill-bar *::after {
  box-sizing: border-box;
}
.skill-slot-wrap {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: stretch;
}
.skill-slot {
  position: relative;
  min-width: 112px;
  min-height: 54px;
  padding: 6px 10px;
  background: #050507;
  border: 1px solid #4a4e58;
  border-radius: 0;
  color: #f5f5f7;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4px;
  overflow: hidden;
  pointer-events: auto;
  cursor: pointer;
  text-align: left;
  font: inherit;
  transition: border-color 120ms ease, background 120ms ease;
}
.skill-slot.hb-click:hover:not([aria-disabled="true"]),
.skill-slot.hb-click:focus-visible:not([aria-disabled="true"]) {
  border-color: #18e0d0;
  background: #101216;
  outline: 2px solid #18e0d0;
  outline-offset: 2px;
}
.skill-slot.is-active {
  border-color: #18e0d0;
  box-shadow: inset 0 0 0 1px #18e0d0;
}
.skill-slot.hb-empty {
  cursor: not-allowed;
  background: #020203;
  border-color: #2f323a;
}
.skill-slot.hb-dim:not(.hb-empty) {
  background: #020203;
  border-color: #32353e;
}
.skill-slot.hb-empty .skill-name,
.skill-slot.hb-dim .skill-name {
  color: #a4a7b0;
}
.skill-slot.hb-empty .skill-key,
.skill-slot.hb-dim .skill-key {
  color: #d6a456;
  border-color: #3a3d45;
}
.skill-key {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 5px;
  border: 1px solid #525663;
  border-bottom-width: 2px;
  background: #000000;
  color: #ffb347;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.skill-name {
  position: relative;
  z-index: 2;
  max-width: 132px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.2;
  color: #f5f5f7;
}
.skill-sweep {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
.skill-charges {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  min-width: 30px;
  padding: 1px 5px;
  background: #18e0d0;
  color: #000000;
  font-family: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.1;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.skill-tooltip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%);
  z-index: 30;
  min-width: 190px;
  max-width: 280px;
  padding: 6px 10px;
  background: #000000;
  border: 1px solid #5c6170;
  color: #f5f5f7;
  font-family: "Inter", "Noto Sans", system-ui, sans-serif;
  font-size: 12px;
  line-height: 1.35;
  white-space: normal;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
}
.skill-slot:hover + .skill-tooltip,
.skill-slot:focus + .skill-tooltip,
.skill-slot:focus-visible + .skill-tooltip,
.skill-tooltip[data-visible="true"] {
  opacity: 1;
  visibility: visible;
}
@media (prefers-reduced-motion: reduce) {
  .skill-slot {
    transition: none;
  }
}
`;

let instanceCounter = 0;

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function sanitizeNonNegInt(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < 0) return 0;
  return Math.floor(value);
}

function formatCooldownFraction(fraction: number): string {
  const clean = clamp01(fraction);
  if (clean === 0) return '0';
  if (clean === 1) return '1';
  return String(Number(clean.toFixed(3)));
}

function detachNode(node: { remove?: () => void; parentElement?: unknown } | null): void {
  if (!node) return;
  if (typeof node.remove === 'function') {
    node.remove();
    return;
  }
  const parent = node.parentElement as { children?: unknown[] } | null | undefined;
  if (parent && Array.isArray(parent.children)) {
    const idx = parent.children.indexOf(node);
    if (idx >= 0) parent.children.splice(idx, 1);
  }
}

function mountScopedStyle(fallbackRoot?: HTMLElement | null): HTMLStyleElement | null {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const host = (document.head as HTMLElement | null | undefined) ?? fallbackRoot ?? null;
  if (!host) return null;
  const existing =
    typeof host.querySelector === 'function'
      ? host.querySelector(`[data-testid=${SKILL_BAR_STYLE_TESTID}]`)
      : null;
  if (existing) return null;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-testid', SKILL_BAR_STYLE_TESTID);
  styleEl.textContent = SKILL_BAR_CSS;
  host.append(styleEl);
  return styleEl;
}

function isSkillId(id: unknown): id is SkillId {
  return typeof id === 'string' && Object.hasOwn(SKILL_DEFS, id);
}

function lookupEquippedItemName(
  equipped: SkillBarViewModel['equipped'] | undefined,
  sourceItemId: number | null | undefined,
): string | null {
  if (!equipped || typeof sourceItemId !== 'number') return null;
  for (const item of Object.values(equipped)) {
    if (!item) continue;
    if (item.id === sourceItemId && typeof item.name === 'string' && item.name.trim().length > 0) {
      return item.name.trim();
    }
    const lens = item.sockets?.lens;
    if (lens && lens.id === sourceItemId && typeof lens.name === 'string' && lens.name.trim().length > 0) {
      return lens.name.trim();
    }
    const cue = item.sockets?.cue;
    if (cue && cue.id === sourceItemId && typeof cue.name === 'string' && cue.name.trim().length > 0) {
      return cue.name.trim();
    }
  }
  return null;
}

function resolveGrantingItemName(slot: SkillBarSlotInput, vm: SkillBarViewModel | null): string {
  if (typeof slot.sourceItemName === 'string' && slot.sourceItemName.trim().length > 0) {
    return slot.sourceItemName.trim();
  }
  const sourceItemId = slot.sourceItemId ?? null;
  if (sourceItemId !== null && vm?.itemNames) {
    const fromMap =
      vm.itemNames instanceof Map
        ? vm.itemNames.get(sourceItemId)
        : (vm.itemNames as Readonly<Record<number, string>>)[sourceItemId];
    if (typeof fromMap === 'string' && fromMap.trim().length > 0) {
      return fromMap.trim();
    }
  }
  const fromEquipped = lookupEquippedItemName(vm?.equipped, sourceItemId);
  if (fromEquipped) return fromEquipped;
  if (slot.sourceSlot && Object.hasOwn(SOURCE_SLOT_LABELS, slot.sourceSlot)) {
    const prefix = slot.sourceSlot === 'lens' || slot.sourceSlot === 'cue' ? 'Socketed' : 'Equipped';
    return `${prefix} ${SOURCE_SLOT_LABELS[slot.sourceSlot]}`;
  }
  return 'Equipped Gear';
}

function resolveCooldownFraction(slot: SkillBarSlotInput, baseCooldownSteps: number): number {
  if (typeof slot.cooldownPct === 'number') {
    return clamp01(slot.cooldownPct);
  }
  const remaining = sanitizeNonNegInt(slot.cooldownSteps, 0);
  if (remaining <= 0) return 0;
  const total =
    baseCooldownSteps > 0
      ? baseCooldownSteps
      : Math.max(remaining, sanitizeNonNegInt(slot.rechargeSteps, 0), 1);
  return clamp01(remaining / total);
}

/**
 * Creates the 1-2-3-4 item-granted active skill bar HUD component.
 * Callers drive state purely via `update(viewModel)` and receive activations via `onActivate`.
 */
export function createSkillBar(options: SkillBarOptions): SkillBar {
  const { onActivate, root } = options;
  const idPrefix = `skill-bar-${++instanceCounter}`;
  const injectedStyle = mountScopedStyle(root);

  const slotRefs: SlotRefs[] = [];
  let disposed = false;

  for (const idx of SLOT_INDICES) {
    const keyNum = idx + 1;
    const tooltipId = `${idPrefix}-tooltip-${idx}`;

    const keyEl = h('kbd', {
      class: 'skill-key hb-key',
      'data-testid': `skill-key-${idx}`,
      text: String(keyNum),
    });

    const nameEl = h('span', {
      class: 'skill-name hb-name',
      'data-testid': `skill-name-${idx}`,
      text: 'EMPTY',
    });

    const sweepEl = h('span', {
      class: 'skill-sweep',
      'data-testid': `skill-sweep-${idx}`,
      'aria-hidden': 'true',
    });
    setHidden(sweepEl, true);

    const chargesEl = h('span', {
      class: 'skill-charges hb-badge',
      'data-testid': `skill-charges-${idx}`,
    });
    setHidden(chargesEl, true);

    const emptyLabel = `Slot ${keyNum}: Empty`;
    const button = h(
      'button',
      {
        type: 'button',
        class: 'skill-slot hb-slot hb-empty hb-dim',
        'data-slot': String(idx),
        'data-testid': `skill-slot-${idx}`,
        'data-skill-id': '',
        'data-cooldown-pct': '0',
        'data-charges': '0',
        'data-max-charges': '0',
        'data-granting-item': '',
        'data-insufficient-energy': 'false',
        'data-phase': 'idle',
        'aria-disabled': 'true',
        'aria-label': emptyLabel,
        'aria-describedby': tooltipId,
        title: emptyLabel,
      },
      keyEl,
      nameEl,
      sweepEl,
      chargesEl,
    );

    const tooltipEl = h('span', {
      class: 'skill-tooltip',
      id: tooltipId,
      role: 'tooltip',
      'data-testid': `skill-tooltip-${idx}`,
      'data-visible': 'false',
      text: emptyLabel,
    });

    const wrap = h('div', { class: 'skill-slot-wrap', 'data-slot-wrap': String(idx) }, button, tooltipEl);

    const ref: SlotRefs = {
      index: idx,
      wrap,
      button,
      keyEl,
      nameEl,
      sweepEl,
      chargesEl,
      tooltipEl,
      hasSkill: false,
      cleanup: () => {},
    };

    const handleClick = (): void => {
      if (disposed || !ref.hasSkill) return;
      onActivate(idx);
    };
    const showTooltip = (): void => {
      if (disposed) return;
      setAttr(tooltipEl, 'data-visible', 'true');
    };
    const hideTooltip = (): void => {
      if (disposed) return;
      setAttr(tooltipEl, 'data-visible', 'false');
    };

    if (typeof button.addEventListener === 'function') {
      button.addEventListener('click', handleClick);
      button.addEventListener('mouseenter', showTooltip);
      button.addEventListener('mouseleave', hideTooltip);
      button.addEventListener('focus', showTooltip);
      button.addEventListener('blur', hideTooltip);
      ref.cleanup = () => {
        if (typeof button.removeEventListener === 'function') {
          button.removeEventListener('click', handleClick);
          button.removeEventListener('mouseenter', showTooltip);
          button.removeEventListener('mouseleave', hideTooltip);
          button.removeEventListener('focus', showTooltip);
          button.removeEventListener('blur', hideTooltip);
        }
      };
    }

    slotRefs.push(ref);
  }

  const el = h(
    'div',
    {
      class: 'skill-bar hotbar',
      role: 'group',
      'aria-label': 'Active skills 1 to 4',
      'data-testid': 'skill-bar',
    },
    ...slotRefs.map((s) => s.wrap),
  );

  if (root) root.append(el);

  function renderEmptySlot(ref: SlotRefs): void {
    const keyNum = ref.index + 1;
    const emptyText = `Slot ${keyNum}: Empty`;

    ref.hasSkill = false;
    toggleClass(ref.button, 'hb-empty', true);
    toggleClass(ref.button, 'hb-dim', true);
    toggleClass(ref.button, 'hb-click', false);
    toggleClass(ref.button, 'is-active', false);
    toggleClass(ref.button, 'is-cooldown', false);

    setAttr(ref.button, 'aria-disabled', 'true');
    setAttr(ref.button, 'data-skill-id', '');
    setAttr(ref.button, 'data-cooldown-pct', '0');
    setAttr(ref.button, 'data-charges', '0');
    setAttr(ref.button, 'data-max-charges', '0');
    setAttr(ref.button, 'data-granting-item', '');
    setAttr(ref.button, 'data-insufficient-energy', 'false');
    setAttr(ref.button, 'data-phase', 'idle');
    setAttr(ref.button, 'title', emptyText);
    setAttr(ref.button, 'aria-label', emptyText);

    setText(ref.nameEl, 'EMPTY');
    setText(ref.tooltipEl, emptyText);
    setText(ref.chargesEl, '');
    setHidden(ref.chargesEl, true);
    setHidden(ref.sweepEl, true);
    setStyle(ref.sweepEl, 'background', 'none');
    setStyle(ref.sweepEl, '--cooldown-pct', '0');
  }

  function renderEquippedSlot(
    ref: SlotRefs,
    slot: SkillBarSlotInput,
    vm: SkillBarViewModel,
    energy: number | undefined,
  ): void {
    const keyNum = ref.index + 1;
    const skillId = slot.skillId;
    const def = isSkillId(skillId) ? SKILL_DEFS[skillId] : null;
    const displayName =
      typeof slot.name === 'string' && slot.name.trim().length > 0
        ? slot.name.trim()
        : typeof slot.code === 'string' && slot.code.trim().length > 0
          ? slot.code.trim()
          : (def?.name ?? String(skillId));

    const maxCharges = Math.max(1, sanitizeNonNegInt(slot.maxCharges, def?.maxCharges ?? 1));
    const charges = Math.min(maxCharges, sanitizeNonNegInt(slot.charges, maxCharges));
    const energyCost = sanitizeNonNegInt(slot.energyCost, def?.energyCost ?? 0);
    const cooldownFrac = resolveCooldownFraction(slot, def?.cooldownSteps ?? 0);
    const cooldownAttr = formatCooldownFraction(cooldownFrac);
    const onCooldown = cooldownFrac > 0;
    const insufficientEnergy = typeof energy === 'number' && Number.isFinite(energy) && energy < energyCost;
    const phase: SkillPhase = slot.activePhase ?? slot.phase ?? 'idle';
    const isActive = phase !== 'idle' || vm.activeSlot === ref.index;
    const explicitlyNotReady = slot.ready === false && !onCooldown && !insufficientEnergy && charges > 0;
    const isDim = onCooldown || insufficientEnergy || charges <= 0 || explicitlyNotReady;

    const grantingItem = resolveGrantingItemName(slot, vm);
    const statusParts: string[] = [];
    if (maxCharges > 1) statusParts.push(`${charges}/${maxCharges} charges`);
    if (energyCost > 0) statusParts.push(`${energyCost} EN`);
    if (onCooldown) statusParts.push(`${Math.round(cooldownFrac * 100)}% cooldown`);
    if (insufficientEnergy) statusParts.push('insufficient energy');
    const detailSuffix = statusParts.length > 0 ? ` (${statusParts.join(', ')})` : '';
    const tooltipText = `Slot ${keyNum}: ${displayName}${detailSuffix} — Granted by ${grantingItem}`;

    ref.hasSkill = true;
    toggleClass(ref.button, 'hb-empty', false);
    toggleClass(ref.button, 'hb-click', true);
    toggleClass(ref.button, 'hb-dim', isDim);
    toggleClass(ref.button, 'is-cooldown', onCooldown);
    toggleClass(ref.button, 'is-active', isActive);

    setAttr(ref.button, 'aria-disabled', null);
    setAttr(ref.button, 'data-skill-id', String(skillId));
    setAttr(ref.button, 'data-cooldown-pct', cooldownAttr);
    setAttr(ref.button, 'data-charges', String(charges));
    setAttr(ref.button, 'data-max-charges', String(maxCharges));
    setAttr(ref.button, 'data-granting-item', grantingItem);
    setAttr(ref.button, 'data-insufficient-energy', insufficientEnergy ? 'true' : 'false');
    setAttr(ref.button, 'data-phase', phase);
    setAttr(ref.button, 'title', tooltipText);
    setAttr(ref.button, 'aria-label', tooltipText);

    setText(ref.nameEl, displayName);
    setText(ref.tooltipEl, tooltipText);

    if (maxCharges > 1) {
      setText(ref.chargesEl, `${charges}/${maxCharges}`);
      setHidden(ref.chargesEl, false);
    } else {
      setText(ref.chargesEl, '');
      setHidden(ref.chargesEl, true);
    }

    if (onCooldown) {
      const deg = Math.round(cooldownFrac * 360 * 10) / 10;
      setHidden(ref.sweepEl, false);
      setStyle(ref.sweepEl, '--cooldown-pct', cooldownAttr);
      setStyle(
        ref.sweepEl,
        'background',
        `conic-gradient(rgba(0, 0, 0, 0.72) ${deg}deg, transparent ${deg}deg)`,
      );
    } else {
      setHidden(ref.sweepEl, true);
      setStyle(ref.sweepEl, '--cooldown-pct', '0');
      setStyle(ref.sweepEl, 'background', 'none');
    }
  }

  function update(viewModel: SkillBarInput): void {
    if (disposed) return;
    if (!viewModel) {
      for (const ref of slotRefs) renderEmptySlot(ref);
      return;
    }

    const vm = viewModel as SkillBarViewModel;
    const energy = typeof vm.energy === 'number' && Number.isFinite(vm.energy) ? vm.energy : undefined;
    const slots = Array.isArray(vm.slots) ? vm.slots : [];

    for (const ref of slotRefs) {
      const slot = slots[ref.index];
      if (!slot?.skillId) {
        renderEmptySlot(ref);
      } else {
        renderEquippedSlot(ref, slot, vm, energy);
      }
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const ref of slotRefs) {
      ref.cleanup();
      setAttr(ref.tooltipEl, 'data-visible', 'false');
    }
    detachNode(el);
    const remaining =
      typeof document !== 'undefined' && typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('.skill-bar').length
        : 0;
    if (remaining === 0) {
      const styleNode =
        injectedStyle ??
        (typeof document !== 'undefined' && typeof document.head?.querySelector === 'function'
          ? (document.head.querySelector(
              `[data-testid=${SKILL_BAR_STYLE_TESTID}]`,
            ) as HTMLStyleElement | null)
          : null) ??
        (typeof root?.querySelector === 'function'
          ? (root.querySelector(`[data-testid=${SKILL_BAR_STYLE_TESTID}]`) as HTMLStyleElement | null)
          : null);
      detachNode(styleNode);
    }
  }

  return { el, update, dispose };
}

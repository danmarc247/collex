/** Loadout presets: one row each, with save and apply. */

import { LOADOUT_PRESET_COUNT, type LoadoutPreset } from '../../../sim/economy/loadouts';
import { h, setAttr, setText } from '../dom';
import type { StashPanelCallbacks } from './types';

interface PresetRowRefs {
  readonly row: HTMLElement;
  readonly labelEl: HTMLElement;
  readonly nameEl: HTMLElement;
  readonly summaryEl: HTMLElement;
  readonly saveBtn: HTMLButtonElement;
  readonly applyBtn: HTMLButtonElement;
}

function countEquippedSlots(preset: LoadoutPreset): number {
  let count = 0;
  for (const val of Object.values(preset.equipped)) {
    if (val !== null) count++;
  }
  return count;
}

function countSkillBindings(preset: LoadoutPreset): number {
  let count = 0;
  for (const skill of preset.skills) {
    if (typeof skill === 'string' && skill.trim().length > 0) count++;
  }
  return count;
}

export function createLoadoutSection(callbacks: StashPanelCallbacks, isDisposed: () => boolean) {
  const hasPresetSlot: boolean[] = Array.from({ length: LOADOUT_PRESET_COUNT }, () => false);
  const presetRows: PresetRowRefs[] = [];
  for (let i = 0; i < LOADOUT_PRESET_COUNT; i++) {
    const labelEl = h('span', {
      class: 'loadout-label',
      'data-testid': `loadout-label-${i}`,
      text: `PRESET ${i + 1}`,
    });
    const nameEl = h('span', {
      class: 'loadout-name',
      'data-testid': `loadout-name-${i}`,
      text: 'EMPTY SLOT',
    });
    const summaryEl = h('span', {
      class: 'loadout-summary',
      'data-testid': `loadout-summary-${i}`,
      text: '0 GEAR · 0 SKILLS',
    });
    const saveBtn = h('button', {
      type: 'button',
      class: 'stash-action-btn',
      'data-testid': `loadout-save-${i}`,
      'aria-label': `Save current rig to Preset ${i + 1}`,
      text: 'SAVE',
    });
    saveBtn.addEventListener('click', () => {
      if (isDisposed()) return;
      callbacks.onSaveLoadout?.(i);
    });

    const applyBtn = h('button', {
      type: 'button',
      class: 'stash-action-btn',
      'data-testid': `loadout-apply-${i}`,
      'aria-label': `Apply Preset ${i + 1}`,
      'aria-disabled': 'true',
      text: 'APPLY',
    });
    applyBtn.addEventListener('click', () => {
      if (isDisposed() || !hasPresetSlot[i]) return;
      callbacks.onApplyLoadout?.(i);
    });

    const row = h(
      'div',
      {
        class: 'loadout-row',
        'data-testid': `loadout-row-${i}`,
        'data-preset-slot': String(i),
      },
      h('div', { class: 'loadout-info' }, labelEl, nameEl, summaryEl),
      h('div', { class: 'loadout-actions' }, saveBtn, applyBtn),
    );
    presetRows.push({ row, labelEl, nameEl, summaryEl, saveBtn, applyBtn });
  }

  const loadoutSection = h(
    'section',
    {
      class: 'stash-section',
      'data-testid': 'loadout-presets',
      role: 'group',
      'aria-label': 'Loadout Presets',
    },
    h(
      'div',
      { class: 'stash-section-head' },
      h('h3', { class: 'stash-section-title', text: 'LOADOUT PRESETS' }),
      h('span', { class: 'stash-section-meta', text: 'GEAR + SKILLS 1-4' }),
    ),
    h('div', { class: 'stash-loadouts' }, ...presetRows.map((r) => r.row)),
  );

  return {
    el: loadoutSection,
    render(presets: readonly (LoadoutPreset | null)[]): void {
      for (let i = 0; i < LOADOUT_PRESET_COUNT; i++) {
        const refs = presetRows[i];
        if (!refs) continue;
        const preset = presets[i] ?? null;
        hasPresetSlot[i] = preset !== null;

        if (!preset) {
          setAttr(refs.row, 'data-empty', 'true');
          setText(refs.nameEl, 'EMPTY SLOT');
          setText(refs.summaryEl, '0 GEAR · 0 SKILLS');
          setAttr(refs.applyBtn, 'aria-disabled', 'true');
          continue;
        }

        const gearCount = countEquippedSlots(preset);
        const skillCount = countSkillBindings(preset);
        setAttr(refs.row, 'data-empty', 'false');
        setText(refs.nameEl, preset.name);
        setText(refs.summaryEl, `${gearCount} GEAR · ${skillCount} SKILLS`);
        setAttr(refs.applyBtn, 'aria-disabled', 'false');
      }
    },
  };
}

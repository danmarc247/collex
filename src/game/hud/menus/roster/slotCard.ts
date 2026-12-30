/** One slot of the roster: empty with a button for a new unit, or a unit to select or delete. */

import { CHASSIS_PROFILES } from '../../../../sim/systems';
import {
  type CharacterSlot,
  DEFAULT_CHARACTER_CALLSIGN,
  DEFAULT_CHASSIS_PROFILE,
  deleteCharacterSlot,
  selectActiveSlot,
} from '../../../contracts/rosterStorage';
import { clearSaveForSlot } from '../../../storage';
import { h } from '../../dom';
import { applyStyles } from '../keyboard';
import type { RosterView } from './view';

function emptySlot(view: RosterView, i: number): HTMLElement[] {
  const { ui, render } = view;
  const emptyLabel = h('span', { text: `0${i + 1}` });
  applyStyles(emptyLabel, {
    pointerEvents: 'none',
    color: 'var(--ui-ink-muted)',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.08em',
  });
  const createBtn = ui.button(
    '+ NEW CHARACTER',
    () => {
      view.pendingDeleteSlot = null;
      view.profileOpen = false;
      view.pendingCreateSlot = i;
      view.draftCallsign = DEFAULT_CHARACTER_CALLSIGN;
      view.draftProfile = DEFAULT_CHASSIS_PROFILE;
      render();
    },
    {
      key: `roster:create:${i}`,
      testid: `roster-create-${i}`,
      cls: 'btn-small',
      label: `+ New character in slot ${i + 1}`,
    },
  );
  applyStyles(createBtn, {
    flex: '1',
    padding: 'var(--sp-sm) var(--sp-md)',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.08em',
  });
  return [emptyLabel, createBtn];
}

/** Delete button, or the question whether to delete once it was pressed. */
function slotActions(view: RosterView, i: number): HTMLElement {
  const { ui, render } = view;
  const actionsRow = h('div', { class: 'title-roster-actions' });
  applyStyles(actionsRow, {
    display: 'flex',
    gap: 'var(--sp-xs)',
  });

  if (view.pendingDeleteSlot === i) {
    const confirmBtn = ui.button(
      'CONFIRM',
      () => {
        if (!view.commit(i, (latest) => deleteCharacterSlot(latest, i))) return;
        void clearSaveForSlot(i);
        view.pendingDeleteSlot = null;
        render();
      },
      {
        key: `roster:delete-confirm:${i}`,
        testid: `roster-delete-confirm-${i}`,
        cls: 'btn-small',
        label: `Confirm delete slot ${i + 1}`,
      },
    );
    applyStyles(confirmBtn, {
      flex: '1',
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      borderColor: 'var(--ui-danger-fill)',
      color: 'var(--ui-accent-danger)',
    });
    const cancelBtn = ui.button(
      'CANCEL',
      () => {
        view.pendingDeleteSlot = null;
        render();
      },
      {
        key: `roster:delete-cancel:${i}`,
        testid: `roster-delete-cancel-${i}`,
        cls: 'btn-small',
        label: `Cancel delete slot ${i + 1}`,
      },
    );
    applyStyles(cancelBtn, {
      flex: '1',
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
    });
    actionsRow.append(confirmBtn, cancelBtn);
  } else {
    const deleteBtn = ui.button(
      'DELETE',
      () => {
        view.pendingCreateSlot = null;
        view.pendingDeleteSlot = i;
        render();
      },
      {
        key: `roster:delete:${i}`,
        testid: `roster-delete-${i}`,
        cls: 'btn-small',
        label: `Delete character in slot ${i + 1}`,
      },
    );
    applyStyles(deleteBtn, {
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      color: 'var(--ui-ink-muted)',
    });
    actionsRow.append(deleteBtn);
  }
  return actionsRow;
}

function occupiedSlot(view: RosterView, slot: CharacterSlot, i: number, isSelected: boolean): HTMLElement[] {
  const { ui, render } = view;
  const profileName = CHASSIS_PROFILES[slot.chassisProfile].name;
  const selectBtn = ui.button(
    '',
    () => {
      if (!view.commit(i, (latest) => selectActiveSlot(latest, i))) return;
      view.pendingCreateSlot = null;
      view.pendingDeleteSlot = null;
      render();
      view.launch?.();
    },
    {
      key: `roster:select:${i}`,
      testid: `roster-select-${i}`,
      cls: isSelected ? 'btn-small btn-on' : 'btn-small',
    },
  );
  selectBtn.setAttribute('aria-description', `Play character in slot ${i + 1}`);
  selectBtn.setAttribute('data-autosave', slot.fresh ? 'new' : 'saved');
  applyStyles(selectBtn, {
    flex: '1',
    minWidth: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 'var(--sp-2xs)',
    padding: 'var(--sp-2xs) var(--sp-sm)',
    border: '0',
    background: 'transparent',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.06em',
    textAlign: 'left',
  });
  const line1 = h('span', { text: `${slot.callsign} · LV ${slot.unitLevel}` });
  const line2 = h('span', { text: slot.unitLevel >= 20 ? profileName : '' });
  applyStyles(line2, {
    color: isSelected ? 'var(--ui-accent-primary)' : 'var(--ui-ink-muted)',
    fontSize: 'var(--fs-xs)',
  });
  selectBtn.replaceChildren(line1, line2);
  return [selectBtn, slotActions(view, i)];
}

export function createSlotCard(view: RosterView, i: number): HTMLElement {
  const slot = view.roster.slots[i] ?? null;
  const isSelected = slot !== null && view.roster.activeSlotIndex === i;

  const card = h('div', {
    class: 'title-roster-slot',
    role: 'listitem',
    'data-testid': `roster-slot-${i}`,
    'data-slot-index': String(i),
    'data-occupied': slot ? 'true' : 'false',
    'data-selected': isSelected ? 'true' : 'false',
  });
  applyStyles(card, {
    display: 'flex',
    justifyContent: 'space-between',
    cursor: 'pointer',
    gap: 'var(--sp-sm)',
    padding: 'var(--sp-xs) var(--sp-xs) var(--sp-xs) var(--sp-md)',
    background: isSelected ? 'var(--ui-surface-raised)' : 'var(--ui-surface-base)',
    border: `1px solid ${isSelected ? 'var(--ui-accent-primary)' : 'var(--ui-border-subtle)'}`,
    minWidth: '0',
  });
  card.append(...(slot ? occupiedSlot(view, slot, i, isSelected) : emptySlot(view, i)));
  card.addEventListener('click', (event) => {
    if (event.target === card && view.pendingDeleteSlot !== i) card.querySelector('button')?.click();
  });
  return card;
}

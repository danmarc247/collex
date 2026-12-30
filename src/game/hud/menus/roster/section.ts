/** The roster on the title screen: heading, slots, the form for a new unit and the backup. */

import { CHASSIS_PROFILES } from '../../../../sim/systems';
import { DEBUG_SLOT_ID } from '../../../contracts/debugAccess';
import {
  type CharacterSlot,
  createCharacterInSlot,
  DEFAULT_CHARACTER_CALLSIGN,
  DEFAULT_CHASSIS_PROFILE,
  deleteCharacterSlot,
  getActiveSlot,
  loadRoster,
  MAX_CHARACTER_SLOTS,
  resetRoster,
  saveRoster,
} from '../../../contracts/rosterStorage';
import { removeSaveCopies } from '../../../storage';
import { keepFocus } from '../../dialog';
import { h } from '../../dom';
import { arrive, beginChange, MENU_MOTION } from '../../menuMotion';
import type { Ui } from '../../ui';
import { applyStyles } from '../keyboard';
import { createRosterBackup } from './backup';
import { createSlotCard } from './slotCard';
import { createUnitForm } from './unitForm';
import type { RosterView } from './view';

function createHeaderRow(active: CharacterSlot | null): HTMLElement {
  const activeSummary = active
    ? `${active.callsign} · LV ${active.unitLevel}${active.unitLevel >= 20 ? ` · ${CHASSIS_PROFILES[active.chassisProfile].name}` : ''}`
    : '6 SLOTS';

  const headerRow = h(
    'div',
    { class: 'title-roster-header' },
    h('span', { text: 'CHARACTERS' }),
    h('span', {
      'data-testid': 'roster-active-summary',
      text: activeSummary,
    }),
  );
  applyStyles(headerRow, {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 'var(--sp-sm)',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.1em',
    color: active ? 'var(--ui-accent-primary)' : 'var(--ui-ink-muted)',
  });
  return headerRow;
}

function createSchemaWarning(view: RosterView): HTMLElement {
  const { ui, render } = view;
  const warningRow = h(
    'div',
    { 'data-testid': 'roster-schema-warning', role: 'status' },
    h('span', { text: view.roster.schemaWarning }),
    ui.button(
      'RESET ROSTER',
      () => {
        view.roster = resetRoster();
        view.pendingCreateSlot = null;
        view.pendingDeleteSlot = null;
        render();
      },
      { key: 'roster:reset', testid: 'roster-reset-confirm', cls: 'btn-small' },
    ),
  );
  applyStyles(warningRow, {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 'var(--sp-sm)',
    padding: 'var(--sp-sm) var(--sp-sm)',
    border: '1px solid var(--ui-danger-fill)',
    color: 'var(--ui-ink)',
    fontSize: 'var(--fs-xs)',
  });
  return warningRow;
}

export function createTitleRosterSection(
  ui: Ui,
  onActiveSlotChange?: (slot: CharacterSlot | null, creating: boolean) => void,
  launch?: () => void,
): HTMLElement & { refreshRoster(): void; startDebug(): Promise<void> } {
  let storageError = '';
  const view: RosterView = {
    commit(index, change) {
      const latest = loadRoster();
      const shown = view.roster.slots[index];
      const current = latest.slots[index];
      if (shown?.id !== current?.id || shown?.lastPlayedAt !== current?.lastPlayedAt) {
        view.roster = latest;
        view.pendingCreateSlot = null;
        view.pendingDeleteSlot = null;
        storageError = 'This character slot changed. Select a character again.';
        render();
        return false;
      }
      // Apply only the chosen action to the latest roster, preserving other tabs' characters.
      const updated = change(latest);
      const expected = saveRoster(updated).slots[index];
      const stored = loadRoster();
      const actual = stored.slots[index];
      storageError =
        stored.activeSlotIndex !== updated.activeSlotIndex ||
        actual?.id !== expected?.id ||
        actual?.lastPlayedAt !== expected?.lastPlayedAt
          ? 'Could not save your character selection. Allow browser storage or free up space and try again.'
          : '';
      view.roster = stored;
      if (storageError) render();
      return !storageError;
    },
    ui,
    launch,
    roster: loadRoster(),
    pendingCreateSlot: null,
    pendingDeleteSlot: null,
    draftCallsign: DEFAULT_CHARACTER_CALLSIGN,
    draftProfile: DEFAULT_CHASSIS_PROFILE,
    render,
  };
  const backup = createRosterBackup(view);
  let backupsOpen = false;

  let shownForm: number | null = null;
  const section = h('section', {
    class: 'title-roster',
    'data-testid': 'title-roster',
    'aria-label': 'Operative Roster',
  });
  applyStyles(section, {
    width: '100%',
    maxWidth: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--sp-sm)',
    background: 'color-mix(in srgb, var(--ui-surface-base) 85%, transparent)',
    border: '1px solid var(--ui-border-faint)',
    padding: 'var(--sp-md) var(--sp-md)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    textAlign: 'left',
  });

  function render(): void {
    const restoreFocus =
      typeof HTMLElement !== 'undefined' &&
      typeof document !== 'undefined' &&
      typeof section.contains === 'function'
        ? keepFocus(section)
        : null;

    const active = getActiveSlot(view.roster);
    onActiveSlotChange?.(active, view.pendingCreateSlot !== null);

    const nodes: HTMLElement[] = [];
    if (storageError)
      nodes.push(
        h('p', {
          role: 'alert',
          text: storageError,
        }),
      );
    if (view.roster.schemaWarning) nodes.push(createSchemaWarning(view));

    if (view.pendingCreateSlot !== null) {
      nodes.push(createUnitForm(view, view.pendingCreateSlot));
    } else {
      const grid = h('div', { class: 'title-roster-grid', role: 'list' });
      applyStyles(grid, { display: 'grid', gap: 'var(--sp-sm)', width: '100%' });
      for (let i = 0; i < MAX_CHARACTER_SLOTS; i++) grid.append(createSlotCard(view, i));
      const toggle = ui.button(
        backupsOpen ? 'CLOSE BACKUPS' : 'SAVE BACKUPS',
        () => {
          backupsOpen = !backupsOpen;
          render();
        },
        { key: 'roster:backups', testid: 'roster-backups', cls: 'btn-small' },
      );
      toggle.setAttribute('aria-expanded', String(backupsOpen));
      toggle.style.alignSelf = 'flex-end';
      nodes.push(createHeaderRow(active), grid, toggle);
      if (backupsOpen) {
        nodes.push(backup.footer());
        const panel = backup.panel();
        if (panel) nodes.push(panel);
      }
    }

    const moved = beginChange(section, { chosen: '[aria-pressed="true"][data-key]' });
    section.replaceChildren(...nodes);
    restoreFocus?.();
    moved();
    if (shownForm !== view.pendingCreateSlot) for (const node of nodes) arrive(node, 0, MENU_MOTION.nudge);
    shownForm = view.pendingCreateSlot;
    if (view.pendingCreateSlot !== null && !section.contains?.(document.activeElement))
      section.querySelector<HTMLInputElement>('[data-testid=roster-callsign-input]')?.focus();
  }

  render();
  return Object.assign(section, {
    async startDebug() {
      if (view.roster.schemaWarning || !view.launch) return;
      const created = view.commit(0, (latest) =>
        createCharacterInSlot(deleteCharacterSlot(latest, 0), 0, {
          id: DEBUG_SLOT_ID,
          callsign: 'DEBUG',
          chassisProfile: DEFAULT_CHASSIS_PROFILE,
        }),
      );
      if (!created) return;
      await removeSaveCopies(0);
      const current = getActiveSlot(loadRoster());
      if (current?.id === DEBUG_SLOT_ID && current.lastPlayedAt === view.roster.slots[0]?.lastPlayedAt)
        view.launch();
    },
    refreshRoster() {
      storageError = '';
      view.roster = loadRoster();
      view.pendingDeleteSlot = null;
      view.pendingCreateSlot = null;
      backupsOpen = false;
      render();
    },
  });
}

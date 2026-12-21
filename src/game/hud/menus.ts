/** Title, pause and death screens. All keyboard operable; the first button takes focus on show. */
import { BUILD_LABEL } from '../../build';
import {
  CHASSIS_PROFILE_IDS,
  CHASSIS_PROFILES,
  type ChassisProfileId,
} from '../../sim/systems/chassisProfiles';
import {
  type CharacterRosterState,
  type CharacterSlot,
  createCharacterInSlot,
  DEFAULT_CHARACTER_CALLSIGN,
  DEFAULT_CHASSIS_PROFILE,
  deleteCharacterSlot,
  getActiveSlot,
  loadRoster,
  MAX_CALLSIGN_LENGTH,
  MAX_CHARACTER_SLOTS,
  resetRoster,
  saveRoster,
  selectActiveSlot,
} from '../contracts/rosterStorage';
import { BackupError, exportSaveBackup, importSaveBackup } from '../saveBackup';
import { createDialog, keepFocus } from './dialog';
import { h, setText } from './dom';
import { getOutpostBootLines } from './introLoader';
import type { HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

function menuButtonsIn(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('.menu-buttons button')).filter(
    (btn) => !btn.disabled && !btn.hidden && !btn.closest('[hidden]'),
  );
}

/**
 * Full keyboard navigation for vertical menus: Home/End jump to ends, and ArrowDown/ArrowUp
 * cycle cleanly if the parent dialog handler did not already claim the event.
 */
function bindMenuKeyboard(dialogEl: HTMLElement): void {
  dialogEl.addEventListener('keydown', (e) => {
    const buttons = menuButtonsIn(dialogEl);
    if (buttons.length === 0) return;

    if (e.key === 'Home') {
      buttons[0]?.focus({ preventScroll: true });
      e.preventDefault();
      return;
    }
    if (e.key === 'End') {
      buttons[buttons.length - 1]?.focus({ preventScroll: true });
      e.preventDefault();
      return;
    }
    if (e.defaultPrevented) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx =
        idx < 0 ? (step > 0 ? 0 : buttons.length - 1) : (idx + step + buttons.length) % buttons.length;
      buttons[nextIdx]?.focus({ preventScroll: true });
      e.preventDefault();
    }
  });
}

/** True when the active operative slot has not yet progressed past a fresh Lv 1 start. */
export function isFreshOperativeSlot(slot: CharacterSlot | null): boolean {
  if (!slot) return true;
  // The slot has a save of its own, also when that character is still at level 1.
  if (slot.fresh === false) return false;
  return slot.unitLevel <= 1 && slot.sectorClearedCount === 0;
}

type TitleHudIntents = HudIntents & {
  startPrologue?: () => void;
};

export function createTitle(ui: Ui, intents: TitleHudIntents, openSettings: () => void) {
  const dialog = createDialog({
    title: STR.title.name,
    testid: 'title-screen',
    cls: 'dlg-screen dlg-title-screen',
    labelId: 'dlg-title',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    backgroundColor: 'rgba(5, 6, 8, 0.92)',
    backdropFilter: 'blur(12px)',
    width: 'min(720px, calc(100vw - 32px))',
    maxWidth: '720px',
    // The menu is taller than a small window: scroll instead of running off the page.
    overflowX: 'hidden',
    overflowY: 'auto',
    padding: '24px 28px',
    borderColor: '#3A3D45',
    borderTop: '2px solid #FF2442',
    borderBottom: '2px solid #18E0D0',
    boxShadow: 'none',
    color: '#F5F5F7',
    textAlign: 'left',
  });

  const waveGlyph = h('div', { class: 'wave-glyph', 'aria-hidden': 'true' });
  waveGlyph.innerHTML =
    '<svg viewBox="0 0 96 20" width="56" height="12" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M2 10 C6 2, 12 2, 16 10 C20 18, 26 18, 30 10 L36 10 L36 3 L48 3 L48 17 L60 17 L60 10 L68 10 L76 3 L84 17 L92 10"/></svg>';
  applyStyles(waveGlyph, {
    color: '#18E0D0',
    display: 'inline-flex',
    alignItems: 'center',
  });

  const outpostBadge = h('span', {
    class: 'title-outpost-pill',
    'data-testid': 'title-outpost-badge',
    text: STR.title.outpostBadge,
  });
  applyStyles(outpostBadge, {
    display: 'inline-block',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.6875rem',
    fontWeight: '500',
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: '#050608',
    background: '#F5F5F7',
    padding: '2px 8px',
  });

  const metaRow = h('div', { class: 'title-meta-row' }, waveGlyph, outpostBadge);
  applyStyles(metaRow, {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
  });

  const logo = h('h1', { class: 'logo', id: 'dlg-title', text: STR.title.name });
  applyStyles(logo, {
    fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
    fontWeight: '400',
    letterSpacing: '0.18em',
    paddingLeft: '0',
    margin: '4px 0 0',
    lineHeight: '1.05',
    color: '#F5F5F7',
    textShadow: 'none',
  });

  const campaignSubtitle = h('p', {
    class: 'title-campaign-subtitle',
    'data-testid': 'title-campaign-subtitle',
    text: STR.title.campaignSubtitle,
  });
  applyStyles(campaignSubtitle, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '12px',
    fontWeight: '500',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: '#18E0D0',
    margin: '4px 0 0',
  });

  const tagline = h('p', { class: 'tagline', text: STR.title.tagline });
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.75rem',
    letterSpacing: '0.12em',
    color: '#8C8C94',
    textShadow: 'none',
    margin: '2px 0 0',
  });

  applyStyles(dialog.header, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '4px',
    padding: '0 0 16px',
    background: 'transparent',
    borderBottom: '1px solid #262930',
    width: '100%',
  });
  dialog.header.replaceChildren(metaRow, logo, campaignSubtitle, tagline);
  dialog.el.setAttribute('aria-labelledby', 'dlg-title');

  applyStyles(dialog.body, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: '16px',
    padding: '16px 0 0',
    width: '100%',
  });

  let activeSlot: CharacterSlot | null = getActiveSlot(loadRoster());

  const deployBtn = ui.button(STR.title.deploy, () => intents.flow('deploy'), {
    key: 'title:deploy',
    testid: 'title-deploy',
    cls: 'btn-small',
  });
  applyStyles(deployBtn, {
    order: '2',
    padding: '8px 12px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.7rem',
    letterSpacing: '0.1em',
    background: 'rgba(10, 12, 16, 0.72)',
    border: '1px solid #2A2E36',
    color: '#8C8C94',
  });

  const startBtn = ui.button(
    isFreshOperativeSlot(activeSlot) ? STR.title.startPrologue : STR.title.continueCampaign,
    () => {
      if (isFreshOperativeSlot(activeSlot) && typeof intents.startPrologue === 'function') {
        intents.startPrologue();
      } else {
        intents.flow('start');
      }
    },
    {
      key: 'title:start',
      testid: 'title-start',
      cls: 'btn-big',
    },
  );
  applyStyles(startBtn, {
    order: '1',
    gridColumn: '1 / -1',
    width: '100%',
    padding: '15px 20px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.9375rem',
    fontWeight: '600',
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    background: 'rgba(24, 224, 208, 0.18)',
    border: '2px solid #18E0D0',
    color: '#F5F5F7',
  });

  const settingsBtn = ui.button(STR.title.settings, openSettings, {
    key: 'title:settings',
    testid: 'title-settings',
    cls: 'btn-small',
    sound: 'open',
  });
  applyStyles(settingsBtn, {
    order: '3',
    padding: '8px 12px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.7rem',
    letterSpacing: '0.1em',
    background: 'rgba(10, 12, 16, 0.72)',
    border: '1px solid #2A2E36',
    color: '#8C8C94',
  });

  const syncPrimaryCta = (slot: CharacterSlot | null) => {
    activeSlot = slot;
    const fresh = isFreshOperativeSlot(slot);
    setText(startBtn, fresh ? STR.title.startPrologue : STR.title.continueCampaign);
    startBtn.setAttribute('data-launch-mode', fresh ? 'prologue' : 'continue');
  };
  syncPrimaryCta(activeSlot);

  const menuButtons = h(
    'div',
    { class: 'menu-buttons', role: 'group', 'aria-label': 'Boot menu' },
    deployBtn,
    startBtn,
    settingsBtn,
  );
  applyStyles(menuButtons, {
    order: '2',
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '10px',
    width: '100%',
    minWidth: '0',
  });

  const rosterSection = createTitleRosterSection(ui, syncPrimaryCta);
  applyStyles(rosterSection, {
    order: '1',
    maxWidth: '100%',
  });

  const bootLines = getOutpostBootLines('projection_sanctuary', BUILD_LABEL);
  const telemetryList = h('ul', {
    class: 'title-boot-telemetry',
    'data-testid': 'title-boot-telemetry',
    'aria-label': 'Outpost-04 telemetry',
  });
  applyStyles(telemetryList, {
    listStyle: 'none',
    margin: '0',
    padding: '0',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '4px 12px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.625rem',
    lineHeight: '1.35',
    letterSpacing: '0.08em',
    fontVariantNumeric: 'tabular-nums',
    color: '#6E727C',
    textAlign: 'left',
  });
  for (const line of bootLines) {
    const li = h('li', { text: line });
    applyStyles(li, {
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    });
    telemetryList.append(li);
  }

  const hintEl = h('p', { class: 'muted small', text: STR.title.hint });
  applyStyles(hintEl, {
    margin: '0',
    fontSize: '0.6875rem',
    color: '#8C8C94',
  });

  const buildLabelEl = h('p', {
    class: 'build-label',
    'data-testid': 'build-label',
    text: BUILD_LABEL,
  });
  applyStyles(buildLabelEl, {
    margin: '0',
    fontSize: '0.6875rem',
    color: '#6E727C',
    whiteSpace: 'nowrap',
  });

  const metaFooterRow = h('div', { class: 'title-footer-meta' }, hintEl, buildLabelEl);
  applyStyles(metaFooterRow, {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px 16px',
    width: '100%',
  });

  const footer = h('footer', { class: 'title-footer' }, metaFooterRow, telemetryList);
  applyStyles(footer, {
    order: '3',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    paddingTop: '12px',
    borderTop: '1px solid #22252C',
    width: '100%',
  });

  dialog.body.append(menuButtons, rosterSection, footer);
  bindMenuKeyboard(dialog.el);
  return dialog;
}

function createTitleRosterSection(
  ui: Ui,
  onActiveSlotChange?: (slot: CharacterSlot | null) => void,
): HTMLElement {
  let roster: CharacterRosterState = loadRoster();
  let pendingCreateSlot: number | null = null;
  let pendingDeleteSlot: number | null = null;
  let draftCallsign = DEFAULT_CHARACTER_CALLSIGN;
  let draftProfile: ChassisProfileId = DEFAULT_CHASSIS_PROFILE;
  let backupMode: 'export' | 'import' | null = null;
  let backupText = '';
  let backupStatus: { text: string; tone: 'ok' | 'error' } | null = null;
  const backupFailure = (e: unknown) => ({
    text: e instanceof BackupError ? e.message : 'BACKUP FAILED',
    tone: 'error' as const,
  });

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
    gap: '10px',
    background: 'rgba(10, 11, 14, 0.85)',
    border: '1px solid #2A2E36',
    padding: '12px 14px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.75rem',
    textAlign: 'left',
  });

  const render = () => {
    const restoreFocus =
      typeof HTMLElement !== 'undefined' &&
      typeof document !== 'undefined' &&
      typeof section.contains === 'function'
        ? keepFocus(section)
        : null;

    const active = getActiveSlot(roster);
    onActiveSlotChange?.(active);
    const activeSummary = active
      ? `${active.callsign} · LV ${active.unitLevel} · ${CHASSIS_PROFILES[active.chassisProfile].name}`
      : 'NO UNIT SELECTED';

    const headerRow = h(
      'div',
      { class: 'title-roster-header' },
      h('span', { text: 'OPERATIVE ROSTER // 6 SLOTS' }),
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
      gap: '6px',
      fontSize: '0.75rem',
      letterSpacing: '0.1em',
      color: active ? '#18E0D0' : '#8C8C94',
    });

    const nodes: HTMLElement[] = [headerRow];

    if (roster.schemaWarning) {
      const warningRow = h(
        'div',
        { 'data-testid': 'roster-schema-warning', role: 'status' },
        h('span', { text: roster.schemaWarning }),
        ui.button(
          'RESET ROSTER',
          () => {
            roster = resetRoster();
            pendingCreateSlot = null;
            pendingDeleteSlot = null;
            render();
          },
          { key: 'roster:reset', testid: 'roster-reset-confirm', cls: 'btn-small' },
        ),
      );
      applyStyles(warningRow, {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 8px',
        border: '1px solid #FF2442',
        color: '#F5F5F7',
        fontSize: '0.75rem',
      });
      nodes.push(warningRow);
    }

    const grid = h('div', { class: 'title-roster-grid', role: 'list' });
    applyStyles(grid, {
      display: 'grid',
      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
      gap: '6px',
      width: '100%',
    });

    for (let i = 0; i < MAX_CHARACTER_SLOTS; i++) {
      const slot = roster.slots[i] ?? null;
      const isSelected = slot !== null && roster.activeSlotIndex === i;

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
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '6px',
        padding: '8px',
        background: isSelected ? '#101619' : '#000000',
        border: `1px solid ${isSelected ? '#18E0D0' : '#3A3D45'}`,
        minWidth: '0',
      });

      if (!slot) {
        const emptyLabel = h('span', { text: `SLOT 0${i + 1} // EMPTY` });
        applyStyles(emptyLabel, {
          color: '#8C8C94',
          fontSize: '0.75rem',
          letterSpacing: '0.08em',
        });
        const createBtn = ui.button(
          '+ NEW UNIT',
          () => {
            pendingDeleteSlot = null;
            pendingCreateSlot = i;
            draftCallsign = DEFAULT_CHARACTER_CALLSIGN;
            draftProfile = DEFAULT_CHASSIS_PROFILE;
            render();
          },
          {
            key: `roster:create:${i}`,
            testid: `roster-create-${i}`,
            cls: 'btn-small',
            label: `Create unit in slot ${i + 1}`,
          },
        );
        applyStyles(createBtn, {
          width: '100%',
          padding: '6px 8px',
          fontSize: '0.75rem',
          letterSpacing: '0.08em',
        });
        card.append(emptyLabel, createBtn);
      } else {
        const profileName = CHASSIS_PROFILES[slot.chassisProfile].name;
        const selectBtn = ui.button(
          '',
          () => {
            roster = saveRoster(selectActiveSlot(roster, i));
            pendingCreateSlot = null;
            pendingDeleteSlot = null;
            render();
          },
          {
            key: `roster:select:${i}`,
            testid: `roster-select-${i}`,
            cls: isSelected ? 'btn-small btn-on' : 'btn-small',
            label: `Select ${slot.callsign} level ${slot.unitLevel} ${profileName}`,
          },
        );
        selectBtn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        applyStyles(selectBtn, {
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '2px',
          padding: '6px 8px',
          fontSize: '0.75rem',
          textAlign: 'left',
        });
        const line1 = h('span', { text: `${slot.callsign} · LV ${slot.unitLevel}` });
        const line2 = h('span', { text: ` ${profileName} · ${slot.sectorClearedCount} CLR` });
        applyStyles(line2, {
          color: isSelected ? '#18E0D0' : '#8C8C94',
          fontSize: '0.75rem',
        });
        selectBtn.replaceChildren(line1, line2);

        const actionsRow = h('div', { class: 'title-roster-actions' });
        applyStyles(actionsRow, {
          display: 'flex',
          gap: '4px',
        });

        if (pendingDeleteSlot === i) {
          const confirmBtn = ui.button(
            'CONFIRM',
            () => {
              roster = saveRoster(deleteCharacterSlot(roster, i));
              pendingDeleteSlot = null;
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
            padding: '4px 6px',
            fontSize: '0.75rem',
            borderColor: '#FF2442',
            color: '#FF2442',
          });
          const cancelBtn = ui.button(
            'CANCEL',
            () => {
              pendingDeleteSlot = null;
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
            padding: '4px 6px',
            fontSize: '0.75rem',
          });
          actionsRow.append(confirmBtn, cancelBtn);
        } else {
          const deleteBtn = ui.button(
            'DELETE',
            () => {
              pendingCreateSlot = null;
              pendingDeleteSlot = i;
              render();
            },
            {
              key: `roster:delete:${i}`,
              testid: `roster-delete-${i}`,
              cls: 'btn-small',
              label: `Delete unit in slot ${i + 1}`,
            },
          );
          applyStyles(deleteBtn, {
            width: '100%',
            padding: '4px 6px',
            fontSize: '0.75rem',
            color: '#8C8C94',
          });
          actionsRow.append(deleteBtn);
        }

        card.append(selectBtn, actionsRow);
      }

      grid.append(card);
    }

    nodes.push(grid);

    if (pendingCreateSlot !== null) {
      const slotIdx = pendingCreateSlot;
      const creator = h('div', {
        class: 'title-roster-creator',
        'data-testid': 'roster-creator',
      });
      applyStyles(creator, {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '8px',
        background: '#000000',
        border: '1px solid #18E0D0',
      });

      const creatorTitle = h('div', { text: `INITIALIZE SLOT 0${slotIdx + 1}` });
      applyStyles(creatorTitle, {
        color: '#18E0D0',
        fontSize: '0.75rem',
        letterSpacing: '0.1em',
      });

      const callsignInput = h('input', {
        type: 'text',
        value: draftCallsign,
        maxlength: String(MAX_CALLSIGN_LENGTH),
        'data-testid': 'roster-callsign-input',
        'aria-label': 'Operative callsign',
      });
      (callsignInput as HTMLInputElement).value = draftCallsign;
      applyStyles(callsignInput, {
        background: '#0A0A0C',
        border: '1px solid #3A3D45',
        color: '#F5F5F7',
        fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
        fontSize: '0.75rem',
        padding: '5px 8px',
      });
      callsignInput.addEventListener('input', () => {
        draftCallsign = (callsignInput as HTMLInputElement).value;
      });

      const callsignRow = h('label', {}, h('span', { text: 'CALLSIGN' }), callsignInput);
      applyStyles(callsignRow, {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        fontSize: '0.75rem',
        color: '#8C8C94',
      });

      const profileRow = h('div', { role: 'group', 'aria-label': 'Chassis profile' });
      applyStyles(profileRow, {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: '6px',
      });
      for (const profileId of CHASSIS_PROFILE_IDS) {
        const selected = draftProfile === profileId;
        const profBtn = ui.button(
          CHASSIS_PROFILES[profileId].name,
          () => {
            draftProfile = profileId;
            render();
          },
          {
            key: `roster:profile:${profileId}`,
            testid: `roster-profile-${profileId}`,
            cls: selected ? 'btn-small btn-on' : 'btn-small',
          },
        );
        profBtn.setAttribute('aria-pressed', selected ? 'true' : 'false');
        applyStyles(profBtn, {
          padding: '6px',
          fontSize: '0.75rem',
          borderColor: selected ? '#18E0D0' : '#3A3D45',
        });
        profileRow.append(profBtn);
      }

      const confirmRow = h('div');
      applyStyles(confirmRow, {
        display: 'flex',
        gap: '6px',
        justifyContent: 'flex-end',
      });
      const initBtn = ui.button(
        'INITIALIZE UNIT',
        () => {
          roster = saveRoster(
            createCharacterInSlot(roster, slotIdx, {
              callsign: draftCallsign,
              chassisProfile: draftProfile,
            }),
          );
          pendingCreateSlot = null;
          render();
        },
        {
          key: 'roster:create:confirm',
          testid: 'roster-create-confirm',
          cls: 'btn-small btn-on',
        },
      );
      applyStyles(initBtn, {
        padding: '6px 10px',
        fontSize: '0.75rem',
        borderColor: '#18E0D0',
      });
      const cancelBtn = ui.button(
        'CANCEL',
        () => {
          pendingCreateSlot = null;
          render();
        },
        {
          key: 'roster:create:cancel',
          testid: 'roster-create-cancel',
          cls: 'btn-small',
        },
      );
      applyStyles(cancelBtn, {
        padding: '6px 10px',
        fontSize: '0.75rem',
      });
      confirmRow.append(initBtn, cancelBtn);

      creator.append(creatorTitle, callsignRow, profileRow, confirmRow);
      nodes.push(creator);
    }

    const backupStatusEl = h('span', {
      class: 'title-roster-backup-status',
      'data-testid': 'roster-backup-status',
      role: 'status',
      text: backupStatus ? backupStatus.text : '',
    });
    applyStyles(backupStatusEl, {
      fontSize: '0.6875rem',
      letterSpacing: '0.08em',
      color: backupStatus?.tone === 'error' ? '#FF2442' : '#18E0D0',
    });

    const exportBackupBtn = ui.button(
      'EXPORT BACKUP',
      () => {
        pendingCreateSlot = null;
        pendingDeleteSlot = null;
        void (async () => {
          try {
            backupText = await exportSaveBackup();
            backupMode = 'export';
            backupStatus = { text: 'BACKUP READY', tone: 'ok' };
          } catch (e) {
            backupStatus = backupFailure(e);
          }
          render();
          if (backupMode !== 'export' || typeof navigator?.clipboard?.writeText !== 'function') return;
          try {
            await navigator.clipboard.writeText(backupText);
            backupStatus = { text: 'BACKUP COPIED', tone: 'ok' };
            render();
          } catch {
            // Clipboard unavailable or denied: textarea remains ready to copy/download.
          }
        })();
      },
      {
        key: 'roster:backup:export',
        testid: 'roster-export-json',
        cls: 'btn-small',
        label: 'Export roster JSON backup',
      },
    );
    applyStyles(exportBackupBtn, {
      padding: '4px 8px',
      fontSize: '0.6875rem',
      letterSpacing: '0.08em',
      background: 'rgba(10, 12, 16, 0.72)',
      border: '1px solid #2A2E36',
      color: '#8C8C94',
    });

    const importBackupBtn = ui.button(
      'IMPORT BACKUP',
      () => {
        pendingCreateSlot = null;
        pendingDeleteSlot = null;
        backupMode = backupMode === 'import' ? null : 'import';
        backupText = '';
        backupStatus = null;
        render();
      },
      {
        key: 'roster:backup:import',
        testid: 'roster-import-json',
        cls: 'btn-small',
        label: 'Import roster JSON backup',
      },
    );
    applyStyles(importBackupBtn, {
      padding: '4px 8px',
      fontSize: '0.6875rem',
      letterSpacing: '0.08em',
      background: 'rgba(10, 12, 16, 0.72)',
      border: '1px solid #2A2E36',
      color: '#8C8C94',
    });

    const backupActions = h(
      'div',
      { class: 'title-roster-backup-actions' },
      exportBackupBtn,
      importBackupBtn,
    );
    applyStyles(backupActions, {
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
    });

    const rosterFooter = h('div', { class: 'title-roster-footer' }, backupStatusEl, backupActions);
    applyStyles(rosterFooter, {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '8px',
      paddingTop: '6px',
      borderTop: '1px solid #1E2128',
    });
    nodes.push(rosterFooter);

    if (backupMode !== null) {
      const panel = h('div', {
        class: 'title-roster-backup-panel',
        'data-testid': 'roster-backup-panel',
      });
      applyStyles(panel, {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        padding: '8px',
        background: '#000000',
        border: '1px solid #2A2E36',
      });

      const panelTitle = h('div', {
        text: backupMode === 'export' ? 'ROSTER BACKUP JSON' : 'PASTE ROSTER BACKUP JSON',
      });
      applyStyles(panelTitle, {
        color: '#18E0D0',
        fontSize: '0.6875rem',
        letterSpacing: '0.1em',
      });

      const textarea = h('textarea', {
        rows: '4',
        'data-testid': 'roster-backup-textarea',
        'aria-label': 'Roster backup JSON',
      });
      (textarea as HTMLTextAreaElement).value = backupText;
      if (backupMode === 'export') {
        textarea.setAttribute('readonly', 'true');
      } else {
        textarea.addEventListener('input', () => {
          backupText = (textarea as HTMLTextAreaElement).value;
        });
      }
      applyStyles(textarea, {
        width: '100%',
        background: '#0A0A0C',
        border: '1px solid #3A3D45',
        color: '#F5F5F7',
        fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
        fontSize: '0.6875rem',
        padding: '6px 8px',
        resize: 'vertical',
      });

      const panelControls = h('div');
      applyStyles(panelControls, {
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '6px',
      });

      if (backupMode === 'export') {
        const downloadBtn = ui.button(
          'DOWNLOAD JSON',
          () => {
            if (
              typeof Blob !== 'undefined' &&
              typeof URL !== 'undefined' &&
              typeof URL.createObjectURL === 'function'
            ) {
              const blob = new Blob([backupText], { type: 'application/json' });
              const href = URL.createObjectURL(blob);
              const link = h('a', { href, download: 'collex-roster-backup.json' });
              link.click();
              if (typeof URL.revokeObjectURL === 'function') {
                URL.revokeObjectURL(href);
              }
              backupStatus = { text: 'BACKUP DOWNLOADED', tone: 'ok' };
              render();
            }
          },
          {
            key: 'roster:backup:download',
            testid: 'roster-backup-download',
            cls: 'btn-small',
          },
        );
        applyStyles(downloadBtn, {
          padding: '4px 8px',
          fontSize: '0.6875rem',
          borderColor: '#18E0D0',
        });
        const closeBtn = ui.button(
          'CLOSE',
          () => {
            backupMode = null;
            render();
          },
          {
            key: 'roster:backup:close',
            testid: 'roster-backup-close',
            cls: 'btn-small',
          },
        );
        applyStyles(closeBtn, {
          padding: '4px 8px',
          fontSize: '0.6875rem',
        });
        panelControls.append(downloadBtn, closeBtn);
      } else {
        const restoreBtn = ui.button(
          'RESTORE',
          () => {
            void (async () => {
              try {
                await importSaveBackup(backupText);
                roster = loadRoster();
                backupMode = null;
                backupText = '';
                backupStatus = { text: 'BACKUP RESTORED', tone: 'ok' };
              } catch (e) {
                backupStatus = backupFailure(e);
              }
              render();
            })();
          },
          {
            key: 'roster:backup:restore',
            testid: 'roster-import-confirm',
            cls: 'btn-small btn-on',
          },
        );
        applyStyles(restoreBtn, {
          padding: '4px 8px',
          fontSize: '0.6875rem',
          borderColor: '#18E0D0',
        });
        const cancelBtn = ui.button(
          'CANCEL',
          () => {
            backupMode = null;
            backupText = '';
            render();
          },
          {
            key: 'roster:backup:cancel',
            testid: 'roster-import-cancel',
            cls: 'btn-small',
          },
        );
        applyStyles(cancelBtn, {
          padding: '4px 8px',
          fontSize: '0.6875rem',
        });
        panelControls.append(restoreBtn, cancelBtn);
      }

      panel.append(panelTitle, textarea, panelControls);
      nodes.push(panel);
    }

    section.replaceChildren(...nodes);
    restoreFocus?.();
  };

  render();
  return section;
}

export function createPause(
  ui: Ui,
  intents: HudIntents,
  openSettings: () => void,
  controlsHelp: HTMLElement,
) {
  const dialog = createDialog({
    title: STR.pause.heading,
    testid: 'pause-screen',
    cls: 'dlg-screen dlg-small',
    labelId: 'dlg-pause',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    boxShadow: 'none',
  });
  dialog.body.append(
    h(
      'div',
      { class: 'menu-buttons', role: 'group', 'aria-label': 'Pause menu' },
      ui.button(STR.pause.resume, () => intents.flow('resume'), {
        key: 'pause:resume',
        testid: 'pause-resume',
        cls: 'btn-big',
        sound: 'close',
      }),
      ui.button(STR.pause.settings, openSettings, {
        key: 'pause:settings',
        testid: 'pause-settings',
        sound: 'open',
      }),
      ui.button(
        STR.pause.outpost,
        () => {
          intents.command({ type: 'travel', to: 'hub' });
          intents.flow('resume');
        },
        { key: 'pause:outpost', testid: 'pause-greenroom' },
      ),
    ),
    h('h3', { text: STR.pause.controls }),
    controlsHelp,
    h('p', { class: 'build-label', text: BUILD_LABEL }),
  );
  bindMenuKeyboard(dialog.el);
  return dialog;
}

export function createDead(ui: Ui, intents: HudIntents) {
  const dialog = createDialog({
    title: STR.dead.heading,
    testid: 'dead-screen',
    cls: 'dlg-screen dlg-small dlg-dead',
    labelId: 'dlg-dead',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    boxShadow: 'none',
  });
  const stats = h('dl', { class: 'run-stats', 'data-testid': 'death-stats' });
  const vals: Record<string, HTMLElement> = {};
  const rows: [string, string][] = [
    ['kills', STR.dead.kills],
    ['depth', STR.dead.depth],
    ['best', STR.dead.best],
    ['place', STR.dead.place],
    ['streak', STR.dead.streak],
  ];
  for (const [k, label] of rows) {
    const dd = h('dd');
    vals[k] = dd;
    stats.append(h('dt', { text: label }), dd);
  }
  dialog.body.append(
    h('p', { class: 'dead-line', text: STR.dead.line }),
    stats,
    h(
      'div',
      { class: 'menu-buttons', role: 'group', 'aria-label': 'Redeploy menu' },
      ui.button(STR.dead.newTake, () => intents.flow('respawn'), {
        key: 'dead:respawn',
        testid: 'death-respawn',
        cls: 'btn-big',
      }),
    ),
  );
  bindMenuKeyboard(dialog.el);
  return {
    dialog,
    update(s: HudState) {
      setText(vals.kills as HTMLElement, String(s.kills));
      setText(vals.depth as HTMLElement, String(s.depth));
      setText(vals.best as HTMLElement, String(s.telemetry.bestDepth));
      setText(vals.place as HTMLElement, s.place);
      setText(vals.streak as HTMLElement, String(s.streak));
    },
  };
}

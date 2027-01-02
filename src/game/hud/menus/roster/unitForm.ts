/** Form for a new unit: callsign, chassis profile, confirm or cancel. */

import { CHASSIS_PROFILE_IDS, CHASSIS_PROFILES } from '../../../../sim/systems';
import { createCharacterInSlot, MAX_CALLSIGN_LENGTH } from '../../../contracts/rosterStorage';
import { removeSaveCopies } from '../../../storage';
import { h } from '../../dom';
import { applyStyles } from '../keyboard';
import type { RosterView } from './view';

function callsignField(view: RosterView): HTMLElement {
  const callsignInput = h('input', {
    type: 'text',
    value: view.draftCallsign,
    maxlength: String(MAX_CALLSIGN_LENGTH),
    'data-testid': 'roster-callsign-input',
    'aria-label': 'Operative callsign',
  });
  (callsignInput as HTMLInputElement).value = view.draftCallsign;
  applyStyles(callsignInput, {
    background: 'var(--ui-surface-elevated)',
    border: '1px solid var(--ui-border-subtle)',
    color: 'var(--ui-ink)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    padding: 'var(--sp-xs) var(--sp-sm)',
  });
  callsignInput.addEventListener('input', () => {
    view.draftCallsign = (callsignInput as HTMLInputElement).value;
  });
  callsignInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.repeat) {
      e.preventDefault();
      callsignInput
        .closest('.title-roster-creator')
        ?.querySelector<HTMLButtonElement>('[data-testid="roster-create-confirm"]')
        ?.click();
    }
  });

  const callsignRow = h('label', {}, h('span', { text: 'CALLSIGN' }), callsignInput);
  applyStyles(callsignRow, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--sp-sm)',
    fontSize: 'var(--fs-xs)',
    color: 'var(--ui-ink-muted)',
  });
  return callsignRow;
}

function profileChoice(view: RosterView): HTMLElement {
  const { ui, render } = view;
  const profileRow = h('div', { role: 'group', 'aria-label': 'Class' });
  applyStyles(profileRow, {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 'var(--sp-sm)',
  });
  for (const profileId of CHASSIS_PROFILE_IDS) {
    const selected = view.draftProfile === profileId;
    const profBtn = ui.button(
      CHASSIS_PROFILES[profileId].name,
      () => {
        view.draftProfile = profileId;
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
      padding: 'var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      borderColor: selected ? 'var(--ui-accent-primary)' : 'var(--ui-border-subtle)',
    });
    profileRow.append(profBtn);
  }
  return profileRow;
}

function formButtons(view: RosterView, slotIdx: number): HTMLElement {
  const { ui, render } = view;
  const confirmRow = h('div');
  applyStyles(confirmRow, {
    display: 'flex',
    gap: 'var(--sp-sm)',
    justifyContent: 'flex-end',
  });
  const initBtn = ui.button(
    'CREATE CHARACTER',
    () => {
      const created = view.commit(slotIdx, (latest) =>
        createCharacterInSlot(latest, slotIdx, {
          callsign: view.draftCallsign,
          chassisProfile: view.draftProfile,
        }),
      );
      if (!created) return;
      removeSaveCopies(slotIdx);
      view.pendingCreateSlot = null;
      render();
      view.launch?.();
    },
    {
      key: 'roster:create:confirm',
      testid: 'roster-create-confirm',
      cls: 'btn-small btn-on',
    },
  );
  applyStyles(initBtn, {
    padding: 'var(--sp-sm) var(--sp-md)',
    fontSize: 'var(--fs-xs)',
    borderColor: 'var(--ui-accent-primary)',
  });
  const cancelBtn = ui.button(
    'CANCEL',
    () => {
      view.pendingCreateSlot = null;
      render();
    },
    {
      key: 'roster:create:cancel',
      testid: 'roster-create-cancel',
      cls: 'btn-small',
    },
  );
  applyStyles(cancelBtn, {
    padding: 'var(--sp-sm) var(--sp-md)',
    fontSize: 'var(--fs-xs)',
  });
  confirmRow.append(initBtn, cancelBtn);
  return confirmRow;
}

export function createUnitForm(view: RosterView, slotIdx: number): HTMLElement {
  const creator = h('div', {
    class: 'title-roster-creator',
    'data-testid': 'roster-creator',
  });
  applyStyles(creator, {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--sp-sm)',
    padding: 'var(--sp-sm)',
    background: 'var(--ui-surface-base)',
    border: '1px solid var(--ui-accent-primary)',
  });

  const creatorTitle = h('div', {
    'data-testid': 'chassis-title',
    text: `NAME YOUR UNIT  //  SLOT 0${slotIdx + 1}`,
  });
  applyStyles(creatorTitle, {
    color: 'var(--ui-accent-primary)',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.1em',
  });
  const styles = {
    vanguard_breacher: 'Fight up close and stagger enemies faster.',
    arc_technician: 'Dodge often and slip between enemies.',
    optic_marksman: 'Land more critical hits with any weapon.',
  };
  const summary = h('p', {
    'aria-live': 'polite',
    'data-testid': 'class-guide',
    text: `${styles[view.draftProfile]}`,
  });
  applyStyles(summary, { margin: '0', lineHeight: '1.5', color: 'var(--ui-ink-soft)' });
  const options = h(
    'div',
    { 'data-testid': 'roster-options' },
    h('span', { text: 'CLASS' }),
    profileChoice(view),
    summary,
  );
  creator.append(creatorTitle, callsignField(view), options, formButtons(view, slotIdx));
  return creator;
}

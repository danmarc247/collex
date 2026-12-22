import { reloadAndStart } from '../characterSession';
import type { CharacterSlot } from '../contracts/rosterStorage';
import { startSlotOver } from '../storage';
import { ageText, exportUnreadable, slotRecovery } from '../storage/recovery';
import { h } from './dom';
import type { Ui } from './ui';
import './saveNotice.css';

export interface SaveNotice {
  readonly el: HTMLElement;
  /** Shows what concerns this character. True when it cannot be played until the player has chosen. */
  show(slot: CharacterSlot | null): boolean;
}

function download(text: string, name: string): void {
  const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href, download: name }).click();
  // The browser reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

/** Title screen message about a save that could not be read. */
export function createSaveNotice(ui: Ui): SaveNotice {
  const el = h('div', { class: 'save-notice', role: 'status', 'data-testid': 'save-notice' });
  el.hidden = true;
  const line = (text: string, cls = '') => h('p', { class: cls, text });

  function unreadable(slot: CharacterSlot, confirming: boolean): void {
    const recovery = slotRecovery();
    if (recovery?.kind !== 'unreadable') return;
    const exportBtn = ui.button(
      'EXPORT THE DATA',
      () => download(exportUnreadable(recovery), `collex-slot-${slot.slotIndex + 1}-unreadable.json`),
      { key: 'save:export', testid: 'save-export', cls: 'btn-small' },
    );
    const overBtn = ui.button(
      confirming ? 'CONFIRM: START AT LEVEL 1' : 'START OVER',
      () => {
        if (!confirming) {
          unreadable(slot, true);
          el.querySelector<HTMLElement>('[data-testid="save-start-over"]')?.focus();
          return;
        }
        void startSlotOver(slot.slotIndex).then((done) => {
          if (done) reloadAndStart('prologue');
          else el.append(line('STORAGE IS BLOCKED OR FULL // NOTHING CHANGED'));
        });
      },
      { key: 'save:over', testid: 'save-start-over', cls: 'btn-small' },
    );
    el.replaceChildren(
      line(`THE SAVE OF ${slot.callsign} CANNOT BE READ`, 'save-notice-head'),
      line('No older copy is usable either. Nothing is changed until you choose.'),
      h('div', { class: 'save-notice-actions' }, exportBtn, overBtn),
    );
  }

  return {
    el,
    show(slot) {
      const recovery = slotRecovery();
      const mine = slot !== null && recovery?.slot === slot.slotIndex ? recovery : null;
      el.hidden = mine === null;
      if (!slot || !mine) return false;
      el.dataset.kind = mine.kind;
      if (mine.kind === 'unreadable') {
        unreadable(slot, false);
        return true;
      }
      el.replaceChildren(
        line('THE LAST SAVE WAS DAMAGED', 'save-notice-head'),
        line(
          `An older copy was restored: level ${mine.level}, saved ${ageText(mine.savedAt, Date.now())} ago.`,
        ),
      );
      return false;
    },
  };
}

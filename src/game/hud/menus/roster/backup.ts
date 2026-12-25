/** Backup of the roster and its saves as JSON: export, download, paste and restore. */

import { loadRoster } from '../../../contracts/rosterStorage';
import { BackupError, exportSaveBackup, importSaveBackup } from '../../../storage/saveBackup';
import { h } from '../../dom';
import { applyStyles } from '../keyboard';
import type { RosterView } from './view';

export function createRosterBackup(view: RosterView) {
  const { ui, render } = view;
  let backupMode: 'export' | 'import' | null = null;
  let backupText = '';
  let backupStatus: { text: string; tone: 'ok' | 'error' } | null = null;
  const backupFailure = (e: unknown) => ({
    text: e instanceof BackupError ? e.message : 'BACKUP FAILED',
    tone: 'error' as const,
  });

  function footer(): HTMLElement {
    const backupStatusEl = h('span', {
      class: 'title-roster-backup-status',
      'data-testid': 'roster-backup-status',
      role: 'status',
      text: backupStatus ? backupStatus.text : '',
    });
    applyStyles(backupStatusEl, {
      fontSize: 'var(--fs-xs)',
      letterSpacing: '0.08em',
      color: backupStatus?.tone === 'error' ? 'var(--ui-accent-danger)' : 'var(--ui-accent-primary)',
    });

    const exportBackupBtn = ui.button(
      'EXPORT BACKUP',
      () => {
        view.pendingCreateSlot = null;
        view.pendingDeleteSlot = null;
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
        label: 'Export backup of roster as JSON',
      },
    );
    applyStyles(exportBackupBtn, {
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      letterSpacing: '0.08em',
      background: 'color-mix(in srgb, var(--ui-surface-base) 72%, transparent)',
      border: '1px solid var(--ui-border-faint)',
      color: 'var(--ui-ink-muted)',
    });

    const importBackupBtn = ui.button(
      'IMPORT BACKUP',
      () => {
        view.pendingCreateSlot = null;
        view.pendingDeleteSlot = null;
        backupMode = backupMode === 'import' ? null : 'import';
        backupText = '';
        backupStatus = null;
        render();
      },
      {
        key: 'roster:backup:import',
        testid: 'roster-import-json',
        cls: 'btn-small',
        label: 'Import backup of roster from JSON',
      },
    );
    applyStyles(importBackupBtn, {
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      letterSpacing: '0.08em',
      background: 'color-mix(in srgb, var(--ui-surface-base) 72%, transparent)',
      border: '1px solid var(--ui-border-faint)',
      color: 'var(--ui-ink-muted)',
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
      gap: 'var(--sp-sm)',
    });

    const rosterFooter = h('div', { class: 'title-roster-footer' }, backupStatusEl, backupActions);
    applyStyles(rosterFooter, {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 'var(--sp-sm)',
      paddingTop: 'var(--sp-sm)',
      borderTop: '1px solid var(--ui-border-faint)',
    });
    return rosterFooter;
  }

  function exportControls(): HTMLElement[] {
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
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      borderColor: 'var(--ui-accent-primary)',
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
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
    });
    return [downloadBtn, closeBtn];
  }

  function importControls(): HTMLElement[] {
    const restoreBtn = ui.button(
      'RESTORE',
      () => {
        void (async () => {
          try {
            await importSaveBackup(backupText);
            view.roster = loadRoster();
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
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
      borderColor: 'var(--ui-accent-primary)',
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
      padding: 'var(--sp-xs) var(--sp-sm)',
      fontSize: 'var(--fs-xs)',
    });
    return [restoreBtn, cancelBtn];
  }

  /** Text field with the backup, null while neither export nor import is open. */
  function panel(): HTMLElement | null {
    if (backupMode === null) return null;
    const panelEl = h('div', {
      class: 'title-roster-backup-panel',
      'data-testid': 'roster-backup-panel',
    });
    applyStyles(panelEl, {
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--sp-sm)',
      padding: 'var(--sp-sm)',
      background: 'var(--ui-surface-base)',
      border: '1px solid var(--ui-border-faint)',
    });

    const panelTitle = h('div', {
      text: backupMode === 'export' ? 'ROSTER BACKUP JSON' : 'PASTE ROSTER BACKUP JSON',
    });
    applyStyles(panelTitle, {
      color: 'var(--ui-accent-primary)',
      fontSize: 'var(--fs-xs)',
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
      background: 'var(--ui-surface-elevated)',
      border: '1px solid var(--ui-border-subtle)',
      color: 'var(--ui-ink)',
      fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
      fontSize: 'var(--fs-xs)',
      padding: 'var(--sp-sm) var(--sp-sm)',
      resize: 'vertical',
    });

    const panelControls = h('div');
    applyStyles(panelControls, {
      display: 'flex',
      justifyContent: 'flex-end',
      gap: 'var(--sp-sm)',
    });
    panelControls.append(...(backupMode === 'export' ? exportControls() : importControls()));
    panelEl.append(panelTitle, textarea, panelControls);
    return panelEl;
  }

  return { footer, panel };
}

/** Title screen: heading, character slots, roster and boot lines. */

import './title.css';
import { BUILD_LABEL } from '../../../build';
import { animateTitleScreen, cancelTitleScreen } from '../../../engine/gsapUi';
import { debugViewAvailable, isDebugButtonRevealed, onDebugButtonReveal } from '../../contracts/debugAccess';
import { getOutpostBootLines } from '../bootLines';
import { createDialog } from '../dialog';
import { h } from '../dom';
import { glyph, symbolGlyph } from '../glyphs';
import { enterPanel } from '../menuMotion';
import type { HudIntents } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { registerNavHandler } from '../uiNav';
import { createCredits } from './credits';
import { applyStyles, bindMenuKeyboard } from './keyboard';
import { createTitleRosterSection } from './roster/section';

export function createTitle(ui: Ui, intents: HudIntents, openSettings: () => void) {
  const dialog = createDialog({
    title: STR.title.name,
    testid: 'title-screen',
    cls: 'dlg-screen dlg-title-screen',
    labelId: 'dlg-title',
    onReveal: animateTitleScreen,
  });
  applyStyles(dialog.el, {
    background: 'var(--ui-surface-base)',
    backgroundColor: 'var(--ui-surface-panel)',
    width: 'var(--dlg-lg)',
    maxWidth: 'none',
    // The menu is taller than a small window: scroll instead of running off the page.
    overflowX: 'hidden',
    overflowY: 'auto',
    padding: 'var(--sp-xl) var(--sp-xl)',
    borderColor: 'var(--ui-border-subtle)',
    borderTop: '2px solid var(--ui-danger-fill)',
    borderBottom: '2px solid var(--ui-accent-primary)',
    boxShadow: 'none',
    color: 'var(--ui-ink)',
    textAlign: 'left',
  });

  const symbol = glyph(symbolGlyph);
  symbol.classList.add('title-symbol');

  const outpostBadge = h('span', {
    class: 'title-outpost-pill',
    'data-testid': 'title-outpost-badge',
    text: STR.title.outpostBadge,
  });
  applyStyles(outpostBadge, {
    display: 'inline-block',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    fontWeight: '500',
    letterSpacing: '0.12em',
    textTransform: 'uppercase',
    color: 'var(--ui-on-accent)',
    background: 'var(--ui-ink)',
    padding: 'var(--sp-2xs) var(--sp-sm)',
  });

  const metaRow = h('div', { class: 'title-meta-row' }, symbol, outpostBadge);
  applyStyles(metaRow, {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 'var(--sp-md)',
    width: '100%',
  });

  const logo = h('h1', { class: 'logo', id: 'dlg-title', text: STR.title.name });
  applyStyles(logo, {
    fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
    fontWeight: '400',
    letterSpacing: '0.18em',
    paddingLeft: '0',
    margin: 'var(--sp-xs) 0 0',
    lineHeight: '1.05',
    color: 'var(--ui-ink)',
    textShadow: 'none',
  });

  const campaignSubtitle = h('p', {
    class: 'title-campaign-subtitle',
    'data-testid': 'title-campaign-subtitle',
    text: STR.title.campaignSubtitle,
  });
  applyStyles(campaignSubtitle, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    fontWeight: '500',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: 'var(--ui-accent-primary)',
    margin: 'var(--sp-xs) 0 0',
  });

  const tagline = h('p', { class: 'tagline', text: STR.title.tagline });
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.12em',
    color: 'var(--ui-ink-muted)',
    textShadow: 'none',
    margin: 'var(--sp-2xs) 0 0',
  });

  dialog.header.replaceChildren(metaRow, logo, campaignSubtitle, tagline);
  dialog.el.setAttribute('aria-labelledby', 'dlg-title');

  const settingsBtn = ui.button(STR.title.settings, openSettings, {
    key: 'title:settings',
    testid: 'title-settings',
    cls: 'btn-small',
    sound: 'open',
  });
  applyStyles(settingsBtn, {
    order: '3',
    padding: 'var(--sp-sm) var(--sp-md)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.1em',
    background: 'color-mix(in srgb, var(--ui-surface-base) 72%, transparent)',
    border: '1px solid var(--ui-border-faint)',
    color: 'var(--ui-ink-soft)',
  });

  const showCredits = () => {
    const back = () => {
      dialog.body.replaceChildren(rosterSection, menuButtons, footer);
      enterPanel(dialog.el);
      creditsBtn.focus();
    };
    const credits = createCredits(ui, back);
    dialog.body.replaceChildren(credits.el);
    enterPanel(dialog.el);
    credits.close.focus();
  };
  const creditsBtn = ui.button('CREDITS', showCredits, {
    key: 'title:credits',
    testid: 'title-credits',
    cls: 'btn-small',
    sound: 'open',
  });
  applyStyles(creditsBtn, { order: '4', padding: 'var(--sp-sm) var(--sp-md)', fontSize: 'var(--fs-xs)' });
  const menuButtons = h(
    'div',
    { class: 'menu-buttons', role: 'group', 'aria-label': 'Boot menu' },
    settingsBtn,
    creditsBtn,
  );
  applyStyles(menuButtons, {
    order: '2',
    gridTemplateColumns: '1fr 1fr',
    gap: 'var(--sp-md)',
    width: '100%',
    minWidth: '0',
  });

  const rosterSection = createTitleRosterSection(
    ui,
    (_, creating) => {
      menuButtons.hidden = creating;
      dialog.el.classList.toggle('choosing-class', creating);
    },
    () => intents.flow('start'),
  );
  let offDebugReveal: (() => void) | null = null;
  if (debugViewAvailable()) {
    const debug = ui.button(
      'DEBUG · OVERWRITE SLOT 1',
      async () => {
        if (debug.disabled) return;
        debug.disabled = true;
        try {
          await rosterSection.startDebug();
        } finally {
          debug.disabled = false;
        }
      },
      { key: 'title:debug', testid: 'title-debug', cls: 'btn-small', sound: 'open' },
    );
    debug.hidden = !isDebugButtonRevealed();
    offDebugReveal = onDebugButtonReveal(() => {
      if (debugViewAvailable()) debug.hidden = false;
    });
    applyStyles(debug, { order: '5', gridColumn: '1 / -1', color: 'var(--ui-danger-fill)' });
    menuButtons.append(debug);
  }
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
    flexWrap: 'wrap',
    gap: 'var(--sp-xs) var(--sp-md)',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    lineHeight: '1.35',
    letterSpacing: '0.04em',
    fontVariantNumeric: 'tabular-nums',
    color: 'var(--ui-ink-muted)',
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

  const hintEl = h('p', {
    class: 'muted small',
    text: 'Each character saves automatically on this device.',
  });
  applyStyles(hintEl, {
    margin: '0',
    fontSize: 'var(--fs-xs)',
    color: 'var(--ui-ink-muted)',
  });

  const buildLabelEl = h('p', {
    class: 'build-label',
    'data-testid': 'build-label',
    text: BUILD_LABEL,
  });
  applyStyles(buildLabelEl, {
    margin: '0',
    fontSize: 'var(--fs-xs)',
    color: 'var(--ui-ink-muted)',
    whiteSpace: 'nowrap',
  });

  const metaFooterRow = h('div', { class: 'title-footer-meta' }, hintEl, buildLabelEl);
  applyStyles(metaFooterRow, {
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 'var(--sp-sm) var(--sp-lg)',
    width: '100%',
  });

  const footer = h('footer', { class: 'title-footer' }, metaFooterRow, telemetryList);
  applyStyles(footer, {
    order: '3',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--sp-sm)',
    paddingTop: 'var(--sp-md)',
    borderTop: '1px solid var(--ui-border-faint)',
    width: '100%',
  });

  dialog.body.append(rosterSection, menuButtons, footer);
  const dismissSubView = (): boolean => {
    const target =
      dialog.el.querySelector<HTMLButtonElement>('[data-testid="credits-back"]') ??
      dialog.el.querySelector<HTMLButtonElement>('[data-testid="roster-create-cancel"]') ??
      dialog.el.querySelector<HTMLButtonElement>('[data-testid^="roster-delete-cancel-"]') ??
      dialog.el.querySelector<HTMLButtonElement>('[data-testid="roster-backup-close"]') ??
      dialog.el.querySelector<HTMLButtonElement>('[data-testid="roster-import-cancel"]') ??
      dialog.el.querySelector<HTMLButtonElement>('[data-testid="roster-backups"][aria-expanded="true"]');
    if (!target) return false;
    target.click();
    return true;
  };
  const unregisterNav = registerNavHandler(dialog.el, (action) =>
    action === 'back' ? dismissSubView() : false,
  );
  dialog.el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dismissSubView()) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  // Reattaching the roster after Credits must not replay the boot animation.
  dialog.el.addEventListener('click', () => document.body.classList.remove('intro-reveal'), {
    capture: true,
    once: true,
  });
  bindMenuKeyboard(dialog.el);
  return {
    ...dialog,
    setOpen(next: boolean) {
      if (next && !dialog.isOpen()) rosterSection.refreshRoster();
      if (!next) cancelTitleScreen(dialog.el);
      dialog.setOpen(next);
    },
    dispose() {
      unregisterNav();
      offDebugReveal?.();
      offDebugReveal = null;
      dialog.dispose();
    },
  };
}

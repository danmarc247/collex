/** Title screen: heading, character slots, roster and boot lines. */

import './title.css';
import { BUILD_LABEL } from '../../../build';
import { createDialog } from '../dialog';
import { h } from '../dom';
import { glyph, symbolGlyph } from '../glyphs';
import { getOutpostBootLines } from '../introLoader';
import type { HudIntents } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { createCredits } from './credits';
import { bindMenuKeyboard } from './keyboard';
import { createTitleRosterSection } from './roster/section';

export function createTitle(ui: Ui, intents: HudIntents, openSettings: () => void) {
  const dialog = createDialog({
    title: STR.title.name,
    testid: 'title-screen',
    cls: 'dlg-screen dlg-title-screen',
    labelId: 'dlg-title',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    backgroundColor: 'rgba(5, 6, 8, 0.92)',
    width: 'var(--dlg-lg)',
    maxWidth: 'none',
    // The menu is taller than a small window: scroll instead of running off the page.
    overflowX: 'hidden',
    overflowY: 'auto',
    padding: 'var(--sp-xl) var(--sp-xl)',
    borderColor: '#3A3D45',
    borderTop: '2px solid #FF2442',
    borderBottom: '2px solid #18E0D0',
    boxShadow: 'none',
    color: '#F5F5F7',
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
    color: '#050608',
    background: '#F5F5F7',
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
    fontSize: 'var(--fs-xs)',
    fontWeight: '500',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: '#18E0D0',
    margin: 'var(--sp-xs) 0 0',
  });

  const tagline = h('p', { class: 'tagline', text: STR.title.tagline });
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: 'var(--fs-xs)',
    letterSpacing: '0.12em',
    color: '#8C8C94',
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
    background: 'rgba(10, 12, 16, 0.72)',
    border: '1px solid #2A2E36',
    color: '#C8CCD4',
  });

  const showCredits = () => {
    const back = () => {
      dialog.body.replaceChildren(rosterSection, menuButtons, footer);
      creditsBtn.focus();
    };
    const credits = createCredits(ui, back);
    dialog.body.replaceChildren(credits.el);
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
    color: '#8C8C94',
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
    color: '#8C8C94',
  });

  const buildLabelEl = h('p', {
    class: 'build-label',
    'data-testid': 'build-label',
    text: BUILD_LABEL,
  });
  applyStyles(buildLabelEl, {
    margin: '0',
    fontSize: 'var(--fs-xs)',
    color: '#8C8C94',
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
    borderTop: '1px solid #22252C',
    width: '100%',
  });

  dialog.body.append(rosterSection, menuButtons, footer);
  dialog.el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const back = dialog.el.querySelector<HTMLButtonElement>('[data-testid=credits-back]');
      if (back) {
        e.preventDefault();
        back.click();
      }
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
      dialog.setOpen(next);
    },
  };
}

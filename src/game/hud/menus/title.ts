/** Title screen: heading, start buttons, roster and boot lines. */

import './title.css';
import { BUILD_LABEL } from '../../../build';
import { type CharacterSlot, getActiveSlot, loadRoster } from '../../contracts/rosterStorage';
import { createDialog } from '../dialog';
import { h, setText } from '../dom';
import { getOutpostBootLines } from '../introLoader';
import type { HudIntents } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { createCredits } from './credits';
import { bindMenuKeyboard } from './keyboard';
import { createTitleRosterSection } from './roster/section';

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
    fontSize: '0.75rem',
    fontWeight: '500',
    letterSpacing: '0.12em',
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

  dialog.header.replaceChildren(metaRow, logo, campaignSubtitle, tagline);
  dialog.el.setAttribute('aria-labelledby', 'dlg-title');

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
    fontSize: '0.75rem',
    letterSpacing: '0.1em',
    background: 'rgba(10, 12, 16, 0.72)',
    border: '1px solid #2A2E36',
    color: '#C8CCD4',
  });

  const launch = () => {
    if (isFreshOperativeSlot(activeSlot) && intents.startPrologue) intents.startPrologue();
    else intents.flow('start');
  };
  const startBtn = ui.button(
    isFreshOperativeSlot(activeSlot) ? STR.title.startPrologue : STR.title.continueCampaign,
    launch,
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
    padding: '13px 20px',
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
    fontSize: '0.75rem',
    letterSpacing: '0.1em',
    background: 'rgba(10, 12, 16, 0.72)',
    border: '1px solid #2A2E36',
    color: '#C8CCD4',
  });

  const syncPrimaryCta = (slot: CharacterSlot | null, creating: boolean) => {
    menuButtons.hidden = creating;
    dialog.el.classList.toggle('choosing-class', creating);
    activeSlot = slot;
    const fresh = isFreshOperativeSlot(slot);
    setText(startBtn, fresh ? STR.title.startPrologue : STR.title.continueCampaign);
    startBtn.setAttribute('data-launch-mode', fresh ? 'prologue' : 'continue');
  };

  const showCredits = () => {
    const back = () => {
      dialog.body.replaceChildren(menuButtons, rosterSection, footer);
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
  applyStyles(creditsBtn, { order: '4', padding: '8px 12px', fontSize: '0.75rem' });
  const menuButtons = h(
    'div',
    { class: 'menu-buttons', role: 'group', 'aria-label': 'Boot menu' },
    startBtn,
    deployBtn,
    settingsBtn,
    creditsBtn,
  );
  applyStyles(menuButtons, {
    order: '2',
    gridTemplateColumns: '1.4fr 1fr 1fr',
    gap: '10px',
    width: '100%',
    minWidth: '0',
  });

  const rosterSection = createTitleRosterSection(ui, syncPrimaryCta, launch);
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
    gap: '4px 12px',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.75rem',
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
    text: 'Select a save to continue or choose + NEW CHARACTER to pick a class.',
  });
  applyStyles(hintEl, {
    margin: '0',
    fontSize: '0.75rem',
    color: '#8C8C94',
  });

  const buildLabelEl = h('p', {
    class: 'build-label',
    'data-testid': 'build-label',
    text: BUILD_LABEL,
  });
  applyStyles(buildLabelEl, {
    margin: '0',
    fontSize: '0.75rem',
    color: '#8C8C94',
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
  return dialog;
}

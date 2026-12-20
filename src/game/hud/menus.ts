/** Title, pause and death screens. All keyboard operable; the first button takes focus on show. */
import { BUILD_LABEL } from '../../build';
import { createDialog } from './dialog';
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

export function createTitle(ui: Ui, intents: HudIntents, openSettings: () => void) {
  const dialog = createDialog({
    title: STR.title.name,
    testid: 'title-screen',
    cls: 'dlg-screen dlg-title-screen',
    labelId: 'dlg-title',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    borderColor: '#3A3D45',
    borderTop: '2px solid #FF2442',
    borderBottom: '2px solid #18E0D0',
    boxShadow: 'none',
    color: '#F5F5F7',
  });

  const waveGlyph = h('div', { class: 'wave-glyph', 'aria-hidden': 'true' });
  waveGlyph.innerHTML =
    '<svg viewBox="0 0 96 20" width="64" height="14" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M2 10 C6 2, 12 2, 16 10 C20 18, 26 18, 30 10 L36 10 L36 3 L48 3 L48 17 L60 17 L60 10 L68 10 L76 3 L84 17 L92 10"/></svg>';

  const outpostBadge = h('span', {
    class: 'title-outpost-pill',
    'data-testid': 'title-outpost-badge',
    text: 'OUTPOST-04 // PROJECTION SANCTUARY',
  });
  applyStyles(outpostBadge, {
    display: 'inline-block',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.625rem',
    fontWeight: '500',
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: '#000000',
    background: '#F5F5F7',
    padding: '2px 8px',
    marginBottom: '10px',
  });

  const logo = h('h1', { class: 'logo', id: 'dlg-title', text: STR.title.name });
  applyStyles(logo, {
    fontFamily: '"Bodoni Moda", "Didot", Georgia, serif',
    fontWeight: '400',
    letterSpacing: '0.18em',
    color: '#F5F5F7',
    textShadow: 'none',
  });

  const tagline = h('p', { class: 'tagline', text: STR.title.tagline });
  applyStyles(tagline, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    color: '#8C8C94',
    textShadow: 'none',
  });

  const campaignSubtitle = h('p', {
    class: 'title-campaign-subtitle',
    'data-testid': 'title-campaign-subtitle',
    text: 'CAMPAIGN // THE LEGEND TO COME',
  });
  applyStyles(campaignSubtitle, {
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '12px',
    fontWeight: '500',
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: '#18E0D0',
    margin: '6px 0 0',
  });

  dialog.header.replaceChildren(waveGlyph, outpostBadge, logo, tagline, campaignSubtitle);
  dialog.el.setAttribute('aria-labelledby', 'dlg-title');

  const bootLines = getOutpostBootLines('projection_sanctuary', BUILD_LABEL);
  const telemetryList = h('ul', {
    class: 'title-boot-telemetry',
    'data-testid': 'title-boot-telemetry',
    'aria-label': 'Outpost-04 telemetry',
  });
  applyStyles(telemetryList, {
    listStyle: 'none',
    margin: '0',
    padding: '8px 12px',
    width: '100%',
    maxWidth: '420px',
    background: '#0A0A0C',
    border: '1px solid #3A3D45',
    borderLeft: '2px solid #18E0D0',
    fontFamily: '"IBM Plex Mono", ui-monospace, monospace',
    fontSize: '0.625rem',
    lineHeight: '1.45',
    letterSpacing: '0.08em',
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

  dialog.body.append(
    telemetryList,
    h(
      'div',
      { class: 'menu-buttons', role: 'group', 'aria-label': 'Boot menu' },
      ui.button(STR.title.deploy, () => intents.flow('deploy'), {
        key: 'title:deploy',
        testid: 'title-deploy',
        cls: 'btn-big',
      }),
      ui.button(STR.title.start, () => intents.flow('start'), {
        key: 'title:start',
        testid: 'title-start',
      }),
      ui.button(STR.title.settings, openSettings, {
        key: 'title:settings',
        testid: 'title-settings',
        sound: 'open',
      }),
    ),
    h('p', { class: 'muted small', text: STR.title.hint }),
    h('p', { class: 'build-label', 'data-testid': 'build-label', text: BUILD_LABEL }),
  );
  bindMenuKeyboard(dialog.el);
  return dialog;
}

function controlsList(): HTMLElement {
  const dl = h('dl', { class: 'controls-list' });
  for (const [k, v] of STR.controls) dl.append(h('dt', {}, h('kbd', { text: k })), h('dd', { text: v }));
  return dl;
}

export function createPause(ui: Ui, intents: HudIntents, openSettings: () => void) {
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
    controlsList(),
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

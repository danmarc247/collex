/** Title, pause and death screens. All keyboard operable; the first button takes focus on show. */
import { BUILD_LABEL } from '../../build';
import { createDialog } from './dialog';
import { h, setText } from './dom';
import type { HudIntents, HudState } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

export function createTitle(ui: Ui, intents: HudIntents, openSettings: () => void) {
  const dialog = createDialog({
    title: STR.title.name,
    testid: 'title-screen',
    cls: 'dlg-screen dlg-title-screen',
    labelId: 'dlg-title',
  });
  const waveGlyph = h('div', { class: 'wave-glyph', 'aria-hidden': 'true' });
  waveGlyph.innerHTML =
    '<svg viewBox="0 0 96 20" width="64" height="14" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M2 10 C6 2, 12 2, 16 10 C20 18, 26 18, 30 10 L36 10 L36 3 L48 3 L48 17 L60 17 L60 10 L68 10 L76 3 L84 17 L92 10"/></svg>';
  dialog.header.replaceChildren(
    waveGlyph,
    h('h1', { class: 'logo', id: 'dlg-title', text: STR.title.name }),
    h('p', { class: 'tagline', text: STR.title.tagline }),
  );
  dialog.el.setAttribute('aria-labelledby', 'dlg-title');
  dialog.body.append(
    h(
      'div',
      { class: 'menu-buttons' },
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
  dialog.body.append(
    h(
      'div',
      { class: 'menu-buttons' },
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
        STR.pause.greenroom,
        () => {
          intents.command({ type: 'travel', to: 'hub' });
          intents.flow('resume');
        },
        { key: 'pause:greenroom', testid: 'pause-greenroom' },
      ),
    ),
    h('h3', { text: STR.pause.controls }),
    controlsList(),
    h('p', { class: 'build-label', text: BUILD_LABEL }),
  );
  return dialog;
}

export function createDead(ui: Ui, intents: HudIntents) {
  const dialog = createDialog({
    title: STR.dead.heading,
    testid: 'dead-screen',
    cls: 'dlg-screen dlg-small dlg-dead',
    labelId: 'dlg-dead',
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
      { class: 'menu-buttons' },
      ui.button(STR.dead.newTake, () => intents.flow('respawn'), {
        key: 'dead:respawn',
        testid: 'death-respawn',
        cls: 'btn-big',
      }),
    ),
  );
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

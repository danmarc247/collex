/** Settings dialog: three volumes (no music), reduced motion, subtitles, text size, quality. */
import { createDialog } from './dialog';
import { h, setText } from './dom';
import type { HudIntents, HudState, Settings } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

export function createSettings(ui: Ui, intents: HudIntents, onClose: () => void) {
  const dialog = createDialog({
    title: STR.settings.heading,
    testid: 'settings-panel',
    cls: 'dlg-settings dlg-small',
    labelId: 'dlg-settings',
  });
  const inputs: Record<string, HTMLInputElement | HTMLSelectElement> = {};
  const outputs: Record<string, HTMLElement> = {};

  const slider = (key: 'master' | 'effects' | 'ambience', label: string) => {
    const id = `set-${key}`;
    const out = h('output', { for: id, class: 'set-val' });
    const input = h('input', { type: 'range', id, min: 0, max: 1, step: 0.05, 'data-testid': id });
    input.addEventListener('input', () =>
      intents.settings({ [key]: Number(input.value) } as Partial<Settings>),
    );
    input.addEventListener('change', () => ui.sound('tab'));
    inputs[key] = input;
    outputs[key] = out;
    return h('div', { class: 'set-row' }, h('label', { for: id, text: label }), input, out);
  };
  const check = (key: 'reducedMotion' | 'subtitles' | 'combatText' | 'enemyNameplates', label: string) => {
    const id = `set-${key}`;
    const input = h('input', { type: 'checkbox', id, 'data-testid': id });
    input.addEventListener('change', () => {
      ui.sound('click');
      intents.settings({ [key]: input.checked } as Partial<Settings>);
    });
    inputs[key] = input;
    return h('div', { class: 'set-row' }, input, h('label', { for: id, text: label }));
  };
  const select = (
    key: 'textScale' | 'quality',
    label: string,
    options: readonly (readonly [string, string])[],
  ) => {
    const id = `set-${key}`;
    const sel = h('select', { id, 'data-testid': id });
    for (const [v, t] of options) sel.append(h('option', { value: v, text: t }));
    sel.addEventListener('change', () => {
      ui.sound('tab');
      intents.settings(
        key === 'textScale'
          ? { textScale: Number(sel.value) }
          : { quality: sel.value as Settings['quality'] },
      );
    });
    inputs[key] = sel;
    return h('div', { class: 'set-row' }, h('label', { for: id, text: label }), sel);
  };

  dialog.body.append(
    slider('master', STR.settings.master),
    slider('effects', STR.settings.effects),
    slider('ambience', STR.settings.ambience),
    check('reducedMotion', STR.settings.reducedMotion),
    check('subtitles', STR.settings.subtitles),
    check('combatText', STR.settings.combatText),
    check('enemyNameplates', STR.settings.enemyNameplates),
    select('textScale', STR.settings.textSize, STR.settings.sizes),
    select('quality', STR.settings.quality, STR.settings.qualities),
    h(
      'div',
      { class: 'menu-buttons' },
      ui.button(STR.settings.close, onClose, { key: 'set:back', testid: 'settings-close', sound: 'close' }),
    ),
  );

  return {
    dialog,
    setOpen: (o: boolean) => dialog.setOpen(o),
    isOpen: () => dialog.isOpen(),
    update(s: HudState) {
      const v = s.settings;
      for (const k of ['master', 'effects', 'ambience'] as const) {
        const i = inputs[k] as HTMLInputElement;
        if (document.activeElement !== i || i.value === '') i.value = String(v[k]);
        setText(outputs[k] as HTMLElement, `${Math.round(v[k] * 100)}%`);
      }
      (inputs.reducedMotion as HTMLInputElement).checked = v.reducedMotion;
      (inputs.subtitles as HTMLInputElement).checked = v.subtitles;
      (inputs.combatText as HTMLInputElement).checked = v.combatText;
      (inputs.enemyNameplates as HTMLInputElement).checked = v.enemyNameplates;
      const ts = inputs.textScale as HTMLSelectElement;
      if (ts.value !== String(v.textScale)) ts.value = String(v.textScale);
      const q = inputs.quality as HTMLSelectElement;
      if (q.value !== v.quality) q.value = v.quality;
    },
  };
}

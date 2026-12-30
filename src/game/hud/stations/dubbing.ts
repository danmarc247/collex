/** The target console and the workshop share this station. */
import { PROVING_MODES } from '../../../sim/world/provingModes.data';
import { h } from '../dom';
import { PROVING_PRESET_LABELS } from '../provingReadout';
import { STR } from '../strings';
import { type StationCtx, section } from './common';
import { buildTrial } from './provingTrial';
import { buildWorkshop } from './workshop';

export function buildDubbing(c: StationCtx): HTMLElement[] {
  const { s, ui, intents } = c;
  const out: HTMLElement[] = (s.training ?? 30) >= 25 ? buildTrial(c) : [];
  if (s.provingMode) {
    const choices = h('ul', { class: 'rows' });
    for (const mode of PROVING_MODES) {
      const on = mode === s.provingMode;
      const button = ui.button(
        on ? `✓ ${PROVING_PRESET_LABELS[mode]}` : PROVING_PRESET_LABELS[mode],
        () => intents.command({ type: 'proving_mode', mode }),
        { key: `proving:${mode}`, cls: `btn-pick${on ? ' btn-on' : ''}`, sound: 'tab' },
      );
      button.setAttribute('aria-pressed', String(on));
      choices.append(h('li', { class: 'row' }, button));
    }
    out.push(section(STR.dubbing.targets, choices));
  }
  return (s.training ?? 30) >= 23 ? [...out, ...buildWorkshop(c)] : out;
}

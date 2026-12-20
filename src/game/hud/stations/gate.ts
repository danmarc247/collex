/** Gate: campaign Sector deployment buttons and cleared zone telemetry. */
import { h } from '../dom';
import { STR } from '../strings';
import type { StationCtx } from './common';

export function buildGate(c: StationCtx): HTMLElement[] {
  const wrap = h('div', { class: 'gate' });
  for (const [to, label] of STR.gate.destinations) {
    wrap.append(
      c.ui.button(label, () => c.intents.command({ type: 'travel', to }), {
        key: `gate:${to}`,
        testid: `gate-${to}`,
        cls: 'btn-big',
      }),
    );
  }
  return [
    wrap,
    h('p', { class: 'best-depth', text: `${STR.gate.cleared}: ${c.s.telemetry.sectorsCleared}` }),
    h('p', { class: 'best-depth', text: STR.gate.atlasHint }),
  ];
}

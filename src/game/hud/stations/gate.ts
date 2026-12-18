/** Gate: destination buttons and the best depth reached. */
import type { SceneId } from '../../../sim/actions';
import { h } from '../dom';
import { STR } from '../strings';
import type { StationCtx } from './common';

export function buildGate(c: StationCtx): HTMLElement[] {
  const wrap = h('div', { class: 'gate' });
  const list: (readonly [SceneId, string])[] = [...STR.gate.destinations];
  if (c.s.finaleOpen) list.push(STR.gate.finale);
  for (const [to, label] of list) {
    wrap.append(
      c.ui.button(label, () => c.intents.command({ type: 'travel', to }), {
        key: `gate:${to}`,
        testid: `gate-${to}`,
        cls: 'btn-big',
      }),
    );
  }
  return [wrap, h('p', { class: 'best-depth', text: `${STR.gate.best}: ${c.s.telemetry.bestDepth}` })];
}

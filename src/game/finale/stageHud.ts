/** The interface on the last stage: other words on the two bars, and no minimap. */
import { FINALE_PLACE } from '../../sim/level/place';
import { setAttr } from '../hud/dom';
import type { HudState } from '../hud/state';
import './stageHud.css';

export function isFinaleStage(s: Pick<HudState, 'place'>): boolean {
  return s.place === FINALE_PLACE;
}

/** Marks the interface's root; `stageHud.css` does the rest. */
export function markFinaleStage(root: HTMLElement, s: Pick<HudState, 'place'>): void {
  setAttr(root, 'data-stage', isFinaleStage(s) ? 'finale' : 'none');
}

/** The interface on the last stage: other words on the two bars, no radar, and the closing lines first. */
import { FINALE_PLACE } from '../../sim/level/place';
import { setAttr } from '../hud/dom';
import type { HudState } from '../hud/state';
import './stageHud.css';

type StageView = Pick<HudState, 'place' | 'boss' | 'sectorClearance'>;

export function finaleStage(s: StageView): 'none' | 'fight' | 'over' {
  if (s.place !== FINALE_PLACE) return 'none';
  return !s.boss && s.sectorClearance?.remainingHostiles === 0 ? 'over' : 'fight';
}

/** Marks the interface around `widget`; `stageHud.css` does the rest. */
export function markFinaleStage(widget: HTMLElement, s: StageView): void {
  const root = widget.closest<HTMLElement>('.hud');
  if (root) setAttr(root, 'data-finale', finaleStage(s));
}

import { isReducedMotion } from '../../engine/reducedMotion';
import { applyReducedMotionAttr, applyUiSkin, listUiSkins } from '../contracts/skinRegistry';
import { setAttr, setStyle, toggleClass } from './dom';
import { bindHudScale } from './scaleBinding';
import { CALM_SCREEN_MOTION, screenMotionStyle } from './screenMotion';
import type { HudState } from './state';

const decayBand = (decay: number): 'high' | 'mid' | 'low' =>
  decay > 0.8 ? 'high' : decay >= 0.35 ? 'mid' : 'low';

/** Own the root's viewport, theme, motion preferences and game-state attributes. */
export function bindRootPresentation(el: HTMLElement, signal: AbortSignal) {
  const syncScale = bindHudScale(el, signal);
  const motionStyle = screenMotionStyle();
  let prevSettings: HudState['settings'] | null = null;
  let prevSkin: ReturnType<typeof listUiSkins> | null = null;
  let prevFlow: HudState['flow'] | null = null;
  let prevScene: HudState['scene'] | null = null;
  let prevDecayBand: 'high' | 'mid' | 'low' | null = null;
  return (s: HudState) => {
    const band = decayBand(s.decay);
    const curSkin = listUiSkins();
    if (
      s.settings === prevSettings &&
      curSkin === prevSkin &&
      s.flow === prevFlow &&
      s.scene === prevScene &&
      band === prevDecayBand
    ) {
      return;
    }
    prevSettings = s.settings;
    prevSkin = curSkin;
    prevFlow = s.flow;
    prevScene = s.scene;
    prevDecayBand = band;
    toggleClass(el, 'is-paused', s.flow === 'paused');
    syncScale(s.settings);
    const mmOpacity = Math.max(
      0.2,
      Math.min(1, Number.isFinite(s.settings.minimapOpacity) ? s.settings.minimapOpacity : 0.95),
    );
    setStyle(el, '--ui-minimap-opacity', String(mmOpacity));
    setAttr(el, 'data-hud-autofade', s.settings.hudAutoFade !== false ? 'true' : 'false');
    setAttr(el, 'data-hud-context', s.scene === 'hub' ? 'hub' : 'combat');
    const appliedSkin = applyUiSkin(s.settings.uiSkin);
    setAttr(el, 'data-ui-skin', appliedSkin);
    toggleClass(el, 'reduced-motion', s.settings.reducedMotion);
    setAttr(el, 'data-reduced-motion', s.settings.reducedMotion ? 'true' : 'false');
    applyReducedMotionAttr(s.settings.reducedMotion);
    setAttr(el, 'data-screen-motion', isReducedMotion(el) ? 'off' : 'on');
    setAttr(el, 'data-screen-style', s.settings.reduceFlashing ? CALM_SCREEN_MOTION : motionStyle);
    setAttr(el, 'data-decay', band);
  };
}

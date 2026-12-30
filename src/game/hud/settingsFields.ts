import { resolveSkinId } from '../contracts/skinRegistry';
import { setStyle, setText } from './dom';
import type { Settings } from './state';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Tells the slider track how far to fill (`--fill`, read by hud.css). */
function syncRangeFill(input: HTMLInputElement, value: number, min: number, max: number): void {
  setStyle(input, '--fill', `${Math.round(((value - min) / (max - min)) * 100)}%`);
}

export function syncSettingsFields(
  v: Settings,
  inputs: Record<string, HTMLInputElement | HTMLSelectElement>,
  outputs: Record<string, HTMLElement>,
): void {
  const syncSlider = (key: string, value: number, min = 0, max = 1) => {
    const input = inputs[key] as HTMLInputElement;
    const val = clamp(value, min, max);
    if (input.valueAsNumber !== val) input.value = String(val);
    syncRangeFill(input, val, min, max);
    setText(outputs[key] as HTMLElement, `${String(Math.round(val * 100))}%`);
  };
  for (const k of ['master', 'effects', 'ambience', 'music', 'shakeScale', 'flashScale'] as const) {
    syncSlider(k, Number.isFinite(v[k]) ? v[k] : 0);
  }
  syncSlider('hudScale', Number.isFinite(v.hudScale) ? v.hudScale : v.textScale, 0.85, 1.3);
  syncSlider('minimapOpacity', Number.isFinite(v.minimapOpacity) ? v.minimapOpacity : 0.95, 0.2, 1);

  syncSlider('gameSpeed', Number.isFinite(v.gameSpeed) ? v.gameSpeed : 1, 0.5, 1);

  for (const key of ['pausePanels', 'attackToggle', 'aimAssist'] as const)
    (inputs[key] as HTMLInputElement).checked = Boolean(v[key]);
  (inputs.reducedMotion as HTMLInputElement).checked = v.reducedMotion;
  (inputs.reduceFlashing as HTMLInputElement).checked = v.reduceFlashing;
  (inputs.subtitles as HTMLInputElement).checked = v.subtitles;
  (inputs.combatText as HTMLInputElement).checked = v.combatText;
  (inputs.enemyNameplates as HTMLInputElement).checked = v.enemyNameplates;
  (inputs.compactHud as HTMLInputElement).checked = Boolean(v.compactHud);
  (inputs.hudAutoFade as HTMLInputElement).checked = v.hudAutoFade !== false;
  (inputs.autoPickupScrip as HTMLInputElement).checked = v.autoPickupScrip !== false;
  (inputs.muted as HTMLInputElement).checked = Boolean(v.muted);

  for (const key of ['screenBreak', 'paintDecay', 'hubNameplates', 'quality', 'uiSkin', 'uiScale'] as const) {
    const select = inputs[key] as HTMLSelectElement;
    const value = key === 'uiSkin' ? resolveSkinId(v.uiSkin) : String(v[key]);
    if (select.value !== value) select.value = value;
  }
}

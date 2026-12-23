import { setAttr, setStyle } from './dom';
import type { Settings } from './state';
import { effectiveScale, hudViewScale, isCompact } from './viewportScale';

/** Sample the viewport only at mount and after a burst of resize events. */
export function bindHudScale(root: HTMLElement, signal: AbortSignal) {
  let width = window.innerWidth;
  let height = window.innerHeight;
  let view = hudViewScale(width, height);
  let frame: number | undefined;
  let current: Settings | undefined;
  const apply = (settings: Settings) => {
    const text = Number.isFinite(settings.hudScale) ? settings.hudScale : settings.textScale;
    const scale = effectiveScale(
      view,
      settings.uiScale,
      Math.min(1.3, Math.max(0.85, Number.isFinite(text) ? text : 1)),
    );
    const compact = isCompact(width, height, scale);
    setStyle(root, '--hud-scale', String(scale));
    setStyle(root, '--ui-hud-scale', String(scale));
    setAttr(root, 'data-hud', compact ? 'compact' : 'full');
    setAttr(root, 'data-hud-compact', String(compact || settings.compactHud));
  };
  window.addEventListener(
    'resize',
    () => {
      frame ??= requestAnimationFrame(() => {
        frame = undefined;
        width = window.innerWidth;
        height = window.innerHeight;
        view = hudViewScale(width, height);
        if (current) apply(current);
      });
    },
    { signal },
  );
  signal.addEventListener(
    'abort',
    () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
    },
    { once: true },
  );
  return (settings: Settings) => {
    if (current === settings) return;
    current = settings;
    apply(settings);
  };
}

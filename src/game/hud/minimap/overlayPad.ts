/** Keyboard (WASD/G) and gamepad navigation for the Tactical Map overlay. */

import type { MenuAction } from '../../../engine/menuPad';
import { registerNavHandler } from '../uiNav';

export interface OverlayPadContext {
  readonly el: HTMLElement;
  readonly liveCanvas: HTMLCanvasElement;
  readonly travelBtn: HTMLButtonElement;
  readonly size: () => number;
  pan(dx: number, dy: number): void;
  zoomBy(delta: number): void;
  recentre(): void;
  placeAtCenter(): void;
  clearWaypoint(): void;
  redraw(mapToo: boolean): void;
  onClose(): void;
}

export function triggerOverlayTravel(el: HTMLElement): boolean {
  const btn = el.querySelector<HTMLButtonElement>('[data-testid="minimap-travel"]');
  if (!btn || btn.disabled) return false;
  btn.click();
  return true;
}

/** Handles keyboard input on the tactical map live canvas (Arrows, WASD, G, Home, Enter, Delete). */
export function handleOverlayCanvasKey(e: KeyboardEvent, ctx: OverlayPadContext): boolean {
  const step = ctx.size() / 8;
  if (e.key === 'ArrowLeft' || e.code === 'KeyA') ctx.pan(step, 0);
  else if (e.key === 'ArrowRight' || e.code === 'KeyD') ctx.pan(-step, 0);
  else if (e.key === 'ArrowUp' || e.code === 'KeyW') ctx.pan(0, step);
  else if (e.key === 'ArrowDown' || e.code === 'KeyS') ctx.pan(0, -step);
  else if (e.code === 'KeyG') {
    triggerOverlayTravel(ctx.el);
    return true;
  } else if (e.key === 'Home') ctx.recentre();
  else if (e.key === 'Enter') ctx.placeAtCenter();
  else if (e.key === 'Delete' || e.key === 'Backspace') ctx.clearWaypoint();
  else return false;
  ctx.redraw(true);
  return true;
}

/** Binds gamepad actions for the tactical map overlay (pan, pin, travel, recentre, zoom, focus switch, close). */
export function bindOverlayPad(ctx: OverlayPadContext): () => void {
  const focusToolbarOrLegend = (): void => {
    const first = ctx.el.querySelector<HTMLElement>(
      '.mmo-tools button:not([disabled]), .mmo-legend button:not([disabled])',
    );
    first?.focus({ preventScroll: true });
  };
  const onAction = (action: MenuAction | null): boolean => {
    if (!action) return false;
    if (action === 'back') {
      ctx.onClose();
      return true;
    }
    if (action === 'zoomIn') {
      ctx.zoomBy(1);
      return true;
    }
    if (action === 'zoomOut') {
      ctx.zoomBy(-1);
      return true;
    }
    if (action === 'actionX') {
      triggerOverlayTravel(ctx.el);
      return true;
    }
    if (action === 'actionY') {
      ctx.recentre();
      ctx.redraw(true);
      return true;
    }
    if (action === 'tabPrev' || action === 'tabNext') {
      if (document.activeElement === ctx.liveCanvas) focusToolbarOrLegend();
      else ctx.liveCanvas.focus({ preventScroll: true });
      return true;
    }
    if (document.activeElement !== ctx.liveCanvas) return false;
    const step = ctx.size() / 8;
    if (action === 'left') ctx.pan(step, 0);
    else if (action === 'right') ctx.pan(-step, 0);
    else if (action === 'up') ctx.pan(0, step);
    else if (action === 'down') ctx.pan(0, -step);
    else if (action === 'activate') {
      ctx.placeAtCenter();
      ctx.redraw(false);
      return true;
    } else return false;
    ctx.redraw(true);
    return true;
  };
  return registerNavHandler(ctx.el, onAction);
}

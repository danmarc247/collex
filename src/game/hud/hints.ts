/** Small controls hint strip along the bottom edge, auto-hidden after initial movement or overlay use. */
import { h, setAttr, setHidden, setText, toggleClass } from './dom';
import { type KeyHints, keyHints, moveKeys } from './keyHints';
import type { Part } from './part';
import type { HudState } from './state';
import { STR } from './strings';

/** Minimum horizontal displacement (metres) treated as intentional player movement. */
const MOVE_DISTANCE_EPSILON = 0.05;
/** Core prologue controls strip indices: LMB attack, WASD move, Space dodge, I inventory. */
const PROLOGUE_HINT_INDICES = new Set([0, 2, 3, 6]);

export interface HintsUpdateState extends HudState {
  /** Optional explicit movement signal for HUD / test drivers. */
  moved?: boolean;
  /** Optional explicit overlay-active signal for HUD / test drivers. */
  overlayOpen?: boolean;
}

export interface HintsPart extends Part {
  update(s: HintsUpdateState): void;
  show(): void;
  hide(): void;
  isVisible(): boolean;
  isDismissed(): boolean;
}

function detectOverlayOpen(s: HintsUpdateState, el: HTMLElement, isOpen?: () => boolean): boolean {
  if (s.overlayOpen === true) return true;
  if (s.openStation !== null) return true;
  if (s.conversation != null) return true;
  if (s.flow === 'paused') return true;

  // The composed HUD already tracks dialogs and maps. Standalone hints can
  // still discover an overlay in their host without a controller.
  if (isOpen) return isOpen();
  if (typeof el.closest === 'function') {
    const hudRoot = el.closest('.hud');
    if (hudRoot) {
      const overlayAttr = hudRoot.getAttribute('data-overlay');
      if (overlayAttr !== null && overlayAttr !== '' && overlayAttr !== 'none') {
        return true;
      }
      if (typeof hudRoot.querySelector === 'function') {
        if (hudRoot.querySelector('.dlg:not([hidden]), .minimap.is-expanded') !== null) {
          return true;
        }
      }
    }
  }
  return false;
}

export function createHints(isOpen?: () => boolean): HintsPart {
  const el = h('div', { class: 'hints', 'aria-hidden': 'true', 'data-dismissed': 'false' });
  const texts = (keys: KeyHints) =>
    STR.hud.controlsStrip(keys.of, moveKeys(keys), keys.free('KeyU'), keys.of('attack', 'KeyJ'));
  let shownKeys = keyHints();
  const items = texts(shownKeys).map((text) => h('span', { class: 'hint', text }));
  el.append(...items);
  const followKeys = (keys: KeyHints): void => {
    if (keys === shownKeys) return;
    shownKeys = keys;
    for (const [i, text] of texts(keys).entries()) if (items[i]) setText(items[i], text);
  };

  let dismissed = false;
  let anchorPos: { x: number; z: number } | null = null;
  let lastOverlayOpen = false;
  let suppressUntilOverlayClose = false;

  const applyVisibility = (): void => {
    setHidden(el, dismissed);
    toggleClass(el, 'is-dismissed', dismissed);
    setAttr(el, 'data-dismissed', dismissed ? 'true' : 'false');
  };

  const hide = (): void => {
    if (dismissed) return;
    dismissed = true;
    applyVisibility();
  };

  const show = (): void => {
    dismissed = false;
    anchorPos = null;
    suppressUntilOverlayClose = lastOverlayOpen;
    applyVisibility();
  };

  return {
    el,
    update(s: HintsUpdateState) {
      const overlayOpen = detectOverlayOpen(s, el, isOpen);
      const prevOverlayOpen = lastOverlayOpen;
      lastOverlayOpen = overlayOpen;

      if (dismissed) {
        applyVisibility();
        return;
      }

      followKeys(keyHints(s.settings));
      const isPrologue = (s.onboardingStage ?? 3) === 0 || (s.training ?? 30) < 2;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item) setHidden(item, isPrologue && !PROLOGUE_HINT_INDICES.has(i));
      }

      if (s.moved === true) {
        hide();
        return;
      }

      if (suppressUntilOverlayClose) {
        if (!overlayOpen) {
          suppressUntilOverlayClose = false;
        }
      } else if (overlayOpen || (prevOverlayOpen && !overlayOpen)) {
        hide();
        return;
      }

      if (s.flow === 'playing' && Number.isFinite(s.me.x) && Number.isFinite(s.me.z)) {
        if (anchorPos === null) {
          anchorPos = { x: s.me.x, z: s.me.z };
        } else if (Math.hypot(s.me.x - anchorPos.x, s.me.z - anchorPos.z) > MOVE_DISTANCE_EPSILON) {
          hide();
        }
      }
    },
    show,
    hide,
    isVisible: () => !el.hidden,
    isDismissed: () => dismissed,
  };
}

import { toggleClass } from './dom';
import { glyph, hotbarGlyphs } from './glyphs';
import './dockGlyphs.css';

type Slot = 'attack' | 'gear' | 'stim' | 'dodge';

/** Build once. Changing availability never replaces the button, label or icon. */
export function dockGlyph(button: HTMLButtonElement, slot: Slot) {
  button.setAttribute('data-action-glyph', slot);
  const icon = glyph(hotbarGlyphs[slot], 15);
  icon.classList.add('dock-action-icon');
  const ready = glyph(hotbarGlyphs.ready, 11);
  ready.classList.add('dock-ready');
  button.append(icon, ready);
  if (slot === 'stim' || slot === 'dodge') {
    const unavailable = glyph(slot === 'stim' ? hotbarGlyphs.empty : hotbarGlyphs.cooling, 11);
    unavailable.classList.add('dock-unavailable');
    button.append(unavailable);
  }
  let dim = false;
  return (unavailable: boolean) => {
    if (unavailable === dim) return;
    dim = unavailable;
    toggleClass(button, 'dock-dim', dim);
    toggleClass(button, 'hb-dim', dim);
  };
}

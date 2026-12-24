/** Chip beside the ailments while an enemy has lowered the hero's armor: how much is lost, and for how long. */
import { ARMOR_SHRED_FACTOR } from '../../sim/systems';
import { h, setAttr, setHidden, setStyle, setText } from './dom';
import { formatSeconds } from './statusChipFormat';
import { armorLost } from './strings/playing';

const ACCENT = 'var(--ui-accent-warn)';

export function createArmorChip() {
  const glyph = h('span', { class: 'status-chip-glyph', 'aria-hidden': 'true', text: '▼' });
  const code = h('span', {
    class: 'status-chip-code',
    text: armorLost(Math.round((1 - ARMOR_SHRED_FACTOR) * 100)),
  });
  const timer = h('span', { class: 'status-chip-timer', text: '' });
  const el = h(
    'div',
    { class: 'status-chip status-chip-armor', role: 'listitem', 'data-testid': 'armor-chip' },
    glyph,
    code,
    timer,
  );
  for (const part of [glyph, code]) setStyle(part, 'color', ACCENT);
  setStyle(el, 'border-color', ACCENT);
  setStyle(el, 'background', 'var(--ui-surface-raised)');
  setHidden(el, true);
  return {
    el,
    /** Returns whether the chip shows. */
    update(steps: number): boolean {
      const shown = steps > 0;
      setHidden(el, !shown);
      setAttr(el, 'data-remaining-steps', String(steps));
      setText(timer, shown ? formatSeconds(steps) : '');
      return shown;
    },
  };
}

import { setHidden } from './dom';

/** Animate only changes of state. Expiry cannot hide a new dose of the same effect. */
export function afflictionMotion(row: HTMLElement) {
  const fades = new Map<HTMLElement, Animation>();
  function cancel(chip: HTMLElement) {
    fades.get(chip)?.cancel();
    fades.delete(chip);
  }
  return {
    update(chip: HTMLElement, active: boolean, accent: string) {
      const fading = fades.has(chip);
      if (active === (!chip.hidden && !fading)) return;
      cancel(chip);
      const still =
        !chip.animate ||
        chip.closest('[data-reduced-motion="true"]') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still) {
        setHidden(chip, !active);
        return;
      }
      if (active) {
        setHidden(chip, false);
        chip.animate([{ boxShadow: `0 0 10px ${accent}` }, { boxShadow: '0 0 0 transparent' }], {
          duration: 280,
          easing: 'ease-out',
        });
      } else {
        const fade = chip.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 160,
          easing: 'ease-in',
          fill: 'forwards',
        });
        fades.set(chip, fade);
        fade.onfinish = () => {
          if (fades.get(chip) !== fade) return;
          setHidden(chip, true);
          cancel(chip);
          if (!fades.size && row.getAttribute('data-empty') === 'true') setHidden(row, true);
        };
      }
    },
    fading: () => fades.size > 0,
    dispose() {
      for (const chip of fades.keys()) cancel(chip);
    },
  };
}

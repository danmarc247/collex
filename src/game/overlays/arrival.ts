/** Leave loading, menus and the orbital effect outside the gameplay fade. */
export function createArrivalHud(root: HTMLElement) {
  const layers = root.querySelectorAll<HTMLElement>('.layer-play, .zone-overlay, .dbg-trigger');
  let previous = 1;
  /** `shown`: further share of the opacity, for a close view that wants the picture for itself. */
  return (progress: number, shown = 1): number => {
    const t = Math.max(0, Math.min(1, (progress - 0.75) * 4));
    const opacity = t * t * (3 - 2 * t) * shown;
    if (opacity !== previous) {
      previous = opacity;
      for (const layer of layers) {
        layer.style.visibility = opacity === 0 ? 'hidden' : '';
        layer.style.opacity = opacity === 1 ? '' : String(opacity);
      }
    }
    return opacity;
  };
}

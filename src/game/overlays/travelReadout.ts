/** Present the progress on the page even when the GPU holds back an OffscreenCanvas frame.
 * Coalesce queued messages, then catch up in small steps after a long main-thread task. */
export function travelReadout(root: HTMLElement) {
  const digits = document.createElement('span');
  digits.className = 'travel-value';
  digits.dataset.testid = 'travel-percent';
  digits.textContent = '000';
  digits.setAttribute('aria-hidden', 'true');
  root.append(digits);
  let frame = 0,
    shown = 0,
    target = 0;
  let previous = performance.now();
  let remainder = 0;
  const draw = (at: number) => {
    frame = 0;
    remainder += Math.min(3, Math.max(0, at - previous) * 0.16);
    previous = at;
    const advance = Math.floor(remainder);
    remainder -= advance;
    shown = Math.min(target, shown + advance);
    digits.textContent = String(shown).padStart(3, '0');
    if (shown < target) frame = requestAnimationFrame(draw);
  };
  function progress(value: number) {
    target = Math.max(target, value);
    if (!frame && target > shown) frame = requestAnimationFrame(draw);
  }
  return {
    progress,
    async finish() {
      progress(100);
      const start = performance.now();
      while (digits.isConnected && !document.hidden && shown < 100 && performance.now() - start < 1800)
        await new Promise<void>((resolve) => setTimeout(resolve, 16));
      if (!digits.isConnected || document.hidden) return;
      shown = 100;
      digits.textContent = '100';
      await new Promise<void>((resolve) => setTimeout(resolve, 180));
    },
    dispose() {
      cancelAnimationFrame(frame);
      digits.remove();
    },
  };
}

/** Present the progress on the page even when the GPU holds back an OffscreenCanvas frame.
 * Coalesce queued messages, then catch up in small steps after a long main-thread task. */
export function travelReadout(root: HTMLElement, render: (value: number) => void) {
  let disposed = false;
  render(0);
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
    render(shown);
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
      while (
        !disposed &&
        root.isConnected &&
        !document.hidden &&
        shown < 100 &&
        performance.now() - start < 1800
      )
        await new Promise<void>((resolve) => setTimeout(resolve, 16));
      if (disposed || !root.isConnected || document.hidden) return;
      shown = 100;
      render(100);
      await new Promise<void>((resolve) => setTimeout(resolve, 180));
    },
    dispose() {
      cancelAnimationFrame(frame);
      disposed = true;
    },
  };
}

/** Draw the actual entry view under cover. Give a slow frame time to clear, even on a cached return. */
export async function settleArrival(
  nextFrame: () => Promise<number>,
  draw: () => boolean,
  drain: () => Promise<void>,
): Promise<void> {
  let start = 0,
    previous = 0,
    steady = 0;
  // Bound both elapsed time and work on high-refresh displays.
  for (let i = 0; i < 36; i++) {
    const now = await nextFrame();
    if (!draw()) return;
    if (i === 0) {
      start = now;
      await drain();
    }
    if (i === 0 || now - previous > 33) steady = now;
    previous = now;
    if (now - steady >= 160 || now - start >= 850) break;
  }
  await drain();
}

/** What goes wrong while the game is still being read. The crash screen comes with the game, so faults wait for it. */
export function holdEarlyFaults(): () => void {
  const held: unknown[] = [];
  const controller = new AbortController();
  const { signal } = controller;
  window.addEventListener('error', (e) => held.push(e.error ?? e.message), { signal });
  window.addEventListener('unhandledrejection', (e) => held.push(e.reason), { signal });
  return () => {
    controller.abort();
    // Once more, now that somebody listens.
    for (const reason of held) void Promise.reject(reason);
  };
}

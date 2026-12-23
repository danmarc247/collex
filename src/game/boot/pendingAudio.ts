/** A failed renderer or replaced boot can leave a late audio context without a game to close it. */
export function guardPendingAudio(
  pending: Promise<{ audio: { dispose(): void } | null }>,
  signal: AbortSignal,
): () => void {
  const release = () =>
    void pending.then(
      ({ audio }) => audio?.dispose(),
      () => {},
    );
  if (signal.aborted) release();
  else signal.addEventListener('abort', release, { once: true });
  return () => signal.removeEventListener('abort', release);
}

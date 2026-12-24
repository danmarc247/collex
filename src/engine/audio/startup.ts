/** Hand the loader's context to the audio engine. Never wait for autoplay permission. */
let pending: AudioContext | undefined;
export function takeLoaderContext() {
  const ctx = pending;
  pending = undefined;
  return ctx;
}
export function startLoaderSound(levels: Promise<{ master: number; ambience: number; muted: boolean }>) {
  let fade: (() => void) | undefined;
  let done = false;
  try {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    pending = ctx;
    const listeners = new AbortController();
    const resume = () => {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    };
    for (const event of ['pointerdown', 'keydown', 'touchend'])
      window.addEventListener(event, resume, { capture: true, signal: listeners.signal });
    void Promise.all([levels, import('./loaderBed')])
      .then(([volume, { playLoaderBed }]) => {
        if (!done) fade = playLoaderBed(ctx, volume);
      })
      .catch(() => {});
    return () => {
      done = true;
      listeners.abort();
      fade?.();
      // Nobody took it: the boot stopped before the engine. A fade needs 0.43 s.
      if (pending !== ctx) return;
      pending = undefined;
      const close = () => void ctx.close().catch(() => {});
      if (fade) setTimeout(close, 500);
      else close();
    };
  } catch {
    return () => {};
  }
}

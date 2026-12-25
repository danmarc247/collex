import type { OrbitalTransitionOverlay } from '../overlays/orbitalTransitionOverlay';

export type Transition = Pick<OrbitalTransitionOverlay, 'play' | 'stop' | 'setEnabled' | 'dispose'>;

/** Optional travel effect. Never hold up boot or replay a cancelled transition after a slow download. */
export function lazyTransition(
  load: () => Promise<() => Transition> = async () =>
    (await import('../overlays/orbitalTransitionOverlay')).createOrbitalTransitionOverlay,
): Transition {
  let overlay: Transition | undefined;
  let revision = 0;
  let enabled = true;
  let disposed = false;
  return {
    play(opts) {
      if (disposed || !enabled) return;
      if (overlay) return overlay.play(opts);
      const request = ++revision;
      void load()
        .then((create) => {
          if (revision !== request) return;
          overlay = create();
          overlay.play(opts);
        })
        .catch(() => {
          /* Travel still works without the effect. */
        });
    },
    setEnabled(value) {
      enabled = value;
      if (!value) revision++;
      overlay?.setEnabled(value);
    },
    stop() {
      revision++;
      overlay?.stop();
    },
    dispose() {
      disposed = true;
      revision++;
      overlay?.dispose();
    },
  };
}

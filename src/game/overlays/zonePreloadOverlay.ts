/** The loading screen between two places: the same circle as before the title, with the name of the place. */
import { isReducedMotion } from '../../engine/reducedMotion';
import { travelReadout } from './travelReadout';
import './loadingCircle/circle.css';
import { type LoadingCircle, mountLoadingCircle } from './loadingCircle';
import { machineLines, TRAVEL_STEPS, type TravelStep } from './loadingCircle/plans';
import { createWordReveal, markZonePreloadVisible } from './wordReveal';

export interface ZonePreloadOverlay {
  /** Resolves when the old place is covered. */
  show(destination: string, reduceFlashing?: boolean): Promise<void>;
  /** A step of the work begins. Resolves after the page had time to paint. */
  step(id: TravelStep): Promise<void>;
  /** Resolves when the number has reached 100 and the circle begins to open onto the place. */
  finish(hub?: boolean): Promise<void>;
  dispose(): void;
}

/** A hidden tab paints no frames: go on without them. */
const FRAME_FALLBACK_MS = 120;
const COVER_MS = 160;

const NONE: ZonePreloadOverlay = {
  show: () => Promise.resolve(),
  step: () => Promise.resolve(),
  finish: () => Promise.resolve(),
  dispose() {},
};

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, FRAME_FALLBACK_MS);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export function createZonePreloadOverlay(enabled: boolean, tone: () => void = () => {}): ZonePreloadOverlay {
  if (!enabled || typeof document === 'undefined') return NONE;
  const reveal = createWordReveal(tone);
  const token = {};
  const root = document.createElement('div');
  root.className = 'zone-preload-overlay';
  root.hidden = true;
  root.dataset.testid = 'zone-preload-overlay';
  root.dataset.state = 'hidden';
  root.setAttribute('role', 'status');
  const words = document.createElement('div');
  words.className = 'loading-words';
  const place = document.createElement('h2');
  place.className = 'zone-preload-destination';
  place.dataset.testid = 'zone-preload-destination';
  const status = document.createElement('span');
  status.className = 'zone-preload-status';
  status.dataset.testid = 'zone-preload-status';
  words.append(place, status);
  root.append(words);
  document.body?.append(root);

  let circle: LoadingCircle | null = null;
  let digits: ReturnType<typeof travelReadout> | undefined;
  let revealMotion: Animation | undefined;
  let journeys = 0;
  let lines = machineLines(TRAVEL_STEPS);
  let disposed = false;

  const hide = () => {
    revealMotion?.cancel();
    revealMotion = undefined;
    digits?.dispose();
    digits = undefined;
    circle?.dispose();
    circle = null;
    root.hidden = true;
    root.dataset.state = 'hidden';
    root.classList.remove('is-opening', 'is-settling', 'is-iris');
    markZonePreloadVisible(token, false);
  };
  const begin = (id: TravelStep) => {
    root.classList.toggle('is-settling', id === 'settle');
    status.textContent = lines[id];
    circle?.begin(id);
  };

  return {
    async show(destination, reduceFlashing = false) {
      if (disposed) return;
      hide();
      const still = isReducedMotion();
      lines = machineLines(TRAVEL_STEPS);
      circle = mountLoadingCircle(root, {
        plan: 'travel',
        progress: (value) => digits?.progress(value),
        steps: TRAVEL_STEPS,
        seed: ++journeys * 7919,
        calm: reduceFlashing,
        still,
      });
      digits = travelReadout(root);
      root.append(words);
      root.hidden = false;
      root.dataset.state = 'visible';
      markZonePreloadVisible(token, true);
      place.textContent = destination;
      if (!still) reveal.say(place);
      begin('place');
      // The first one follows the black title; later ones fade over the place that is left.
      if (journeys > 1 && !still && typeof root.animate === 'function') {
        const fade = root.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: COVER_MS,
          easing: 'ease-in-out',
        });
        await fade.finished.catch(() => {});
      } else await nextFrame();
    },
    async step(id) {
      if (disposed || !circle) return;
      begin(id);
      await nextFrame();
    },
    async finish(hub = false) {
      const running = circle;
      if (disposed || !running) return;
      await running.finish();
      if (circle !== running) return;
      await digits?.finish();
      if (disposed || circle !== running) return;
      if (isReducedMotion()) {
        hide();
        return;
      }
      root.dataset.state = 'opening';
      root.classList.remove('is-settling');
      root.classList.add('is-opening');
      markZonePreloadVisible(token, false);
      // Animate one completed picture. No canvas copies or fresh glitch frames during the camera move.
      const duration = hub ? 620 : 230;
      root.classList.toggle('is-iris', hub);
      const radius = Math.ceil(Math.hypot(innerWidth, innerHeight) / 2) + 8;
      const frames = hub
        ? [
            { '--travel-iris': '0px', opacity: 1 },
            { '--travel-iris': `${radius}px`, opacity: 0.95 },
          ]
        : [{ opacity: 1 }, { opacity: 0 }];
      revealMotion = root.animate?.(frames, {
        duration,
        easing: 'cubic-bezier(.3,0,.2,1)',
        fill: 'forwards',
      });
      void (revealMotion?.finished ?? Promise.resolve())
        .catch(() => {})
        .then(() => {
          if (circle === running) hide();
        });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      hide();
      reveal.dispose();
      root.remove();
    },
  };
}

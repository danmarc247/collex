/** The loading screen before the title: everything the first place needs is loaded behind it. */
import { introFrame } from './introFrame';
import './introFrame.css';
import { isReducedMotion } from '../../engine/reducedMotion';
import './loadingCircle/circle.css';
import { type LoadingCircle, mountLoadingCircle } from './loadingCircle';
import { BOOT_STEPS, BOOT_TEXT, type BootStep } from './loadingCircle/plans';

export interface IntroLoader {
  /** A step of the work begins. `part`: how much of it is done, 0 to 1, where that can be counted. */
  step(id: BootStep, part?: number): void;
  finish(): void;
  abort(): void;
  dispose(): void;
}

const NONE: IntroLoader = { step() {}, finish() {}, abort() {}, dispose() {} };

interface Mounted {
  readonly loader: IntroLoader;
  attach(onDismiss?: () => void, reduceFlashing?: Promise<boolean>): void;
}

/** Opened by the first script of the page, before the game itself has been read. */
let early: Mounted | null = null;

export function openIntroEarly(): void {
  early = mount();
}

function mount(): Mounted | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  for (const old of document.querySelectorAll('.intro-loader')) old.remove();
  document.body?.classList?.remove('intro-active');
  if (new URLSearchParams(window.location.search).get('test') === '1' || isReducedMotion()) return null;

  const root = document.createElement('div');
  root.className = 'intro-loader';
  root.setAttribute('data-testid', 'intro-loader');
  root.setAttribute('role', 'status');
  const count = document.createElement('span');
  count.className = 'boot-count';
  count.setAttribute('aria-hidden', 'true');
  root.append(count);
  const { stage, progress } = introFrame(root);
  // Quiet until the stored settings allow flicker.
  const circle: LoadingCircle = mountLoadingCircle(root, {
    plan: 'boot',
    progress,
    steps: BOOT_STEPS,
    seed: Date.now() & 0xffff,
    calm: true,
    still: false,
  });

  document.body.classList.add('intro-active');
  document.body.append(root);

  let onDismiss: (() => void) | undefined;
  let step: BootStep | null = null;
  let ending = false;
  let over = false;

  const silence = () => {
    onDismiss?.();
    onDismiss = undefined;
  };
  const dispose = () => {
    if (over) return;
    over = true;
    silence();
    circle.dispose();
    document.body?.classList?.remove('intro-active');
    root.remove();
  };
  const begin = (id: BootStep) => {
    const remaining = 4 - BOOT_STEPS.findIndex((s) => s.id === id);
    if (remaining > 0) {
      root.classList.add('is-counting');
      count.style?.setProperty?.('--remaining', `${remaining * 25}%`);
      count.textContent = String(remaining).padStart(3, '0');
    } else root.classList.remove('is-counting');
    step = id;
    stage.textContent = BOOT_TEXT[id];
    circle.begin(id);
  };
  begin('code');

  return {
    attach(dismissed, reduceFlashing) {
      onDismiss = dismissed;
      if (!reduceFlashing) circle.calm(false);
      reduceFlashing?.then((on) => circle.calm(on)).catch(() => {});
    },
    loader: {
      step(id, part) {
        if (over || ending) return;
        if (id !== step) begin(id);
        if (part !== undefined) circle.part(part);
      },
      finish() {
        if (over || ending) return;
        ending = true;
        root.classList.remove('is-counting');
        void circle.finish().then(async () => {
          if (over) return;
          silence();
          root.classList.add('is-opening');
          document.body?.classList?.remove('intro-active');
          document.body?.classList?.add('intro-reveal');
          await circle.open();
          dispose();
        });
      },
      abort: dispose,
      dispose,
    },
  };
}

export function startIntroLoader(
  enabled: boolean,
  onDismiss?: () => void,
  reduceFlashing?: Promise<boolean>,
): IntroLoader {
  const ready = early;
  early = null;
  if (!enabled) {
    ready?.loader.dispose();
    return NONE;
  }
  const mounted = ready ?? mount();
  if (!mounted) return NONE;
  mounted.attach(onDismiss, reduceFlashing);
  return mounted.loader;
}

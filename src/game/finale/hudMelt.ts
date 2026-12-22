/**
 * Between the last line of a refusal and the Collapse: the interface melts into hexadecimal, a single
 * cursor stays, then the Collapse begins. It works on a copy, so the interface itself is never touched.
 */
import './hudMelt.css';

const MELT_SECONDS = 2;
const TOTAL_SECONDS = 3;
const HEX = '0123456789ABCDEF';

export type MeltPhase = 'idle' | 'melt' | 'cursor' | 'done';

export interface MeltClock {
  /** 0 to 1 while melting. */
  readonly progress: number;
  start(): void;
  /** `done` is returned once, on the frame that ends the sequence. */
  update(dt: number): MeltPhase;
}

export function createMeltClock(): MeltClock {
  let elapsed: number | null = null;
  return {
    get progress() {
      return Math.min(1, (elapsed ?? 0) / MELT_SECONDS);
    },
    start() {
      elapsed ??= 0;
    },
    update(dt) {
      if (elapsed === null) return 'idle';
      elapsed += dt;
      if (elapsed < MELT_SECONDS) return 'melt';
      if (elapsed < TOTAL_SECONDS) return 'cursor';
      elapsed = null;
      return 'done';
    },
  };
}

/** A fixed, scattered number per letter: no random source is needed. */
const scatter = (i: number, seed: number): number =>
  (Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(seed + 1, 0x85ebca6b)) >>> 0;

/** Each letter turns into a hexadecimal digit at its own moment. Spaces stay, so the layout holds. */
export function meltText(text: string, progress: number, seed: number): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const n = scatter(i, seed);
    const melted = progress >= 1 || (n % 1000) / 1000 < progress;
    out += /\s/.test(c) || !melted ? c : HEX.charAt((n >>> 12) & 15);
  }
  return out;
}

export interface HudMelt {
  start(reducedMotion: boolean): void;
  /** Returns true once, on the frame the Collapse has to begin. */
  update(dt: number): boolean;
  dispose(): void;
}

export function createHudMelt(root: HTMLElement): HudMelt {
  const clock = createMeltClock();
  let layer: HTMLElement | null = null;
  let texts: { node: Text; original: string }[] = [];

  const hud = () => root.querySelector('.hud');
  const clear = () => {
    layer?.remove();
    layer = null;
    texts = [];
    hud()?.classList.remove('is-melted');
  };
  const showCursor = () => {
    if (!layer || layer.querySelector('.hud-melt-cursor')) return;
    texts = [];
    const cursor = document.createElement('span');
    cursor.className = 'hud-melt-cursor';
    cursor.textContent = '>';
    layer.replaceChildren(cursor);
  };

  return {
    start(reducedMotion) {
      const source = hud();
      if (layer || !source) return;
      clock.start();
      layer = document.createElement('div');
      layer.className = 'hud-melt';
      layer.setAttribute('aria-hidden', 'true');
      const copy = source.cloneNode(true) as HTMLElement;
      copy.removeAttribute('data-testid');
      for (const e of copy.querySelectorAll('[data-testid], [id]')) {
        e.removeAttribute('data-testid');
        e.removeAttribute('id');
      }
      layer.append(copy);
      const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode as Text;
        if (node.data.trim()) texts.push({ node, original: node.data });
      }
      root.append(layer);
      source.classList.add('is-melted');
      if (reducedMotion) showCursor();
    },
    update(dt) {
      const phase = clock.update(dt);
      if (phase === 'melt') {
        texts.forEach(({ node, original }, i) => {
          node.data = meltText(original, clock.progress, i);
        });
      } else if (phase === 'cursor') showCursor();
      else if (phase === 'done') clear();
      return phase === 'done';
    },
    dispose: clear,
  };
}

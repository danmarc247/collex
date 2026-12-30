/**
 * Content that is built anew. What reads the same as before stands still, what changed moves: numbers
 * count, cards cross-fade, new rows arrive, the selection mark goes to the new item.
 */
import { type Spot, spotOf, travel } from './mark';
import { arrive, canMove, isEntering, panelOf, play } from './play';
import { MENU_MOTION } from './tokens';
import { countText, type Tone, tint } from './value';

export interface ChangeRules {
  /** Boxes with a number in them: the box, its name, and the number inside. */
  readonly values?: { readonly box: string; readonly name: string; readonly text: string };
  /** Cards that show another thing in the same place. Unchanged ones keep their old element. */
  readonly cards?: { readonly box: string; readonly name: (card: HTMLElement) => string };
  /** Texts that are rewritten in place. */
  readonly texts?: string;
  /** Rows that come and go, by attribute. */
  readonly rows?: string;
  /** The chosen one of a group, found again by `data-key`. */
  readonly chosen?: string;
}

const all = (root: Element, selector: string | undefined) =>
  selector ? Array.from(root.querySelectorAll<HTMLElement>(selector)) : [];

interface Size {
  readonly width: number;
  readonly height: number;
}
const sizeOf = (el: HTMLElement): Size => ({ width: el.offsetWidth, height: el.offsetHeight });

const toneOf = (box: HTMLElement): Tone => (box.dataset.deltaDir as Tone | undefined) ?? 'same';

/** The old look of a card or text lies over the new one and fades. It is not part of the page. */
function fadeOver(old: HTMLElement, now: HTMLElement, size: Size): void {
  const ghost = document.createElement('div');
  ghost.className = 'mm-ghost';
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.left = `${now.offsetLeft}px`;
  ghost.style.top = `${now.offsetTop}px`;
  ghost.style.width = `${size.width}px`;
  ghost.style.height = `${Math.min(size.height, now.offsetHeight)}px`;
  for (const el of [old, ...old.querySelectorAll('*')])
    for (const name of ['id', 'data-testid', 'data-key', 'data-item-id']) el.removeAttribute(name);
  ghost.append(old);
  // Beside the card, so that what comes later in the panel, like a sticky action bar, stays on top.
  now.after(ghost);
  play(now, 'swap', [{ opacity: 0, offset: 0 }]);
  play(ghost, 'ghost', [{ opacity: 1 }, { opacity: 0 }], { done: () => ghost.remove() });
}

const nothing = (): void => {};

/** Call before `root` is rebuilt; the function it returns is called after. */
export function beginChange(root: HTMLElement, rules: ChangeRules): () => void {
  if (!canMove(root) || isEntering(root) || !root.childElementCount) return nothing;
  for (const el of (panelOf(root) ?? root).querySelectorAll('.mm-ghost')) el.remove();
  const { values, cards, rows, chosen } = rules;
  const oldValues = new Map(
    values &&
      all(root, values.box).map((box) => [
        box.getAttribute(values.name),
        box.querySelector(values.text)?.textContent ?? '',
      ]),
  );
  const oldCards = new Map(
    cards && all(root, cards.box).map((card) => [cards.name(card), { card, size: sizeOf(card) }]),
  );
  const oldTexts = all(root, rules.texts).map((el) => ({
    el,
    text: el.textContent,
    look: el.cloneNode(true) as HTMLElement,
    size: sizeOf(el),
  }));
  const oldRows = new Set(rows && all(root, `[${rows}]`).map((row) => row.getAttribute(rows)));
  const oldChosen = new Map<string | undefined, Spot | null>();
  for (const el of all(root, chosen)) oldChosen.set(el.dataset.key, spotOf(el));

  return () => {
    if (!canMove(root)) return;
    if (cards && oldCards.size)
      for (const card of all(root, cards.box)) {
        const old = oldCards.get(cards.name(card));
        if (!old) arrive(card, MENU_MOTION.nudge, 0);
        else if (old.card.dataset.itemId === card.dataset.itemId && old.card.textContent === card.textContent)
          card.replaceWith(old.card);
        else fadeOver(old.card, card, old.size);
      }
    for (const { el, text, look, size } of oldTexts)
      if (el.isConnected && !el.hidden && el.textContent !== text) fadeOver(look, el, size);
    if (values && oldValues.size)
      for (const box of all(root, values.box)) {
        const number = box.querySelector<HTMLElement>(values.text);
        const before = oldValues.get(box.getAttribute(values.name));
        if (!number || before === number.textContent) continue;
        if (before === undefined) arrive(box, 0, 0);
        else {
          countText(number, before, number.textContent ?? '');
          tint(box, toneOf(box));
        }
      }
    if (rows && oldRows.size)
      for (const row of all(root, `[${rows}]`))
        if (!oldRows.has(row.getAttribute(rows))) arrive(row, MENU_MOTION.nudge, 0);
    if (oldChosen.size) {
      const now = all(root, chosen).filter((el) => !oldChosen.has(el.dataset.key));
      const gone = [...oldChosen.keys()].filter(
        (key) => !all(root, chosen).some((el) => el.dataset.key === key),
      );
      if (now.length === 1 && gone.length === 1) travel(oldChosen.get(gone[0]) ?? null, now[0]);
    }
  };
}

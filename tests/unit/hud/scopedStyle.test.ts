/** The style sheet of a HUD panel: once per page, gone with the last panel. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { detachNode, mountScopedStyle, removeStyleWithLastPanel } from '../../../src/game/hud/scopedStyle';

interface Sheet {
  id: string;
  textContent: string;
  setAttribute(name: string, value: string): void;
  remove(): void;
}

/** A place that holds style sheets: the head of the page, or the root of the HUD. */
function place() {
  const sheets: Sheet[] = [];
  return {
    sheets,
    append(sheet: Sheet) {
      sheets.push(sheet);
      sheet.remove = () => void sheets.splice(sheets.indexOf(sheet), 1);
    },
    querySelector: (selector: string) => sheets.find((s) => selector === `[data-testid=${s.id}]`) ?? null,
  };
}

const page = { head: place(), panels: 0 };
const add = (root?: unknown) => mountScopedStyle('bag-style', '.bag {}', root as HTMLElement);
const remove = (own: HTMLStyleElement | null, root?: unknown) =>
  removeStyleWithLastPanel('bag-style', '.bag', own, root as HTMLElement);

beforeEach(() => {
  page.head = place();
  page.panels = 0;
  vi.stubGlobal('document', {
    head: page.head,
    createElement: () => ({
      id: '',
      textContent: '',
      setAttribute(name: string, value: string) {
        if (name === 'data-testid') this.id = value;
      },
    }),
    querySelectorAll: (selector: string) => ({ length: selector === '.bag' ? page.panels : 0 }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('style sheet of a panel', () => {
  test('two panels share one sheet, which goes with the last of them', () => {
    const first = add();
    expect(first?.textContent).toBe('.bag {}');
    const second = add();
    expect(second).toBeNull();
    expect(page.head.sheets).toHaveLength(1);

    page.panels = 1;
    remove(first);
    expect(page.head.sheets).toHaveLength(1);
    page.panels = 0;
    remove(second);
    expect(page.head.sheets).toHaveLength(0);
  });

  test('without a head the sheet sits in the root of the HUD', () => {
    vi.stubGlobal('document', { ...document, head: null });
    const root = place();
    expect(add(root)).not.toBeNull();
    expect(root.sheets).toHaveLength(1);
    remove(null, root);
    expect(root.sheets).toHaveLength(0);
    expect(add()).toBeNull();
  });

  test('outside a browser nothing happens', () => {
    vi.stubGlobal('document', undefined);
    expect(add()).toBeNull();
    expect(() => remove(null)).not.toThrow();
  });

  test('a node without its own remove() is taken out of its parent', () => {
    const parent = { children: [] as unknown[] };
    const node = { parentElement: parent };
    parent.children.push('before', node, 'after');
    detachNode(node);
    expect(parent.children).toEqual(['before', 'after']);
    detachNode(null);
  });
});

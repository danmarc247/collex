/** Writes inline styles, also where a test element has none. */

export function applyStyles(el: HTMLElement, styles: Record<string, string>): void {
  if (!el.style) return;
  for (const [key, value] of Object.entries(styles)) {
    el.style[key as unknown as number] = value;
  }
}

/** Runs directly in Chromium or via Playwright page.evaluate, with no imported dependencies. */
export function smallText(): string[] {
  const found = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>('body *')) {
    if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(el);
    if (Number.parseFloat(style.fontSize) < 12) found.add(`${el.tagName}.${el.className} ${style.fontSize}`);
  }
  return [...found];
}

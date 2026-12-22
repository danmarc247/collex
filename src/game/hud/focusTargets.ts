export function isInsideNode(root: HTMLElement | null | undefined, target: EventTarget | null): boolean {
  if (!root || !target || typeof target !== 'object') return false;
  if (target === root) return true;
  return typeof root.contains === 'function' ? root.contains(target as Node) : false;
}

export function activeTriggerEl(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement;
  if (!active || typeof active !== 'object' || active === document.body) return null;
  if (typeof HTMLElement !== 'undefined') return active instanceof HTMLElement ? active : null;
  return typeof (active as { focus?: unknown }).focus === 'function' ? (active as HTMLElement) : null;
}

export function isFormFieldTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const tag = (target as { tagName?: string }).tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

import { activeReview } from './reviews';
export function getDefaultLocalStorage(): Storage | null {
  if (activeReview) return null;
  try {
    if (typeof globalThis === 'undefined') {
      return null;
    }
    // A partial window can lack storage. Only accept an injected value as a fallback,
    // since Node's global getter warns when no storage file is configured.
    const store: Storage | undefined =
      (typeof window !== 'undefined' ? window.localStorage : undefined) ??
      Object.getOwnPropertyDescriptor(globalThis, 'localStorage')?.value;
    if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
      return null;
    }
    return store;
  } catch {
    return null;
  }
}

import { activeReview } from './reviews';
export function getDefaultLocalStorage(): Storage | null {
  if (activeReview) return null;
  try {
    if (typeof globalThis === 'undefined') {
      return null;
    }
    const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    // In Node 22+, globalThis.localStorage is a getter that warns unless --localstorage-file is set.
    if (typeof window === 'undefined' && !desc?.value) {
      return null;
    }
    const store =
      (typeof window !== 'undefined' ? window.localStorage : undefined) ?? globalThis.localStorage;
    if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
      return null;
    }
    return store;
  } catch {
    return null;
  }
}

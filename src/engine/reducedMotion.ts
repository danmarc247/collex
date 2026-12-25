/**
 * The one reduced-motion check shared by every animation adapter (motion.dev, GSAP, anime.js).
 * Motion is skipped when the in-game setting (a `.hud.reduced-motion` ancestor, or any such element
 * in the document when no element is given), the OS preference, or test mode (`?test=1`) asks for it.
 * Skipping never means dropping the end state: callers apply final values before returning.
 */

let cachedSearch: string | undefined;
let cachedTestMode = false;
let cachedWin: typeof window | undefined;
let cachedMql: MediaQueryList | null = null;
let cachedOsReduced = false;
let cachedDoc: Document | undefined;
let cachedHudEl: Element | null = null;

/** Cached `?test=1` check, automatically invalidated when `window.location.search` changes. */
export function isTestModeSearch(): boolean {
  if (typeof window === 'undefined') return false;
  const search = window.location?.search ?? '';
  if (search !== cachedSearch) {
    cachedSearch = search;
    cachedTestMode = search.includes('test=1') && new URLSearchParams(search).get('test') === '1';
  }
  return cachedTestMode;
}

function osReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (window !== cachedWin) {
    cachedWin = window;
    cachedMql = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    cachedOsReduced = Boolean(cachedMql?.matches);
    cachedMql?.addEventListener?.('change', (e: MediaQueryListEvent) => {
      if (window === cachedWin) cachedOsReduced = e.matches;
    });
  } else if (cachedMql && typeof cachedMql.addEventListener !== 'function') {
    cachedOsReduced = Boolean(cachedMql.matches);
  }
  return cachedOsReduced;
}

function docHudReducedMotion(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement?.dataset?.reducedMotion === 'true') return true;
  if (document !== cachedDoc) {
    cachedDoc = document;
    cachedHudEl = null;
  }
  if (cachedHudEl) {
    if (cachedHudEl.isConnected) return cachedHudEl.classList.contains('reduced-motion');
    cachedHudEl = null;
  }
  const hud = document.querySelector?.('.hud');
  if (hud && hud.isConnected === true) {
    cachedHudEl = hud;
    return hud.classList.contains('reduced-motion');
  }
  return Boolean(document.querySelector?.('.hud.reduced-motion'));
}

export function isReducedMotion(el?: Element): boolean {
  if (typeof window === 'undefined') return true;
  if (isTestModeSearch()) return true;
  if (el) {
    if (el.closest?.('.hud.reduced-motion')) return true;
  } else if (docHudReducedMotion()) {
    return true;
  }
  return osReducedMotion();
}

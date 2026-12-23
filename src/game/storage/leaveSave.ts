/**
 * Saves once more when the page closes. `pagehide` also comes where `visibilitychange` does not, as when
 * a link is followed. The write starts before the handler returns; the browser may still cut it off.
 */
export function saveOnLeave(save: () => unknown, page: EventTarget = window): () => void {
  const onLeave = () => void save();
  const listeners = new AbortController();
  page.addEventListener('pagehide', onLeave, { signal: listeners.signal });
  return () => listeners.abort();
}

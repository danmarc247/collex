/**
 * Whether the player can open the debug view: always on the dev server, in a production build only
 * with `?debug=1`, never with `?test=1`.
 */
export function debugViewAvailable(
  search = typeof window === 'undefined' ? '' : window.location.search,
  dev: boolean = import.meta.env?.DEV ?? false,
): boolean {
  const params = new URLSearchParams(search);
  if (params.get('test') === '1') return false;
  return dev || params.get('debug') === '1';
}

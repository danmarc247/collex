/** Debug is available in every live build. Automated test scenes keep their clean HUD. */
export function debugViewAvailable(
  search = typeof window === 'undefined' ? '' : window.location.search,
): boolean {
  return new URLSearchParams(search).get('test') !== '1';
}

export const DEBUG_SLOT_ID = 'debug-slot-1';

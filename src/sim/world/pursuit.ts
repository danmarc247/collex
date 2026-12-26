import { fillField, type NavGrid, UNREACHABLE } from './nav';

/** Share a longer chase route without changing the bounded field used by other systems. */
export function pursuitField(nav: NavGrid): Uint16Array {
  if (nav.target < 0) return nav.dist;
  nav.pursuit ??= { target: -1, dist: new Uint16Array(nav.walk.length) };
  const chase = nav.pursuit;
  if (chase.target !== nav.target) {
    fillField(nav, nav.target, chase.dist, UNREACHABLE - 1);
    chase.target = nav.target;
  }
  return chase.dist;
}

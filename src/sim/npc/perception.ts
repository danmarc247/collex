import type { SimEvent } from '../events';
import type { Level } from '../level';
import type { NavGrid } from '../nav';
import { lineOfSight } from '../nav';

export type SightGrid = { nav: NavGrid; level: Level };
type Point = { x: number; z: number };
type Observer = Point & { yaw: number };
type Band = 'unaware' | 'curious' | 'alert';
const cone = Math.cos((55 * Math.PI) / 180);
export function createSense() {
  return {
    awareness: 0,
    band: 'unaware' as Band,
    startle: 0,
    heardX: 0,
    heardZ: 0,
    targetYaw: 0,
    listening: false,
    seen: false,
  };
}
export type Sense = ReturnType<typeof createSense>;
export function visible(o: Observer, x: number, z: number, area?: SightGrid) {
  const dx = x - o.x,
    dz = z - o.z,
    d = Math.hypot(dx, dz);
  return (
    d <= 9 &&
    (d <= 1.5 || Math.sin(o.yaw) * dx + Math.cos(o.yaw) * dz >= cone * d) &&
    (!area || lineOfSight(area.nav, area.level, o.x, o.z, x, z))
  );
}
export function awarenessState(a: number, previous: Band): Band {
  if (a >= 0.7 || (previous === 'alert' && a >= 0.55)) return 'alert';
  if (a >= 0.35 || (previous !== 'unaware' && a >= 0.2)) return 'curious';
  return 'unaware';
}
export function seeStep(s: Sense, o: Observer, x: number, z: number, area?: SightGrid) {
  if (s.startle > 0) s.startle--;
  s.seen = visible(o, x, z, area);
  const d = Math.hypot(x - o.x, z - o.z);
  // All four rates are integral in 360ths. Preserve exact threshold ticks.
  const delta = !s.seen ? -3 : d <= 3 ? 18 : d <= 6 ? 8 : 4;
  s.awareness = Math.max(0, Math.min(360, Math.round(s.awareness * 360) + delta)) / 360;
  s.band = awarenessState(s.awareness, s.band);
  if (!s.startle && (s.seen || s.band === 'unaware')) s.listening = false;
  if (s.seen && !s.startle && d > 0) s.targetYaw = Math.atan2(x - o.x, z - o.z);
  return s.seen;
}
const radii = { dodge: 6, hit: 10, propBreak: 14, shot: 22, static: 30, explosion: 40 };
export function hearEvent(s: Sense, o: Point, e: SimEvent, bystander: boolean, area?: SightGrid) {
  if (
    e.type !== 'shot' &&
    e.type !== 'explosion' &&
    e.type !== 'static' &&
    e.type !== 'propBreak' &&
    e.type !== 'dodge' &&
    !(e.type === 'hit' && e.player)
  )
    return false;
  const d = Math.hypot(e.x - o.x, e.z - o.z);
  const radius = radii[e.type];
  if (d > radius || (d > radius / 2 && area && !lineOfSight(area.nav, area.level, o.x, o.z, e.x, e.z)))
    return false;
  s.awareness = Math.max(0.5, s.awareness);
  s.band = awarenessState(s.awareness, s.band);
  s.listening = true;
  s.heardX = e.x;
  s.heardZ = e.z;
  s.targetYaw = Math.atan2(e.x - o.x, e.z - o.z);
  if (!s.startle && d <= 12 && (e.type === 'shot' || e.type === 'static' || e.type === 'explosion'))
    s.startle = bystander ? 120 : 60;
  return true;
}

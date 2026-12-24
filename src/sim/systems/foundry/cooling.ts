import { hexToWorld } from '../../core';
import { cellAt, fillField, type NavGrid, UNREACHABLE } from '../../world/nav';
import type { Act2FoundryHazardState } from './types';

/** The authored coordinates predate generated floors. Preserve a usable centre,
 * otherwise choose the closest safe, connected hex, breaking ties in row order. */
export function alignHeatSink(
  state: Act2FoundryHazardState,
  nav: NavGrid,
  start: { x: number; z: number },
): void {
  if (state.zoneId !== 'sodium_lightbox') return;
  const index = state.landmarks.findIndex((l) => l.kind === 'heat_sink_pylon');
  const sink = state.landmarks[index];
  if (!sink) return;
  const distances = new Uint16Array(nav.walk.length);
  fillField(nav, cellAt(nav, start.x, start.z), distances, UNREACHABLE - 1);
  function safe(cell: number, x: number, z: number) {
    return (
      nav.walk[cell] === 1 &&
      distances[cell] !== UNREACHABLE &&
      !state.pools.some((p) => Math.hypot(p.x - x, p.z - z) <= p.baseRadius) &&
      !state.vents.some(({ spec: v }) => Math.hypot(v.x - x, v.z - z) <= v.radius)
    );
  }
  if (safe(cellAt(nav, sink.x, sink.z), sink.x, sink.z)) return;
  let best = Infinity;
  const point = { x: 0, z: 0 };
  for (let i = 0; i < distances.length; i++) {
    if (distances[i] === UNREACHABLE) continue;
    const { x, z } = hexToWorld(i % nav.w, Math.floor(i / nav.w), point);
    const d = (x - sink.x) ** 2 + (z - sink.z) ** 2;
    if (d >= best || !safe(i, x, z)) continue;
    best = d;
    state.landmarks[index] = { ...sink, x, z };
  }
}

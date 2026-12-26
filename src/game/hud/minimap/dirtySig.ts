import type { HudState } from '../state';
import type { MinimapFeed, Waypoint } from './data';
import type { ActiveWaypoint } from './geometry';
import type { MapMarker } from './registry';

function hashInt(h: number, n: number): number {
  return Math.imul(h ^ (n | 0), 16777619) >>> 0;
}

function hashStr(h: number, str: string): number {
  let out = h;
  for (let i = 0; i < str.length; i++) out = hashInt(out, str.charCodeAt(i));
  return out;
}

export interface RadarSignatureInput {
  readonly s: HudState;
  readonly mapKey: string;
  readonly radarZoomIdx: number;
  readonly size: number;
  readonly dpr: number;
  readonly fogRev: number;
  readonly trailLen: number;
  readonly waypoint: Waypoint | null;
  readonly activeWp: ActiveWaypoint | null;
  readonly route: readonly { readonly x: number; readonly z: number }[];
  readonly feed: MinimapFeed;
  readonly providerMarkers: readonly MapMarker[];
}

export interface RadarSignatureResult {
  readonly sceneSig: string;
  readonly hasPulsing: boolean;
}

/**
 * Computes an allocation-light dirty signature for the corner radar and whether any active
 * element requires idle pulsing (waypoints, guided contacts, awake packs, stragglers, or markers).
 */
export function computeRadarSignature(inp: RadarSignatureInput): RadarSignatureResult {
  const { s, feed, providerMarkers, waypoint, activeWp, route } = inp;
  let dotsHash = hashInt(2166136261, s.dots.length);
  let hasGuidedDot = false;
  for (let i = 0; i < s.dots.length; i++) {
    const d = s.dots[i];
    if (!d) continue;
    if (d.guided) hasGuidedDot = true;
    dotsHash = hashStr(dotsHash, d.kind);
    dotsHash = hashInt(dotsHash, Math.round(d.x * 10));
    dotsHash = hashInt(dotsHash, Math.round(d.z * 10));
    dotsHash = hashInt(dotsHash, (d.guided ? 1 : 0) | (d.unread ? 2 : 0));
  }

  let feedHash = hashInt(2166136261, feed.rooms.length);
  feedHash = hashInt(feedHash, feed.crates.length);
  for (let i = 0; i < feed.crates.length; i++) {
    const c = feed.crates[i];
    if (!c) continue;
    feedHash = hashInt(feedHash, Math.round(c.x * 10));
    feedHash = hashInt(feedHash, Math.round(c.z * 10));
  }
  feedHash = hashInt(feedHash, feed.threats.length);
  for (let i = 0; i < feed.threats.length; i++) {
    const t = feed.threats[i];
    if (!t) continue;
    feedHash = hashStr(feedHash, t.kind);
    feedHash = hashInt(feedHash, Math.round(t.x * 10));
    feedHash = hashInt(feedHash, Math.round(t.z * 10));
  }
  feedHash = hashInt(feedHash, feed.packs.length);
  for (let i = 0; i < feed.packs.length; i++) {
    const pk = feed.packs[i];
    if (!pk) continue;
    feedHash = hashInt(feedHash, pk.id);
    feedHash = hashInt(feedHash, Math.round(pk.x * 10));
    feedHash = hashInt(feedHash, Math.round(pk.z * 10));
    feedHash = hashInt(feedHash, pk.n);
  }
  const stragglers = feed.stragglers;
  const stragglerCount = stragglers?.length ?? 0;
  feedHash = hashInt(feedHash, stragglerCount);
  if (stragglers) {
    for (let i = 0; i < stragglerCount; i++) {
      const st = stragglers[i];
      if (!st) continue;
      feedHash = hashInt(feedHash, Math.round(st.x * 10));
      feedHash = hashInt(feedHash, Math.round(st.z * 10));
    }
  }

  let providerHash = hashInt(2166136261, providerMarkers.length);
  let hasPulsingProvider = false;
  for (let i = 0; i < providerMarkers.length; i++) {
    const m = providerMarkers[i];
    if (!m) continue;
    if (m.pulse) hasPulsingProvider = true;
    providerHash = hashStr(providerHash, m.id);
    providerHash = hashStr(providerHash, m.category);
    if (m.shape) providerHash = hashStr(providerHash, m.shape);
    if (m.color) providerHash = hashStr(providerHash, m.color);
    if (m.label) providerHash = hashStr(providerHash, m.label);
    if (m.visibility) providerHash = hashStr(providerHash, m.visibility);
    providerHash = hashInt(providerHash, Math.round(m.x * 10));
    providerHash = hashInt(providerHash, Math.round(m.z * 10));
    providerHash = hashInt(providerHash, (m.pulse ? 1 : 0) | (m.rimPointer ? 2 : 0));
  }

  const wpSig = waypoint ? `${Math.round(waypoint.x * 10)},${Math.round(waypoint.z * 10)}` : '';
  const activeWpSig = activeWp
    ? `${activeWp.source}:${Math.round(activeWp.x * 10)},${Math.round(activeWp.z * 10)}:${activeWp.color ?? ''}`
    : '';
  const routeSig =
    route.length > 0
      ? `${route.length}:${Math.round((route[0]?.x ?? 0) * 10)},${Math.round((route[0]?.z ?? 0) * 10)}`
      : '0';
  const sceneSig =
    `${s.map.rev}|${inp.mapKey}|${inp.radarZoomIdx}|${inp.size}|${inp.dpr}|` +
    `${Math.round(s.me.x * 20)}|${Math.round(s.me.z * 20)}|` +
    `${Math.round(s.me.angle * 30)}|${Math.round(s.azimuth * 30)}|` +
    `${inp.fogRev}|${inp.trailLen}|${s.settings.reducedMotion ? 1 : 0}|` +
    `${Math.round(s.settings.textScale * 20)}|${s.decay}|` +
    `${wpSig}|${activeWpSig}|${routeSig}|${dotsHash}|${feedHash}|${providerHash}`;

  const hasPulsing =
    !s.settings.reducedMotion &&
    (waypoint !== null || hasGuidedDot || feed.packs.length > 0 || stragglerCount > 0 || hasPulsingProvider);

  return { sceneSig, hasPulsing };
}

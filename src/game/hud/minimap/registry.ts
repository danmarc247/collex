/**
 * Expandable Map Marker Provider Registry.
 *
 * Allows external systems (bounties, shrines, quests, co-op pings) to supply typed markers to
 * both the Corner Minimap and Large Tactical Map without modifying core map code.
 * Enforces fog-of-war visibility modes (`visible` | `revealed` | `always`), legend category
 * filtering, priority ordering, and fault isolation (a throwing provider is skipped safely).
 */
import { worldToHex } from '../../../sim/core';
import type { HudState } from '../state';
import type { IconKind, ProviderShape } from './icons';
import type { FogLayer } from './staticLayer';

export type MapMarkerVisibility = 'visible' | 'revealed' | 'always';
export type MapMarkerShape = ProviderShape | IconKind;

export interface MapMarker {
  id: string;
  x: number;
  z: number;
  category: string;
  shape?: MapMarkerShape;
  color?: string;
  label?: string;
  priority?: number;
  /** Defaults to `'revealed'`. */
  visibility?: MapMarkerVisibility;
  rimPointer?: boolean;
  pulse?: boolean;
}

export interface MapMarkerContext {
  scene: HudState['scene'];
  depth: number;
  me: HudState['me'];
  decay: number;
}

export interface MapMarkerProvider {
  id: string;
  label: string;
  category: string;
  defaultVisible?: boolean;
  color?: string;
  shape?: MapMarkerShape;
  getMarkers(ctx: MapMarkerContext): readonly MapMarker[];
}

export type FogVisibilityReader = Pick<FogLayer, 'isVisible' | 'isRevealed'>;

const providers = new Map<string, MapMarkerProvider>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Never let a listener failure break provider registration/disposal.
    }
  }
}

/**
 * Registers a marker provider and returns an idempotent unsubscribe handle.
 * Re-registering an existing `provider.id` replaces the previous entry deterministically.
 */
export function registerMapMarkerProvider(provider: MapMarkerProvider): () => void {
  providers.set(provider.id, provider);
  notifyListeners();
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (providers.get(provider.id) === provider) {
      providers.delete(provider.id);
      notifyListeners();
    }
  };
}

/** Subscribes to provider registration/removal changes. Returns an unsubscribe handle. */
export function onMapMarkerProvidersChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Lists all currently registered providers in registration order. */
export function listMapMarkerProviders(): readonly MapMarkerProvider[] {
  return Array.from(providers.values());
}

/** Removes all registered providers (intended for test teardown). */
export function clearMapMarkerProviders(): void {
  if (providers.size === 0) return;
  providers.clear();
  notifyListeners();
}

/** Checks whether a provider marker is allowed to render under the current fog-of-war state. */
export function isMarkerVisibleUnderFog(marker: MapMarker, fog: FogVisibilityReader): boolean {
  const mode: MapMarkerVisibility = marker.visibility ?? 'revealed';
  if (mode === 'always') return true;
  const cell = worldToHex(marker.x, marker.z);
  return mode === 'visible' ? fog.isVisible(cell.col, cell.row) : fog.isRevealed(cell.col, cell.row);
}

/**
 * Collects markers from all registered providers with fault isolation, fog visibility gating,
 * legend category filtering, and ascending priority sorting (highest priority draws last/on top).
 */
export function collectProviderMarkers(
  ctx: MapMarkerContext,
  fog: FogVisibilityReader,
  hiddenCategories?: ReadonlySet<string>,
): MapMarker[] {
  if (providers.size === 0) return [];
  const collected: MapMarker[] = [];
  for (const provider of providers.values()) {
    let raw: readonly MapMarker[];
    try {
      raw = provider.getMarkers(ctx);
    } catch {
      continue;
    }
    if (!raw || raw.length === 0) continue;
    for (const m of raw) {
      if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.z)) continue;
      const category = m.category || provider.category;
      if (hiddenCategories?.has(category)) continue;
      if (!isMarkerVisibleUnderFog(m, fog)) continue;
      collected.push(
        m.category === category && m.shape !== undefined && m.color !== undefined
          ? m
          : {
              ...m,
              category,
              shape: m.shape ?? provider.shape,
              color: m.color ?? provider.color,
            },
      );
    }
  }
  collected.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  return collected;
}

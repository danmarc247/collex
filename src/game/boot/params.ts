import type { TierName } from '../../engine/quality';
import type { SceneId } from '../../sim/actions';

/** What the page address asks for. */
export interface BootParams {
  readonly testMode: boolean;
  /** Test mode ignores the stored character unless ?save=1 asks for it. */
  readonly useSaves: boolean;
  readonly forceWebGL: boolean;
  readonly seed: number;
  readonly scene: SceneId | null;
  /** Start depth: the stacks floor, or the hub sector (0 to 4). Null: the game decides. */
  readonly depth: number | null;
  readonly zone: string | null;
  readonly quality: TierName | null;
  readonly collapsePreview: boolean;
  readonly testTitle: boolean;
  readonly worldUiNarrative: boolean;
}

const SCENES: readonly SceneId[] = ['reference', 'hub', 'tenement', 'foundry', 'stacks'];
const TIERS: readonly TierName[] = ['minimal', 'low', 'mid', 'high', 'ultra'];

/** Reads the settings from the query part of the address (`location.search`). */
export function readBootParams(search: string): BootParams {
  const params = new URLSearchParams(search);
  const on = (name: string) => params.get(name) === '1';
  const testMode = on('test');
  const scene = params.get('scene');
  const sectorPreview = testMode && scene === 'sector';
  const foundry = ['sodium_lightbox', 'ferrofluid_forge', 'amber_dew'].includes(params.get('tileset') ?? '');
  const depth = Number.parseInt(params.get('depth') ?? '', 10);
  return {
    testMode,
    useSaves: !testMode || on('save'),
    forceWebGL: on('forceWebGL'),
    seed: Number.parseInt(params.get('seed') ?? '1', 10) || 1,
    scene: sectorPreview ? (foundry ? 'foundry' : 'tenement') : (SCENES.find((id) => id === scene) ?? null),
    depth: Number.isFinite(depth) ? Math.max(0, depth) : null,
    zone: params.get('zone') ?? params.get('tileset') ?? null,
    quality: TIERS.find((id) => id === params.get('quality')) ?? null,
    collapsePreview: on('collapse'),
    testTitle: testMode && on('title'),
    worldUiNarrative: on('worldUiNarrative'),
  };
}

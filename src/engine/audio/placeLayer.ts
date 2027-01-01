import type { LayerDef } from './layerTypes';

export const own = (
  place: string,
  gain: number,
  id: string,
  recipe: LayerDef['recipe'],
  reverb: number,
  delay = 0,
): LayerDef => ({ id, tags: ['place'], zones: {}, places: { [place]: gain }, recipe, reverb, delay });

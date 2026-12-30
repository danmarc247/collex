/** The whole layer table: the shared groups in order, then the layers of single places. */

import type { LayerDef } from '../../layerTypes';
import { PLACE_LAYERS } from '../../placeAmbience';
import { AIR_LAYERS } from '../../weatherAmbience';
import { BREAKROOM_LAYERS } from './breakroom.data';
import { CITY_LAYERS } from './city.data';
import { ELECTRICITY_LAYERS } from './electricity.data';
import { FINALE_SILENCE_LAYERS } from './finaleSilence.data';
import { FOUNDRY_LAYERS } from './foundry.data';
import { MACHINERY_LAYERS } from './machinery.data';
import { RUN_STATE_LAYERS } from './runState.data';
import { WEATHER_LAYERS } from './weather.data';

export const LAYERS: readonly LayerDef[] = [
  ...WEATHER_LAYERS,
  ...CITY_LAYERS,
  ...ELECTRICITY_LAYERS,
  ...MACHINERY_LAYERS,
  ...FOUNDRY_LAYERS,
  ...BREAKROOM_LAYERS,
  ...RUN_STATE_LAYERS,
  ...FINALE_SILENCE_LAYERS,
  ...PLACE_LAYERS,
  ...AIR_LAYERS,
];

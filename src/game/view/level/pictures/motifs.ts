/** Which drawing belongs to which name of the table. */
import { compass, folds, frost, horizon, orbits, petals, refraction, stipple, web } from './motifsDrawn';
import { cells, interference, louvres, poles, rulesCut, seedhead, survey } from './motifsPlotted';
import type { Motif } from './pens';
import type { MotifName } from './table.data';

export const MOTIFS: Readonly<Record<MotifName, Motif>> = {
  rules: rulesCut,
  cells,
  survey,
  louvres,
  poles,
  seedhead,
  petals,
  interference,
  refraction,
  stipple,
  compass,
  frost,
  web,
  orbits,
  folds,
  horizon,
};

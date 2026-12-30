/** Names of the outposts and their bench operators in the interface, read from the hub layouts. */

import { hubDefForDepth } from '../sim/level';

export interface OutpostName {
  /** The place title: `OUTPOST III // OPTIC SANCTUARY`. */
  readonly title: string;
  /** The outpost alone, as panel headers write it: `OUTPOST III`. */
  readonly label: string;
  /** In running text: `Outpost III`. */
  readonly name: string;
  /** Who runs the calibration bench there. */
  readonly benchOperator: string;
}

/** The outpost at a hub depth, 0 for the first. */
export function outpostAt(depth: number): OutpostName {
  const title = hubDefForDepth(depth).label;
  const label = title.split(' // ')[0] ?? title;
  return {
    title,
    label,
    name: label.replace('OUTPOST', 'Outpost'),
    // Marguerite works in Outposts II and IV, Solis in I, III and V (LORE.md, section 4).
    benchOperator: depth === 1 || depth === 3 ? 'Marguerite Okonkwo-Bell' : 'Dr. Maren Solis',
  };
}

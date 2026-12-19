/**
 * Single HUD adapter for the narrow `d3-*` sub-packages used by the character screen and
 * inventory telemetry strip. Keeps tree-shaking intact (never imports the `d3` barrel).
 */
export { easeCubicOut } from 'd3-ease';
export { interpolateNumber, interpolateNumberArray } from 'd3-interpolate';
export { scaleLinear } from 'd3-scale';
export { select } from 'd3-selection';
export { arc, curveLinearClosed, lineRadial } from 'd3-shape';

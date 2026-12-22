/**
 * HUD adapter for the narrow `d3-*` sub-packages used by HUD screens (character screen, inventory
 * telemetry strip, debug library lab). Never imports the `d3` barrel. Layout and zoom are only for
 * the debug ink graph and live in ../debug/d3Graph.ts, because `d3-zoom` can not be shaken out.
 */
export { easeCubicOut } from 'd3-ease';
export { interpolateNumber, interpolateNumberArray } from 'd3-interpolate';
export { scaleLinear } from 'd3-scale';
export { select } from 'd3-selection';
export { arc, curveLinearClosed, lineRadial } from 'd3-shape';

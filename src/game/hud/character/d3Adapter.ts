/**
 * Single HUD adapter for the narrow `d3-*` sub-packages used by HUD screens (character screen,
 * inventory telemetry strip, debug ink graph, and debug library lab). Keeps tree-shaking intact
 * (never imports the `d3` barrel).
 */
export { easeCubicOut } from 'd3-ease';
export {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
export { interpolateNumber, interpolateNumberArray } from 'd3-interpolate';
export { scaleLinear } from 'd3-scale';
export { select } from 'd3-selection';
export { arc, curveLinearClosed, lineRadial } from 'd3-shape';
export { zoom, zoomIdentity } from 'd3-zoom';

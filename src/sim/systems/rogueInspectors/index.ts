/**
 * Rogue inspectors: on some replays one elite on the clear path has a name, a technique and a challenge.
 * It stays the elite it was, so a floor holds and pays the same with and without it. Spec: rogue-inspectors.
 */
export { CHALLENGE_OF, INSPECTOR, INSPECTOR_NAMES } from './inspectors.data';
export { type ObservedInspector, readInspector } from './observe';
export { rollInspector } from './roll';
export { inspectorTally, orderInspector } from './state';
export { rogueInspectorStep } from './step';
export {
  INSPECTOR_TECHNIQUES,
  type InspectorChallenge,
  type InspectorOrder,
  type InspectorTally,
  type InspectorTechnique,
} from './types';

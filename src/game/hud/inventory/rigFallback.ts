/** Whether this browser can draw the 3D rig, and the silhouette shown instead. */

import { svg } from '../dom';

export function canMountRigCanvas(): boolean {
  // The actual renderer selects the backend. A disposable probe would allocate a second context.
  return typeof document !== 'undefined' && typeof document.createElement('canvas').getContext === 'function';
}

export function createRigFallbackSilhouette(): SVGElement {
  return svg(
    'svg',
    {
      class: 'inv-rig-fallback-svg',
      viewBox: '0 0 120 84',
      'aria-hidden': 'true',
    },
    svg('line', { x1: 60, y1: 6, x2: 60, y2: 78, class: 'inv-rig-axis' }),
    svg('ellipse', { cx: 60, cy: 74, rx: 28, ry: 4, class: 'inv-rig-turntable' }),
    svg('circle', { cx: 60, cy: 20, r: 7, class: 'inv-rig-head' }),
    svg('path', { d: 'M44 31 L76 31 L70 50 L50 50 Z', class: 'inv-rig-torso' }),
    svg('path', { d: 'M44 33 L34 48 M76 33 L88 45', class: 'inv-rig-limb' }),
    svg('path', { d: 'M53 50 L49 72 M67 50 L71 72', class: 'inv-rig-limb' }),
  );
}

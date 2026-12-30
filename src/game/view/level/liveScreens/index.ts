/**
 * Live text on the terminals of an Outpost, drawn by the browser itself (`HTMLTexture`). Where the browser cannot
 * do that, nothing is added and the fixtures keep the picture they have. One drawing, one texture.
 */
import * as THREE from 'three/webgpu';
import { freezeStaticSubtree } from '../../../../engine/freezeStatic';
import type { Sim } from '../../../../sim/world/sim';
import type { ViewContext } from '../../types';
import type { AirPart } from '../air/shafts';
import type { ZonePalette } from '../harmony/zonePalettes';
import type { LevelUniforms } from '../uniforms';
import { terminalFacts } from './facts';
import { createGlass } from './glass';
import { buildFaces, screenPlaces } from './places';
import { createSheet } from './sheet';
import { canDrawPage } from './support';

/** Frames between two looks at the simulation. The sheet is written only when a fact is new. */
const LOOK_EVERY = 30;
/** How long loading waits for the browser to paint the sheet, in milliseconds. A hidden page never paints. */
const PAINT_WAIT = 600;

type PaintCanvas = HTMLCanvasElement & { requestPaint(): void };
type PaintEvent = Event & { readonly changedElements?: readonly Element[] };

export interface LiveScreens extends AirPart {
  /** Resolves once the text can be drawn, or once it is clear that it comes later. Never rejects. */
  readonly ready: Promise<void>;
}

export function createLiveScreens(
  ctx: Pick<ViewContext, 'renderer' | 'testMode'>,
  sim: Sim,
  u: LevelUniforms,
  palette: ZonePalette,
): LiveScreens | null {
  const places = screenPlaces(sim.level);
  // The reference pictures of the tests must not depend on the browser.
  if (ctx.testMode || places.length === 0 || !canDrawPage(ctx.renderer)) return null;

  const canvas = ctx.renderer.domElement as PaintCanvas;
  const sheet = createSheet();
  sheet.write(terminalFacts(sim));
  canvas.setAttribute('content', 'drawable');
  sheet.element.setAttribute('drawable', '');
  canvas.append(sheet.element);

  const map = new THREE.HTMLTexture(sheet.element);
  map.minFilter = THREE.LinearFilter;
  const mesh = new THREE.Mesh(buildFaces(places), createGlass(map, palette, u));
  mesh.name = 'live-screens';
  mesh.visible = false;
  freezeStaticSubtree(mesh);

  let disposed = false;
  let painted = () => {};
  const ready = new Promise<void>((resolve) => {
    painted = resolve;
    setTimeout(resolve, PAINT_WAIT);
  });
  // three listens as well, but the first texture that goes takes the shared listener with it.
  const onPaint = (event: PaintEvent): void => {
    if (event.changedElements && !event.changedElements.includes(sheet.element)) return;
    map.needsUpdate = true;
    mesh.visible = true;
    painted();
  };
  canvas.addEventListener('paint', onPaint);
  canvas.requestPaint();

  let frames = 0;
  return {
    mesh,
    ready,
    update() {
      if (++frames % LOOK_EVERY === 0 && !disposed) sheet.write(terminalFacts(sim));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      painted();
      canvas.removeEventListener('paint', onPaint);
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      map.dispose();
      sheet.element.remove();
    },
  };
}

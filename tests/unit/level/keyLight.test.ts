import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { QUALITY } from '../../../src/engine/quality';
import { KeyLight } from '../../../src/game/view/level/lights/keyLight';
import { KEY_LIGHT } from '../../../src/game/view/level/tuning';

test.each(Object.entries(QUALITY).map(([tier, q]) => [tier, q.shadowMapSize] as const))(
  '%s: the soft edge of a shadow is narrower than the leg of a figure',
  (_tier, size) => {
    const light = new KeyLight(new THREE.Object3D(), size);
    const { shadow } = light.sun;
    const pixel = (shadow.camera.right - shadow.camera.left) / shadow.mapSize.x;
    // The filter spreads its samples over a disc of `radius` pixels of the shadow map.
    const edge = shadow.radius * pixel;
    expect(edge).toBeCloseTo(KEY_LIGHT.edge);
    expect(edge * 2).toBeLessThanOrEqual(0.12);
    light.dispose();
  },
);

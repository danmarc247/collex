/** Suspended portraits stay outside the playable volume, between the backdrop and the room rim. */
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { color, normalLocal, texture, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { exhibitFile, exhibits } from './exhibitFiles';
import type { LightWall } from './stations/lightWall';
import { disposeGltfScene } from './stations/stationModels';
import type { TilesetId } from './tilesets';
export async function makeExhibit(id: TilesetId, wall: LightWall | undefined, compact: boolean) {
  const name = exhibits[id];
  const fileName = exhibitFile(id, compact);
  if (!name || !fileName || !wall) return null;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const file = await loader.loadAsync(`${import.meta.env.BASE_URL}${fileName}`).catch(() => null);
  if (!file) return null;
  const root = file.scene;
  root.name = `suspended-${name}`;
  const side = name === 'witness' ? -1 : 1;
  const lateral = wall.width * 0.283 * side;
  const scale = Math.min(3.55, wall.width * 0.31);
  const facing = Math.atan2(wall.nx, wall.nz) - 0.49 * side;
  const x = wall.x + wall.nz * lateral + wall.nx * 0.46 * scale;
  const z = wall.z - wall.nx * lateral + wall.nz * 0.46 * scale;
  const y = wall.top * 0.535;
  root.position.set(x, y, z);
  root.scale.setScalar(scale);
  root.rotation.y = facing;
  // Local projector bounce. Modulate the fill from the side, without adding scene lights.
  const slit = uniform(0.12);
  const cast = {
    projection_sanctuary: 0x18e0d0,
    hub_gallery: 0xb088ff,
    hub_bleach: 0xf5f5f7,
    hub_foundry: 0xffb347,
    hub_collapse: 0xd4f4ff,
  };
  const bounce = color(cast[id as keyof typeof cast]);
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const source = node.material;
    if (source instanceof THREE.MeshStandardMaterial && source.map) {
      const m = new THREE.MeshStandardNodeMaterial();
      m.map = source.map;
      m.normalMap = source.normalMap;
      m.metalnessMap = source.metalnessMap;
      m.roughnessMap = source.roughnessMap;
      m.metalness = source.metalness;
      m.roughness = source.roughness;
      m.color.copy(source.color);
      const key = normalLocal.dot(vec3(-0.72, 0.45, 0.52)).max(0);
      const edge = normalLocal.x.max(0).pow(2);
      const spill = bounce.mul(key.mul(0.79).add(0.08)).add(color(0xf5f5f7).mul(edge.mul(slit)));
      m.emissiveNode = texture(source.map).rgb.mul(spill);
      node.material = m;
      source.dispose();
    }
    node.receiveShadow = true;
    node.castShadow = true;
  });
  return {
    root,
    update(time: number, focus: { x: number; z: number }) {
      root.visible = (focus.x - wall.x) * wall.nx + (focus.z - wall.z) * wall.nz > 0;
      if (!root.visible) return;
      slit.value = 0.47 + 0.31 * Math.sin(time * 0.49);
      // The mount is suspended from the ceiling. Only a few degrees of travel in a full cycle.
      root.rotation.y = facing + Math.sin(time * 0.29) * 0.065;
      root.rotation.z = 0.022 * Math.sin(time * 0.43);
    },
    dispose() {
      root.removeFromParent();
      disposeGltfScene(root);
    },
  };
}

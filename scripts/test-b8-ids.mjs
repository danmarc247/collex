import { writeFileSync } from 'node:fs';

const CANDIDATES = [
  'toolbox_01',
  'ladder_01',
  'pallet_01',
  'wheelbarrow_01',
  'oil_can',
  'cable_reel',
  'traffic_cone',
  'metal_ladder',
  'industrial_fan',
  'welding_mask',
  'fire_extinguisher',
  'handcart_01',
  'bucket_01',
  'chain_01',
  'padlock_01',
  'cart_01',
  'shelf_01',
  'locker_01',
];

async function main() {
  const valid = [];
  for (const id of CANDIDATES) {
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, {
        headers: { 'User-Agent': 'collex-asset-fetch/1.0' },
      });
      if (res.ok) {
        const meta = await res.json();
        if (meta.gltf?.['1k']?.gltf?.url || meta.gltf?.['2k']?.gltf?.url) {
          valid.push(id);
          console.log(`VALID: ${id}`);
        } else {
          console.log(`NO GLTF: ${id}`);
        }
      } else {
        console.log(`HTTP ${res.status}: ${id}`);
      }
    } catch (e) {
      console.log(`ERROR ${id}: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  console.log('Valid B8 IDs:', valid);
}

main();

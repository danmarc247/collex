import { readdirSync } from 'node:fs';

const CANDIDATES = [
  'plastic_crate_02',
  'plastic_jerrycan',
  'metal_jerrycan_green',
  'street_lamp_02',
  'modular_electricity_poles',
  'old_military_compressor',
  'pallet_jack',
  'industrial_shelf',
  'cable_drum',
  'traffic_barrier',
  'hazard_cone',
  'warning_sign',
  'welding_mask',
  'toolbox',
  'ladder_metal',
  'oil_barrel',
];

async function main() {
  const valid = [];
  for (const id of CANDIDATES) {
    if (valid.length >= 8) break;
    try {
      const res = await fetch(`https://api.polyhaven.com/files/${id}`, {
        headers: { 'User-Agent': 'collex-asset-fetch/1.0' },
      });
      if (res.ok) {
        const meta = await res.json();
        if (meta.gltf?.['1k']?.gltf?.url || meta.gltf?.['2k']?.gltf?.url) {
          valid.push(id);
          console.log(`VALID B8 ID: ${id}`);
        } else {
          console.log(`NO GLTF: ${id}`);
        }
      } else {
        console.log(`HTTP ${res.status}: ${id}`);
      }
    } catch (e) {
      console.log(`ERROR ${id}: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log('BATCH 8 IDS:', valid);
}

main();

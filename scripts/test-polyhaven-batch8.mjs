import { readdirSync } from 'node:fs';

const existingProps = new Set(
  readdirSync('public/assets/props/').map((f) => f.replace(/^ph_b\d+_/, 'ph_').replace(/\.glb$/, '')),
);
console.log('Existing props pattern base:', [...existingProps].slice(0, 20));

const CANDIDATES = [
  'fire_extinguisher',
  'toolbox',
  'ladder',
  'pallet',
  'wheelbarrow',
  'oil_drum',
  'gas_cylinder',
  'generator',
  'compressor',
  'welder',
  'chainsaw',
  'angle_grinder',
  'drill',
  'jackhammer',
  'anvil',
  'vise',
  'workbench',
  'shelves',
  'cabinet',
  'locker',
  'barrel',
  'crate',
  'bucket',
  'jerrycan',
  'can',
  'bottle',
  'jug',
  'tank',
  'cylinder',
  'pipe',
  'valve',
  'gauge',
  'transformer',
  'motor',
  'pump',
  'fan',
  'heater',
  'radiator',
  'floodlight',
  'street_light',
  'conduit',
  'manhole',
  'bollard',
  'barrier',
  'cone',
  'sign',
  'hose_reel',
  'wheel',
  'tire',
  'engine',
  'pallet_jack',
  'forklift',
  'scaffolding',
  'workbench_02',
  'toolbox_02',
  'ladder_02',
  'bucket_02',
  'barrel_04',
  'crate_02',
  'shelf_02',
  'locker_02',
  'cabinet_02',
  'tank_02',
  'cylinder_02',
  'pump_02',
  'fan_02',
  'heater_02',
  'light_01',
  'light_02',
  'lamp_01',
  'lamp_02',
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
          if (!existingProps.has(id)) {
            valid.push(id);
            console.log(`FOUND VALID: ${id}`);
          } else {
            console.log(`ALREADY EXISTS: ${id}`);
          }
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
  console.log('SELECTED 8 B8 IDs:', valid);
}

main();

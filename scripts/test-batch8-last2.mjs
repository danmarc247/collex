const CANDIDATES = [
  'oxygen_tank',
  'welding_tank',
  'metal_cabinet',
  'metal_shelf_01',
  'metal_rack_01',
  'generator_small',
  'industrial_light',
  'hazard_light',
  'caution_sign',
  'oil_drum_02',
];

async function main() {
  const valid = [];
  for (const id of CANDIDATES) {
    if (valid.length >= 1) break;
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
  console.log('FINAL VALID ID:', valid);
}

main();

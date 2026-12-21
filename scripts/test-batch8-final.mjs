const CANDIDATES = [
  'modular_industrial_pipes_02',
  'steel_frame_shelves_03',
  'shipping_container',
  'metal_locker',
  'tool_box',
  'workbench_01',
  'air_compressor',
  'generator_02',
  'concrete_barrier',
  'pallets',
  'metal_barrel',
  'industrial_container',
  'safety_cone',
  'warning_bollard',
];

async function main() {
  const valid = [];
  for (const id of CANDIDATES) {
    if (valid.length >= 2) break;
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
  console.log('FINAL 2 VALID IDS:', valid);
}

main();

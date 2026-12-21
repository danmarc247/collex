const CANDIDATES = [
  'security_light_03',
  'street_lamp_03',
  'industrial_storage_cart_02',
  'metal_tool_chest_02',
  'portable_generator_02',
  'power_box_02',
  'hand_truck_02',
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
  console.log('VALID 1:', valid);
}

main();

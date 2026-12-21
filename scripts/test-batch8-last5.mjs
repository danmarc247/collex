const CANDIDATES = [
  'utility_box_03',
  'security_camera_03',
  'security_light_02',
  'flood_lights_02',
  'concrete_road_barrier_03',
  'fire_alarm_02',
  'barrel_04',
  'crate_03',
  'metal_crate',
  'shipping_crate',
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
  console.log('LAST5 VALID ID:', valid);
}

main();

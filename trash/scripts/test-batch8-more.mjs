const CANDIDATES = [
  'traffic_cone',
  'drum_01',
  'pipe_01',
  'valve_01',
  'meter_01',
  'container_01',
  'bucket_01',
  'crate_03',
  'barrel_04',
  'fire_extinguisher_01',
  'welding_cart',
  'metal_shelf',
  'industrial_lamp',
  'warning_light',
  'security_light_02',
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
  console.log('MORE VALID IDS:', valid);
}

main();

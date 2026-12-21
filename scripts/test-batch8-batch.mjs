const CANDIDATES = [
  'steel_frame_shelves_03',
  'exterior_aircon_unit_02',
  'industrial_pipe_lamp_02',
  'utility_box_03',
  'metal_trash_can_02',
  'fire_alarm_02',
  'concrete_road_barrier_03',
  'barrel_04',
  'crate_03',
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
  console.log('VALID 2:', valid);
}

main();

const CANDIDATES = [
  'plastic_jerrycan',
  'metal_jerrycan_green',
  'modular_electricity_poles',
  'old_military_compressor',
  'plastic_crate_02',
  'street_lamp_02',
  'steel_frame_shelves_03',
];

async function main() {
  for (const id of CANDIDATES) {
    const res = await fetch(`https://api.polyhaven.com/files/${id}`, {
      headers: { 'User-Agent': 'collex-asset-fetch/1.0' },
    });
    console.log(`${id}: HTTP ${res.status}`);
  }
}
main();

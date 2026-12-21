import { readdirSync, readFileSync } from 'node:fs';

const BATCH8_IDS = [
  'plastic_crate_02',
  'plastic_jerrycan',
  'metal_jerrycan_green',
  'street_lamp_02',
  'modular_electricity_poles',
  'old_military_compressor',
  'steel_frame_shelves_03',
  'plastic_crate_03',
];

const props = readdirSync('public/assets/props/');
const sources = readFileSync('assets-src/SOURCES.md', 'utf8');

for (const id of BATCH8_IDS) {
  const filename = `ph_b8_${id}.glb`;
  const inProps = props.includes(filename);
  const inSources = sources.includes(id);
  console.log(`id: ${id} -> inProps: ${inProps}, inSources: ${inSources}`);
}

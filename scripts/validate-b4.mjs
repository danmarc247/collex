import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';

const files = [
  'public/assets/props/ph_b4_ammo_box.glb',
  'public/assets/props/ph_b4_bolt_cutters_01.glb',
  'public/assets/props/ph_b4_brass_blowtorch.glb',
  'public/assets/props/ph_b4_can_rusted.glb',
  'public/assets/props/ph_b4_cement_bag.glb',
  'public/assets/props/ph_b4_cleaner_tin_01.glb',
  'public/assets/props/ph_b4_crowbar_01.glb',
  'public/assets/props/ph_b4_worn_metal_rack.glb',
];

for (const f of files) {
  const lintOut = spawnSync('node', ['scripts/asset-lint.mjs', f, 'prop'], { encoding: 'utf8' });
  const json = /\{.*\}/.exec(`${lintOut.stdout}${lintOut.stderr}`);
  const facts = json ? JSON.parse(json[0]) : {};
  
  const valOut = spawnSync('npx', ['gltf-transform', 'validate', f], { encoding: 'utf8' });
  const valCombined = `${valOut.stdout}${valOut.stderr}`;
  const valStatus = /No errors found/i.test(valCombined) ? '0 errors' : 'FAILED';
  const size = statSync(f).size;

  console.log(`FILE: ${f}`);
  console.log(`  Size: ${size} bytes (${(size/1024).toFixed(1)} KB)`);
  console.log(`  Facts:`, facts);
  console.log(`  Validation: ${valStatus}`);
}

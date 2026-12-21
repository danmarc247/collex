const CANDIDATES = [
  'jerrycan',
  'gas_can',
  'fuel_can',
  'wrench',
  'hammer',
  'saw',
  'axe',
  'bucket',
  'tub',
  'basin',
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

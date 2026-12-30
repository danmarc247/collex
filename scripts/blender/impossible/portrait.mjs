/** node scripts/blender/impossible/portrait.mjs <id>[:<slot>]...   portrait.png to public/assets/arsenal/<id>.webp, 256 pixels */
import sharp from 'sharp';

for (const name of process.argv.slice(2)) {
  const [folder, slot] = name.split(':');
  const id = slot ? `${folder}_${slot}` : folder;
  const from = `${process.env.HOME}/.cache/collex/impossible/${folder}/portrait${slot ? `_${slot}` : ''}.png`;
  const { size } = await sharp(from)
    .resize(256, 256)
    .webp({ quality: 90, effort: 6 })
    .toFile(`public/assets/arsenal/${id}.webp`);
  console.log(id, `${(size / 1024).toFixed(0)} KB`);
}

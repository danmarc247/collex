/** node scripts/blender/impossible/portrait.mjs <id>...   portrait.png to public/assets/arsenal/<id>.webp, 256 pixels */
import sharp from 'sharp';

for (const id of process.argv.slice(2)) {
  const from = `${process.env.HOME}/.cache/collex/impossible/${id}/portrait.png`;
  const { size } = await sharp(from)
    .resize(256, 256)
    .webp({ quality: 90, effort: 6 })
    .toFile(`public/assets/arsenal/${id}.webp`);
  console.log(id, `${(size / 1024).toFixed(0)} KB`);
}

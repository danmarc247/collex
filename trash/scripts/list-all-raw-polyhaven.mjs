import { readdirSync, readFileSync } from 'node:fs';

const rawDirs = readdirSync('assets-src/raw/polyhaven', { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const sourcesContent = readFileSync('assets-src/SOURCES.md', 'utf8');

for (const dir of rawDirs) {
  const inSources = sourcesContent.includes(dir);
  console.log(`${dir}: in SOURCES.md = ${inSources}`);
}

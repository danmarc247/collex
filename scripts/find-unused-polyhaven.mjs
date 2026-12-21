import { readdirSync, readFileSync } from 'node:fs';

const rawDirs = readdirSync('assets-src/raw/polyhaven', { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const sourcesContent = readFileSync('assets-src/SOURCES.md', 'utf8');

const unused = rawDirs.filter((dir) => !sourcesContent.includes(dir));
console.log('Unused raw polyhaven directories:', unused);

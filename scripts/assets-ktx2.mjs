#!/usr/bin/env node
// Converts public/assets/textures/*.webp into optional .ktx2 siblings using /usr/bin/ktx (v4.4.2).
// - *_color.webp -> ETC1S (basis-lz, sRGB)
// - *_normal.webp, *_orm.webp, *_emissive.webp -> UASTC + Zstd (linear)
// Never deletes any .webp files. Supports --dry-run and --limit N.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const texturesDir = path.join(root, 'public', 'assets', 'textures');
const KTX_BIN = '/usr/bin/ktx';

function parseArgs(argv) {
  let dryRun = false;
  let limit = Number.POSITIVE_INFINITY;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--limit') {
      const next = Number.parseInt(argv[++i] ?? '', 10);
      if (!Number.isFinite(next) || next < 0) {
        throw new Error(`Invalid --limit value: ${argv[i]}`);
      }
      limit = next;
    } else if (arg.startsWith('--limit=')) {
      const next = Number.parseInt(arg.slice('--limit='.length), 10);
      if (!Number.isFinite(next) || next < 0) {
        throw new Error(`Invalid --limit value: ${arg}`);
      }
      limit = next;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/assets-ktx2.mjs [--dry-run] [--limit N]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { dryRun, limit };
}

function classifyTexture(filename) {
  if (filename.endsWith('_normal.webp') || filename.endsWith('_orm.webp')) {
    return {
      mode: 'uastc',
      args: [
        'create',
        '--format',
        'R8G8B8A8_UNORM',
        '--assign-tf',
        'linear',
        '--encode',
        'uastc',
        '--uastc-rdo',
        '--zstd',
        '18',
        '--generate-mipmap',
      ],
    };
  }
  if (filename.endsWith('_color.webp')) {
    return {
      mode: 'etc1s',
      args: [
        'create',
        '--format',
        'R8G8B8A8_SRGB',
        '--assign-tf',
        'srgb',
        '--encode',
        'basis-lz',
        '--generate-mipmap',
      ],
    };
  }
  return {
    mode: 'uastc',
    args: [
      'create',
      '--format',
      'R8G8B8A8_UNORM',
      '--assign-tf',
      'linear',
      '--encode',
      'uastc',
      '--uastc-rdo',
      '--zstd',
      '18',
      '--generate-mipmap',
    ],
  };
}

async function main() {
  const { dryRun, limit } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(texturesDir)) {
    throw new Error(`Textures directory not found: ${texturesDir}`);
  }
  if (!dryRun && !fs.existsSync(KTX_BIN)) {
    throw new Error(`ktx binary not found at ${KTX_BIN}`);
  }

  const allWebp = fs
    .readdirSync(texturesDir)
    .filter((f) => f.endsWith('.webp'))
    .sort();
  const targets = Number.isFinite(limit) ? allWebp.slice(0, limit) : allWebp;

  const tmpDir = dryRun ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'collex-ktx2-'));
  let converted = 0;
  try {
    for (const file of targets) {
      const srcPath = path.join(texturesDir, file);
      const outPath = path.join(texturesDir, `${file.slice(0, -'.webp'.length)}.ktx2`);
      const { mode, args } = classifyTexture(file);
      if (dryRun) {
        console.log(`[dry-run] ${mode.toUpperCase()} ${file} -> ${path.basename(outPath)}`);
        converted++;
        continue;
      }
      const tmpPng = path.join(tmpDir, `${file.slice(0, -'.webp'.length)}.png`);
      await sharp(srcPath).ensureAlpha().png().toFile(tmpPng);
      execFileSync(KTX_BIN, [...args, tmpPng, outPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      fs.rmSync(tmpPng, { force: true });
      const srcKb = (fs.statSync(srcPath).size / 1024).toFixed(1);
      const outKb = (fs.statSync(outPath).size / 1024).toFixed(1);
      console.log(
        `[ktx2] ${mode.toUpperCase()} ${file} (${srcKb} KB) -> ${path.basename(outPath)} (${outKb} KB)`,
      );
      converted++;
    }
  } finally {
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(
    dryRun
      ? `Dry run complete: ${converted}/${allWebp.length} textures planned.`
      : `Converted ${converted}/${allWebp.length} textures to .ktx2 siblings (.webp kept intact).`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

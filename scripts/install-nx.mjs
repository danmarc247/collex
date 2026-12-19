#!/usr/bin/env node
/**
 * Reproducible side-by-side Nx 24.1.1 + TypeScript 6.0.3 compiler API installer.
 * Installs into `.tools/nx/` so root `typescript@7.1.2` (`tsgo`) stays untouched
 * with zero --force or --legacy-peer-deps overrides.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NX_DIR = path.resolve(process.cwd(), '.tools', 'nx');
const NX_BIN = path.join(NX_DIR, 'node_modules', '.bin', process.platform === 'win32' ? 'nx.cmd' : 'nx');

fs.mkdirSync(NX_DIR, { recursive: true });
fs.writeFileSync(
  path.join(NX_DIR, 'package.json'),
  `${JSON.stringify(
    {
      name: 'collex-nx-tooling',
      private: true,
      description: 'Side-by-side Nx 24.1.1 + TypeScript 6.0.3 preserving root TypeScript 7.1.2',
      dependencies: {
        nx: '24.1.1',
        typescript: '6.0.3',
      },
    },
    null,
    2,
  )}\n`,
);

if (!fs.existsSync(NX_BIN)) {
  execFileSync('npm', ['--prefix', NX_DIR, 'install', '--no-audit', '--no-fund'], {
    stdio: 'inherit',
  });
}

const version = execFileSync(NX_BIN, ['--version'], { encoding: 'utf8' });
console.log(version.trim());

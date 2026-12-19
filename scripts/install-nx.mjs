import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = path.join(root, '.tools/nx');
fs.mkdirSync(dir, { recursive: true });
for (const file of ['package.json', 'package-lock.json']) {
  fs.copyFileSync(path.join(root, 'engineering/toolchain/nx', file), path.join(dir, file));
}
execFileSync('npm', ['ci', '--no-fund', '--no-audit'], {
  cwd: dir,
  stdio: 'inherit',
  env: { ...process.env, NX_DAEMON: 'false', NX_NO_CLOUD: 'true' },
});

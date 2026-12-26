import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const modules = path.join(root, '.tools/nx/node_modules');
const result = spawnSync(
  process.execPath,
  [path.join(modules, 'nx/dist/bin/nx.js'), ...process.argv.slice(2)],
  {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_PATH: modules,
      NX_DAEMON: 'false',
      NX_NO_CLOUD: 'true',
      DO_NOT_TRACK: '1',
      NX_ISOLATE_PLUGINS: 'false',
    },
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

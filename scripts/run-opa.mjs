#!/usr/bin/env node
/**
 * Cross-platform wrapper for Open Policy Agent (OPA).
 * Prefers the project-local `.tools/bin/opa` (or `opa.exe` on Windows), falling back to `opa` on PATH.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function localOpaPath(root = ROOT, platform = process.platform) {
  return join(root, '.tools', 'bin', platform === 'win32' ? 'opa.exe' : 'opa');
}

export function resolveOpaCommand(root = ROOT, platform = process.platform) {
  const local = localOpaPath(root, platform);
  if (existsSync(local)) return { command: local, local };
  return { command: 'opa', local };
}

export function runOpa(args, options = {}) {
  const { root = ROOT, platform = process.platform } = options;
  const { command, local } = resolveOpaCommand(root, platform);
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) {
    if ('code' in result.error && result.error.code === 'ENOENT') {
      console.error(`OPA binary not found (checked ${local} and PATH). Run: npm run tools:setup`);
      return 1;
    }
    console.error(`Failed to run OPA (${command}): ${result.error.message}`);
    return 1;
  }
  if (result.signal) {
    console.error(`OPA terminated by signal ${result.signal}`);
    return 1;
  }
  return result.status ?? 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = runOpa(process.argv.slice(2));
}

#!/usr/bin/env node
/**
 * Reproducible, checksum-verified project-local Open Policy Agent (OPA) installer.
 * Installs pinned OPA v1.23.3 (Apache-2.0) into `.tools/bin/opa` for macOS (arm64/amd64)
 * and Linux (amd64/arm64) CI without requiring root, Docker, or a background server.
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const OPA_VERSION = 'v1.23.3';
const REPO = 'open-policy-agent/opa';
const TOOLS_BIN = path.resolve(process.cwd(), '.tools', 'bin');
const OPA_BIN = path.join(TOOLS_BIN, process.platform === 'win32' ? 'opa.exe' : 'opa');

function resolveAssetName() {
  const platform = os.platform();
  const arch = os.arch();
  if (platform === 'darwin' && arch === 'arm64') return 'opa_darwin_arm64_static';
  if (platform === 'darwin' && arch === 'x64') return 'opa_darwin_amd64';
  if (platform === 'linux' && arch === 'x64') return 'opa_linux_amd64_static';
  if (platform === 'linux' && arch === 'arm64') return 'opa_linux_arm64_static';
  throw new Error(`Unsupported platform/arch for OPA ${OPA_VERSION}: ${platform}/${arch}`);
}

async function downloadBuffer(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'collex-opa-installer/1.0' },
  });
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  if (fs.existsSync(OPA_BIN)) {
    const out = execFileSync(OPA_BIN, ['version'], { encoding: 'utf8', timeout: 15_000 });
    if (out.includes(OPA_VERSION.replace(/^v/, ''))) {
      console.log(`OPA ${OPA_VERSION} already installed at ${OPA_BIN}`);
      return;
    }
  }

  const asset = resolveAssetName();
  const baseUrl = `https://github.com/${REPO}/releases/download/${OPA_VERSION}`;
  const binUrl = `${baseUrl}/${asset}`;
  const shaUrl = `${baseUrl}/${asset}.sha256`;

  console.log(`Downloading ${asset} (${OPA_VERSION}) and SHA-256 checksum...`);
  const [shaTextBuf, binBuf] = await Promise.all([downloadBuffer(shaUrl), downloadBuffer(binUrl)]);
  const expectedHash = shaTextBuf.toString('utf8').trim().split(/\s+/)[0]?.toLowerCase();
  if (!expectedHash || !/^[0-9a-f]{64}$/.test(expectedHash)) {
    throw new Error(`Invalid SHA-256 checksum file from ${shaUrl}`);
  }

  const actualHash = crypto.createHash('sha256').update(binBuf).digest('hex').toLowerCase();
  if (actualHash !== expectedHash) {
    throw new Error(`SHA-256 mismatch for ${asset}: expected ${expectedHash}, got ${actualHash}`);
  }

  fs.mkdirSync(TOOLS_BIN, { recursive: true });
  fs.writeFileSync(OPA_BIN, binBuf, { mode: 0o755 });
  fs.chmodSync(OPA_BIN, 0o755);

  const versionOut = execFileSync(OPA_BIN, ['version'], { encoding: 'utf8', timeout: 15_000 });
  console.log(`Verified SHA-256 (${actualHash.slice(0, 12)}...) and installed:\n${versionOut.trim()}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });

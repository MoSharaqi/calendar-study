#!/usr/bin/env node
/**
 * T031: fail if anything secret reached the browser bundle.
 *
 * Scans `.next/static` (everything shipped to the client) after `next build` for:
 *  - the literal values of server-only env vars (when set in the environment),
 *  - the names of server-only env vars (a sign server code was bundled),
 *  - any JWT whose payload claims `role: service_role`.
 */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = join(process.cwd(), '.next', 'static');
const SERVER_ONLY = ['SUPABASE_SERVICE_ROLE_KEY'];
const JWT_RE = /eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else if (/\.(js|mjs|cjs|json|css|html|txt|map)$/.test(entry.name)) yield p;
  }
}

function jwtRole(payloadB64) {
  try {
    return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')).role;
  } catch {
    return undefined;
  }
}

const needles = [
  ...SERVER_ONLY.map((name) => ({ label: `env var name ${name}`, value: name })),
  ...SERVER_ONLY.filter((name) => (process.env[name] ?? '').length >= 16).map((name) => ({
    label: `value of ${name}`,
    value: process.env[name],
  })),
];

let files = 0;
const findings = [];
try {
  for await (const file of walk(ROOT)) {
    files++;
    const text = await readFile(file, 'utf8');
    for (const n of needles)
      if (text.includes(n.value)) findings.push(`${file}: contains ${n.label}`);
    for (const m of text.matchAll(JWT_RE)) {
      if (jwtRole(m[1]) === 'service_role') findings.push(`${file}: contains a service_role JWT`);
    }
  }
} catch (err) {
  if (err.code === 'ENOENT') {
    console.error('No .next/static directory. Run `next build` first.');
    process.exit(2);
  }
  throw err;
}

if (files === 0) {
  console.error('No client files found under .next/static.');
  process.exit(2);
}
if (findings.length) {
  console.error(`✗ Secret material found in the client bundle:\n  ${findings.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ Scanned ${files} client files: no server secrets found.`);

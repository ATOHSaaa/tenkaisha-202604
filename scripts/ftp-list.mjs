#!/usr/bin/env node
import { Client } from 'basic-ftp';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function loadDotEnv() {
  const text = readFileSync(join(repoRoot, '.env'), 'utf8');
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

async function listPath(client, label, path) {
  console.log(`\n=== ${label}: ${path || '/'} ===`);
  try {
    if (path) await client.cd(path);
    const list = await client.list();
    for (const item of list) {
      const kind = item.isDirectory ? 'dir ' : 'file';
      console.log(`  [${kind}] ${item.name}`);
    }
  } catch (e) {
    console.log(`  (不可: ${e.message})`);
  }
}

async function main() {
  loadDotEnv();
  const client = new Client(60_000);
  await client.access({
    host: process.env.FTP_HOST,
    user: process.env.FTP_USER,
    password: process.env.FTP_PASSWORD,
    port: Number(process.env.FTP_PORT || 21),
    secure: false,
  });
  const pwd = await client.pwd();
  console.log('ログイン後 pwd:', pwd);

  await listPath(client, 'ルート', undefined);

  const candidates = [
    'web',
    'www',
    'public_html',
    'tenkai.org',
    'web/tenkai.org',
    'domains/tenkai.org/public_html',
  ];
  const root = pwd.replace(/\/$/, '') || '';
  for (const c of candidates) {
    const full = root ? `${root}/${c}` : `/${c}`;
    try {
      await client.cd(pwd);
      await client.cd(c);
      const here = await client.pwd();
      console.log(`\n=== cd ${c} → ${here} ===`);
      const list = await client.list();
      for (const item of list.slice(0, 30)) {
        const kind = item.isDirectory ? 'dir ' : 'file';
        console.log(`  [${kind}] ${item.name}`);
      }
      if (list.length > 30) console.log(`  ...他 ${list.length - 30} 件`);
    } catch {
      // skip
    }
  }
  client.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
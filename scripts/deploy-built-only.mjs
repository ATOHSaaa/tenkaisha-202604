#!/usr/bin/env node
/**
 * 差分ビルド（incrementalBuild）のうち (restored) 以外だけを FTP 送信する。
 * リモートとのサイズ比較は行わない（deploy-ftp の --force + --only）。
 *
 *   npm run deploy:built
 *   npm run deploy:built -- --skip-build
 *   npm run deploy:built -- --dry-run
 */
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(repoRoot, 'dist');
const markerPath = join(repoRoot, 'node_modules/.astro/.deploy-built-marker');
const buildLogPath = join(repoRoot, 'node_modules/.astro/.last-build.log');

const rawArgv = process.argv.slice(2);
const skipBuild = rawArgv.includes('--skip-build');
const dryRun = rawArgv.includes('--dry-run');

/** Astro の static routes ログ: ├─ /path/index.html (+3ms) | (restored) */
function parseBuiltDistPaths(log) {
  const lineRe = /[├└]─\s+(\S+)\s+\(([^)]+)\)/;
  const paths = new Set();
  for (const line of log.split('\n')) {
    const m = line.match(lineRe);
    if (!m) continue;
    if (m[2] === 'restored') continue;
    const route = m[1].replace(/^\//, '');
    paths.add(route.replace(/\\/g, '/'));
  }
  return paths;
}

async function collectFilesNewerThan(dir, base, sinceMs, out) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) {
      await collectFilesNewerThan(abs, base, sinceMs, out);
    } else if (ent.isFile()) {
      const st = await stat(abs);
      if (st.mtimeMs >= sinceMs) {
        const rel = posix.join(...abs.slice(base.length + 1).split(/[/\\]/));
        out.add(rel);
      }
    }
  }
}

async function assetPathsSince(sinceMs) {
  const rel = new Set();
  const underAssets = new Set();
  await collectFilesNewerThan(join(distDir, 'assets'), join(distDir, 'assets'), sinceMs, underAssets);
  for (const p of underAssets) {
    rel.add(`assets/${p}`);
  }
  return rel;
}

function deployList(paths) {
  return [...paths].sort((a, b) => a.localeCompare(b, 'ja'));
}

async function main() {
  let buildLog = '';
  let buildStartMs = Date.now();

  if (!skipBuild) {
    await mkdir(join(repoRoot, 'node_modules/.astro'), { recursive: true });
    buildStartMs = Date.now();
    await writeFile(markerPath, String(buildStartMs));

    console.log('差分ビルド: npm run build');
    const r = spawnSync('npm', ['run', 'build'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['inherit', 'pipe', 'pipe'],
      shell: process.platform === 'win32',
      maxBuffer: 64 * 1024 * 1024,
    });
    buildLog = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    if (r.status !== 0) process.exit(r.status ?? 1);
    await writeFile(buildLogPath, buildLog, 'utf8');
  } else {
    try {
      buildLog = await readFile(buildLogPath, 'utf8');
      buildStartMs = Number(await readFile(markerPath, 'utf8'));
    } catch {
      console.error('先に npm run deploy:built（ビルド込み）を実行するか、npm run build の後 deploy:built を使ってください。');
      process.exit(1);
    }
  }

  const built = parseBuiltDistPaths(buildLog);
  if (!built.size) {
    console.error('ビルドログから再生成ページを検出できませんでした。');
    process.exit(1);
  }

  for (const p of await assetPathsSince(buildStartMs - 50)) {
    built.add(p);
  }

  const list = deployList(built);
  console.log(`\n再生成: ${list.length} 件（restored 除外・assets はビルド開始以降の更新分）`);
  for (const p of list) console.log(`  · ${p}`);

  if (!list.length) {
    console.log('送信対象がありません。');
    return;
  }

  if (dryRun) {
    console.log('\n（dry-run: FTP は行いません）');
    return;
  }

  const only = list.join(',');
  const ftpArgs = [
    'scripts/deploy-ftp.mjs',
    '--no-archive',
    '--skip-blog-images',
    '--skip-build',
    '--force',
    '--only',
    only,
  ];

  console.log('\nFTP: サイズ比較なし・上記のみ送信');
  const up = spawnSync('node', ftpArgs, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  process.exit(up.status ?? 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
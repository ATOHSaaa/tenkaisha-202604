#!/usr/bin/env node
/**
 * ヘテムル等への FTP デプロイ（dist/ の中身をリモートのドキュメントルートへ同期）
 *
 * 旧サイトは公開ルート内の _archive/ へ退避してから新 dist を配置します。
 *
 *   npm run deploy -- contact/    # 日常: ビルド → 指定パスのみ FTP（deploy-only.mjs）
 *   npm run deploy:legacy         # 初回: build → 旧ファイル退避 → 全体 FTP
 *   npm run deploy:archive        # 旧ファイルの退避のみ
 *   npm run deploy:upload           # ビルド済み dist のみ送信（退避なし）
 *   node scripts/deploy-ftp.mjs --dry-run
 *   node scripts/deploy-ftp.mjs --skip-build --no-archive --skip-images
 *   node scripts/deploy-ftp.mjs --skip-build --no-archive --skip-blog-images
 *   node scripts/deploy-ftp.mjs --no-archive              # 既定: 差分のみ FTP（--full で全件）
 *   node scripts/deploy-ftp.mjs --skip-build --no-archive --html-only --force
 *     # HTML だけ全件再送（電話番号などサイズ不变の差分向け）
 *   node scripts/deploy-ftp.mjs --skip-build --only contact/,about/ --force
 *     # dist 相対パスの prefix 一致のみ（カンマ区切り）
 */
import { Client } from 'basic-ftp';
import { readFileSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(repoRoot, 'dist');
const ARCHIVE_ROOT = '_archive';

function loadDotEnv() {
  try {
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
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // .env なし
  }
}

function envFlag(name, defaultValue = false) {
  const v = process.env[name];
  if (v === undefined || v === '') return defaultValue;
  return /^(1|true|yes|on)$/i.test(v);
}

function archiveLabel(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return process.env.FTP_ARCHIVE_NAME?.trim() || `tenkai.org-legacy-${y}-${m}-${d}`;
}

function parseOnlyPrefixes(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--only' && argv[i + 1]) {
      out.push(
        ...argv[i + 1]
          .split(',')
          .map((s) => s.trim().replace(/^\//, '').replace(/\/$/, ''))
          .filter(Boolean),
      );
      i += 1;
    }
  }
  return out;
}

function relMatchesOnly(rel, onlyPrefixes) {
  if (!onlyPrefixes.length) return true;
  const n = rel.replace(/\\/g, '/');
  return onlyPrefixes.some((p) => n === p || n.startsWith(`${p}/`));
}

function parseArgs(argv) {
  const noArchive = argv.includes('--no-archive') || envFlag('FTP_SKIP_ARCHIVE');
  const onlyPrefixes = parseOnlyPrefixes(argv);
  return {
    dryRun: argv.includes('--dry-run'),
    skipBuild: argv.includes('--skip-build') || envFlag('FTP_SKIP_BUILD'),
    deleteRemote: argv.includes('--delete-remote') || envFlag('FTP_MIRROR_DELETE'),
    archiveOnly: argv.includes('--archive-only'),
    doArchive:
      !noArchive &&
      (argv.includes('--archive-only') ||
        (!argv.includes('--no-archive') && envFlag('FTP_ARCHIVE_BEFORE_DEPLOY', true))),
    skipImages:
      argv.includes('--skip-images') || envFlag('FTP_SKIP_IMAGES'),
    skipBlogImages:
      argv.includes('--skip-blog-images') || envFlag('FTP_SKIP_BLOG_IMAGES'),
    fullUpload: argv.includes('--full') || envFlag('FTP_FULL_UPLOAD'),
    incremental:
      !argv.includes('--full') &&
      !envFlag('FTP_FULL_UPLOAD') &&
      (argv.includes('--incremental') ||
        envFlag('FTP_INCREMENTAL', true)),
    htmlOnly: argv.includes('--html-only') || envFlag('FTP_HTML_ONLY'),
    forceUpload:
      argv.includes('--force') || envFlag('FTP_FORCE_UPLOAD') || onlyPrefixes.length > 0,
    onlyPrefixes,
  };
}

function filterLocalFiles(files, { skipImages, skipBlogImages }) {
  let kept = files;
  if (skipImages) {
    kept = kept.filter((f) => !f.rel.startsWith('images/'));
    const skipped = files.length - kept.length;
    if (skipped) {
      console.log(`画像スキップ: ${skipped} 件（images/ 以下は送信しません）`);
    }
    return kept;
  }
  if (skipBlogImages) {
    const before = kept.length;
    kept = kept.filter((f) => !f.rel.startsWith('images/blog/'));
    const skipped = before - kept.length;
    if (skipped) {
      console.log(
        `ブログ画像スキップ: ${skipped} 件（images/blog/ のみ送信しません）`,
      );
    }
  }
  return kept;
}

async function collectFiles(dir, base = dir) {
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const abs = join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await collectFiles(abs, base)));
    } else if (ent.isFile()) {
      const rel = posix.join(...abs.slice(base.length + 1).split(/[/\\]/));
      out.push({ abs, rel });
    }
  }
  return out;
}

function requireEnv(name) {
  const v = process.env[name]?.trim();
  if (!v) {
    console.error(`エラー: 環境変数 ${name} が未設定です。.env を用意してください。`);
    process.exit(1);
  }
  return v;
}

function ftpConfig() {
  const host = requireEnv('FTP_HOST');
  const user = requireEnv('FTP_USER');
  const password = requireEnv('FTP_PASSWORD');
  const port = Number(process.env.FTP_PORT || '21');
  let remoteDir = (process.env.FTP_REMOTE_DIR || '/').trim();
  if (!remoteDir.startsWith('/')) remoteDir = `/${remoteDir}`;
  remoteDir = remoteDir.replace(/\/+$/, '') || '/';
  const secure = envFlag('FTP_SECURE');
  return { host, user, password, port, remoteDir, secure };
}

async function openFtpClient(config) {
  const client = new Client(120_000);
  client.ftp.verbose = envFlag('FTP_VERBOSE');
  await client.access({
    host: config.host,
    user: config.user,
    password: config.password,
    port: config.port,
    secure: config.secure,
  });
  if (config.remoteDir !== '/') {
    await client.ensureDir(config.remoteDir);
    await client.cd(config.remoteDir);
  }
  return client;
}

/** 公開ルート直下のエントリ（. / .. / _archive を除く） */
async function listDocrootEntries(client) {
  const list = await client.list();
  const skip = new Set([ARCHIVE_ROOT, '.', '..']);
  return list.filter((item) => !skip.has(item.name));
}

async function moveRemoteTree(client, fromRel, toRel) {
  let items;
  try {
    items = await client.list(fromRel);
  } catch {
    await client.rename(fromRel, toRel);
    return;
  }

  const looksLikeFile =
    items.length === 1 &&
    items[0].isFile &&
    (items[0].name === posix.basename(fromRel) || !items[0].isDirectory);
  if (looksLikeFile && items[0].isFile) {
    await client.rename(fromRel, toRel);
    return;
  }

  await client.ensureDir(toRel);
  for (const item of items) {
    if (item.name === '.' || item.name === '..') continue;
    const childFrom = `${fromRel}/${item.name}`;
    const childTo = `${toRel}/${item.name}`;
    if (item.isDirectory) {
      await moveRemoteTree(client, childFrom, childTo);
      try {
        await client.removeEmptyDir(childFrom);
      } catch {
        // サーバー差異
      }
    } else if (item.isFile) {
      await client.rename(childFrom, childTo);
    }
  }
  try {
    await client.removeEmptyDir(fromRel);
  } catch {
    // ignore
  }
}

/**
 * 旧 tenkai.org を _archive/<label>/ へ退避（公開ルートは空に近づける）
 */
async function archiveLegacySite(client, { dryRun }) {
  const label = archiveLabel();
  const archiveDest = `${ARCHIVE_ROOT}/${label}`;
  const custom = process.env.FTP_ARCHIVE_DIR?.trim();
  const targetDir = custom || archiveDest;

  const entries = await listDocrootEntries(client);
  if (entries.length === 0) {
    console.log('アーカイブ: 公開ルートに退避対象がありません（スキップ）');
    return { moved: 0, targetDir };
  }

  console.log(
    `アーカイブ: ${entries.length} 件を ${targetDir}/ へ退避${dryRun ? '（dry-run）' : ''}`,
  );

  if (dryRun) {
    for (const item of entries) {
      console.log(`  → ${item.name}  →  ${targetDir}/${item.name}`);
    }
    return { moved: entries.length, targetDir };
  }

  const docRoot = await client.pwd();
  await client.ensureDir(ARCHIVE_ROOT);
  await client.ensureDir(targetDir);
  await client.cd(docRoot);

  async function remoteEntryExists(rel) {
    try {
      if ((await client.size(rel)) !== undefined) return true;
    } catch {
      // ファイルでなければディレクトリとして試す
    }
    try {
      await client.list(rel);
      return true;
    } catch {
      return false;
    }
  }

  let moved = 0;
  for (const item of entries) {
    await client.cd(docRoot);
    const dest = `${targetDir}/${item.name}`;
    console.log(`  → ${item.name}`);
    try {
      await client.rename(item.name, dest);
    } catch (err) {
      if (/exists|存在/i.test(String(err.message ?? err))) {
        const destTaken = await remoteEntryExists(dest);
        const srcStill = await remoteEntryExists(item.name);
        if (destTaken && srcStill) {
          console.log(`    退避先が既にあるためツリー退避: ${dest}`);
          try {
            await moveRemoteTree(client, item.name, dest);
          } catch (treeErr) {
            const afterDest = await remoteEntryExists(dest);
            const afterSrc = await remoteEntryExists(item.name);
            if (afterDest && !afterSrc) {
              console.log(`    （退避完了: ${dest}）`);
            } else {
              throw treeErr;
            }
          }
          moved += 1;
          continue;
        }
      }
      const atDest = await remoteEntryExists(dest);
      const atSrc = await remoteEntryExists(item.name);
      if (atDest && !atSrc) {
        console.log(`    （rename 済み: ${dest}）`);
      } else if (!atSrc && !atDest) {
        throw new Error(`${item.name} の退避に失敗しました（元・先ともに見つかりません）`);
      } else if (atSrc) {
        try {
          await moveRemoteTree(client, item.name, dest);
        } catch (treeErr) {
          const afterDest = await remoteEntryExists(dest);
          const afterSrc = await remoteEntryExists(item.name);
          if (afterDest && !afterSrc) {
            console.log(`    （退避完了: ${dest}）`);
          } else {
            throw treeErr;
          }
        }
      } else {
        throw err;
      }
    }
    moved += 1;
  }

  console.log(`アーカイブ完了: ${targetDir}/（${moved} 件）`);
  return { moved, targetDir };
}

async function listRemoteFiles(client) {
  const files = new Set();
  async function walk(dir) {
    const list = await client.list(dir || undefined);
    for (const item of list) {
      const p = dir ? `${dir}/${item.name}` : item.name;
      if (item.name === ARCHIVE_ROOT) continue;
      if (item.isDirectory) {
        await walk(p);
      } else if (item.isFile) {
        files.add(p.replace(/\\/g, '/'));
      }
    }
  }
  await walk(undefined);
  return files;
}

/** 相対パス → { size, modifiedAt? }（差分デプロイ用） */
async function listRemoteFileStats(client) {
  const map = new Map();
  async function walk(dir) {
    const list = await client.list(dir || undefined);
    for (const item of list) {
      if (item.name === '.' || item.name === '..') continue;
      const p = dir ? `${dir}/${item.name}` : item.name;
      if (item.name === ARCHIVE_ROOT) continue;
      if (item.isDirectory) {
        await walk(p);
      } else if (item.isFile) {
        map.set(p.replace(/\\/g, '/'), {
          size: Number(item.size) || 0,
          modifiedAt: item.modifiedAt,
        });
      }
    }
  }
  await walk(undefined);
  return map;
}

function localNeedsUpload(localStat, remote) {
  if (!remote) return true;
  return remote.size !== localStat.size;
}

async function uploadDist(client, localFiles, deleteRemote, { incremental, forceUpload }) {
  const remoteTargets = new Set();
  const docRoot = await client.pwd();
  const verbose = envFlag('FTP_VERBOSE');

  let remoteStats = null;
  if (incremental && !forceUpload) {
    console.log('差分判定: リモートのファイル一覧を取得中…');
    remoteStats = await listRemoteFileStats(client);
    console.log(`リモート ${remoteStats.size} 件と比較します`);
  } else if (forceUpload && incremental) {
    console.log('強制送信: リモート一覧の取得をスキップします');
  }

  let uploaded = 0;
  let skipped = 0;

  for (const { abs, rel } of localFiles) {
    if (rel.startsWith(`${ARCHIVE_ROOT}/`)) continue;
    const localStat = await stat(abs);
    if (incremental && remoteStats && !forceUpload) {
      const remote = remoteStats.get(rel);
      if (!localNeedsUpload(localStat, remote)) {
        skipped += 1;
        if (verbose) console.log(`= ${rel}`);
        remoteTargets.add(rel.replace(/\\/g, '/'));
        continue;
      }
    }

    const parent = posix.dirname(rel);
    const remoteName = posix.basename(rel);
    await client.cd(docRoot);
    if (parent && parent !== '.') {
      await client.ensureDir(parent);
      console.log(`↑ ${rel}`);
      await client.uploadFrom(abs, remoteName);
    } else {
      console.log(`↑ ${rel}`);
      await client.uploadFrom(abs, remoteName);
    }
    await client.cd(docRoot);
    remoteTargets.add(rel.replace(/\\/g, '/'));
    uploaded += 1;
  }

  if (incremental) {
    console.log(
      `差分アップロード: ${uploaded} 件送信 / ${skipped} 件スキップ（サイズ一致）`,
    );
  }

  if (deleteRemote) {
    const existing = await listRemoteFiles(client);
    for (const rel of existing) {
      if (rel.startsWith(`${ARCHIVE_ROOT}/`)) continue;
      if (!remoteTargets.has(rel)) {
        console.log(`× 削除 ${rel}`);
        await client.remove(rel);
      }
    }
  }
}

async function main() {
  loadDotEnv();
  const {
    dryRun,
    skipBuild,
    deleteRemote,
    archiveOnly,
    doArchive,
    skipImages,
    skipBlogImages,
    fullUpload,
    incremental,
    htmlOnly,
    forceUpload,
    onlyPrefixes,
  } = parseArgs(process.argv.slice(2));

  const config = ftpConfig();

  if (!archiveOnly && !skipBuild) {
    console.log('ビルド: npm run build:production');
    const r = spawnSync('npm', ['run', 'build:production'], {
      cwd: repoRoot,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }

  let localFiles = [];
  if (!archiveOnly) {
    try {
      await stat(distDir);
    } catch {
      console.error('dist/ がありません。先に npm run build を実行してください。');
      process.exit(1);
    }
    localFiles = filterLocalFiles(await collectFiles(distDir), {
      skipImages,
      skipBlogImages,
    });
    if (htmlOnly) {
      const before = localFiles.length;
      localFiles = localFiles.filter((f) => f.rel.toLowerCase().endsWith('.html'));
      console.log(`HTML のみ: ${localFiles.length} 件（${before - localFiles.length} 件除外）`);
    }
    if (onlyPrefixes.length) {
      const before = localFiles.length;
      localFiles = localFiles.filter((f) => relMatchesOnly(f.rel, onlyPrefixes));
      console.log(
        `--only [${onlyPrefixes.join(', ')}]: ${localFiles.length} 件（${before - localFiles.length} 件除外）`,
      );
      if (!localFiles.length) {
        console.error('--only に一致する dist ファイルがありません。先に build してください。');
        process.exit(1);
      }
    }
    const mode =
      forceUpload && incremental && !fullUpload
        ? '差分モード・強制再送'
        : incremental && !fullUpload
          ? '差分のみ'
          : '全件';
    console.log(
      `ローカル: ${localFiles.length} ファイル（${mode}）→ ${config.host}:${config.port}${config.remoteDir}`,
    );
  } else {
    console.log(`FTP: ${config.host}:${config.port}${config.remoteDir}（アーカイブのみ）`);
  }

  if (dryRun) {
    if (doArchive) {
      console.log('（dry-run: 接続して退避対象を列挙します）');
      const client = await openFtpClient(config);
      try {
        await archiveLegacySite(client, { dryRun: true });
      } finally {
        client.close();
      }
    }
    if (!archiveOnly) {
      if (incremental && !fullUpload) {
        console.log('（dry-run: 差分モードでは本番時にリモート一覧と比較して送信）');
      }
      for (const f of localFiles) console.log(`  ↑ ${f.rel}`);
      if (deleteRemote) console.log('（--delete-remote 時は _archive 以外の余分なファイルも削除）');
    }
    return;
  }

  const client = await openFtpClient(config);
  try {
    if (doArchive) {
      await archiveLegacySite(client, { dryRun: false });
    }
    if (!archiveOnly) {
      await uploadDist(client, localFiles, deleteRemote, {
        incremental: incremental && !fullUpload,
        forceUpload,
      });
      console.log('FTP アップロード完了');
    }
  } catch (err) {
    console.error('FTP エラー:', err.message ?? err);
    process.exit(1);
  } finally {
    client.close();
  }
}

main();
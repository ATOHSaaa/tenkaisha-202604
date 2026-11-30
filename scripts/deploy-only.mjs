#!/usr/bin/env node
/**
 * 変更した dist パスだけ本番 FTP へ送る（既定のデプロイ入口）
 *
 *   npm run deploy -- contact/,stages/index.html
 *   npm run deploy -- --skip-build contact/   # ビルド済みのみ
 *
 * パスは dist/ からの相対（例: contact/index.html のディレクトリなら contact/）
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const raw = process.argv.slice(2);
const skipBuild = raw.includes('--skip-build');
const paths = raw.filter((a) => a !== '--skip-build');

if (!paths.length) {
  console.error(`変更したページだけ送るデプロイ（--only）。パスを指定してください。

  npm run deploy -- contact/,about/,stages/index.html
  npm run deploy -- --skip-build stages/index.html

  全体反映: npm run deploy:sync  ／  HTML だけ全件: npm run deploy:html`);
  process.exit(1);
}

const only = paths.join(',');
const ftpArgs = [
  'scripts/deploy-ftp.mjs',
  '--no-archive',
  '--skip-blog-images',
  '--force',
  '--only',
  only,
];
if (skipBuild) ftpArgs.push('--skip-build');

const r = spawnSync('node', ftpArgs, {
  cwd: repoRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(r.status ?? 1);
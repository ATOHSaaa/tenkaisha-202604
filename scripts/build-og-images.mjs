#!/usr/bin/env node
/** 共通 OGP（ogp.svg / ogp.png）を生成する */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { buildOgImageSvg } from './lib/og-image-svg.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

async function main() {
  const svg = buildOgImageSvg('転回社', 'brand');
  const outSvg = join(repoRoot, 'public/images/ogp.svg');
  const outPng = join(repoRoot, 'public/images/ogp.png');
  writeFileSync(outSvg, svg, 'utf8');
  await sharp(Buffer.from(svg), { density: 200 })
    .resize(1200, 630)
    .png({ compressionLevel: 9 })
    .toFile(outPng);
  console.log('ogp:', outPng);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
/** Astro experimental.incrementalBuild 用の cacheKey 生成 */

import { getCollection } from 'astro:content';
import {
  getJuniorClassDiaryEntries,
  getSortedBlogEntries,
} from './blog-archive';
import { getClassEntries } from './classes-content';
import { getSchoolEntries } from './school-content';

type DigestEntry = { digest: string };

/** コンテンツコレクション1件 → cacheKey */
export function entryDigestKey(entry: DigestEntry): string {
  return String(entry.digest);
}

/** 一覧ページなど、複数エントリの digest をまとめた cacheKey */
export function collectionDigestKey(
  entries: DigestEntry[],
  scope: string,
  extra = '',
): string {
  const digests = entries.map((e) => e.digest).join('\0');
  return extra ? `${scope}:${extra}:${digests}` : `${scope}:${digests}`;
}

export async function homeIndexCacheKey(): Promise<string> {
  const [stages, news, blog, school, classes] = await Promise.all([
    getCollection('stages'),
    getCollection('news'),
    getCollection('blog'),
    getCollection('school'),
    getCollection('classes'),
  ]);
  return collectionDigestKey(
    [...stages, ...news, ...blog, ...school, ...classes],
    'home-index',
  );
}

export async function blogArchiveIndexCacheKey(): Promise<string> {
  const entries = await getSortedBlogEntries();
  return `${collectionDigestKey(entries, 'blog-list')}:p1`;
}

export async function juniorArchiveIndexCacheKey(): Promise<string> {
  const entries = await getJuniorClassDiaryEntries();
  return `${collectionDigestKey(entries, 'blog-junior-list')}:p1`;
}

export async function newsIndexCacheKey(): Promise<string> {
  const entries = await getCollection('news');
  return collectionDigestKey(entries, 'news-index');
}

export async function stagesIndexCacheKey(): Promise<string> {
  const entries = await getCollection('stages');
  return collectionDigestKey(entries, 'stages-index');
}

export async function schoolIndexCacheKey(): Promise<string> {
  const entries = (await getSchoolEntries()).filter((e) => e.data.page);
  return collectionDigestKey(entries, 'school-index');
}

export async function classesIndexCacheKey(): Promise<string> {
  const entries = await getClassEntries();
  return collectionDigestKey(entries, 'classes-index');
}

/** 静的データ中心。site / member-profiles の変更は依存グラフで無効化される */
export function membersIndexCacheKey(): string {
  return 'members-index';
}
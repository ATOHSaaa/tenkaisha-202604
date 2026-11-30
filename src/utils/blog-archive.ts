import { getCollection, type CollectionEntry } from 'astro:content';

export const BLOG_PAGE_SIZE = 10;

/** content/blog のファイル名 `YYYY-MM-DD-スラッグ` の日付部分 */
const BLOG_ENTRY_ID_PREFIX = /^\d{4}-\d{2}-\d{2}-(.+)$/;

export type BlogEntry = CollectionEntry<'blog'>;

/** 公開 URL 用スラッグ（例: `2026-07-25-junior20260725` → `junior20260725`） */
export function blogEntryPublicSlug(entryId: string): string {
  const match = entryId.match(BLOG_ENTRY_ID_PREFIX);
  return match ? match[1] : entryId;
}

/** ブログ記事詳細のパス */
export function blogEntryHref(entryId: string): string {
  return `/blog/${blogEntryPublicSlug(entryId)}/`;
}

/** ルートの `slug` パラメータからコレクション ID を解決 */
export function resolveBlogEntryBySlug(
  slug: string,
  entries: BlogEntry[],
): BlogEntry | undefined {
  return entries.find((e) => blogEntryPublicSlug(e.id) === slug);
}

export async function getSortedBlogEntries(): Promise<BlogEntry[]> {
  return (await getCollection('blog')).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );
}

export function getBlogTotalPages(entryCount: number): number {
  return Math.max(1, Math.ceil(entryCount / BLOG_PAGE_SIZE));
}

export function paginateBlogEntries(entries: BlogEntry[], page: number) {
  const totalPages = getBlogTotalPages(entries.length);
  const currentPage = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (currentPage - 1) * BLOG_PAGE_SIZE;
  return {
    items: entries.slice(start, start + BLOG_PAGE_SIZE),
    currentPage,
    totalPages,
  };
}

/** 1ページ目は /blog/、2ページ目以降は /blog/page/N/ */
export function blogArchiveHref(page: number): string {
  if (page <= 1) return '/blog/';
  return `/blog/page/${page}/`;
}

/** ジュニアクラス稽古日誌（タイトルまたはタグで判定） */
export function isJuniorClassDiaryEntry(entry: BlogEntry): boolean {
  const title = entry.data.title ?? '';
  if (title.includes('ジュニアクラス稽古日誌')) return true;
  const tags = blogEntryTags(entry.data);
  if (!tags.includes('ジュニアクラス')) return false;
  return !title.includes('英語クラス') && !title.includes('英語演劇');
}

export async function getJuniorClassDiaryEntries(): Promise<BlogEntry[]> {
  const all = await getSortedBlogEntries();
  return all.filter(isJuniorClassDiaryEntry);
}

/** ジュニア稽古日誌一覧: /blog/junior/ */
export function juniorClassDiaryArchiveHref(page: number): string {
  if (page <= 1) return '/blog/junior/';
  return `/blog/junior/page/${page}/`;
}

/** 一覧用タグ（WP カテゴリー → tags、なければ category） */
export function blogEntryTags(data: BlogEntry['data']): string[] {
  const tags = data.tags?.map((t) => t.trim()).filter(Boolean);
  if (tags?.length) return tags;
  const category = data.category?.trim();
  return category ? [category] : [];
}

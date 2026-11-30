import { membersSectionPublished } from './site';

/** グローバルヘッダー用ナビ（主要下層ページ） */
export type SiteNavItem = { label: string; href: string };

/** base 除去済み pathname と nav の href が同一セクションか */
export function isSiteNavCurrent(currentPath: string, href: string): boolean {
  const base = href.replace(/\/$/, '') || '/';
  if (base === '/') return currentPath === '/' || currentPath === '';
  return currentPath === base || currentPath.startsWith(`${base}/`);
}

const siteHeaderNavAll: SiteNavItem[] = [
  { label: '公演・イベント', href: '/stages/' },
  { label: 'おしらせ', href: '/news/' },
  { label: '開講クラス', href: '/classes/' },
  { label: '劇団員紹介', href: '/members/' },
  { label: '演劇と教育', href: '/education/' },
  { label: '法人の方へ', href: '/for-organizations/' },
  { label: 'お問い合わせ', href: '/contact/' },
];

export const siteHeaderNav = siteHeaderNavAll.filter(
  (item) => item.href !== '/members/' || membersSectionPublished,
);

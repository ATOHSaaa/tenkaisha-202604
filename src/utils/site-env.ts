/** 本番公開サイト（https://tenkai.org）の production ビルドか */
export function isProductionTenkaiSite(): boolean {
  if (!import.meta.env.PROD) return false;
  const site = import.meta.env.SITE?.replace(/\/$/, '');
  return site === 'https://tenkai.org';
}
/** Google Analytics 4（本番 tenkai.org のみ。プレビュー・開発では読み込まない） */

import { isProductionTenkaiSite } from './site-env';

export const GA_MEASUREMENT_ID =
  import.meta.env.PUBLIC_GA_MEASUREMENT_ID?.trim() || 'G-W05ZZG166L';

export function isGaEnabled(): boolean {
  return isProductionTenkaiSite();
}
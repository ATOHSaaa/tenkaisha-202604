import type { APIRoute } from 'astro';
import { isProductionTenkaiSite } from '../utils/site-env';

export const GET: APIRoute = ({ site }) => {
  const isPublic = isProductionTenkaiSite();
  const sitemapUrl = site ? new URL('sitemap-index.xml', site).href : '';

  const body = isPublic
    ? `User-agent: *
Allow: /

Sitemap: ${sitemapUrl}
`
    : `User-agent: *
Disallow: /
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
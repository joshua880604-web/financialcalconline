import type { APIRoute } from 'astro';
import { appPath } from '../lib/paths';
import { recastUpdatedOn } from '../data/recast-content';
import { extraUpdatedOn } from '../data/extra-content';
import { refinanceUpdatedOn } from '../data/refinance-content';

const routes = [
  '/',
  '/mortgage/recast/',
  '/mortgage/extra-payments/',
  '/mortgage/refinance-break-even/',
  '/methodology/',
  '/about/',
  '/editorial-policy/',
];

const updatedPages: Record<string, string> = {
  '/mortgage/recast/': recastUpdatedOn,
  '/mortgage/extra-payments/': extraUpdatedOn,
  '/mortgage/refinance-break-even/': refinanceUpdatedOn,
  '/methodology/': '2026-12-08',
  '/about/': '2026-12-08',
  '/editorial-policy/': '2026-12-04',
};

export const GET: APIRoute = ({ site }) => {
  const entries = routes.map(route => `<url><loc>${new URL(appPath(route), site).href}</loc>${updatedPages[route] ? `<lastmod>${updatedPages[route]}</lastmod>` : ''}</url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};

import type { APIRoute } from 'astro';
import { appPath } from '../lib/paths';

const routes = [
  '/',
  '/mortgage/recast/',
  '/mortgage/extra-payments/',
  '/mortgage/refinance-break-even/',
  '/guides/recast-vs-extra-payments/',
  '/guides/refinance-break-even/',
  '/methodology/',
  '/about/',
];

export const GET: APIRoute = ({ site }) => {
  const entries = routes.map(route => `<url><loc>${new URL(appPath(route), site).href}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
};

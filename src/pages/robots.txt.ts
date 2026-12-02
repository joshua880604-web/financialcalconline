import type { APIRoute } from 'astro';
import { appPath } from '../lib/paths';

export const GET: APIRoute = ({ site }) => new Response(
  `User-agent: *\nAllow: /\nSitemap: ${new URL(appPath('/sitemap.xml'), site).href}\n`,
  { headers: { 'Content-Type': 'text/plain' } },
);

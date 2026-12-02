import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.SITE_URL || 'https://financialcalconline.com',
  base: process.env.BASE_PATH || '/',
  trailingSlash: 'always',
  redirects: {
    '/guides/recast-vs-extra-payments/': { status: 301, destination: '/mortgage/recast/' },
    '/guides/refinance-break-even/': { status: 301, destination: '/mortgage/refinance-break-even/' },
  },
  devToolbar: { enabled: false },
  server: { host: '0.0.0.0', port: 3000 },
});

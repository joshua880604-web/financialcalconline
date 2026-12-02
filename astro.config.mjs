import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://financialcalconline.com',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  server: { host: '0.0.0.0', port: 3000 },
});

import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';

export default defineConfig({
  // Netlify supplies the site address at build time.
  site: process.env.URL || 'http://localhost:4321',
  output: 'server',
  session: false,
  devToolbar: { enabled: false },
  adapter: netlify({ imageCDN: false }),
});

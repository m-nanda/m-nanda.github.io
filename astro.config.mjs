import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://m-nanda.github.io', // staging; fase domain: https://m-nanda.dev
  base: '/',
  redirects: { '/': '/home' },
  server: { port: 3000 }
});
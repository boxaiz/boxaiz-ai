import { defineConfig } from 'astro/config';

// Static output: the whole site is plain files uploaded to the Hostinger subdomain.
export default defineConfig({
  output: 'static',
  site: 'https://ai.boxaiz.com', // confirmed subdomain; nothing is deployed yet
  trailingSlash: 'ignore',
});

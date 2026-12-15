import { defineConfig } from 'vite';

// User site repo (evch1204.github.io) is served at https://evch1204.github.io/ — base must stay '/'.
// The site is one static index.html; images and the résumé live in public/ and are copied as-is.
export default defineConfig({
  base: '/',
});

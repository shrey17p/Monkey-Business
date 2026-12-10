import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    open: false,
    watch: {
      ignored: ['**/public/**', '**/*.crdownload', '**/*.tmp', '**/*.part']
    }
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    assetsInlineLimit: 0
  }
});

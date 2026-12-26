import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  plugins: [vue()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: '../dist/webview',
    emptyOutDir: true,
    lib: { entry: 'src/main.ts', formats: ['iife'], name: 'SalchichaRpg', fileName: () => 'index.js', cssFileName: 'index' },
  },
});

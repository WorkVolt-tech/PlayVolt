import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// three.js is most of the bundle and changes rarely, so it is cached separately from game code.
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'dist', chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules/three') ? 'three' : undefined } } } });

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'; import game from './package.json' with { type: 'json' };
// three.js is most of the bundle and changes rarely, so it is cached separately from game code.
export default defineConfig({ base: './', define: { __GAME_VERSION__: JSON.stringify(game.version) }, plugins: [react()], build: { outDir: 'dist', chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id: string) => id.includes('node_modules/three') ? 'three' : undefined } } } });

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'dist', rollupOptions: { input: { family: resolve(import.meta.dirname, 'index.html'), adult: resolve(import.meta.dirname, 'adult.html') } } } });

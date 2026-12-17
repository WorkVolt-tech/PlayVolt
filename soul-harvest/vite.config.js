import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Every Cloudflare deployment gets a unique version; the open page polls version.json and asks the player
// to refresh when a newer build is live (same pattern as Drop & Block and Pin & Spin — see ui/VersionAlert.jsx).
const version = `soul-harvest-${Date.now()}`;
const versionFile = () => ({
  name: 'soul-harvest-version-file',
  apply: 'build',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) + '\n' }); },
});
export default defineConfig({ base: './', build: { rollupOptions: { input: { game: fileURLToPath(new URL('./index.html', import.meta.url)), spriteExporter: fileURLToPath(new URL('./sprite-exporter.html', import.meta.url)) } } }, plugins: [versionFile()], define: { __APP_VERSION__: JSON.stringify(version) } });

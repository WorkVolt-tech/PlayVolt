import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname } from 'node:path'; import type { AddressInfo } from 'node:net';
const { chromium } = createRequire(import.meta.url)('playwright');
export const dist = new URL('../test-output/dist/', import.meta.url);
/** Serves the test build on loopback. */
export async function serve() { const type: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, s = createServer(async (q, r) => { const p = new URL(q.url!, 'http://x').pathname; try { const f = new URL('.' + (p === '/' ? '/index.html' : p), dist), d = await readFile(f); r.setHeader('content-type', type[extname(f.pathname)] ?? 'application/octet-stream'); r.end(d); } catch { r.statusCode = 404; r.end(); } }); await new Promise<void>(d => s.listen(0, '127.0.0.1', d)); return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}/`, close: () => s.close() }; }
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
/** Waits until the game runs. Someone new is asked who they are first: takes whoever is offered, or the people named. */
export async function playing(p: any, kin = '') {
  await p.waitForFunction(() => { const g = (window as any).__game; return document.querySelector('.create') || (g?.frames > 5 && g.hud?.b.k >= 0); }, null, { timeout: 40000 }); if (!(await p.isVisible('.create'))) return;
  if (kin) await p.click(`role=button[name="${kin}"]`); await p.click('.create footer .primary'); await p.waitForSelector('.create', { state: 'detached' }); await p.waitForFunction(() => (window as any).__game.frames > 5); await p.waitForTimeout(100);
}

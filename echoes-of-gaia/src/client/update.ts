// Notices when a newer version of the game is on the website. It never reloads by itself.
declare const __GAME_VERSION__: string | undefined;
export const VERSION = typeof __GAME_VERSION__ === 'string' ? __GAME_VERSION__ : 'dev';
/** Built files carry their content in their names, so a page that names other files is another version. Anything that is not our page says nothing. */
export const isNewer = (page: string, ours: readonly string[]) => ours.length > 0 && /assets\/index-[^"']+\.js/.test(page) && ours.some(f => !page.includes(f));
let found = false; const heard = new Set<() => void>();
export const updates = { ready: () => found, listen: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; } };
/** Looks now and then, and when the player comes back to the tab. */
export function watch(every = 5 * 60_000) {
  const ours = [...document.querySelectorAll('script[type=module][src],link[rel=stylesheet][href]')].map(e => (e.getAttribute('src') ?? e.getAttribute('href'))!.match(/assets\/.+$/)?.[0] ?? '').filter(Boolean); if (!ours.length) return; let last = Date.now();
  const look = async () => { if (found || document.visibilityState !== 'visible' || Date.now() - last < Math.min(every, 30_000) * 0.9) return; last = Date.now(); try { const r = await fetch(location.pathname, { cache: 'no-store' }); if (r.ok && isNewer(await r.text(), ours)) { found = true; for (const f of heard) f(); } } catch { /* offline: ask again later */ } };
  setInterval(look, every); document.addEventListener('visibilitychange', look); addEventListener('online', look);
}

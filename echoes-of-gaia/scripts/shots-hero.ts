// Pictures of creation, the tree and the hero pages at every size we check: node scripts/shots-hero.ts [width...]
import { launch, serve } from '../tests/browser-helpers.ts';
const O = new URL('../test-output/', import.meta.url).pathname, s = await serve(), b = await launch(), only = process.argv.slice(2).map(Number);
for (const [w, h] of [[1280, 720], [360, 640], [390, 844], [844, 390]]) {
  if (only.length && !only.includes(w)) continue; const p: any = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 })).newPage(); p.on('pageerror', (e: Error) => console.log(w, 'ERR', e.message)); p.on('console', (m: any) => { if (m.type() === 'error') console.log(w, 'CONSOLE', m.text().slice(0, 300)); });
  const snap = async (n: string) => { await p.waitForTimeout(250); await p.screenshot({ path: `${O}h-${n}-${w}.png` }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) console.log(w, n, 'wider than the screen by', over); };
  await p.goto(s.url); await p.click('text=Practice with everything'); await p.waitForSelector('.create', { timeout: 60000 }); await snap('create'); await p.click('role=button[name="Runesinger"]'); await snap('create2'); await p.click('text=Begin as'); await p.waitForSelector('.create', { state: 'detached' }); await p.waitForTimeout(200);
  await p.keyboard.press('t'); await p.waitForSelector('.tree'); await snap('tree'); await p.keyboard.press('Tab'); const id = await p.evaluate(() => { const n = [...document.querySelectorAll('g.notable')].find(q => q.textContent === 'Overflow')!; return Number((n as HTMLElement).dataset.node); }); console.log(w, 'Overflow is', id);
  await p.fill('.tree input', 'Overflow'); await snap('found'); const at = await p.evaluate((i: number) => { const r = document.querySelector(`[data-node="${i}"]>circle:not(.halo)`)!.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id); await p.mouse.click(at[0], at[1]); await snap('node'); await p.click('.node .primary'); await snap('taken'); await p.fill('.tree input', '');
  for (const t of ['Weapons', 'You', 'Magic']) { await p.click(`role=tab[name=/^${t}/]`); await snap(t.toLowerCase()); }
}
await b.close(); s.close();

// Pictures of the weapons page at every size we check, and of a master's golden edge: node scripts/shots-weapons.ts [width...]
import { launch, serve } from '../tests/browser-helpers.ts';
const O = new URL('../test-output/', import.meta.url).pathname, s = await serve(), b = await launch(), only = process.argv.slice(2).map(Number);
for (const [w, h] of [[1280, 720], [360, 640], [390, 844], [844, 390]]) {
  if (only.length && !only.includes(w)) continue; const p: any = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 })).newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e: Error) => console.log(w, 'ERR', e.message));
  const snap = async (n: string) => { await p.waitForTimeout(250); await p.screenshot({ path: `${O}w-${n}-${w}.png` }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) console.log(w, n, 'wider than the screen by', over); };
  await p.goto(s.url); await p.click('text=Practice with everything'); await p.waitForSelector('.create', { timeout: 60000 }); await p.click('.create footer .primary'); await p.click('.create footer .primary'); await p.waitForSelector('.create', { state: 'detached' }); await p.waitForTimeout(600);
  await p.evaluate(() => { const g = (window as any).__game, m = g.host.room.sim.players.get(0); m.b = { ...m.b, lv: 24, m: m.b.m.map((_: number, i: number) => i === 0 ? 30 : i === 5 ? 9 : i === 16 ? 12 : 3), n: [], w: [0, 16, 4] }; m.bag = [{ i: 900, b: 22 + 6, r: 2, lv: 12, u: 0, a: [], p: -1, g: [], k: 0 }]; }); await p.waitForTimeout(400);
  await p.keyboard.press('t'); await p.click('role=tab[name="Weapons"]'); await snap('main'); await p.click('.picks >> text=Greatsword'); await p.locator('.on-weapons .two>section h2').scrollIntoViewIfNeeded(); await snap('lag'); await p.locator('.parts').scrollIntoViewIfNeeded(); await snap('parts');
  if (w === 1280) {                                            // the gold is counted for real key presses, then held for the picture
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); await p.evaluate(() => { const g = (window as any).__game, was = g.gild; g.golds = 0; g.gild = function (...a: any[]) { g.golds++; g.lastGild = a[0]; return was.apply(this, a); }; });
    for (const [name, arm] of [['sword', 0], ['staff', 1], ['bow', 2]] as const) for (const rank of [29, 30]) {
      await p.evaluate(([a, r]: number[]) => { const g = (window as any).__game, m = g.host.room.sim.players.get(0); m.arm = a; m.b = { ...m.b, m: m.b.m.map(() => r) }; Object.assign(m, { x: 0, y: 5, fx: 1, fy: 0 }); g.golds = 0; }, [arm, rank]); await p.waitForTimeout(500);
      for (let k = 0; k < 14; k++) { await p.keyboard.down('j'); await p.waitForTimeout(60); await p.keyboard.up('j'); await p.waitForTimeout(120); } await p.waitForTimeout(700); console.log(name, 'mastery', rank, 'golden strikes', await p.evaluate(() => (window as any).__game.golds));
      if (rank === 30) { await p.evaluate(() => { const g = (window as any).__game; g.show = setInterval(() => { const m = g.host.net.me, y = g.host.world.height(m.x, m.y); g.gild(g.lastGild, false, m.x, y, m.y, 1, 0, 0); }, 60); }); await p.waitForTimeout(500); await p.screenshot({ path: `${O}w-gold-${name}.png`, clip: { x: 440, y: 180, width: 400, height: 320 } }); await p.evaluate(() => clearInterval((window as any).__game.show)); }
    }
  }
}
await b.close(); s.close();

// The hero in the game, facing all eight ways, for checking which hand holds the weapon: node scripts/shots-facing.ts [weapon index]
import { launch, playing, serve } from '../tests/browser-helpers.ts';
const O = new URL('../test-output/', import.meta.url).pathname, s = await serve(), b = await launch(), p: any = await (await b.newContext({ viewport: { width: 480, height: 270 } })).newPage(), w = Number(process.argv[2] ?? 0);
await p.goto(s.url); await p.click('text=Practice with everything'); await playing(p); await p.evaluate((w: number) => { const g = (window as any).__game, m = g.host.room.sim.players.get(0); m.b = { ...m.b, w: [w, (w + 1) % 18] }; g.view.cam.zoom = 3; g.view.cam.updateProjectionMatrix(); }, w);
for (const [i, [x, y]] of [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]].entries()) { await p.evaluate(([x, y]: number[]) => { const l = Math.hypot(x, y); Object.assign((window as any).__game.host.room.sim.players.get(0), { fx: x / l, fy: y / l, x: 0.5, y: 5 }); }, [x, y]); await p.waitForTimeout(450); await p.screenshot({ path: `${O}h-face${i}.png`, clip: { x: 160, y: 55, width: 160, height: 160 } }); }
await b.close(); s.close();

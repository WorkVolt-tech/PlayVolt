// Four independent WebSocket clients against the real Workers runtime, with injected latency and jitter.
import { Miniflare } from 'miniflare'; import WebSocket from 'ws'; import { readFileSync } from 'node:fs';
import { Prediction, type Full } from '../src/net/prediction.ts'; import { World } from '../src/sim/world.ts'; import { PROTOCOL, type Snap } from '../src/net/protocol.ts';
const mf = new Miniflare({ modules: true, script: readFileSync(new URL('../dist-server/worker.js', import.meta.url), 'utf8'), compatibilityDate: '2026-07-30', durableObjects: { ROOMS: 'WildRoom', HEROES: 'WildHero' }, bindings: { STATS: '1' } });
const url = (await mf.ready).toString(), sleep = (ms: number) => new Promise(r => setTimeout(r, ms)), one = Number(process.env.LAG ?? 60), jitter = Number(process.env.JITTER ?? 30), secs = 20;
let bad = 0; const ok = (n: string, v: unknown, x: unknown = '') => { console.log(v ? 'PASS' : 'FAIL', n, x); if (!v) bad++; };
interface C { ws: WebSocket; id: number; token: string; net?: Prediction; last?: Full; gone?: string; closed: boolean; bytes: number; n: number; acks: number[]; sent: Map<number, number> }
function client(code: string, name: string, token?: string): C {
  const c: C = { ws: new WebSocket(url.replace('http', 'ws') + 'room?code=' + code), id: -1, token: '', closed: false, bytes: 0, n: 0, acks: [], sent: new Map() }, tail = { up: 0, down: 0 }, line = { up: [] as (() => void)[], down: [] as (() => void)[] };
  const lag = (d: 'up' | 'down', f: () => void) => { const at = tail[d] = Math.max(tail[d], performance.now() + one + Math.random() * jitter); line[d].push(f); setTimeout(() => line[d].shift()!(), at - performance.now()); };   // in order, as a WebSocket delivers
  c.ws.on('open', () => c.ws.send(JSON.stringify({ t: 'join', v: PROTOCOL, name, token }))); c.ws.on('close', () => c.closed = true); c.ws.on('error', () => c.closed = true);
  c.ws.on('message', d => lag('down', () => { const m = JSON.parse(String(d)); if (m.t === 'seat') { c.id = m.id; c.token = m.token; c.net = new Prediction(new World(m.seed), b => { c.sent.set(b.at(-1)![0], performance.now()); lag('up', () => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify({ t: 'i', b })); }); }); } else if (m.t === 'gone') c.gone = m.why; else { c.bytes += String(d).length; c.n++; const s = c.sent.get(m.ack); if (s) { c.acks.push(performance.now() - s); c.sent.delete(m.ack); } c.net?.receive(m); c.last = c.net?.snaps.at(-1); } }));
  return c;
}
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0, make = async () => ((await (await mf.dispatchFetch(url + 'new', { method: 'POST' })).json()) as { code: string }).code;
const code = await make(), other = await make(); ok('rooms get distinct four-letter codes', /^[A-Z]{4}$/.test(code) && code !== other);
const lost = client('QQQQ', 'X'); const cs = ['Ada', 'Bo', '<b>Cy</b>', ''].map(n => client(code, n)), solo = client(other, 'Zed'); await sleep(900); ok('unknown code is refused, not created', lost.gone === 'missing');
const t0 = performance.now(); let ticks = 0, phase = 0; const token = cs[2].token, seat = cs[2].id;
while (performance.now() - t0 < secs * 1000) {
  for (const want = Math.floor((performance.now() - t0) * 0.06); ticks < want; ticks++) cs.forEach((c, i) => { if (c.net && c.ws.readyState === 1) c.net.tick(Math.sin(ticks / 200 + i * 0.2), Math.cos(ticks / 170 + i * 0.2) * 0.9, ticks % 40 < 2 ? 1 : ticks % 300 > 200 ? 4 : 0); });
  if (phase === 0 && ticks > secs * 25) { phase = 1; cs[2].ws.terminate(); } if (phase === 1 && ticks > secs * 25 + 60) { phase = 2; ok('others see a dropped player as away', cs[0].last!.aw.length === 1 && cs[0].last!.ps.length === 2, cs[0].last!.aw); cs[2] = client(code, 'ignored', token); }
  await sleep(4);
}
await sleep(500); const stat = await (await mf.dispatchFetch(url + 'room?code=' + code)).json() as Record<string, number>;
ok('dropped player came back to the same seat and name', cs[2].id === seat && cs[0].last!.ps.some(p => p[0] === seat && p[1] === 'bCy/b'), cs[0].last!.ps.map(p => p[1])); ok('blank name becomes Guest', cs[0].last!.ps.some(p => p[1] === 'Guest'));
let same = 0, diff = 0; for (const a of cs) for (const b of cs) if (a !== b) for (const s of a.net!.snaps) { const o = b.net!.snaps.find(q => q.tick === s.tick), v = s.ps.find(p => p[0] === b.id); if (o && v) { if (Math.hypot(o.me.x - v[2], o.me.y - v[3]) < 0.011 && o.me.hp === v[10]) same++; else diff++; } }
ok('all four agree on every position and health at the same tick', same > 150 && !diff, `${same} match, ${diff} differ`); ok('server keeps 60 ticks a second', Math.abs(stat.tick / ((performance.now() - t0 + 900) / 1000) - 60) < 3, stat);
ok('another room is separate', solo.last!.ps.length === 0 && solo.last!.me.name === 'Zed');
const fifth = client(code, 'Eve'); await sleep(500); ok('fifth player refused', fifth.gone === 'full');
const twin = client(code, 'x', cs[1].token); await sleep(500); ok('same seat opened elsewhere moves there, old tab is told', twin.id === cs[1].id && cs[1].gone === 'replaced' && cs[0].last!.ps.length === 3);
cs[3].ws.send('{"t":"leave"}'); await sleep(500); ok('leaving frees the seat at once', cs[0].last!.ps.length === 2 && cs[0].last!.aw.length === 0); const next = client(code, 'New'); await sleep(500); ok('the freed seat can be taken', next.id === cs[3].id);
next.ws.send('not json'); next.ws.send('null'); next.ws.send('{"t":"i","b":[[1e9,1,1,1]]}'); next.ws.send('{"t":"cmd","cmd":{"c":"travel","to":-1}}'); await sleep(300); ok('garbage messages do not disturb the room', !next.closed && cs[0].last!.tick > stat.tick); next.ws.send('x'.repeat(3000)); await sleep(300); ok('oversized message is cut off', next.closed);
for (const c of [cs[0], cs[1], cs[3]]) console.log(`     ack p50 ${pct(c.acks, 0.5).toFixed(0)} ms, p95 ${pct(c.acks, 0.95).toFixed(0)} ms, ${(c.bytes / 1024 / (c.n / 20)).toFixed(1)} KB/s down, largest correction ${c.net!.maxError.toFixed(3)} tiles`);
await mf.dispose(); process.exit(bad ? 1 : 0);

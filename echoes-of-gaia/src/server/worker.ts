// The public door to co-op: checks where a request comes from and how often, then hands it to a room.
// No accounts and no rewards here. Rooms and heroes keep themselves in Durable Object storage.
import { stub, type Env, type Limiter } from './runtime.ts';
export { WildRoom } from './wild-room.ts'; export { WildHero } from './hero.ts';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';                    // no I or O: they read as digits
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => LETTERS[b % LETTERS.length]).join('');
/** `*` stands for one name without dots, so a wildcard can never match somebody else's site. */
export const allowed = (list: string | undefined, origin: string | null) => !list || (!!origin && list.split(',').some(o => { const [a, b] = o.trim().split('*'); return b === undefined ? a === origin : origin.startsWith(a) && origin.endsWith(b) && /^[a-z0-9-]+$/.test(origin.slice(a.length, origin.length - b.length)); }));

export default { async fetch(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url), origin = req.headers.get('Origin'), ok = allowed(env.ALLOWED_ORIGINS, origin), who = req.headers.get('CF-Connecting-IP') ?? 'local';
  const cors = { 'Access-Control-Allow-Origin': ok && origin ? origin : 'null', Vary: 'Origin' }, often = async (l?: Limiter) => Boolean(l && !(await l.limit({ key: who })).success);
  if (!ok) return new Response('Origin not allowed', { status: 403 });
  if (url.pathname === '/new' && req.method === 'POST') {
    if (await often(env.NEW_ROOMS)) return new Response('Too many rooms', { status: 429, headers: cors });
    for (let k = 0; k < 6; k++) { const code = newCode(), visit = url.searchParams.get('visit') === '1' ? '&visit=1' : '', r = await stub(env.ROOMS, code).fetch('https://room/claim?code=' + code + visit); if (r.status === 201) return Response.json({ code }, { headers: cors }); }
    return new Response('Try again', { status: 503, headers: cors });
  }
  const code = url.searchParams.get('code') ?? '';
  if ((url.pathname !== '/room' && url.pathname !== '/look') || !/^[A-Z]{4}$/.test(code)) return new Response('Not found', { status: 404, headers: cors });
  if (await often(env.JOINS)) return new Response('Too many tries', { status: 429, headers: cors });       // also stops guessing codes
  if (url.pathname === '/look') { const r = await stub(env.ROOMS, code).fetch('https://room/look'); return Response.json(await r.json(), { headers: cors }); }
  return stub(env.ROOMS, code).fetch(req);
} };

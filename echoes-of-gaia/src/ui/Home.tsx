import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BRAND } from '../config/brand.ts'; import { LANDMARKS, ROADS, WORLD_SEED } from '../sim/atlas.ts'; import { World } from '../sim/world.ts'; import { DAY } from '../net/protocol.ts';
import { View } from '../client/view.ts'; import { store, type Active } from '../client/storage.ts'; import { createRoom } from '../net/hosts.ts';
import { cleanCode, countFound } from './logic.ts'; import { COOP_ERROR, COOP_KEPT, PITCH_LINE, placeHeld } from './copy.ts'; import { usePadMenu } from './usePadMenu.ts';
export const SERVER: string = import.meta.env.VITE_WILDREACH_SERVER ?? '';

/** The real game world behind the menu: a slow glide along the roads at dusk. */
function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const world = new World(WORLD_SEED); let ground = world.height(1, 3), view: View; try { view = new View(ref.current!, world, still); } catch { return; } view.setQuality(1);
    let raf = 0, last = performance.now(), u = 0, n = 0; const [a, b] = ROADS[0].map(i => LANDMARKS[i]), size = () => { view.resize(); n = 0; }; view.cut(1, 3); addEventListener('resize', size);
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; if (still && n > 2) return; n++; if (!still) u += dt * 0.7; const k = (1 - Math.cos(u / 60)) / 2, x = 1 + (b.x - a.x) * k, z = 3 + (b.y - a.y) * k; ground += (world.height(x, z) - ground) * Math.min(1, dt * 2); view.stream(x, z); view.render({ dt, now: t / 1000, x, z, y: ground, vx: 0, vz: 0, clock: DAY * 18.7 / 24, hurt: 0 }); };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); view.dispose(); };
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
type Tab = 'solo' | 'create' | 'join';
export function Home({ invite, play }: { invite: string; play: (a: Active) => void }) {
  const [save] = useState(store.loadSolo), [seat] = useState(store.seat), [hero] = useState(store.hero), [moving, setMoving] = useState(false), [tab, setTab] = useState<Tab>(invite ? 'join' : 'solo'), [name, setName] = useState(store.name), [code, setCode] = useState(invite), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sure, setSure] = useState(false);
  usePadMenu(true); const online = Boolean(SERVER);
  const fresh = () => { store.clearSolo(); play({ kind: 'solo' }); };
  const back = () => play({ kind: 'room', code: seat!.code, name: seat!.name });
  const enter = async (e?: FormEvent) => {
    e?.preventDefault(); if (busy) return; setError(''); if (tab === 'join' && code.length !== 4) { setError('A room code is four letters.'); return; }
    if (e && seat && !(tab === 'join' && code === seat.code)) { setMoving(true); return; }              // never leave a room without asking
    setBusy(true); store.setName(name.trim());
    try { const room = tab === 'join' ? code : await createRoom(SERVER); play({ kind: 'room', code: room, name: name.trim() || 'Guest' }); }
    catch (x) { setError((x as Error).message === 'slow down' ? COOP_ERROR.busy : COOP_ERROR.offline); setBusy(false); setMoving(false); }
  };
  return <main className="title"><Backdrop /><div className="title-body"><header><h1>{BRAND.title}</h1><p>{PITCH_LINE}</p></header>
    <section className="card">{online && seat && !moving && <button className="resume" onClick={back}>Return to room {seat.code}</button>}
      <div className="tabs" role="tablist" aria-label="How to play">{([['solo', 'Solo'], ['create', 'Create room'], ['join', 'Join room']] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setError(''); setSure(false); setMoving(false); }}>{t}</button>)}</div>
      {tab === 'solo' && <div className="pane">{save && !sure && <><button className="primary" onClick={() => play({ kind: 'solo' })}>Continue journey</button><p className="fine">{LANDMARKS[save.home].name}, {countFound(save.found)} of {LANDMARKS.length} places discovered</p><button className="quiet" onClick={() => setSure(true)}>Start a new journey</button></>}
        {save && sure && <><p>Starting again erases the journey saved on this device.</p><div className="pair"><button onClick={() => setSure(false)}>Keep it</button><button className="danger" onClick={fresh}>Erase and start</button></div></>}
        {!save && <><button className="primary" onClick={fresh}>Start journey</button><p className="fine">Saves on this device as you play. No account needed.</p></>}{!sure && <button className="quiet" onClick={() => play({ kind: 'solo', practice: true })}>Practice with everything unlocked</button>}</div>}
      {tab !== 'solo' && !online && <div className="pane"><p>Co-op rooms are built and tested, but this preview has no co-op server yet. Solo play is ready.</p></div>}
      {tab !== 'solo' && online && moving && <div className="pane"><p>{placeHeld(seat!.code)}</p><div className="pair"><button onClick={back}>Return to {seat!.code}</button><button className="primary" disabled={busy} onClick={() => void enter()}>{busy ? 'One moment' : tab === 'join' ? `Switch to ${code}` : 'Switch to a new room'}</button></div></div>}
      {tab !== 'solo' && online && !moving && <form className="pane" onSubmit={enter}>{tab === 'join' && <label>Room code<input className="code" value={code} onChange={e => setCode(cleanCode(e.target.value))} autoCapitalize="characters" autoComplete="off" spellCheck={false} inputMode="text" placeholder="ABCD" /></label>}<label>Your name<input value={name} onChange={e => setName(e.target.value.slice(0, 16))} autoComplete="nickname" placeholder="Guest" /></label><button className="primary" disabled={busy}>{busy ? 'One moment' : tab === 'join' ? 'Join room' : 'Create room'}</button><p className="fine">{hero ? `You play your co-op hero, level ${hero.lv}, from ${LANDMARKS[hero.home]?.name ?? LANDMARKS[0].name}. ` : 'Co-op starts a new hero, apart from your solo journey. '}{COOP_KEPT}</p></form>}
      {error && <p className="error" role="alert">{error}</p>}</section></div></main>;
}

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BRAND } from '../config/brand.ts'; import { LANDMARKS, ROADS, WORLD_SEED } from '../sim/atlas.ts'; import { World } from '../sim/world.ts'; import { DAY } from '../net/protocol.ts';
import { View } from '../client/view.ts'; import { portrait } from '../client/art/portrait.ts'; import { CLASSES, readLook } from '../sim/classes.ts'; import { armOf, lookOf } from '../sim/progress.ts'; import { HEROES, store, type Active } from '../client/storage.ts'; import { createRoom, isVisit } from '../net/hosts.ts';
import { trialSave } from '../sim/trial.ts'; import { PLACES_TOTAL, cleanCode, countFound } from './logic.ts'; import { COOP_ERROR, COOP_KEPT, DELVE, HERO_LIMIT, PITCH_LINE, STUDIO, placeHeld } from './copy.ts'; import { AccountPane, Who, useAccount } from './Account.tsx'; import { TitleUpdate, Version } from './Update.tsx'; import { Studio } from './Studio.tsx'; import { NEW_LOOK } from '../client/art/figure/choice.ts'; import { usePadMenu } from './usePadMenu.ts';
export const SERVER: string = import.meta.env.VITE_WILDREACH_SERVER ?? '';
/** The ready-made heroes are offered in previews and tests only. */
const TRIAL = Boolean(import.meta.env.VITE_WILDREACH_TRIAL);

/** The real game world behind the menu: a slow glide along the roads at dusk. */
function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; const world = new World(WORLD_SEED); let ground = world.height(1, 3), view: View; try { view = new View(ref.current!, world, still); } catch { return; } view.setQuality(1);
    let raf = 0, last = performance.now(), u = 0, n = 0; const [a, b] = ROADS[0].map(i => LANDMARKS[i]), size = () => { view.resize(); n = 0; }; view.cut(1, 3); addEventListener('resize', size);
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; if (still && n > 2) return; n++; if (!still) u += dt * 0.7; const k = (1 - Math.cos(u / 60)) / 2, x = 1 + (b.x - a.x) * k, z = 3 + (b.y - a.y) * k; ground += (world.height(x, z) - ground) * Math.min(1, dt * 2); view.stream(x, z); view.render({ dt, now: t / 1000, x, z, y: ground, vx: 0, vz: 0, clock: DAY * 18.7 / 24, hurt: 0, tick: 0, opened: 0 }); };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); view.dispose(); };
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
type Tab = 'solo' | 'create' | 'join';
interface Card { i: number; look: number; weapon: number; name: string; lv: number; where: string }
const classOf = (look: number) => look < 0 ? 'Traveller' : CLASSES[readLook(look)[0]].name, place = (i: number) => (LANDMARKS[i] ?? LANDMARKS[0]).name;
/** Everyone kept on this device, and a place for someone new. at: -1 when starting someone new. */
function Heroes({ cards, at, set, label }: { cards: Card[]; at: number; set: (i: number) => void; label: string }) {
  if (!cards.length) return null; const one = cards.find(c => c.i === at);
  return <div className="heroes"><div className="tiles" role="group" aria-label={label}>{cards.map(c => <button key={c.i} aria-pressed={at === c.i} aria-label={`${c.name}, level ${c.lv}`} onClick={() => set(c.i)}><img src={portrait(c.look, c.weapon)} alt="" draggable={false} /></button>)}{cards.length < HEROES && <button className="new" aria-pressed={at < 0} onClick={() => set(-1)}>New</button>}</div>
    <p>{one ? <><b>{one.name}, level {one.lv}</b><small>{one.where}</small></> : <><b>Someone new</b><small>You choose who they are when they arrive.</small></>}</p></div>;
}
export function Home({ invite, play }: { invite: string; play: (a: Active) => void }) {
  const [solos, setSolos] = useState(store.solos), [mates] = useState(store.heroes), pickFrom = (l: { i: number }[], n: number) => l.some(h => h.i === n) ? n : l[0]?.i ?? -1, [at, setAt] = useState(() => pickFrom(solos, store.last('solo'))), [mate, setMate] = useState(() => pickFrom(mates, store.last('coop'))), save = solos.find(h => h.i === at)?.save, [seat] = useState(store.seat), [moving, setMoving] = useState(false), [tab, setTab] = useState<Tab>(invite ? 'join' : 'solo'), [name, setName] = useState(store.name), [code, setCode] = useState(invite), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sure, setSure] = useState(false), /** Choosing a ready-made hero: for ourselves, for a new room, or for a friend's room. */ [visit, setVisit] = useState<null | 'solo' | 'new' | 'join'>(null), [trip] = useState(store.trip), [ready] = useState(() => CLASSES.map((c, k) => { const { b } = trialSave(k); return { k, name: c.name, look: lookOf(b), weapon: armOf(b, 0) }; }));
  const [studio, setStudio] = useState(false), [login, setLogin] = useState(false), me = useAccount(); useEffect(() => { if (me.state === 'in' && !store.name()) setName(me.name.slice(0, 16)); }, [me]);
  usePadMenu(true); const online = Boolean(SERVER);
  const go = (i: number) => { store.setLast('solo', i); play({ kind: 'solo', hero: i }); }, erase = () => { store.clearSolo(at); const l = store.solos(); setSolos(l); setAt(pickFrom(l, -1)); setSure(false); };
  const cards = solos.map(({ i, save: s }): Card => ({ i, look: lookOf(s.b), weapon: armOf(s.b, s.arm), name: classOf(lookOf(s.b)), lv: s.b.lv, where: `${place(s.home)}, ${countFound(s.found)} of ${PLACES_TOTAL} places discovered` })), friends = mates.map(({ i, hero: h }): Card => ({ i, look: h.look ?? -1, weapon: CLASSES[readLook(Math.max(0, h.look ?? 0))[0]].weapons[0], name: classOf(h.look ?? -1), lv: h.lv, where: place(h.home) }));
  const back = () => play({ kind: 'room', code: seat!.code, name: seat!.name, hero: seat!.hero ?? 0 });
  const failed = (x: unknown) => { setError((x as Error).message === 'slow down' ? COOP_ERROR.busy : COOP_ERROR.offline); setBusy(false); setMoving(false); }, rejoin = () => play({ kind: 'room', code: trip!.code, name: trip!.name, visit: trip!.visit, token: trip!.token });
  const enter = async (e?: FormEvent) => {
    e?.preventDefault(); if (busy) return; setError(''); if (tab === 'join' && code.length !== 4) { setError('A room code is four letters.'); return; }
    if (e && tab === 'join') {
      setBusy(true); let v: boolean; try { v = await isVisit(SERVER, code); } catch (x) { failed(x); return; } setBusy(false);
      if (v) { if (trip?.code === code) rejoin(); else setVisit('join'); return; }
    }
    if (e && seat && !(tab === 'join' && code === seat.code)) { setMoving(true); return; }              // never leave a room without asking
    setBusy(true); store.setName(name.trim()); const as = mate < 0 ? store.free('coop') : mate; store.setLast('coop', as);
    try { const room = tab === 'join' ? code : await createRoom(SERVER); play({ kind: 'room', code: room, name: name.trim() || 'Guest', hero: as }); }
    catch (x) { failed(x); }
  };
  /** Off with a ready-made hero. Our own heroes and rooms stay as they are. */
  const travel = async (k: number) => {
    if (busy) return; if (visit === 'solo') { play({ kind: 'solo', trial: k }); return; } setError(''); setBusy(true); store.setName(name.trim());
    try { play({ kind: 'room', code: visit === 'join' ? code : await createRoom(SERVER, true), name: name.trim() || 'Guest', visit: k }); } catch (x) { failed(x); }
  };
  if (NEW_LOOK && studio) return <Studio back={() => setStudio(false)} play={arm => play({ kind: 'solo', practice: true, arm })} />;
  return <main className="title"><Backdrop /><div className="title-body"><header><h1>{BRAND.title}</h1><p>{PITCH_LINE}</p></header>
    <section className="card">{login ? <AccountPane back={() => setLogin(false)} /> : <><TitleUpdate />{online && seat && !moving && <button className="resume" onClick={back}>Return to room {seat.code}</button>}{online && trip && !visit && !moving && <button className="resume" onClick={rejoin}>{DELVE.back(trip.code)}</button>}
      <div className="tabs" role="tablist" aria-label="How to play">{([['solo', 'Solo'], ['create', 'Create room'], ['join', 'Join room']] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setError(''); setSure(false); setMoving(false); setVisit(null); }}>{t}</button>)}</div>
      {visit && <div className="pane">{visit !== 'join' && online && <div className="pair" role="group" aria-label={DELVE.company}><button aria-pressed={visit === 'solo'} onClick={() => setVisit('solo')}>{DELVE.alone}</button><button aria-pressed={visit === 'new'} onClick={() => setVisit('new')}>{DELVE.friends}</button></div>}<p>{visit === 'join' ? DELVE.guest(code) : visit === 'new' ? DELVE.opens : DELVE.pick}</p>{visit === 'new' && <label>Your name<input value={name} onChange={e => setName(e.target.value.slice(0, 16))} autoComplete="nickname" placeholder="Guest" /></label>}<div className="tiles visit" role="group" aria-label={DELVE.pickLabel}>{ready.map(c => <button key={c.k} disabled={busy} onClick={() => void travel(c.k)}><img src={portrait(c.look, c.weapon)} alt="" draggable={false} /><small>{c.name}</small></button>)}</div>{visit !== 'solo' && <p className="fine">{DELVE.visit}</p>}<button onClick={() => { setVisit(null); setError(''); }}>Back</button></div>}
      {tab === 'solo' && !visit && <div className="pane">{NEW_LOOK && <button className="visit-in" onClick={() => setStudio(true)}>{STUDIO.open}</button>}{TRIAL && <button className="visit-in" onClick={() => setVisit('solo')}>{DELVE.look}</button>}<Heroes cards={cards} at={at} set={i => { setAt(i); setSure(false); }} label="Heroes on this device" />{save && sure ? <><p>This erases {cards.find(c => c.i === at)!.name}, level {save.b.lv}, from this device for good.</p><div className="pair"><button onClick={() => setSure(false)}>Keep them</button><button className="danger" onClick={erase}>Erase</button></div></>
          : <><button className="primary" onClick={() => go(save ? at : store.free('solo'))}>{save ? 'Continue journey' : 'Start journey'}</button>{!save && <p className="fine">Saves on this device as you play. No account needed.</p>}{cards.length >= HEROES && <p className="fine">{HERO_LIMIT}</p>}<div className="under"><button className="quiet" onClick={() => play({ kind: 'solo', practice: true })}>Practice with everything unlocked</button>{save && <button className="quiet" onClick={() => setSure(true)}>Erase this hero</button>}</div></>}</div>}
      {tab !== 'solo' && !online && <div className="pane"><p>Co-op rooms are built and tested, but this preview has no co-op server yet. Solo play is ready.</p></div>}
      {tab !== 'solo' && online && !visit && moving && <div className="pane"><p>{placeHeld(seat!.code)}</p><div className="pair"><button onClick={back}>Return to {seat!.code}</button><button className="primary" disabled={busy} onClick={() => void enter()}>{busy ? 'One moment' : tab === 'join' ? `Switch to ${code}` : 'Switch to a new room'}</button></div></div>}
      {tab !== 'solo' && online && !visit && !moving && <form className="pane" onSubmit={enter}><Heroes cards={friends} at={mate} set={setMate} label="Your co-op heroes" />{tab === 'join' && <label>Room code<input className="code" value={code} onChange={e => setCode(cleanCode(e.target.value))} autoCapitalize="characters" autoComplete="off" spellCheck={false} inputMode="text" placeholder="ABCD" /></label>}<label>Your name<input value={name} onChange={e => setName(e.target.value.slice(0, 16))} autoComplete="nickname" placeholder="Guest" /></label><button className="primary" disabled={busy}>{busy ? 'One moment' : tab === 'join' ? 'Join room' : 'Create room'}</button><p className="fine">{friends.length ? '' : 'Co-op starts a new hero, apart from your solo journeys. '}{COOP_KEPT}</p></form>}
      {error && <p className="error" role="alert">{error}</p>}<Who open={() => setLogin(true)} /><Version /></>}</section></div></main>;
}

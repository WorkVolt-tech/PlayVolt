import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Game } from '../client/game.ts'; import { store, type Active, type Options } from '../client/storage.ts'; import { OnlineHost, SoloHost, type Status } from '../net/hosts.ts'; import { CAPACITY } from '../net/protocol.ts'; import { LANDMARKS } from '../sim/atlas.ts';
import { SERVER } from './Home.tsx'; import { CONTROLS, RULES, STATUS } from './copy.ts'; import { clockText, showStamina } from './logic.ts'; import { TouchControls } from './TouchControls.tsx'; import { WorldMap, paintAhead } from './WorldMap.tsx'; import { usePadMenu } from './usePadMenu.ts';
type Tab = 'map' | 'info' | 'room';
export function Play({ active, exit, retry }: { active: Active; exit: () => void; retry: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), layer = useRef<HTMLDivElement>(null), [game, setGame] = useState<Game | null>(null), [status, setStatus] = useState<Status>(active.kind === 'solo' ? 'ready' : 'connecting'), [ready, setReady] = useState(false), [menu, setMenu] = useState<Tab | null>(null), [cut, setCut] = useState(0), [broken, setBroken] = useState(false), menuRef = useRef(menu); menuRef.current = menu;
  useEffect(() => {
    let g: Game;
    try {
      const host = active.kind === 'solo' ? new SoloHost(store.loadSolo()) : new OnlineHost(SERVER, active.code, active.name, active.token ?? '', token => { store.setActive({ ...active, token }); store.setSeat({ code: active.code, name: active.name, token, at: Date.now() }); });
      host.onStatus = s => { setStatus(s); if (s === 'missing') { store.setSeat(null); store.setActive(null); } if (s === 'full') store.setActive(null); }; g = new Game(canvas.current!, layer.current!, host, store.options());
    } catch (e) { console.error(e); setBroken(true); return; }
    g.onReady = () => setReady(true); g.onCut = () => setCut(n => n + 1); g.input.onMenu = () => setMenu(m => m ? null : 'info'); g.input.onMap = () => setMenu(m => m === 'map' ? null : 'map'); g.onWay = () => { const h = g.hud; if (h && (g.host.net.me!.ways & g.host.net.me!.ways - 1)) setTimeout(() => setMenu(m => m ?? 'map'), 700); };
    setGame(g); const ahead = setInterval(() => { if (!menuRef.current && paintAhead()) clearInterval(ahead); }, 50); if (import.meta.env.VITE_WILDREACH_TEST) (window as unknown as { __game: Game }).__game = g;
    return () => { clearInterval(ahead); g.close(false); };
  }, [active]);
  useEffect(() => { game?.setMenu(menu !== null); if (menu === null) (document.activeElement as HTMLElement | null)?.blur(); }, [game, menu]);
  const hud = useSyncExternalStore(useCallback((f: () => void) => game ? game.subscribe(f) : () => {}, [game]), () => game?.hud ?? null), close = useCallback(() => setMenu(null), []);
  const leave = () => { game!.close(true); store.setActive(null); if (active.kind === 'room') store.setSeat(null); exit(); }, note = STATUS[status], stopped = status === 'lost' || status === 'full' || status === 'missing' || status === 'replaced', back = () => { store.setActive(null); exit(); };
  const use = hud?.help ? 'Help' : hud && hud.at >= 0 ? hud.ways & 1 << hud.at ? 'Rest' : 'Touch' : null;
  usePadMenu(menu !== null || stopped || broken, menu ? close : undefined);
  return <div className="play"><canvas ref={canvas} className="stage" aria-label="Game world" /><div ref={layer} className="layer" aria-hidden="true" /><div key={cut} className={cut || ready ? 'veil out' : 'veil'} />
    {hud && !stopped && menu === null && <div className="hud">
      <div className="vitals"><div className="bar hp" role="meter" aria-label="Health" aria-valuenow={hud.hp} aria-valuemin={0} aria-valuemax={hud.maxHp}><i style={{ width: hud.hp / hud.maxHp * 100 + '%' }} /><span>{hud.hp}</span></div>{showStamina(hud.sta) && <div className={'bar sta' + (hud.winded ? ' winded' : '')}><i style={{ width: hud.sta + '%' }} /></div>}<p className="where">{hud.region} <time>{clockText(hud.hour)}</time></p>
        {(hud.party.length > 0 || hud.away.length > 0) && <ul className="party">{hud.party.map(p => <li key={p.id} data-c={p.id % 4} className={p.down ? 'fallen' : undefined}>{p.name}{p.down && ', needs help'}<i style={{ width: p.hp + '%' }} /></li>)}{hud.away.map((n, i) => <li key={'a' + i} className="away">{n}, away</li>)}</ul>}</div>
      <div className="top-buttons"><button onClick={() => setMenu('map')}>Map</button><button onClick={() => setMenu('info')}>Menu</button></div>
      {hud.toast && <div className="toast" key={hud.toast.id} role="status"><small>{hud.toast.sub}</small><strong>{hud.toast.title}</strong></div>}
      {use !== null && hud.device !== 'touch' && <div className="prompt"><kbd>{hud.device === 'pad' ? 'Y' : 'E'}</kbd> {use === 'Help' ? `Hold to help ${hud.help}` : use === 'Rest' ? 'Rest and travel' : 'Touch the waystone'}</div>}
      {hud.act === 'down' && <div className="prompt">{hud.waiting ? `You fell. A friend can help you up, or hold attack to wake at ${LANDMARKS[hud.home].name}` : `You fell. Waking at ${LANDMARKS[hud.home].name}`}</div>}{hud.stats && <p className="stats">{hud.stats}</p>}
      {game && hud.device === 'touch' && <TouchControls game={game} use={use} />}</div>}
    {game && hud && menu && !stopped && <Menu game={game} hud={hud} tab={menu} setTab={setMenu} active={active} leave={leave} />}
    {(broken || (note && (status !== 'ready'))) && <div className={'notice' + (status === 'reconnecting' ? ' slim' : '')} role="status"><strong>{broken ? 'This device could not start the 3D view' : note![0]}</strong><p>{broken ? 'Try updating your browser, or turn on hardware acceleration in its settings.' : note![1]}</p>{(stopped || broken) && <div className="pair"><button onClick={back}>Back to menu</button>{(status === 'lost' || status === 'replaced') && <button className="primary" onClick={retry}>{status === 'lost' ? 'Try again' : 'Play here instead'}</button>}</div>}</div>}
  </div>;
}

function Menu({ game, hud, tab, setTab, active, leave }: { game: Game; hud: NonNullable<Game['hud']>; tab: Tab; setTab: (t: Tab | null) => void; active: Active; leave: () => void }) {
  const box = useRef<HTMLDivElement>(null), solo = active.kind === 'solo'; useEffect(() => { box.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus(); }, []);
  return <div className="sheet" role="dialog" aria-modal="true" aria-label="Game menu" ref={box}><div className="tabs" role="tablist"><button role="tab" aria-selected={false} onClick={() => setTab(null)}>Game</button>{([['map', 'Map'], ['info', 'Info'], ['room', solo ? 'Journey' : 'Room']] as const).map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
    <div className="sheet-body">{tab === 'map' && <WorldMap game={game} hud={hud} onTravel={to => { game.command({ c: 'travel', to }); setTab(null); }} />}{tab === 'info' && <Info game={game} hud={hud} />}{tab === 'room' && <Room game={game} hud={hud} active={active} close={() => setTab(null)} leave={leave} />}</div></div>;
}
function Info({ game, hud }: { game: Game; hud: NonNullable<Game['hud']> }) {
  const [opts, setOpts] = useState(store.options), set = (o: Partial<Options>) => { const n = { ...opts, ...o }; setOpts(n); store.setOptions(n); game.setOptions(n); };
  return <div className="info"><section><h2>Controls</h2><dl>{CONTROLS[hud.device].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>
    <section><h2>Settings</h2><label className="row">Picture quality<select value={String(opts.quality)} onChange={e => set({ quality: e.target.value === 'auto' ? 'auto' : Number(e.target.value) as 0 | 1 | 2 })}><option value="auto">Automatic</option><option value="2">High</option><option value="1">Medium</option><option value="0">Low</option></select></label><label className="row">Show frame rate<input type="checkbox" checked={opts.stats} onChange={e => set({ stats: e.target.checked })} /></label><details><summary>How to play</summary><ul>{RULES.map(r => <li key={r}>{r}</li>)}</ul></details><p className="fine">Sword mastery {hud.mastery}</p></section></div>;
}
function Room({ game, hud, active, close, leave }: { game: Game; hud: NonNullable<Game['hud']>; active: Active; close: () => void; leave: () => void }) {
  const [said, setSaid] = useState(''), solo = active.kind === 'solo', fight = game.inFight(), link = solo ? '' : `${location.origin}${location.pathname}?room=${active.code}`;
  const copy = async (text: string, ok: string) => { try { await navigator.clipboard.writeText(text); setSaid(ok); } catch { setSaid('Copying is blocked here. Press and hold the code to copy it.'); } };
  const invite = async () => { if (navigator.share && hud.device === 'touch') { try { await navigator.share({ url: link }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } } void copy(link, 'Invite link copied'); };
  return <div className="room">{active.kind === 'room' ? <><section><h2>Room code</h2><p className="big-code">{active.code}</p><div className="pair"><button onClick={() => copy(active.code, 'Code copied')}>Copy code</button><button className="primary" onClick={invite}>Invite friends</button></div><p className="fine" role="status">{said}</p></section><section><h2>Players {hud.party.length + hud.away.length + 1} of {CAPACITY}</h2><ul className="roster"><li>You</li>{hud.party.map(p => <li key={p.id}>{p.name}</li>)}{hud.away.map((n, i) => <li key={i} className="away">{n}, away</li>)}</ul></section></>
    : <section><h2>Your journey</h2><p>{hud.saved ? 'Saved on this device. Time stands still while this menu is open.' : 'This browser is blocking storage, so progress will be lost when you close the page.'}</p></section>}
    <section><h2>Stuck?</h2><button disabled={fight || hud.act !== 'idle'} onClick={() => { game.command({ c: 'recall' }); close(); }}>Return to {LANDMARKS[hud.home].name}</button>{fight && <p className="fine">You cannot return during a fight.</p>}</section><section><button className="danger" onClick={leave}>{solo ? 'Save and exit' : 'Leave room'}</button></section></div>;
}

// Choosing which key or button does what. Works with a keyboard and mouse, a controller or a finger.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTS, DEFAULTS, MOST, PAD_MENU, assign, changed, nameOf, padDown, padName, waiting, type Act, type Binds, type Kind } from '../client/binds.ts'; import type { Device } from '../client/input.ts'; import { ACTIONS, BINDS, controlsFor, labelsOf } from './copy.ts';
interface Wait { act: Act; slot: number }
const TABS = ['keys', 'pad', 'touch'] as const;
/** Lets go of the controller only once nothing is pressed any more, so the chosen button does not also act in the menu. */
const release = () => { if (padDown().size) requestAnimationFrame(release); else waiting.on = false; };
export function Controls({ device, cls, binds, set }: { device: Device; cls: number; binds: Binds; /** False when it could not be stored. */ set: (b: Binds) => boolean }) {
  const [tab, setTab] = useState<Device>(device), [wait, setWait] = useState<Wait | null>(null), [said, setSaid] = useState(''), [sure, setSure] = useState(false), list = useRef<HTMLDivElement>(null), [dodge, block] = labelsOf(cls);
  const name = (a: Act) => a === 'dodge' ? dodge : a === 'block' ? block : ACTIONS[a], kind: Kind = tab === 'pad' ? 'pad' : 'keys', slots = wait ? binds[kind][wait.act] : [], old = wait ? slots[wait.slot] : undefined, only = assignable(binds, kind, wait);
  const store = (b: Binds, text: string) => { setSaid(`${text} ${set(b) ? BINDS.saved : BINDS.unsaved}`); };
  const choose = (code: string) => {
    if (!wait) return; const r = assign(binds, kind, wait.act, wait.slot, code), who = name(wait.act); setWait(null);
    if ('no' in r) setSaid(r.no === 'last' ? BINDS.no.last(name(r.from!)) : BINDS.no[r.no]); else if (r.did === 'same') setSaid(BINDS.same); else store(r.binds, r.did === 'removed' ? BINDS.removed(who, nameOf(kind, code)) : BINDS.set(who, nameOf(kind, code, false, r.binds), r.from && name(r.from), r.got && nameOf(kind, r.got, false, r.binds)));
    const { act, slot } = wait; setTimeout(() => { const all = list.current?.querySelectorAll<HTMLElement>(`[data-act=${act}] button`); (all?.[slot < 0 ? all.length - 1 : slot] ?? all?.[0])?.focus(); });
  };
  const pick = useRef(choose); pick.current = choose; const stop = useCallback(() => { setWait(null); setSaid(''); }, []), shift = binds.pad.shift[0];
  useEffect(() => {
    if (!wait) return; waiting.on = true; const off = new AbortController(), o = { signal: off.signal, capture: true }, eat = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const down = (e: KeyboardEvent) => { eat(e); if (e.repeat) return; addEventListener('keyup', u => { if (u.code === e.code) eat(u); }, { capture: true, once: true }); if (e.code === 'Escape') stop(); else if (kind === 'keys') pick.current(e.code); };
    addEventListener('keydown', down, o); addEventListener('contextmenu', eat, o);
    // The next click is the choice, wherever it lands, except on Cancel. The click that follows it must not press anything.
    if (kind === 'keys') addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('[data-cancel]')) return; eat(e); const quiet = new AbortController(), q = { signal: quiet.signal, capture: true }; for (const t of ['mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu']) addEventListener(t, eat, q); setTimeout(() => quiet.abort(), 400); pick.current('Mouse' + e.button); }, o);
    let raf = 0, was: Set<number> | null = null, chord = false, held = false;
    const look = () => {
      raf = requestAnimationFrame(look); const now = padDown(), fresh = [...now].filter(b => was && !was.has(b)), s = Number(shift); if (!was) { was = now; return; } was = now;
      if (fresh.includes(PAD_MENU) || (kind === 'keys' && fresh.includes(1))) { stop(); return; } if (kind === 'keys') return;
      if (wait.act === 'shift') { if (fresh.length) pick.current(String(fresh[0])); return; }
      if (fresh.includes(s)) { held = true; chord = false; } const b = fresh.find(n => n !== s); if (b !== undefined) { chord = true; pick.current((now.has(s) ? 'm' : '') + b); return; }
      if (held && !now.has(s)) { held = false; if (!chord) pick.current(shift); }   // pressed alone
    };
    raf = requestAnimationFrame(look); return () => { off.abort(); cancelAnimationFrame(raf); release(); };
  }, [wait, kind, shift, stop]);
  return <section className="controls"><h2>Controls</h2><div className="tabs" role="tablist" aria-label="Controls for">{TABS.map(t => <button key={t} role="tab" aria-selected={tab === t} disabled={wait !== null} onClick={() => { setTab(t); setSaid(''); setSure(false); }}>{BINDS.tabs[t]}</button>)}</div>
    {tab === 'touch' ? <dl>{controlsFor(cls).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : <>
      <p className="fine">{BINDS.how[kind]}</p><div className="binds" ref={list}>{ACTS[kind].map(a => <div key={a} className="bind" data-act={a}><span>{name(a)}</span><div>{binds[kind][a].map((c, i) => { const now = wait?.act === a && wait.slot === i; return <button key={i} className={now ? 'on' : undefined} disabled={wait !== null && !now} aria-label={`${name(a)}: ${nameOf(kind, c)}. Change`} onClick={() => { setSaid(''); setWait({ act: a, slot: i }); }}>{now ? '…' : nameOf(kind, c)}</button>; })}
        {binds[kind][a].length < (a === 'shift' ? 1 : MOST) && <button className={'more' + (wait?.act === a && wait.slot < 0 ? ' on' : '')} disabled={wait !== null && !(wait.act === a && wait.slot < 0)} aria-label={`${name(a)}: ${BINDS.add}`} onClick={() => { setSaid(''); setWait({ act: a, slot: -1 }); }}>{wait?.act === a && wait.slot < 0 ? '…' : '+'}</button>}</div></div>)}</div>
      <p className="fine">{BINDS.hold} {kind === 'keys' ? BINDS.fixed.keys : BINDS.fixed.pad(padName(PAD_MENU))}</p>
      {changed(binds, kind) && !wait && (sure ? <><p>{BINDS.sure}</p><div className="pair"><button onClick={() => setSure(false)}>{BINDS.keep}</button><button className="danger" onClick={() => { setSure(false); store({ ...binds, [kind]: DEFAULTS[kind] }, BINDS.done); }}>{BINDS.reset[kind]}</button></div></> : <button onClick={() => setSure(true)}>{BINDS.reset[kind]}</button>)}
      <div className={'asking' + (wait || said ? '' : ' none')} role="status">{wait ? <><p>{BINDS.wait(kind, name(wait.act), old && only ? nameOf(kind, old) : null)}</p><button data-cancel="" onClick={stop}>{BINDS.cancel(kind, padName(PAD_MENU))}</button></> : <p>{said}</p>}</div></>}</section>;
}
/** Would pressing the same key again take it off? */
const assignable = (b: Binds, kind: Kind, w: Wait | null) => { const c = w ? b[kind][w.act][w.slot] : undefined; if (!w || !c) return false; const r = assign(b, kind, w.act, w.slot, c); return 'did' in r && r.did === 'removed'; };

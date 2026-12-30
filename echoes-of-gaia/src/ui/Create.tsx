import { useEffect, useRef, useState } from 'react';
import type { Game, Hud } from '../client/game.ts'; import { portrait } from '../client/art/portrait.ts'; import { skinOf } from '../client/art/people.ts'; import { weaponIcon } from '../client/art/icons.ts'; import { ATTRS, KIN, TONES, packLook } from '../sim/kin.ts'; import { ELEMENTS } from '../sim/skills.ts'; import { WEAPONS } from '../sim/weapons.ts'; import { MAX_LEVEL } from '../sim/progress.ts'; import { CREATE, beginAs } from './copy.ts'; import { Figure } from './Figure.tsx'; import { usePadMenu } from './usePadMenu.ts';
/** Attributes at the first level, and what they become. */
export function Growth({ kin }: { kin: number }) { const k = KIN[kin], end = k.base.map((n, i) => n + k.grow[i] * (MAX_LEVEL - 1)); return <dl className="growth">{ATTRS.map((a, i) => <div key={a} className={'at-' + i}><dt>{a}</dt><dd><span className="grow-bar"><i style={{ width: end[i] / 72 * 100 + '%' }} /><b style={{ width: k.base[i] / 72 * 100 + '%' }} /></span><small>{k.base[i]} to {Math.floor(end[i])}</small></dd></div>)}</dl>; }
/** Hair and colours, for a people already chosen. */
export function Dress({ kin, style, tone, set }: { kin: number; style: number; tone: number; set: (style: number, tone: number) => void }) {
  return <div className="dress"><div><h3>{CREATE.hair}</h3><div className="chips" role="group" aria-label={CREATE.hair}>{KIN[kin].styles.map((n, i) => <button key={n} aria-pressed={style === i} onClick={() => set(i, tone)}>{n}</button>)}</div></div>
    <div><h3>{CREATE.colours}</h3><div className="chips swatches" role="group" aria-label={CREATE.colours}>{Array.from({ length: TONES }, (_, i) => { const [skin, hair, coat] = skinOf(kin, i); return <button key={i} aria-label={`Colours ${i + 1}`} aria-pressed={tone === i} onClick={() => set(style, i)}><i style={{ background: skin }} /><i style={{ background: hair }} /><i style={{ background: coat }} /></button>; })}</div></div></div>;
}
/** Shown on arrival, before anything else: who is this hero? */
export function Create({ game, hud, done }: { game: Game; hud: Hud; done: () => void }) {
  const [kin, setKin] = useState(Math.max(0, hud.b.k)), [style, setStyle] = useState(0), [tone, setTone] = useState(0), [dir, setDir] = useState(0), [sent, setSent] = useState(false), box = useRef<HTMLDivElement>(null), K = KIN[kin], old = hud.b.lv > 1 && !hud.practice; usePadMenu(true);
  useEffect(() => { box.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); }, []);
  // The room decides. If it has not answered after a moment, the button works again.
  const begin = () => { setSent(true); game.command({ c: 'born', kin, style, tone }); setTimeout(() => { if (game.hud?.b.k === kin) done(); else setSent(false); }, game.host.code ? 900 : 60); };
  return <div className="sheet create" role="dialog" aria-modal="true" aria-label={CREATE.title} ref={box}><div className="create-body">
    <section className="look"><h2>{CREATE.title}</h2><p className="fine">{old ? CREATE.old : CREATE.lead}</p><div className="kins" role="group" aria-label="People">{KIN.map((k, i) => <button key={k.id} aria-pressed={kin === i} aria-label={k.name} onClick={() => { setKin(i); setStyle(0); setTone(0); }}><img src={portrait(packLook(i, 0, 0), k.start[0])} alt="" draggable={false} /></button>)}</div>
      <div className="stand"><button aria-label={CREATE.turn} onClick={() => setDir(d => (d + 7) % 8)}>◀</button><Figure look={packLook(kin, style, tone)} weapon={old ? hud.b.w[hud.arm] : K.start[0]} dir={dir} /><button aria-label={CREATE.turn + ' the other way'} onClick={() => setDir(d => (d + 1) % 8)}>▶</button></div></section>
    <section className="who"><h2>{K.name}</h2><p>{K.blurb}</p><Dress kin={kin} style={style} tone={tone} set={(s, t) => { setStyle(s); setTone(t); }} /><p><b>{K.gift[0]}.</b> {K.gift[1]}. {ELEMENTS[K.el].name} magic is awake from the start.</p><Growth kin={kin} />
      {!old && <p className="starts"><span>Starts with</span>{K.start.map(w => <span key={w}><img src={weaponIcon(w)} alt="" />{WEAPONS[w].name}</span>)}</p>}</section></div>
    <footer><p className="fine">{hud.practice ? 'You can try every people here.' : CREATE.fixed}</p><button className="primary" disabled={sent} onClick={begin}>{beginAs(K.name)}</button></footer></div>;
}

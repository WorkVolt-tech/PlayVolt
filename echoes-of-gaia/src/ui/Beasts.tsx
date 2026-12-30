import { useState } from 'react';
import type { Game, Hud } from '../client/game.ts'; import { beastFace } from '../client/art/portrait.ts'; import { stuffIcon } from '../client/art/icons.ts'; import { BEASTS } from '../client/art/creatures.ts';
import { CHARM0, affords } from '../sim/items.ts'; import { CHARMS, COATS, NAME_MAX, STABLE, TALENTS, kindOfPet, learned, petHp, type Pet } from '../sim/kin.ts'; import { xpNext } from '../sim/progress.ts';
import { KIN } from './copy.ts'; import { CostLine } from './Gear.tsx'; import { petState } from './logic.ts';
/** Companions: the one at our side and those in the stable. */
export function Beasts({ game, hud }: { game: Game; hud: Hud }) {
  const { pets, side } = hud, [id, setId] = useState(side || pets[0]?.i || 0), q = pets.find(p => p.i === id) ?? pets[0], list = [...pets].sort((a, b) => Number(b.i === side) - Number(a.i === side));
  return <div className="beasts"><section><h2>Companions <small>{pets.length} of {STABLE + 1}</small></h2>{list.length ? <div className="kennel">{list.map(p => <button key={p.i} className="pick" aria-pressed={p === q} onClick={() => setId(p.i)}><img src={beastFace(kindOfPet(p), p.c)} alt="" /><span>{p.n}<small>Level {p.lv}, {petState(p, side, hud.fall)}</small></span></button>)}</div> : <p>{KIN.none}</p>}
      <h2>Charms</h2><ul className="charms">{CHARMS.map((c, i) => <li key={c.name}><img src={stuffIcon(CHARM0 + i)} alt="" /><span><b>{hud.mats[CHARM0 + i]}</b> {c.name}<small>{KIN.most(c.most)}</small></span></li>)}</ul></section>
    {q ? <One key={q.i} game={game} hud={hud} q={q} /> : <section><details open><summary>How taming works</summary><ul className="how">{KIN.how.map(t => <li key={t}>{t}</li>)}</ul></details></section>}</div>;
}
function One({ game, hud, q }: { game: Game; hud: Hud; q: Pet }) {
  const kind = kindOfPet(q), here = q.i === hud.side, fallen = here && hud.fall > 0, full = petHp(q), top = q.lv >= hud.b.lv, [name, setName] = useState(q.n), [sure, setSure] = useState(false), fight = game.inFight(), no = !hud.town || fight || fallen, lone = here && hud.pets.length > STABLE;
  return <section className="one"><header><img src={beastFace(kind, q.c)} alt="" /><div><form onSubmit={e => { e.preventDefault(); game.command({ c: 'name', id: q.i, name }); (document.activeElement as HTMLElement | null)?.blur(); }}><input aria-label="Name" value={name} maxLength={NAME_MAX} onChange={e => setName(e.target.value)} />{name.trim() !== q.n && name.trim() !== '' && <button>Rename</button>}</form><p>{COATS[q.c]} {BEASTS[kind]}{q.s === 1 && ', a strong one'}, level {q.lv}</p></div></header>
    {fallen && <p className="warn" role="status">{KIN.fallen(q.n, hud.fall)}</p>}<p>{here ? `Health ${hud.vigor} of ${full}` : `Health ${full}`}. {top ? KIN.capped : `${xpNext(q.lv) - q.xp} experience to level ${q.lv + 1}.`}</p>
    <ul className="talents">{TALENTS[kind].map((t, n) => <li key={t.name} className={learned(q, n) ? undefined : 'shut'}><b>{t.name}</b><span>{learned(q, n) ? t.text : `${t.text}. At level ${t.lv}`}</span></li>)}</ul>
    <div className="deeds">{here ? <button disabled={no || lone} onClick={() => game.command({ c: 'side', id: 0 })}>Leave in the stable</button> : <button className="primary" disabled={no} onClick={() => game.command({ c: 'side', id: q.i })}>Take along</button>}<button className={sure ? 'danger' : undefined} disabled={no} onClick={() => sure ? game.command({ c: 'free', id: q.i }) : setSure(true)}>{sure ? `Really part with ${q.n}` : 'Set free'}</button></div>
    {!hud.town ? <p className="fine">{KIN.away}</p> : fight && <p className="fine">{KIN.fight}</p>}</section>;
}
export function Charms({ game, hud }: { game: Game; hud: Hud }) {
  return <div className="grades">{CHARMS.map((c, i) => <div key={c.name} className="pick charm"><img src={stuffIcon(CHARM0 + i)} alt="" /><span>{c.name}<small>{KIN.most(c.most)}. You have {hud.mats[CHARM0 + i]}</small></span><CostLine cost={c.cost} mats={hud.mats} /><button className="primary" disabled={!hud.town || !affords(hud.mats, c.cost)} aria-label={`Make a ${c.name}`} onClick={() => game.command({ c: 'charm', tier: i })}>Make</button></div>)}</div>;
}

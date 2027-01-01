// Shown once when a hero from an older version of the game is opened: what they kept and what is new.
import { useEffect, useRef } from 'react'; import type { Hud } from '../client/game.ts'; import { COMBOS, MOVES } from '../sim/styles.ts'; import { BACK } from './copy.ts'; import { usePadMenu } from './usePadMenu.ts';
export function Back({ hud, done }: { hud: Hud; done: (tree: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null), { b, grow, past } = hud; useEffect(() => { box.current?.querySelector<HTMLElement>('.primary')?.focus(); }, []); usePadMenu(true);
  return <div className="notice back" role="dialog" aria-modal="true" aria-label={BACK.title} ref={box}><strong>{BACK.title}</strong><p>{past < 12 ? BACK.free : past < 14 ? BACK.later : BACK.one}</p>
    <ul><li>{BACK.kept(b.lv)}</li>{b.k >= 0 && past > 3 && <li>{BACK.fights(MOVES[b.k].name, COMBOS[b.c].name)}</li>}{past > 13 && BACK.news.map(t => <li key={t}>{t}</li>)}{past === 14 && <li>{BACK.ranks}</li>}{grow > 0 && <li>{past < 14 ? BACK.points(grow) : BACK.left(grow)}</li>}{b.y === 1 && <li>{BACK.look}</li>}</ul>
    <div className="pair">{grow > 0 && <button onClick={() => done(false)}>{BACK.on}</button>}<button className="primary" onClick={() => done(grow > 0)}>{grow > 0 ? BACK.spend : BACK.on}</button></div></div>;
}

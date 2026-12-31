import { useState } from 'react';
import type { Game, Hud } from '../client/game.ts'; import { COMBOS, MOVES } from '../sim/styles.ts'; import { combosOf, growing, movesOf, openOf } from '../sim/progress.ts'; import { COMBO_NODES, MOVE_NODES, REGIONS, TREE, pathTo } from '../sim/tree.ts'; import { FOLK } from '../sim/folk.ts'; import { QUESTS } from '../sim/quests.ts'; import { ART } from './copy.ts';
/** Small signs, one for each move and combo, in the order of the lists. */
const SIGNS = {
  move: ['M5.5 12a7 7 0 1 1 2.6 5.4M4 17.6h4.6V22', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM8.5 11.5l2.6 2.6 4.6-5', 'M2.5 8c5-3 8 0 9.5 3.4C13.5 8 16.5 5 21.5 8c-.8 5-5 7-9.5 7s-8.7-2-9.5-7zM12 15v6', 'M10 6l-6 6 6 6M4 12h10M18 5v2M18 11v2M18 17v2', 'M4 5h16M4 19h16M5 12h12M13 8.5l4 3.5-4 3.5', 'M12 2.5l8 4.8v9.4l-8 4.8-8-4.8V7.3zM12 2.5v19M4 7.3l16 9.4M20 7.3L4 16.7', 'M3.5 13a5 5 0 1 1 5 5H21M17.5 14.5L21 18l-3.5 3.5'],
  combo: ['M3 6c9 0 9 12 18 12M3 18c9 0 9-12 18-12', 'M12 2.5c.6 4.5 5.5 6 5.5 11.5a5.5 5.5 0 0 1-11 0c0-2.2 1-3.5 2.2-4.6 0 2 .8 3.1 1.8 3.1 1.5-2.5.2-6 1.5-10z', 'M7 20V5M3 9l4-4 4 4M17 4v15M13 15l4 4 4-4', 'M9 18V6l10-2v12M9 18a2.5 2 0 1 1-5 0 2.5 2 0 0 1 5 0zM19 16a2.5 2 0 1 1-5 0 2.5 2 0 0 1 5 0z', 'M4 9l5 5M9.5 5l5 5M15 3.5l5 5M5 16l4.5 4.5M11 13l5 5M17 12.5l3.5 3.5', 'M3 9h11.5a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h7'],
} as const;
export type Of = keyof typeof SIGNS;
export const signOf = (of: Of, i: number) => SIGNS[of][i];
export const artOf = (of: Of, i: number) => of === 'move' ? MOVES[i] : COMBOS[i];
/** Can it be used, or where can it be learned? */
export function Learn({ hud, game, of, i }: { hud: Hud; game: Game; of: Of; i: number }) {
  const { b } = hud, known = (of === 'move' ? movesOf(b) : combosOf(b)).includes(i), now = (of === 'move' ? b.k : b.c) === i, node = (of === 'move' ? MOVE_NODES : COMBO_NODES)[i], needs = of === 'combo' ? COMBOS[i].needs : undefined;
  if (known) return <>{now ? <p className="fine on">{ART.now}</p> : game.inFight() ? <p className="fine">{ART.fight}</p> : <button className="primary" onClick={() => game.command({ c: of, n: i })}>{ART.use}</button>}{needs !== undefined && b.k !== needs && <p className="fine">{ART.needs(MOVES[needs].name)}</p>}</>;
  const by = of === 'move' ? QUESTS.find(q => q.art === i) : undefined, far = pathTo(openOf(b), b.n, node).length; return <p className="fine">{ART.learn(REGIONS[TREE[node].at].name, far, growing(b), by && FOLK[by.by!].name, by?.lv ?? 0)}</p>;
}
/** Everything of one kind, with the one in use marked. Those not learned yet can be read about too. */
export function Arts({ hud, game, of }: { hud: Hud; game: Game; of: Of }) {
  const { b } = hud, now = of === 'move' ? b.k : b.c, [pick, setPick] = useState(-1), at = pick < 0 ? now : pick, known = of === 'move' ? movesOf(b) : combosOf(b), A = artOf(of, at), list = of === 'move' ? MOVES : COMBOS;
  return <div className="arts"><h2>{ART.title[of]}</h2><div className="signs" role="group" aria-label={ART.title[of]}>{list.map((a, i) => <button key={a.name} aria-pressed={at === i} className={i === now ? 'on' : known.includes(i) ? undefined : 'shut'} aria-label={`${a.name}, ${i === now ? ART.now.toLowerCase() : known.includes(i) ? 'known' : 'not learned yet'}`} onClick={() => setPick(i)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={signOf(of, i)} /></svg><span>{a.name}</span></button>)}</div>
    <section className="art" aria-live="polite"><h3>{A.name}{of === 'move' && <small> {MOVES[at].kind}</small>}</h3><p>{A.text}.</p><Learn hud={hud} game={game} of={of} i={at} /></section></div>;
}

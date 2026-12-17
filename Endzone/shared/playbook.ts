import {DEFENSES,isDefense} from './simulation';
import type {Play} from './matchRoom';
import type {Attack} from './specialTeams';
export const playCategories={
 run:['inside-run','counter-run','end-around','jet-sweep','wildcat'],
 pass:['short-pass','play-action'],
 option:['rpo','read-option'],
 trick:['reverse','flea-flicker','halfback-pass','double-pass','hook-lateral','statue-of-liberty'],
 special:['punt','field-goal','fake-punt','fake-field-goal','kickoff','onside-kick','extra-point','two-point'],
 defense:DEFENSES
} as const satisfies Record<string,readonly Play[]>;
export type PlayCategory=keyof typeof playCategories;
export function categoryOf(play:Play):PlayCategory{
 return (Object.keys(playCategories) as PlayCategory[]).find(k=>(playCategories[k] as readonly Play[]).includes(play))??'special';
}
export function groupsFor(choices:readonly Play[]){
 return (Object.keys(playCategories) as PlayCategory[]).map(category=>({category,plays:choices.filter(p=>categoryOf(p)===category)})).filter(g=>g.plays.length);
}
export const isAttack=(p:Play):p is Attack=>!isDefense(p);

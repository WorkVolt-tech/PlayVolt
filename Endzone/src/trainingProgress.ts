/** Step 142 (owner: "how is it applied? when is it applied?"): what a player's next rating point brings, about how many
 * wins away it is, and who improved since the coach last looked. Mirrors endzone_train_ai_focus and endzone_match_xp. */
import {STARTER_COUNTS} from '../shared/coachRoster';
import type {Position} from '../shared/athleteProgress';
import {STATS,STAT_LABELS,type PlayerCard,type Stat} from './playerCard';
type Lang='en'|'fr';
type Growing={rating:number;position:Position;depth:number;growthXp?:number|null;pointCostXp?:number|null};
/** Whether the next rating point goes into his focus (+4 there) or is spread (+1 everywhere): the database's own limits. */
export function focusCounts(c:Pick<PlayerCard,'focus'|'stats'>,rating:number){
 if(!c.focus)return false;const off=(k:Stat)=>c.stats[k]-rating,f=off(c.focus);
 return f+3<=9&&rating+1+f+3<=99&&STATS.every(k=>k===c.focus||off(k)-1>=-15);
}
/** XP of a win as computer player: 100, plus his share of the snaps (a starter plays offence or defence, about half; kickers and backups few). */
export function winXp(p:Pick<Growing,'position'|'depth'>,boost:number){
 const base=100+(p.depth<=STARTER_COUNTS[p.position]&&p.position!=='K'&&p.position!=='P'?50:0);return base+Math.floor(base*boost/100);
}
export function nextPointLine(p:Growing,boost:number,card:Pick<PlayerCard,'focus'|'stats'>|undefined,lang:Lang){
 if(p.rating>=99||!p.pointCostXp)return '';
 const fr=lang==='fr',wins=Math.max(1,Math.ceil((p.pointCostXp-(p.growthXp??0))/winXp(p,boost)));
 const gain=!card?(fr?'+1 de note':'+1 rating'):focusCounts(card,p.rating)?`+4 ${fr?'en ':''}${STAT_LABELS[card.focus!][fr?1:0].toLowerCase()}`:fr?'+1 partout':'+1 in everything';
 return fr?`Environ ${wins} victoire${wins>1?'s':''} avant ${gain}`:`About ${wins} ${wins===1?'win':'wins'} until ${gain}`;
}
export type Seen={slot:number;name:string;rating:number;stats:Record<Stat,number>};
export type Improved={slot:number;name:string;from:number;to:number;gains:{stat:Stat;by:number}[]};
/** `kept` is the new baseline: men who improved keep their old numbers until the coach has read it; everyone else is up to date. */
export function compareSeen(old:readonly Seen[]|null,now:readonly Seen[]):{improved:Improved[];kept:Seen[]}{
 const improved:Improved[]=[];
 const kept=now.map(n=>{const o=old?.find(x=>x.slot===n.slot&&x.name===n.name);
  // His stats only move with his rating. Same rating: keep the old numbers, in case the new stats arrived before the new rating.
  if(!o||n.rating<o.rating)return n;if(n.rating===o.rating)return o;
  improved.push({slot:n.slot,name:n.name,from:o.rating,to:n.rating,gains:STATS.flatMap(stat=>n.stats[stat]>o.stats[stat]?[{stat,by:n.stats[stat]-o.stats[stat]}]:[])});return o;});
 return {improved,kept};
}
export function improvedLine(i:Improved,lang:Lang){
 const n=lang==='fr'?1:0,same=i.gains.length===STATS.length&&i.gains.every(g=>g.by===i.gains[0].by);
 const what=same?`+${i.gains[0].by} ${n?'partout':'in everything'}`:i.gains.map(g=>`+${g.by} ${STAT_LABELS[g.stat][n].toLowerCase()}`).join(', ');
 return `${i.name}${n?' : ':': '}${i.from} → ${i.to}${what?` (${what})`:''}`;
}
const KEY='endzone-training-seen:';
export function readSeen(user:string):Seen[]|null{
 try{const v=JSON.parse(localStorage.getItem(KEY+user)??'null');return Array.isArray(v)&&v.every(x=>x&&Number.isSafeInteger(x.slot)&&typeof x.name==='string'&&Number.isSafeInteger(x.rating)&&x.stats&&STATS.every(k=>Number.isSafeInteger(x.stats[k])))?v:null;}catch{return null;}
}
export function writeSeen(user:string,seen:readonly Seen[]){try{localStorage.setItem(KEY+user,JSON.stringify(seen));}catch{/* private browsing: no news, everything else works */}}

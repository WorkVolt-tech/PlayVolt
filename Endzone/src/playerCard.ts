/** Step 135 (owner: "I need to see the AI player stats, recommend what I want them to train"): words and rules of the player card. */
import type {Position} from '../shared/athleteProgress';
import type {PlayerStats} from '../shared/boxScore';
import {validPersonality,type Personality} from '../shared/personality';
import {validAttitude,type Attitude} from './attitude';
import {validEvolvingTraits,type EvolvingTrait} from '../shared/evolvingTraits';
type Lang='en'|'fr';
export const STATS=['speed','acceleration','strength','skill'] as const;
export type Stat=typeof STATS[number];
export type PlayerCard={slot:number;focus:Stat|null;/** How far the focus stat already is above his rating. */offset:number|null;age:number|null;stats:Record<Stat,number>;morale:number|null;personality:Personality;traits:EvolvingTrait[];/** Step 136; missing before that database step, null without an identity. */attitude?:Attitude|null};
export const STAT_LABELS:Record<Stat,[string,string]>={speed:['Speed','Vitesse'],acceleration:['Acceleration','Accélération'],strength:['Strength','Force'],skill:['Skill','Technique']};
/** What each position gets the most from in the match engine, and why. */
export const RECOMMENDED:Record<Position,[Stat,string,string]>={
 QB:['skill','reads the defence and throws better','lit la défense et lance mieux'],
 RB:['speed','gets away once he is through the line','s’échappe une fois la ligne passée'],
 FB:['strength','blocks and breaks tackles','bloque et brise les plaqués'],
 WR:['speed','gets away from his defender','se détache de son couvreur'],
 TE:['strength','blocks and breaks tackles','bloque et brise les plaqués'],
 OL:['strength','holds his blocks','tient ses blocs'],
 DL:['strength','gets off blocks and tackles','se défait des blocs et plaque'],
 LB:['skill','reads fakes and tackles better','lit les feintes et plaque mieux'],
 CB:['speed','stays with the receiver','reste avec le receveur'],
 S:['skill','reads fakes and tackles better','lit les feintes et plaque mieux'],
 K:['skill','kicks straighter','botte plus droit'],
 P:['strength','kicks further','botte plus loin']};
const whole=(v:unknown)=>Number.isSafeInteger(v);
export function validCards(v:unknown):PlayerCard[]|null{
 return Array.isArray(v)&&v.every(c=>c&&whole(c.slot)&&(c.focus===null||STATS.includes(c.focus))&&(c.offset===null||whole(c.offset))&&(c.age===null||whole(c.age))&&c.stats&&STATS.every(k=>whole(c.stats[k]))
  &&(c.morale===null||typeof c.morale==='number')&&validPersonality(c.personality)&&validEvolvingTraits(c.traits)&&(c.attitude==null||validAttitude(c.attitude)))?v as PlayerCard[]:null;
}
/** A rating point is +1 in all four stats; with a focus it is +4 in one, until that stat is 9 above his rating. */
export function focusLine(c:Pick<PlayerCard,'focus'|'offset'>,lang:Lang){
 const fr=lang==='fr';if(!c.focus)return fr?'Équilibré : +1 partout à chaque point de note.':'Balanced: +1 in everything with each rating point.';
 const name=STAT_LABELS[c.focus][fr?1:0].toLowerCase();
 if((c.offset??0)+3>9)return fr?`Spécialisation maximale en ${name} : il progresse de nouveau partout.`:`As specialised in ${name} as he can be: he now grows in everything again.`;
 return fr?`+4 en ${name} à son prochain point de note, rien ailleurs.`:`+4 ${name} with his next rating point, nothing elsewhere.`;
}
/** Players whose focus is not the recommended one, ready for endzone_set_training. */
export function toRecommend(cards:readonly PlayerCard[],positions:ReadonlyMap<number,Position>){
 return cards.flatMap(c=>{const p=positions.get(c.slot);return p&&c.focus!==RECOMMENDED[p][0]?[{slot:c.slot,focus:RECOMMENDED[p][0]}]:[];});
}
/** Career totals in one line; only what he actually did. */
export function totalsLine(s:PlayerStats|undefined,lang:Lang){
 if(!s)return '';
 const fr=lang==='fr',f=(n:number|undefined)=>(n??0).toLocaleString(fr?'fr-CA':'en-CA'),out:string[]=[],td=fr?'TD':'TD',yd=fr?'vg':'yd';
 if(s.attempts)out.push((fr?'Passes : ':'Passing: ')+`${f(s.completions)}/${f(s.attempts)}, ${f(s.passYards)} ${yd}, ${f(s.passTds)} ${td}, ${f(s.interceptionsThrown)} INT`);
 if(s.rushes)out.push((fr?'Courses : ':'Rushing: ')+`${f(s.rushes)}, ${f(s.rushYards)} ${yd}, ${f(s.rushTds)} ${td}`);
 if(s.catches)out.push((fr?'Réceptions : ':'Catches: ')+`${f(s.catches)}, ${f(s.receivingYards)} ${yd}, ${f(s.receivingTds)} ${td}`);
 if(s.tackles)out.push((fr?'Plaqués : ':'Tackles: ')+f(s.tackles));
 if(s.sacks)out.push('Sacks'+(fr?' : ':': ')+f(s.sacks));
 if(s.interceptions)out.push((fr?'Interceptions : ':'Interceptions: ')+f(s.interceptions));
 if(s.fieldGoals)out.push((fr?'Placements : ':'Field goals: ')+f(s.fieldGoals));
 if(s.returnTds)out.push((fr?'TD sur retour : ':'Return TDs: ')+f(s.returnTds));
 if(s.fumblesLost)out.push((fr?'Ballons perdus : ':'Fumbles lost: ')+f(s.fumblesLost));
 return out.join(' · ');
}

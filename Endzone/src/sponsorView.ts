/** Step 138: what a team still needs before a sponsor signs it, and where its wins come from. */
import type {ManufacturerId} from '../shared/equipment';
import type {Position} from '../shared/athleteProgress';
type Lang='en'|'fr';
export type TeamStanding={reputation:number|null;wins:number|null;coachWins?:number|null;cpuWins?:number|null};

/** "3 (3 against computer teams, 0 against coaches)"; just the number when the split is not known. */
export function winsLine(s:TeamStanding,lang:Lang):string{
 const total=String(s.wins??0);if(typeof s.cpuWins!=='number')return total;
 return total+(lang==='fr'?` (${s.cpuWins} contre l’ordinateur, ${s.coachWins??0} contre des entraîneurs)`:` (${s.cpuWins} against computer teams, ${s.coachWins??0} against coaches)`);
}
/** Why the offer can't be signed yet: each missing thing, or the running contract. Empty when nothing the team does is missing. */
export function missing(o:{minReputation:number;minWins:number},s:TeamStanding,active:boolean,lang:Lang):string{
 const fr=lang==='fr',rep=o.minReputation-(s.reputation??0),wins=o.minWins-(s.wins??0),parts:string[]=[];
 if(rep>0)parts.push(fr?`${rep} de réputation`:`${rep} reputation`);
 if(wins>0)parts.push(fr?`${wins} victoire${wins>1?'s':''}`:`${wins} win${wins>1?'s':''}`);
 if(parts.length)return (fr?'Il manque encore : ':'Still needed: ')+parts.join(fr?' et ':' and ');
 return active?(fr?'Votre contrat actuel doit d’abord prendre fin.':'Your current contract has to end first.'):'';
}
/** Step 141 (owner: "would be nice to see what they are offering... what they specialize in"): each maker's kind of gear, from
 * GEAR_CATALOG in shared/equipment.ts. `stats` and `players` are checked against that list in sponsorView.test.ts. */
export const SPONSOR_FOCUS:Record<ManufacturerId,{text:[string,string];stats:readonly string[];players:readonly Position[]|null}>={
 ironfield:{text:['Sturdy basics: durability, stamina and some speed. For every position.','Du solide : résistance, endurance et un peu de vitesse. Pour tous les postes.'],stats:['durability','stamina','speed'],players:null},
 gridline:{text:['All-round gear: a bit of durability, stamina and speed. For every position.','Équipement polyvalent : un peu de résistance, d’endurance et de vitesse. Pour tous les postes.'],stats:['durability','stamina','speed'],players:null},
 'velocity-forge':{text:['Speed and stamina. Best for running backs, receivers, tight ends, cornerbacks and safeties.','Vitesse et endurance. Idéal pour porteurs, receveurs, ailiers rapprochés, demis de coin et maraudeurs.'],stats:['speed','stamina'],players:['RB','WR','TE','CB','S']},
 'aegis-athletics':{text:['Protection: durability, so fewer injuries. For every position.','Protection : résistance, donc moins de blessures. Pour tous les postes.'],stats:['durability'],players:null},
 'apex-crown':{text:['Luxury gear with the biggest bonuses: speed, stamina, durability and quarterback passing.','Équipement de luxe aux plus gros bonus : vitesse, endurance, résistance et passes du quart-arrière.'],stats:['speed','stamina','durability','throwAccuracy'],players:null},
 pocketcraft:{text:['Passing and catching. Best for quarterbacks, receivers and tight ends.','Passes et attrapés. Idéal pour quarts-arrières, receveurs et ailiers rapprochés.'],stats:['throwAccuracy','catching'],players:['QB','WR','TE']},
 stonewall:{text:['Blocking and strength. Best for offensive and defensive linemen.','Blocage et force. Idéal pour les joueurs de ligne offensive et défensive.'],stats:['strength','passBlocking'],players:['OL','DL']},
 arcstrike:{text:['Kicking: distance and accuracy. For kickers and punters only.','Bottés : distance et précision. Pour botteurs et dégageurs seulement.'],stats:['kickPower','kickAccuracy'],players:['K','P']},
};
export function sponsorFocus(brand:string,lang:Lang):string{return Object.hasOwn(SPONSOR_FOCUS,brand)?SPONSOR_FOCUS[brand as ManufacturerId].text[lang==='fr'?1:0]:'';}

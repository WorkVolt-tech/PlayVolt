/** Step 138: what a team still needs before a sponsor signs it, and where its wins come from. */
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

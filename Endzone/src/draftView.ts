// Step 118: display helpers for the season draft (kept pure for tests).
import type {Rarity} from './scoutingView';
export type DraftPlayer={id:string;position:string;name:string;skinTone:string;age:number;rating:number;rarity:Rarity;stats:{speed:number;acceleration:number;strength:number;skill:number};growth:'C'|'B'|'A'|'S'|null;rookieCents:number};
export type DraftRight=DraftPlayer&{pick:number;leagueName:string};
export type DraftPick={pick:number;round:number;team:string;mine:boolean;made:boolean;passed:boolean;auto:boolean|null;player:{name:string;position:string;rating:number;rarity:Rarity}|null};
export type Draft={id:string;league:number;leagueName:string;status:'open'|'complete';currentPick:number;totalPicks:number;onClock:boolean;odds:{rare:number;epic:number;legendary:number};picks:DraftPick[];available:DraftPlayer[]};
export type DraftRoom={seesGrowth:boolean;draft:Draft|null;rights:DraftRight[]};

/** One line: where the draft stands for this coach. */
export function draftStatusLine(lang:'en'|'fr',d:Draft){
 const fr=lang==='fr',head=(fr?'Repêchage ':'')+d.leagueName+(fr?'':' draft');
 if(d.status==='complete')return head+' · '+(fr?'terminé':'complete');
 const mine=d.picks.filter(p=>p.mine&&!p.made).map(p=>p.pick);
 if(d.onClock)return head+' · '+(fr?'à vous de choisir (nº ':'you’re on the clock (#')+d.currentPick+')';
 return head+' · '+(fr?'choix nº ':'pick #')+d.currentPick+(mine.length?' · '+(fr?'votre prochain : nº ':'your next: #')+mine[0]:'');
}
/** One line per pick in the order list. */
export function pickLine(lang:'en'|'fr',p:DraftPick){
 const fr=lang==='fr',who=p.mine?(fr?'Vous':'You'):p.team;
 const what=p.passed?(fr?'passé':'passed'):p.player?p.player.name+' · '+p.player.position+' · '+p.player.rating+(p.mine&&p.auto?(fr?' (auto)':' (auto)'):''):(fr?'à venir':'to come');
 return '#'+p.pick+' '+who+' — '+what;
}
export function draftOddsLine(lang:'en'|'fr',d:Draft){
 const fr=lang==='fr',pct=(n:number)=>n.toLocaleString(fr?'fr-CA':'en-CA')+' %';
 return (fr?'Chances de la cuvée : Rare ':'Class odds: Rare ')+pct(d.odds.rare)+' · '+(fr?'Épique ':'Epic ')+pct(d.odds.epic)+' · '+(fr?'Légendaire ':'Legendary ')+pct(d.odds.legendary);
}

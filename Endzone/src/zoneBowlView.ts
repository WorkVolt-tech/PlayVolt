// Step 109: what the ZoneBowl season panel shows (plain functions, unit-tested).
export type ZbTeam={id:string;you:boolean;name:string;color:string;tier:number;coach?:string};
export type ZbFixture={matchId:string;round:number;playoffRound:1|2|null;home:ZbTeam;away:ZbTeam;homeSeed:number|null;awaySeed:number|null;status:'scheduled'|'locked'|'settled'|'void';score:{home:number;away:number}|null;yours:boolean;cpuMatchId:string|null};
export type ZbStanding={team:ZbTeam;seed:number;played:number;wins:number;losses:number;pf:number;pa:number};
export type ZbAwards={place:'champion'|'runner-up'|'semi-final'|null;prizeCents?:number;coachXp?:number;franchiseXp?:number;reputation?:number;rings?:number;athleteXp?:number;athletes?:number};
export type ZbTrophy={seasonId:string;opponent:string;score:{you:number;them:number};wonAt:string};
export type ZbSeason={seasonId:string;status:'regular'|'playoffs'|'complete'|'abandoned';round:number;coachTier:number;champion:ZbTeam|null;awards?:ZbAwards|null;league?:number;leagueName?:string;standings:ZbStanding[];fixtures:ZbFixture[]};
export type ZbLeague={league:number;name:string;tiers:[number,number];multiplier:number;open:boolean};
export type ZbOverview={season:ZbSeason|null;titles:number;tier:number;trophyCase?:{trophies:ZbTrophy[];rings:number};leagues?:ZbLeague[]};
type L='en'|'fr';

export const REGULAR_ROUNDS=7;
export function stageLabel(s:ZbSeason,lang:L){
 const fr=lang==='fr';
 if(s.status==='complete')return fr?'Saison terminée':'Season over';
 if(s.status==='abandoned')return fr?'Saison abandonnée':'Season abandoned';
 if(s.round<=REGULAR_ROUNDS)return fr?`Semaine ${s.round} sur ${REGULAR_ROUNDS}`:`Week ${s.round} of ${REGULAR_ROUNDS}`;
 return s.round===8?(fr?'Demi-finales':'Semi-finals'):'ZoneBowl';
}
/** The coach's game of the open round, if he still has to play it. */
export function nextGame(s:ZbSeason):ZbFixture|null{
 if(s.status!=='regular'&&s.status!=='playoffs')return null;
 return s.fixtures.find(f=>f.yours&&f.round===s.round&&(f.status==='scheduled'||f.status==='locked'))??null;
}
export const roundGames=(s:ZbSeason,round=s.round)=>s.fixtures.filter(f=>f.round===round);
/** Was the coach knocked out, or did he miss the playoffs? (null while still alive or before the playoffs) */
export function eliminated(s:ZbSeason):boolean{
 if(s.status==='regular')return false;
 const playoff=s.fixtures.filter(f=>f.playoffRound!==null);
 if(!playoff.some(f=>f.yours))return true;
 return playoff.some(f=>f.yours&&f.status!=='scheduled'&&f.status!=='locked'&&winnerOf(f)?.you===false);
}
export function winnerOf(f:ZbFixture):ZbTeam|null{
 if(f.status==='settled'&&f.score)return f.score.home>f.score.away?f.home:f.score.away>f.score.home?f.away:null;
 if(f.status==='void'||f.status==='settled')return (f.homeSeed??99)<=(f.awaySeed??99)?f.home:f.away;
 return null;
}
export function gameLine(f:ZbFixture,lang:L){
 const fr=lang==='fr',name=(t:ZbTeam)=>t.you?(fr?'Vous':'You'):t.name;
 const result=f.status==='settled'&&f.score?`${f.score.home}–${f.score.away}`:f.status==='void'?(fr?'annulé':'void'):f.status==='locked'?(fr?'en cours':'in progress'):(fr?'à jouer':'to play');
 return `${name(f.home)} vs ${name(f.away)} · ${result}`;
}
/** What the coach got for the season (Step 110), one line. */
export function awardsLine(a:ZbAwards|null|undefined,lang:L):string|null{
 if(!a||!a.place)return null;
 const fr=lang==='fr',money=new Intl.NumberFormat(fr?'fr-CA':'en-CA',{style:'currency',currency:'USD',maximumFractionDigits:0}).format((a.prizeCents??0)/100);
 const place=a.place==='champion'?(fr?'Champion':'Champion'):a.place==='runner-up'?(fr?'Finaliste':'Runner-up'):(fr?'Demi-finaliste':'Semi-finalist');
 const parts=[`${place}${fr?" : ":": "}${money}`,`+${a.coachXp} ${fr?'XP entraîneur':'coach XP'}`,`+${a.franchiseXp} ${fr?'XP franchise':'franchise XP'}`];
 if(a.reputation)parts.push(`+${a.reputation} ${fr?'réputation':'reputation'}`);
 if(a.place==='champion'){parts.push(fr?`${a.rings} bagues`:`${a.rings} rings`);if(a.athletes)parts.push(fr?`+${a.athleteXp} XP à ${a.athletes} athlète(s)`:`+${a.athleteXp} XP to ${a.athletes} athlete(s)`);}
 return parts.join(' · ');
}
const leagueNames:Record<string,string>={Development:'Développement',Bronze:'Bronze',Silver:'Argent',Gold:'Or',Platinum:'Platine',Elite:'Élite'};
export const leagueName=(name:string,lang:L)=>lang==='fr'?(leagueNames[name]??name):name;
/** "Silver · tiers 3–4 · rewards ×1" */
export function leagueLine(l:ZbLeague,lang:L){
 const fr=lang==='fr',t=l.tiers[0]===l.tiers[1]?`${fr?'niveau':'tier'} ${l.tiers[0]}`:`${fr?'niveaux':'tiers'} ${l.tiers[0]}–${l.tiers[1]}`;
 return `${leagueName(l.name,lang)} · ${t} · ${fr?'récompenses':'rewards'} ×${String(l.multiplier).replace('.',fr?',':'.')}`;
}
/** The league to suggest: the lowest open one that includes the coach's tier, else the highest open one. */
export function suggestedLeague(leagues:ZbLeague[],tier:number){
 const open=leagues.filter(l=>l.open);
 return (open.find(l=>tier>=l.tiers[0]&&tier<=l.tiers[1])??open.at(-1))?.league??null;
}
const errors:Record<string,[string,string]>={
 CPU_MATCH_OPEN:['Finish your open computer match first.','Terminez d’abord votre match contre l’ordinateur en cours.'],
 ROSTER_LOCKED:['Your roster is in another match right now.','Votre effectif joue déjà un autre match.'],
 ROUND_NOT_OPEN:['That game is not open yet.','Ce match n’est pas encore ouvert.'],
 LEAGUE_TOO_LOW:['Your team is too strong for that league.','Votre équipe est trop forte pour cette ligue.'],
 SEASON_OPEN:['You already have a season under way.','Vous avez déjà une saison en cours.'],
 FIXTURE_CLOSED:['That game is over.','Ce match est terminé.'],
};
export function zbError(message:string,lang:L){const e=errors[message];return e?e[lang==='fr'?1:0]:(lang==='fr'?'Action impossible.':'That did not work.');}

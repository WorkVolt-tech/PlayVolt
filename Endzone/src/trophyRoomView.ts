/** Step 113: Trophy room — every title a coach has won (ZoneBowl and coach-vs-coach leagues) and an athlete's rings. */
export type Trophy={kind:'zonebowl'|'league';seasonId:string;title:string|null;team:string;opponent:string;score:{you?:number;them?:number}|null;wonAt:string;rings:number};
export type AthleteRing={slot:number;player:string;position:string|null;team:string;kind:'zonebowl'|'league';title:string|null;wonAt:string};
export type TrophyCase={trophies:Trophy[];coachRings:number;athleteRings:AthleteRing[]};
type Lang='en'|'fr';

/** Only well-formed entries, newest first. */
export function validTrophyCase(v:unknown):TrophyCase|null{
 if(!v||typeof v!=='object')return null;const o=v as Record<string,unknown>;
 const trophies=(Array.isArray(o.trophies)?o.trophies:[]).filter((t):t is Trophy=>!!t&&typeof t==='object'&&((t as Trophy).kind==='zonebowl'||(t as Trophy).kind==='league')&&typeof (t as Trophy).seasonId==='string'&&typeof (t as Trophy).wonAt==='string');
 const athleteRings=(Array.isArray(o.athleteRings)?o.athleteRings:[]).filter((r):r is AthleteRing=>!!r&&typeof r==='object'&&typeof (r as AthleteRing).slot==='number'&&typeof (r as AthleteRing).wonAt==='string');
 const newest=<T extends {wonAt:string}>(a:T,b:T)=>b.wonAt.localeCompare(a.wonAt);
 return {trophies:[...trophies].sort(newest),coachRings:typeof o.coachRings==='number'?o.coachRings:0,athleteRings:[...athleteRings].sort(newest)};
}

/** "ZoneBowl · Elite" / "League title · Friday Night League". */
export function trophyName(t:{kind:'zonebowl'|'league';title:string|null},lang:Lang):string{
 if(t.kind==='zonebowl')return 'ZoneBowl'+(t.title?' · '+t.title:'');
 return (lang==='fr'?'Titre de ligue':'League title')+(t.title?' · '+t.title:'');
}

/** Final result line; a final decided without a score (voided no-contest) says so. */
export function finalLine(t:Trophy,lang:Lang):string{
 const fr=lang==='fr',vs=(fr?' contre ':' vs ')+t.opponent;
 if(typeof t.score?.you==='number'&&typeof t.score?.them==='number')return (fr?'Finale ':'Final ')+t.score.you+'–'+t.score.them+vs;
 return (fr?'Finale annulée, titre au meilleur classement':'Final voided, title to the higher seed')+vs;
}

export function roomSummary(c:TrophyCase,lang:Lang):string{
 const fr=lang==='fr',zb=c.trophies.filter(t=>t.kind==='zonebowl').length,lg=c.trophies.length-zb;
 if(!c.trophies.length)return fr?'Aucun titre pour l’instant. Gagnez une saison ZoneBowl ou une ligue.':'No titles yet. Win a ZoneBowl season or a league.';
 return (fr?`${c.trophies.length} titre(s) · ZoneBowl ${zb} · Ligues ${lg} · Bagues de l’entraîneur ${c.coachRings}`:`${c.trophies.length} title(s) · ZoneBowl ${zb} · Leagues ${lg} · Coach rings ${c.coachRings}`);
}

/** One athlete's rings as a short list. */
export function ringsLine(rings:AthleteRing[],lang:Lang):string{
 return rings.map(r=>trophyName(r,lang)+' '+new Date(r.wonAt).getFullYear()+' ('+r.team+')').join(', ');
}

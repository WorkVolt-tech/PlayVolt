// Display logic for the league schedule and standings panel (data from endzone_league_overview).
export type Lang='en'|'fr';
export type LeagueTeam={id:string;name:string;color:string;mine:boolean};
export type LeagueRow={rank:number;id:string;played:number;wins:number;losses:number;ties:number;pointsFor:number;pointsAgainst:number;pctMilli:number};
export type FixtureStatus='scheduled'|'live'|'final'|'noContest'|'postponed';
export type LeagueFixture={round:number;notBefore:string;home:string;away:string;status:FixtureStatus;mine:boolean;homeScore:number|null;awayScore:number|null;forfeit:boolean};
export type LeagueSeason={id:string;name:string;completed:boolean};
export type LeagueOverview={seasons:LeagueSeason[];season:LeagueSeason|null;teams:LeagueTeam[];fixtures:LeagueFixture[];standings:LeagueRow[]};

const STATUSES:readonly string[]=['scheduled','live','final','noContest','postponed'];
const str=(v:unknown)=>typeof v==='string';
const int=(v:unknown)=>Number.isSafeInteger(v)&&(v as number)>=0;
const season=(v:unknown):v is LeagueSeason=>!!v&&typeof v==='object'&&str((v as LeagueSeason).id)&&str((v as LeagueSeason).name)&&typeof (v as LeagueSeason).completed==='boolean';

export function validOverview(d:unknown):d is LeagueOverview{
 if(!d||typeof d!=='object')return false;
 const o=d as LeagueOverview;
 if(!Array.isArray(o.seasons)||!o.seasons.every(season)||!(o.season===null||season(o.season)))return false;
 if(!Array.isArray(o.teams)||!Array.isArray(o.fixtures)||!Array.isArray(o.standings))return false;
 const ids=new Set<string>();
 for(const t of o.teams){if(!t||!str(t.id)||!str(t.name)||!/^#[0-9a-fA-F]{6}$/.test(String(t.color))||typeof t.mine!=='boolean')return false;ids.add(t.id);}
 for(const r of o.standings)if(!r||!ids.has(r.id)||![r.rank,r.played,r.wins,r.losses,r.ties,r.pointsFor,r.pointsAgainst,r.pctMilli].every(int)||r.pctMilli>1000)return false;
 for(const f of o.fixtures)if(!f||!int(f.round)||!str(f.notBefore)||!ids.has(f.home)||!ids.has(f.away)||!STATUSES.includes(f.status)||typeof f.mine!=='boolean'||typeof f.forfeit!=='boolean'
  ||(f.status==='final'?!(int(f.homeScore)&&int(f.awayScore)):f.homeScore!==null||f.awayScore!==null))return false;
 return o.season!==null||(o.teams.length===0&&o.fixtures.length===0&&o.standings.length===0);
}

/** W-L, with ties only when there are any. */
export const record=(r:LeagueRow)=>r.wins+'-'+r.losses+(r.ties?'-'+r.ties:'');
/** Football style: 1.000, .500, .000. */
export const pct=(milli:number)=>milli>=1000?'1.000':'.'+String(milli).padStart(3,'0');
export const diff=(r:LeagueRow)=>{const d=r.pointsFor-r.pointsAgainst;return d>0?'+'+d:String(d);};

export function statusLabel(f:LeagueFixture,lang:Lang){
 const fr=lang==='fr';
 switch(f.status){
  case 'final':return (fr?'Final':'Final')+(f.forfeit?(fr?' · forfait médical':' · medical forfeit'):'');
  case 'live':return fr?'En cours':'In progress';
  case 'noContest':return fr?'Sans résultat (médical)':'No contest (medical)';
  case 'postponed':return fr?'Reporté':'Postponed';
  default:return fr?'À venir':'Upcoming';
 }
}

/** The caller's next fixture that is not yet played, in schedule order. */
export function nextGame(fixtures:LeagueFixture[]){
 return fixtures.find(f=>f.mine&&(f.status==='scheduled'||f.status==='live'||f.status==='postponed'))??null;
}

export function rounds(fixtures:LeagueFixture[]){
 const out:{round:number;games:LeagueFixture[]}[]=[];
 for(const f of fixtures){const last=out[out.length-1];if(last&&last.round===f.round)last.games.push(f);else out.push({round:f.round,games:[f]});}
 return out;
}

// Display logic for the league schedule and standings panel (data from endzone_league_overview).
export type Lang='en'|'fr';
export type LeagueTeam={id:string;name:string;color:string;mine:boolean};
export type LeagueRow={rank:number;id:string;played:number;wins:number;losses:number;ties:number;pointsFor:number;pointsAgainst:number;pctMilli:number};
export type FixtureStatus='scheduled'|'live'|'final'|'noContest'|'postponed';
export type LeagueFixture={round:number;notBefore:string;home:string;away:string;status:FixtureStatus;mine:boolean;homeScore:number|null;awayScore:number|null;forfeit:boolean;
 /** Only on the calling coach's own fixtures (league-fixtures-staging). */
 matchId?:string;readyMe?:boolean;readyOpponent?:boolean;startable?:boolean;
 /** After this, one ready coach may start and the absent side is AI-coached. */
 deadline?:string;
 /** Null for regular season; 1.. for playoff rounds. */
 playoffRound?:number|null;
 /** Makeup game for a medical no-contest; `resolution` says what happened to a no-contest. */
 replay?:boolean;resolution?:'replay'|'void'|null};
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
 for(const f of o.fixtures)if(!f||(f.replay!=null&&typeof f.replay!=='boolean')||(f.resolution!=null&&(f.status!=='noContest'||!['replay','void'].includes(f.resolution)))||(f.playoffRound!=null&&(!Number.isSafeInteger(f.playoffRound)||f.playoffRound<1||f.playoffRound>4))||(f.matchId!==undefined&&(!str(f.matchId)||!f.mine||[f.readyMe,f.readyOpponent,f.startable].some(b=>typeof b!=='boolean')||!str(f.deadline)||Number.isNaN(Date.parse(f.deadline!))))||!int(f.round)||!str(f.notBefore)||!ids.has(f.home)||!ids.has(f.away)||!STATUSES.includes(f.status)||typeof f.mine!=='boolean'||typeof f.forfeit!=='boolean'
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
 return (f.replay?(fr?'Reprise · ':'Replay · '):'')+baseStatus(f,fr);
}
function baseStatus(f:LeagueFixture,fr:boolean){
 switch(f.status){
  case 'final':return (fr?'Final':'Final')+(f.forfeit?(fr?' · forfait médical':' · medical forfeit'):'');
  case 'live':return fr?'En cours':'In progress';
  case 'noContest':return (fr?'Sans résultat (médical)':'No contest (medical)')+(f.resolution==='replay'?(fr?' · reprise prévue':' · replay scheduled'):f.resolution==='void'?(fr?' · annulé':' · voided'):'');
  case 'postponed':return fr?'Reporté':'Postponed';
  default:return fr?'À venir':'Upcoming';
 }
}

/** The caller's next fixture that is not yet played, in schedule order. */
export function nextGame(fixtures:LeagueFixture[]){
 return fixtures.find(f=>f.mine&&(f.status==='scheduled'||f.status==='live'||f.status==='postponed'))??null;
}

export function rounds(fixtures:LeagueFixture[]){
 const out:{round:number;playoffRound:number|null;games:LeagueFixture[]}[]=[];
 for(const f of fixtures){const last=out[out.length-1];if(last&&last.round===f.round)last.games.push(f);else out.push({round:f.round,playoffRound:f.playoffRound??null,games:[f]});}
 return out;
}
/** Total playoff rounds, from the size of the first playoff round (2 games → 2 rounds). */
export function playoffRounds(fixtures:LeagueFixture[]){
 const first=fixtures.filter(f=>f.playoffRound===1&&!f.replay).length;
 return first?Math.round(Math.log2(first*2)):0;
}
export function roundLabel(round:number,playoffRound:number|null|undefined,total:number,lang:Lang){
 const fr=lang==='fr';
 if(!playoffRound)return (fr?'Ronde ':'Round ')+round;
 const left=total-playoffRound;
 if(left<=0)return fr?'Finale':'Final';
 if(left===1)return fr?'Demi-finales':'Semifinals';
 return fr?'Quarts de finale':'Quarterfinals';
}

// League setup (endzone_league_snapshot and its commands).
export type LeagueMember={teamId:string;name:string;color:string;owner:boolean;me:boolean};
export type LeagueInfo={leagueId:string;name:string;status:'open'|'started'|'closed';format:'single'|'double';maxTeams:number;isOwner:boolean;inviteCode:string|null;seasonId:string|null;seasonCompleted:boolean|null;members:LeagueMember[];
 playoffStatus?:'active'|'complete'|'skipped'|null;champion?:string|null};
export type LeagueSnapshot={coach:boolean;active:LeagueInfo|null;recent:LeagueInfo[]};
const info=(v:unknown):v is LeagueInfo=>{
 const l=v as LeagueInfo;
 return !!l&&typeof l==='object'&&str(l.leagueId)&&str(l.name)&&['open','started','closed'].includes(l.status)&&['single','double'].includes(l.format)&&int(l.maxTeams)&&typeof l.isOwner==='boolean'
  &&(l.inviteCode===null||/^[A-HJ-NP-Z2-9]{10}$/.test(l.inviteCode))&&(l.inviteCode===null)===(l.status!=='open')&&Array.isArray(l.members)
  &&l.members.every(m=>m&&str(m.teamId)&&str(m.name)&&typeof m.owner==='boolean'&&typeof m.me==='boolean')
  &&(l.playoffStatus==null||['active','complete','skipped'].includes(l.playoffStatus))&&(l.champion==null||(str(l.champion)&&l.playoffStatus==='complete'));
};
export function validSnapshot(d:unknown):d is LeagueSnapshot{
 const s=d as LeagueSnapshot;
 return !!s&&typeof s==='object'&&typeof s.coach==='boolean'&&(s.active===null||info(s.active))&&Array.isArray(s.recent)&&s.recent.every(info);
}
/** XXXXX-XXXXX for reading aloud; the server accepts it with or without the dash. */
export const formatCode=(c:string)=>c.slice(0,5)+'-'+c.slice(5);
/** Why Start is disabled, or null when the organiser can start. */
export function startBlocker(l:LeagueInfo,lang:Lang){
 const fr=lang==='fr';
 if(!l.isOwner)return fr?'En attente de l’organisateur.':'Waiting for the organiser to start.';
 if(l.members.length<2)return fr?'Il faut au moins 2 équipes.':'Need at least 2 teams.';
 return null;
}
/** Rounds and games the server will generate (circle method, bye for odd counts). */
export function schedulePreview(teams:number,format:'single'|'double'){
 if(teams<2)return {rounds:0,games:0};
 const half=teams%2?teams:teams-1,games=teams*(teams-1)/2;
 return format==='double'?{rounds:half*2,games:games*2}:{rounds:half,games};
}
const ERRORS:Record<string,[string,string]>={
 LEAGUE_CODE_INVALID:['That code is not an open league.','Ce code ne correspond à aucune ligue ouverte.'],
 JOIN_RATE_LIMITED:['Too many wrong codes. Try again in an hour.','Trop de codes erronés. Réessayez dans une heure.'],
 LEAGUE_FULL:['That league is full.','Cette ligue est complète.'],
 LEAGUE_ALREADY_ACTIVE:['Your team is already in a league.','Votre équipe fait déjà partie d’une ligue.'],
 LEAGUE_TOO_SMALL:['Need at least 2 teams.','Il faut au moins 2 équipes.'],
 LEAGUE_STARTED:['The season has started; you can’t leave now.','La saison a commencé; impossible de quitter.'],
 WORLD_YEAR_NOT_OPEN:['The league year is closed. Try again when the new year opens.','L’année de ligue est fermée. Réessayez à l’ouverture de la nouvelle année.'],
 SEASON_WINDOW_TOO_SHORT:['Not enough time left in this game year for that schedule. Play each team once, use fewer teams, or start when the new year opens.','Pas assez de temps dans cette année de jeu pour ce calendrier. Choisissez un seul affrontement, moins d’équipes, ou attendez la nouvelle année.'],
 TEAM_WORLD_YEAR_ALREADY_USED:['A team already played a season this year.','Une équipe a déjà joué une saison cette année.'],
 TEAM_SEASON_ACTIVE:['A team is still in an unfinished season.','Une équipe est encore dans une saison non terminée.'],
 INVALID_LEAGUE:['Name must be 3–40 characters.','Le nom doit compter de 3 à 40 caractères.'],
};
export function leagueError(code:string|undefined,lang:Lang){
 const e=code&&Object.keys(ERRORS).find(k=>code.includes(k));
 return e?ERRORS[e][lang==='fr'?1:0]:(lang==='fr'?'Action non confirmée. Réessayez.':'Action not confirmed. Retry.');
}

export type GameAction='play'|'solo'|'waiting'|'ready'|'notOpen'|null;
/** What the coach can do with their next league game right now. */
export function gameAction(f:LeagueFixture|null,now=Date.now()):GameAction{
 if(!f||!f.mine||!f.matchId)return null;
 if(f.startable)return 'play';
 if(f.status!=='scheduled'&&f.status!=='postponed')return null;
 if(Date.parse(f.notBefore)>now)return 'notOpen';
 if(f.deadline&&Date.parse(f.deadline)<=now)return 'solo';
 return f.readyMe?'waiting':'ready';
}


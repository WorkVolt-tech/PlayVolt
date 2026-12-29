/**
 * Step 133 (owner: "at the end, winning or losing a game... I see no victory screen... there should be a stats screen or
 * something like in the news"). The box score of a Career match, added up play by play by the trusted match service from
 * the plays it resolved. It never changes a result, XP or anything else. An accepted penalty wipes out the play (its yards
 * do not count); a flag after the whistle keeps it.
 */
import {direction,opponent,type Match,type Settlement,type Team} from './football';
import type {Replay} from './simulation';
export type TeamStats={plays:number;firstDowns:number;passYards:number;completions:number;attempts:number;rushYards:number;rushes:number;sacks:number;turnovers:number;penalties:number;penaltyYards:number;thirdDowns:number;thirdDownsMade:number};
export type PlayerStats={passYards?:number;completions?:number;attempts?:number;passTds?:number;interceptionsThrown?:number;rushYards?:number;rushes?:number;rushTds?:number;catches?:number;receivingYards?:number;receivingTds?:number;tackles?:number;sacks?:number;interceptions?:number;returnTds?:number;fieldGoals?:number;fumblesLost?:number};
export type ScoreLine={quarter:number;overtime:boolean;seconds:number;team:Team;points:number;kind:'touchdown'|'field-goal'|'safety'|'extra-point'|'two-point';athleteId?:string;home:number;away:number};
export type BoxScore={teams:Record<Team,TeamStats>;players:Record<string,PlayerStats&{team:Team}>;scoring:ScoreLine[]};
type Lineup=readonly {slot:string;athleteId:string}[];
const emptyTeam=():TeamStats=>({plays:0,firstDowns:0,passYards:0,completions:0,attempts:0,rushYards:0,rushes:0,sacks:0,turnovers:0,penalties:0,penaltyYards:0,thirdDowns:0,thirdDownsMade:0});
export const emptyBoxScore=():BoxScore=>({teams:{home:emptyTeam(),away:emptyTeam()},players:{},scoring:[]});
const KICKS=new Set(['kick','kick-made','kick-missed','kick-blocked','onside-kick']);
export function addPlay(prior:BoxScore,before:Match,after:Settlement,replay:Pick<Replay,'frames'|'events'|'result'|'endReason'>,lineup:Lineup):BoxScore{
 const box:BoxScore={teams:{home:{...prior.teams.home},away:{...prior.teams.away}},players:{...prior.players},scoring:[...prior.scoring]};
 const off=before.possession,def=opponent(off),d=direction(off),T=box.teams[off],D=box.teams[def],r=replay.result,events=replay.events;
 const last=replay.frames.at(-1);
 const teamOf=(slot:string)=>last?.players.find(p=>p.id===slot)?.team;
 const add=(slot:string|undefined,stats:PlayerStats)=>{
  const id=slot&&lineup.find(p=>p.slot===slot)?.athleteId,team=slot&&teamOf(slot);if(!id||!team)return;
  const now={...(box.players[id]??{team})} as PlayerStats&{team:Team};
  for(const [k,v] of Object.entries(stats) as [keyof PlayerStats,number][])if(v)now[k]=(now[k]??0)+v;
  box.players[id]=now;
 };
 const find=(kind:string)=>events.find(e=>e.kind===kind);
 if(r.kind==='penalty'){
  const t=box.teams[r.foul.team],from=r.foul.deadBall&&r.play?r.play.spot:before.ball;
  t.penalties++;t.penaltyYards+=Math.round(Math.abs(after.match.ball-from));
  if(after.outcome==='first-down')T.firstDowns++;
 }else if(r.kind==='offsetting'){box.teams.home.penalties++;box.teams.away.penalties++;}
 const play=r.kind==='penalty'?(r.foul.deadBall?r.play:undefined):r.kind==='offsetting'?undefined:r;
 const kicked=events.some(e=>KICKS.has(e.kind)),pick=find('interception'),throwing=find('throw'),fumble=play?.kind==='turnover'&&!pick?events.filter(e=>e.kind==='fumble').at(-1):undefined;
 const end=events.filter(e=>e.kind==='tackle'||e.kind==='sack'||e.kind==='out-of-bounds'||e.kind==='touchdown'||e.kind==='safety').at(-1);
 const touchdown=events.filter(e=>e.kind==='touchdown').at(-1),scorer=touchdown?.player,scoredBy=scorer?teamOf(scorer):undefined;
 const counted=!!play&&(play.kind==='dead-ball'||play.kind==='incomplete'||play.kind==='turnover');
 if(before.phase==='scrimmage'&&play&&counted&&!kicked){
  T.plays++;
  const offenseScored=after.outcome==='touchdown'&&scoredBy===off;
  const spot=offenseScored?(d>0?100:0):fumble?fumble.spot:'spot' in play?play.spot:end?.spot??before.ball;
  const yards=Math.round(d*(spot-before.ball)),caught=throwing?events.find(e=>e.kind==='catch'&&e.tick>=throwing.tick&&teamOf(e.player??'')===off):undefined;
  if(before.down===3){T.thirdDowns++;if(offenseScored||after.outcome==='first-down')T.thirdDownsMade++;}
  if(offenseScored||after.outcome==='first-down'&&r.kind!=='penalty')T.firstDowns++;
  if(throwing){
   T.attempts++;add(throwing.player,{attempts:1});
   if(pick){T.turnovers++;add(throwing.player,{interceptionsThrown:1});add(pick.player,{interceptions:1});}
   else if(caught){
    T.completions++;T.passYards+=yards;add(throwing.player,{completions:1,passYards:yards,...(offenseScored?{passTds:1}:{})});
    add(caught.player,{catches:1,receivingYards:yards,...(offenseScored?{receivingTds:1}:{})});
   }
  }else if(find('sack')){
   T.passYards+=yards;D.sacks++;// sack yards come off the team's passing, as in the pro game
   const down=last?.players.find(p=>p.id===find('sack')!.player),by=last?.players.find(p=>p.team===def&&p.contactTarget===down?.id&&!!p.contactPose);
   add(by?.id??down?.contactTarget,{sacks:1});
  }else{
   // Out of bounds after a loose ball, or a whistle: the last man of the offense who had the ball.
   const ended=fumble?.player??(offenseScored?scorer:end?.player);
   const runner=ended&&teamOf(ended)===off?ended:replay.frames.filter(f=>f.ball.holder&&teamOf(f.ball.holder)===off).at(-1)?.ball.holder??undefined;
   T.rushes++;T.rushYards+=yards;add(runner,{rushes:1,rushYards:yards,...(offenseScored?{rushTds:1}:{})});
  }
  if(fumble){T.turnovers++;add(fumble.player,{fumblesLost:1});}
 }
 if(play){
  if(scorer&&scoredBy&&(scoredBy!==off||kicked)&&before.phase!=='try')add(scorer,{returnTds:1});
  // The man who brought the ball carrier down.
  const down=last?.players.find(p=>p.contactPose==='down'&&p.id===last.ball.holder),by=down&&last?.players.find(p=>p.id===down.contactTarget&&p.team!==down.team);
  if(by&&before.phase!=='try'&&(end?.kind==='tackle'||end?.kind==='sack'))add(by.id,{tackles:1});
 }
 // Scoring: whatever the scoreboard gained, one line per side.
 for(const team of ['home','away'] as const){
  const points=after.match.score[team]-before.score[team];if(points<=0||after.match.forfeit&&!before.forfeit)continue;
  const kind:ScoreLine['kind']=before.phase==='try'?(points===1?'extra-point':'two-point'):points===2?'safety':points===3?'field-goal':'touchdown';
  const slot=kind==='touchdown'||kind==='two-point'?scorer:kind==='field-goal'||kind==='extra-point'?find('kick')?.player:undefined,athleteId=slot&&lineup.find(p=>p.slot===slot)?.athleteId;
  if(kind==='field-goal')add(slot,{fieldGoals:1});
  box.scoring.push({quarter:before.quarter,overtime:!!before.overtimePeriod,seconds:after.match.quarter===before.quarter?after.match.seconds:0,team,points,kind,...(athleteId?{athleteId}:{}),home:after.match.score.home,away:after.match.score.away});
 }
 return box;
}
/** One number per player for picking the player of the match. */
export function impact(p:PlayerStats){
 const n=(v?:number)=>v??0;
 return n(p.passYards)*.04+n(p.passTds)*4-n(p.interceptionsThrown)*2.5+(n(p.rushYards)+n(p.receivingYards))*.1+(n(p.rushTds)+n(p.receivingTds)+n(p.returnTds))*6+n(p.tackles)*.8+n(p.sacks)*3+n(p.interceptions)*4.5+n(p.fieldGoals)*2.5-n(p.fumblesLost)*2;
}
export type ReportPlayer=PlayerStats&{name:string|null;position:string;depth:number;team:Team};
export type MatchReport={teams:Record<Team,TeamStats>;scoring:(Omit<ScoreLine,'athleteId'>&{player:string|null;position:string|null})[];leaders:Record<Team,{passing:ReportPlayer|null;rushing:ReportPlayer|null;receiving:ReportPlayer|null;defense:ReportPlayer|null}>;star:ReportPlayer|null};
/** What the coaches see at the end: no athlete or account IDs. */
export function matchReport(box:BoxScore,rosters:Record<Team,readonly {id:string;name?:string;position:string;depth:number}[]>,winner:Team|null):MatchReport{
 const who=(id:string)=>[...rosters.home,...rosters.away].find(p=>p.id===id);
 const all=Object.entries(box.players).flatMap(([id,s])=>{const p=who(id);return p?[{...s,name:p.name??null,position:p.position,depth:p.depth} as ReportPlayer]:[];});
 const best=(ps:ReportPlayer[],by:(p:ReportPlayer)=>number)=>ps.filter(p=>by(p)>0).sort((a,b)=>by(b)-by(a))[0]??null;
 const side=(team:Team)=>{const ps=all.filter(p=>p.team===team);return {passing:best(ps,p=>p.attempts?(p.passYards??0)+.01:0),rushing:best(ps,p=>p.rushes?(p.rushYards??0)+.01:0),receiving:best(ps,p=>p.catches?(p.receivingYards??0)+.01:0),defense:best(ps,p=>(p.tackles??0)+(p.sacks??0)*2+(p.interceptions??0)*4)};};
 return {teams:structuredClone(box.teams),scoring:box.scoring.map(({athleteId,...s})=>{const p=athleteId?who(athleteId):undefined;return {...s,player:p?.name??null,position:p?.position??null};}),leaders:{home:side('home'),away:side('away')},star:best(winner?all.filter(p=>p.team===winner):all,impact)};
}

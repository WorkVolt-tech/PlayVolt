/** Step 133: the words of the match report (headline, story, stat lines). */
import type {MatchReport,ReportPlayer,ScoreLine,TeamStats} from '../shared/boxScore';
import {opponent,type Team} from '../shared/football';
type Lang='en'|'fr';
export type EndResult='win'|'loss'|'tie'|'no-contest';
export type Story={result:EndResult;side:Team;score:Record<Team,number>;names:Record<Team,string>;report:MatchReport|null;overtime:boolean};
export const playerName=(p:{name:string|null;position:string|null;depth?:number},lang:Lang)=>p.name??(p.position?p.position+(p.depth?' #'+p.depth:''):lang==='fr'?'Un joueur':'A player');
/** Largest lead the losing side had, from the scoring lines. */
const lead=(r:MatchReport|null,team:Team)=>Math.max(0,...(r?.scoring??[]).map(s=>s[team]-s[opponent(team)]));
export function headline(s:Story,lang:Lang){
 const fr=lang==='fr',{side,score,names}=s,them=opponent(side),me=names[side],you=names[them];
 if(s.result==='no-contest')return fr?`${me} – ${you} : match sans résultat`:`${me} and ${you}: no contest`;
 if(s.result==='tie')return fr?`${me} et ${you} dos à dos`:`${me} and ${you} can’t be separated`;
 const won=s.result==='win',w=won?side:them,l=opponent(w),W=names[w],L=names[l],margin=Math.abs(score.home-score.away);
 if(s.overtime)return fr?`${W} l’emporte en prolongation`:`${W} win it in overtime`;
 if(lead(s.report,l)>=7)return fr?`Remontée! ${W} renverse ${L}`:`Comeback! ${W} storm back past ${L}`;
 if(score[l]===0)return fr?`${W} blanchit ${L}`:`${W} shut out ${L}`;
 if(margin>=21)return fr?`${W} écrase ${L}`:`${W} run away from ${L}`;
 if(margin<=3)return fr?`${W} gagne de justesse`:`${W} hang on in a thriller`;
 return fr?`${W} bat ${L}`:`${W} take down ${L}`;
}
export function playerLine(p:ReportPlayer,lang:Lang,kind?:'passing'|'rushing'|'receiving'|'defense'){
 const fr=lang==='fr',yd=fr?' v':' yd',td=(n?:number)=>n?`, ${n} ${fr?'TD':'TD'}`:'',many=(n:number,one:string,more:string)=>`${n} ${n===1?one:more}`,out:string[]=[];
 if(p.attempts&&(!kind||kind==='passing'))out.push(`${p.completions??0}/${p.attempts}, ${p.passYards??0}${yd}${td(p.passTds)}${p.interceptionsThrown?`, ${p.interceptionsThrown} INT`:''}`);
 if(p.rushes&&(!kind||kind==='rushing'))out.push(`${many(p.rushes,fr?'course':'run',fr?'courses':'runs')}, ${p.rushYards??0}${yd}${td(p.rushTds)}`);
 if(p.catches&&(!kind||kind==='receiving'))out.push(`${many(p.catches,fr?'réception':'catch',fr?'réceptions':'catches')}, ${p.receivingYards??0}${yd}${td(p.receivingTds)}`);
 if(!kind||kind==='defense'){
  const d=[p.tackles?many(p.tackles,fr?'plaqué':'tackle',fr?'plaqués':'tackles'):'',p.sacks?many(p.sacks,'sack','sacks'):'',p.interceptions?many(p.interceptions,'interception','interceptions'):'',!kind&&p.returnTds?`${p.returnTds} ${fr?'TD sur retour':'return TD'}`:''].filter(Boolean);
  if(d.length&&(kind||p.sacks||p.interceptions||p.returnTds||!out.length))out.push(d.join(', '));
 }
 if(!kind&&p.fieldGoals)out.push(many(p.fieldGoals,fr?'placement':'field goal',fr?'placements':'field goals'));
 return out.join(' · ');
}
/** Two or three sentences, like the short item in a sports page. */
export function story(s:Story,lang:Lang){
 const fr=lang==='fr',r=s.report,out:string[]=[],final=`${Math.max(s.score.home,s.score.away)}–${Math.min(s.score.home,s.score.away)}`;
 if(s.result==='win'||s.result==='loss'){const w=s.score.home>s.score.away?'home':'away' as Team;out.push(fr?`${s.names[w]} s’impose ${final} contre ${s.names[opponent(w)]}.`:`${s.names[w]} beat ${s.names[opponent(w)]} ${final}.`);}
 if(r?.star){const line=playerLine(r.star,lang);out.push(fr?`${playerName(r.star,lang)} (${r.star.position}) mène son équipe : ${line}.`:`${playerName(r.star,lang)} (${r.star.position}) led the way: ${line}.`);}
 if(r){const mine=r.teams[s.side],theirs=r.teams[opponent(s.side)];
  if(mine.turnovers!==theirs.turnovers){const more=mine.turnovers>theirs.turnovers?s.side:opponent(s.side),n=Math.max(mine.turnovers,theirs.turnovers);out.push(fr?`${s.names[more]} a perdu le ballon ${n} fois.`:`${s.names[more]} gave the ball away ${n===1?'once':n+' times'}.`);}}
 return out.join(' ');
}
export function statRows(t:Record<Team,TeamStats>,lang:Lang):[string,string,string][]{
 const fr=lang==='fr',row=(label:string,f:(s:TeamStats)=>string|number):[string,string,string]=>[label,String(f(t.home)),String(f(t.away))];
 return [row(fr?'Verges totales':'Total yards',s=>s.passYards+s.rushYards),row(fr?'Verges par la passe':'Passing yards',s=>s.passYards),row(fr?'Passes réussies':'Completions',s=>`${s.completions}/${s.attempts}`),
  row(fr?'Verges au sol':'Rushing yards',s=>s.rushYards),row(fr?'Premiers essais':'First downs',s=>s.firstDowns),row(fr?'3e essais réussis':'3rd downs made',s=>`${s.thirdDownsMade}/${s.thirdDowns}`),
  row('Sacks',s=>s.sacks),row(fr?'Revirements':'Turnovers',s=>s.turnovers),row(fr?'Pénalités (verges)':'Penalties (yards)',s=>`${s.penalties} (${s.penaltyYards})`)];
}
/** Points per quarter; overtime last, when there was one. */
export function quarterScores(scoring:readonly Pick<ScoreLine,'quarter'|'overtime'|'team'|'points'>[],final:Record<Team,number>,overtime:boolean){
 const cols=['1','2','3','4',...(overtime?['OT']:[])];
 const line=(team:Team)=>[...cols.map(c=>scoring.filter(s=>s.team===team&&(c==='OT'?s.overtime:!s.overtime&&String(s.quarter)===c)).reduce((n,s)=>n+s.points,0)),final[team]];
 return {cols,home:line('home'),away:line('away')};
}
export function scoreText(s:MatchReport['scoring'][number],lang:Lang){
 const fr=lang==='fr',kind={touchdown:fr?'Touché':'Touchdown','field-goal':fr?'Placement':'Field goal',safety:fr?'Touché de sûreté':'Safety','extra-point':fr?'Point supplémentaire':'Extra point','two-point':fr?'Transformation de deux points':'Two-point try'}[s.kind];
 return kind+(s.player||s.position?' · '+playerName({name:s.player,position:s.position},lang):'');
}

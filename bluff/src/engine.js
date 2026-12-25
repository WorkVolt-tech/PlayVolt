import {minimumPlayers,isInnocent,allyScore,botAllyTarget,lockAlly,sendSignal,incomingSignal,signalBonus} from './accomplice.js';
import {matchesAnswer} from './frenchWords.js';
import {WORD_DATA,ACTIVE_CHAOS_EVENTS,OBJECTIVES,CLUES} from './data.js';
export const PHASES=['role','clue1','review','clue2','review2','discussion','vote','reveal'];
export const DURATIONS={role:10,clue1:60,review:20,clue2:60,review2:20,discussion:90,vote:30};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export function shuffle(a,r=Math.random){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
export function createMatch(players,settings,r=Math.random){
 const active=players.filter(p=>!p.spectator);
 if(active.length<minimumPlayers(settings)||active.length>10)throw Error(settings.accomplice?'Accomplice requires 5–10 active players':'Need 4–10 active players');
 if(settings.accomplice)settings={...settings,roles:false,variants:false,chaos:false,objectives:false};
 const word=pick(WORD_DATA,r),ordered=shuffle(active,r),n=settings.roles&&active.length>=7&&r()>.5?2:1;
 const roles=Object.fromEntries(ordered.map((p,i)=>{let role='crewmate',shown=word.word;if(i<n){role='imposter';shown=null;}else if(settings.accomplice&&i===1){role='accomplice';}else if(settings.roles&&settings.variants&&i===n&&r()>.6){role='confused';shown=pick(word.variants,r);}else if(settings.roles&&i===n+1&&r()>.7)role='detective';return [p.id,{role,word:shown,objective:null}];}));
 const chaos=settings.chaos?pick(ACTIVE_CHAOS_EVENTS,r):null;
 const muted=chaos?.type==='mute_player'?pick(active,r).id:null;
 if(settings.objectives)for(const [id,role] of Object.entries(roles))role.objective=pick(OBJECTIVES.filter(m=>id!==muted||m.type!=='field_agent'),r);
 const clueOrder={1:shuffle(active,r).map(p=>p.id),2:shuffle(active,r).map(p=>p.id)};
 return {clueOrder,accomplice:!!settings.accomplice,allies:{},word:word.word,category:word.category,wordAssist:settings.wordAssist!==false,roles,chaos,muted,clues:[],votes:{}};
}
export function botClue(match,p,i,round){const role=match.roles[p.id];if(role.role==='imposter')return ['interesting','unusual','classic','special','familiar'][(i+round)%5];if(role.role==='confused')return ['similar','different','related','common','unusual'][(i+round)%5];if(match.chaos?.type==='everyone_lies')return ['opposite','unlikely','strange','unexpected','different'][(i+round)%5];const a=CLUES[match.word]||['object','place','idea'];return a[(i+(round-1)*2)%a.length];}
export function addClue(match,id,round,text){if(!match.roles[id]||match.muted===id||!text.trim()||text.trim().length>80||match.clues.some(c=>c.id===id&&c.round===round))return match;return {...match,clues:[...match.clues,{id,round,text:text.trim()}]};}
export function displayedClues(match,round){const all=match.clues.filter(c=>!round||c.round===round).map(c=>({...c}));if(match.chaos?.type==='swap_clues'){for(const n of [1,2]){const pair=all.filter(c=>c.round===n);if(pair.length>=2)[pair[0].text,pair[1].text]=[pair[1].text,pair[0].text];}}return match.clueOrder?all.sort((a,b)=>a.round-b.round||(match.clueOrder[a.round]?.indexOf(a.id)??0)-(match.clueOrder[b.round]?.indexOf(b.id)??0)):all;}
export function castVote(match,voter,target){if(voter===target||!match.roles[voter]||!match.roles[target]||match.votes[voter])return match;return {...match,votes:{...match.votes,[voter]:target}};}
export function allVotesIn(match){const ids=Object.keys(match.roles);return ids.length>0&&ids.every(id=>Object.hasOwn(match.votes,id)&&match.votes[id]!==id&&Object.hasOwn(match.roles,match.votes[id]));}
export function result(match){const counts={};const weight=match.chaos?.type==='double_votes'?2:1;for(const id of Object.values(match.votes))counts[id]=(counts[id]||0)+weight;const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);const top=sorted[0];const caught=top&&top[1]>(sorted[1]?.[1]||0)?top[0]:null;const tied=!!top&&!caught;return {counts,caught,tied,topVotes:top?.[1]||0,crewWins:!!caught&&match.roles[caught]?.role==='imposter',imposters:Object.keys(match.roles).filter(id=>match.roles[id].role==='imposter')};}
export function botVote(match,id,r=Math.random){const options=Object.keys(match.roles).filter(x=>x!==id);if(match.roles[id]?.role==='accomplice'){const ally=match.allies?.[id];return pick(options.filter(x=>x!==ally),r);}const suspects=options.filter(x=>match.roles[x].role===(match.roles[id].role==='imposter'?'crewmate':'imposter'));return pick(suspects.length&&r()>.45?suspects:options,r);}

export const REVEAL_SECONDS=4;
export function allCluesIn(match,round){return Object.keys(match.roles).filter(id=>id!==match.muted).every(id=>match.clues.some(c=>c.id===id&&c.round===round));}
export const PEEK_WINDOW_SECONDS=12;
export function canPeek(match,viewer,clue,phase,remaining,peek){const round=['clue1','review'].includes(phase)?1:['clue2','review2'].includes(phase)?2:null;return !!round&&match.roles[viewer]?.role==='imposter'&&(Array.isArray(peek)?peek:[peek]).filter(p=>p?.round===round).length<(round===1?2:1)&&!(Array.isArray(peek)?peek:[peek]).some(p=>p?.round===round&&p.id===clue.id)&&remaining>0&&clue.id!==viewer&&clue.round===round&&match.clues.some(c=>c.id===clue.id&&c.round===clue.round);}
export function requestPeek(match,viewer,clue,phase,remaining,peek,now){return canPeek(match,viewer,clue,phase,remaining,peek)?[...(Array.isArray(peek)?peek:peek?[peek]:[]),{id:clue.id,round:clue.round,readyAt:now}]:peek;}
export function canSeeClue(match,viewer,clue,peek,now){return match.roles[viewer]?.role!=='imposter'||clue.id===viewer||(Array.isArray(peek)?peek:[peek]).some(p=>p&&p.id===clue.id&&p.round===clue.round&&now>=p.readyAt);}
export function isCorrectGuess(word,guess){return matchesAnswer(word,guess);}
export function botWordGuess(match,id,r=Math.random){if(match.roles[id]?.role!=='imposter')return '';const clues=displayedClues(match).filter(c=>c.id!==id);const signal=incomingSignal(match,id);const peek=signal?{text:signal}:clues.length?pick(clues,r):null;let candidates=WORD_DATA.map(w=>w.word);if(match.chaos?.type==='reveal_first_letter')candidates=candidates.filter(w=>w[0]===match.word[0]);const matches=peek?candidates.filter(w=>(CLUES[w]||[]).some(c=>c.toLowerCase()===peek.text.toLowerCase())):[];return pick(matches.length?matches:candidates,r)||'';}
export const SOLE_ACCUSER_BONUS=2;
export function phaseDuration(match,phase){return phase==='discussion'&&match?.chaos?.type==='quick_debate'?45:DURATIONS[phase];}
export function missionPoints(match,id){const objective=match.roles[id]?.objective?.type,target=match.votes[id];if(!target||target===id||!Object.hasOwn(match.roles,target))return 0;const received=Object.entries(match.votes).filter(([v,t])=>v!==id&&Object.hasOwn(match.roles,v)&&t===id).length;if(objective==='ghost')return received===0?1:0;if(objective==='decoy')return received>0?1:0;if(objective==='field_agent')return [1,2].every(round=>match.clues?.some(c=>c.id===id&&c.round===round))?1:0;return 0;}
export function scoreBreakdown(match,guesses={}){const roles=Object.entries(match.roles);const crew=roles.filter(([,role])=>isInnocent(role.role));const validVote=id=>{const target=match.votes[id];return target!==id&&Object.hasOwn(match.roles,target)?match.roles[target]:null;};const correct=crew.filter(([id])=>validVote(id)?.role==='imposter').length;const fooled=crew.filter(([id])=>{const target=validVote(id);return target&&target.role!=='imposter';}).length;return Object.fromEntries(roles.map(([id,role])=>{if(role.role==='accomplice'){const {base,bonus}=allyScore(match,id);const signal=signalBonus(match,id,guesses);return [id,{base,bonus,mission:0,signalBonus:signal,total:base+bonus+signal,eligible:crew.length}]}const imp=role.role==='imposter';const base=imp?fooled:(validVote(id)?.role==='imposter'?1:0);const bonus=imp?(isCorrectGuess(match.word,guesses[id])?1:0):(base===1&&correct===1?SOLE_ACCUSER_BONUS:0);const mission=missionPoints(match,id);return [id,{base,bonus,mission,total:base+bonus+mission,eligible:crew.length}];}));}
export function roundPoints(match,guesses={}){return Object.fromEntries(Object.entries(scoreBreakdown(match,guesses)).map(([id,s])=>[id,s.total]));}
export function addRoundPoints(totals,points){const next={...totals};for(const [id,p] of Object.entries(points))next[id]=(next[id]||0)+p;return next;}

// Local practice equivalent of the server-verified Detective ability.
export function investigate(match,viewer,target,phase,remaining){
 if(phase!=='discussion'||!Number.isFinite(remaining)||remaining<=0||match.roles[viewer]?.role!=='detective'||viewer===target||!Object.hasOwn(match.roles,target)||match.investigations?.[viewer])return match;
 return {...match,investigations:{...match.investigations,[viewer]:{target,isImposter:match.roles[target].role==='imposter'}}};
}

export function botIdentifyAllies(match,r=Math.random){let m=match;for(const [id,role] of Object.entries(m.roles)){if(id==='me'||role.role!=='accomplice'||m.allies?.[id])continue;const target=botAllyTarget(m,id,r,(CLUES[m.word]||[]).map(c=>c.toLowerCase()));if(target)m=lockAlly(m,id,target,'discussion',1)}return m;}

export function botSendSignals(match,r=Math.random){let m=match;for(const [id,role] of Object.entries(m.roles)){if(id==='me'||role.role!=='accomplice'||m.signals?.[id])continue;const clues=(CLUES[m.word]||[]).map(c=>c.toLowerCase());const target=botAllyTarget(m,id,r,clues);for(const clue of shuffle(clues,r)){const next=sendSignal(m,id,target,clue,'review2',1);if(next!==m){m=next;break;}}}return m;}

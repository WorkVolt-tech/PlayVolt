import {WORD_DATA,CHAOS_EVENTS,OBJECTIVES,CLUES} from './data.js';
export const PHASES=['role','clue1','review','clue2','review2','discussion','vote','reveal'];
export const DURATIONS={role:10,clue1:60,review:20,clue2:60,review2:20,discussion:90,vote:30};
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export function shuffle(a,r=Math.random){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
export function createMatch(players,settings,r=Math.random){
 const active=players.filter(p=>!p.spectator);
 if(active.length<4||active.length>10)throw Error('Need 4–10 active players');
 const word=pick(WORD_DATA,r),ordered=shuffle(active,r),n=settings.roles&&active.length>=7&&r()>.5?2:1;
 const roles=Object.fromEntries(ordered.map((p,i)=>{let role='crewmate',shown=word.word;if(i<n){role='imposter';shown=null;}else if(settings.roles&&settings.variants&&i===n&&r()>.6){role='confused';shown=pick(word.variants,r);}else if(settings.roles&&i===n+1&&r()>.7)role='detective';return [p.id,{role,word:shown,objective:settings.objectives&&r()>.5?pick(OBJECTIVES,r):null}];}));
 const chaos=settings.chaos&&r()>.4?pick(CHAOS_EVENTS,r):null;
 return {word:word.word,roles,chaos,muted:chaos?.type==='mute_player'?pick(active,r).id:null,clues:[],votes:{}};
}
export function botClue(match,p,i,round){const role=match.roles[p.id];if(role.role==='imposter')return ['interesting','unusual','classic','special','familiar'][(i+round)%5];if(role.role==='confused')return ['similar','different','related','common','unusual'][(i+round)%5];if(match.chaos?.type==='everyone_lies')return ['opposite','unlikely','strange','unexpected','different'][(i+round)%5];const a=CLUES[match.word]||['object','place','idea'];return a[(i+(round-1)*2)%a.length];}
export function addClue(match,id,round,text){if(!match.roles[id]||match.muted===id||!text.trim()||text.trim().length>80||match.clues.some(c=>c.id===id&&c.round===round))return match;return {...match,clues:[...match.clues,{id,round,text:text.trim()}]};}
export function displayedClues(match,round){const all=match.clues.filter(c=>!round||c.round===round).map(c=>({...c}));if(match.chaos?.type==='swap_clues'){for(const n of [1,2]){const pair=all.filter(c=>c.round===n);if(pair.length>=2)[pair[0].text,pair[1].text]=[pair[1].text,pair[0].text];}}return all;}
export function castVote(match,voter,target){if(voter===target||!match.roles[voter]||!match.roles[target]||match.votes[voter])return match;return {...match,votes:{...match.votes,[voter]:target}};}
export function allVotesIn(match){const ids=Object.keys(match.roles);return ids.length>0&&ids.every(id=>Object.hasOwn(match.votes,id)&&match.votes[id]!==id&&Object.hasOwn(match.roles,match.votes[id]));}
export function result(match){const counts={};const weight=match.chaos?.type==='double_votes'?2:1;for(const id of Object.values(match.votes))counts[id]=(counts[id]||0)+weight;const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);const top=sorted[0];const caught=top&&top[1]>(sorted[1]?.[1]||0)?top[0]:null;const tied=!!top&&!caught;return {counts,caught,tied,topVotes:top?.[1]||0,crewWins:!!caught&&match.roles[caught]?.role==='imposter',imposters:Object.keys(match.roles).filter(id=>match.roles[id].role==='imposter')};}
export function botVote(match,id,r=Math.random){const options=Object.keys(match.roles).filter(x=>x!==id);const suspects=options.filter(x=>match.roles[x].role===(match.roles[id].role==='imposter'?'crewmate':'imposter'));return pick(suspects.length&&r()>.45?suspects:options,r);}

export const REVEAL_SECONDS=4;
export function allCluesIn(match,round){return Object.keys(match.roles).filter(id=>id!==match.muted).every(id=>match.clues.some(c=>c.id===id&&c.round===round));}
export const PEEK_WINDOW_SECONDS=12;
export function canPeek(match,viewer,clue,phase,remaining,peek){const round=phase==='review'?1:phase==='review2'?2:null;return !!round&&match.roles[viewer]?.role==='imposter'&&!peek&&remaining>0&&remaining<=PEEK_WINDOW_SECONDS&&clue.id!==viewer&&clue.round===round&&match.clues.some(c=>c.id===clue.id&&c.round===clue.round);}
export function requestPeek(match,viewer,clue,phase,remaining,peek,now){return canPeek(match,viewer,clue,phase,remaining,peek)?{id:clue.id,round:clue.round,readyAt:now+REVEAL_SECONDS*1000}:peek;}
export function canSeeClue(match,viewer,clue,peek,now){return match.roles[viewer]?.role!=='imposter'||clue.id===viewer||!!(peek&&peek.id===clue.id&&peek.round===clue.round&&now>=peek.readyAt);}
export function roundPoints(match,comebackId=null){const r=result(match);return Object.fromEntries(Object.entries(match.roles).map(([id,role])=>[id,role.role==='imposter'?(id!==r.caught||id===comebackId?1:0):(match.roles[match.votes[id]]?.role==='imposter'?1:0)]));}
export function addRoundPoints(totals,points){const next={...totals};for(const [id,p] of Object.entries(points))next[id]=(next[id]||0)+p;return next;}

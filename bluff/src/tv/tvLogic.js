export const TV_PHASES=['role','clue1','review','clue2','review2','discussion','vote','guess','reveal'];
export const isTvPage=(url=location)=>/^\/tv\/?$/i.test(url.pathname)||new URLSearchParams(url.search).has('tv');
export function tvSeconds(deadline,now,offset=0){return deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-now-offset)/1000)):null}
export function rankedRows(players=[],results=[]){return results.map(r=>({...r,player:players.find(p=>p.id===r.id)})).filter(r=>r.player).sort((a,b)=>b.points-a.points||b.player.total-a.player.total||a.player.name.localeCompare(b.player.name)).map((r,i,arr)=>({...r,rank:1+arr.filter(x=>x.points>r.points).length}));}
export function voteSummary(rows){const max=Math.max(0,...rows.map(r=>r.votes||0));const top=max?rows.filter(r=>r.votes===max):[];return {max,tied:top.length>1,name:top.length===1?top[0].player.name:null};}

// Same short install and pairing addresses as the Pin & Spin TV flow.
export const DOWNLOADER_CODE='1009970';
export const inTvApp=(agent=typeof navigator==='undefined'?'':navigator.userAgent)=>/\bPlayVoltTV\//.test(agent);
export function tvDownloadPath(host){return host==='playvolt-bluff.pages.dev'?'/app':'/app-preview'}

// Explicit phase-scoped allowlist, even for older TV server responses.
export function publicTvState(s={}){
 const out={paired:!!s.paired,pairCode:s.pairCode,expiresAt:s.expiresAt,serverNow:s.serverNow};
 if(!s.paired||!s.phase)return out;
 const phase=s.phase,done=phase==='reveal',progress=['clue1','clue2','vote'].includes(phase);
 return {...out,code:s.code,syncTopic:s.syncTopic,gameId:s.gameId,phase,deadline:s.deadline,
 settings:{accomplice:s.settings?.accomplice===true},
 players:(Array.isArray(s.players)?s.players:[]).map(p=>({id:p.id,name:p.name,emoji:p.emoji,total:p.total,spectator:!!p.spectator,departed:!!p.departed,host:!!p.host})),
 count:progress?s.count:0,required:progress?s.required:0,
 word:done?s.word:null,results:done&&Array.isArray(s.results)?s.results.map(r=>({id:r.id,role:r.role,points:r.points})):[]};
}

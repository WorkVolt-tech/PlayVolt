export const TV_PHASES=['role','clue1','review','clue2','review2','discussion','vote','guess','reveal'];
export const isTvPage=(url=location)=>/^\/tv\/?$/i.test(url.pathname)||new URLSearchParams(url.search).has('tv');
export function tvSeconds(deadline,now,offset=0){return deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-now-offset)/1000)):null}
export function rankedRows(players=[],results=[]){return results.map(r=>({...r,player:players.find(p=>p.id===r.id)})).filter(r=>r.player).sort((a,b)=>b.points-a.points||b.player.total-a.player.total||a.player.name.localeCompare(b.player.name)).map((r,i,arr)=>({...r,rank:1+arr.filter(x=>x.points>r.points).length}));}
export function voteSummary(rows){const max=Math.max(0,...rows.map(r=>r.votes||0));const top=max?rows.filter(r=>r.votes===max):[];return {max,tied:top.length>1,name:top.length===1?top[0].player.name:null};}

// Rules shared by online presentation and local practice; only the server
// may decide multiplayer roles, selection validity, or authoritative points.
export const minimumPlayers=settings=>settings?.accomplice===true?5:4;
export const isInnocent=role=>!!role&&!['imposter','accomplice'].includes(role);
export function lockAlly(match,id,target,phase,remaining){
 if(phase!=='discussion'||!Number.isFinite(remaining)||remaining<=0||match.roles[id]?.role!=='accomplice'||id===target||!Object.hasOwn(match.roles,target)||match.allies?.[id])return match;
 return {...match,allies:{...match.allies,[id]:target}};
}
export function allyScore(match,id){
 const ally=match.allies?.[id];if(match.roles[id]?.role!=='accomplice'||match.roles[ally]?.role!=='imposter')return {base:0,bonus:0};
 const counts=Object.fromEntries(Object.keys(match.roles).map(k=>[k,0]));
 for(const [v,target] of Object.entries(match.votes||{}))if(v!==target&&Object.hasOwn(counts,v)&&Object.hasOwn(counts,target))counts[target]++;
 const crew=Object.keys(match.roles).filter(k=>isInnocent(match.roles[k].role));
 const protects=crew.length>0&&crew.every(k=>counts[ally]<counts[k]);
 return {base:1,bonus:protects?2+(counts[ally]===0?1:0):0};
}
// Practice bot estimates from visible clue associations, not from the hidden
// role map. It knows its own word, as a human Accomplice does.
export function botAllyTarget(match,id,r=Math.random,knownClues=[]){
 const targets=Object.keys(match.roles).filter(k=>k!==id);
 const ranked=targets.map(k=>({id:k,score:(match.clues||[]).filter(c=>c.id===k).reduce((n,c)=>n+(knownClues.includes(String(c.text).toLowerCase())?0:1),0),tie:r()})).sort((a,b)=>b.score-a.score||a.tie-b.tie);
 return ranked[0]?.id;
}

// Closed, cosmetic-only art descriptors. No callbacks or combat state cross the wire.
import {fxColor} from './partyFxRules.js';
export const ART_LIMIT=8;
const kinds=new Set(['slash','thrust','ring','tracer','whip','pinwheel','nova','spark']);
const valid=(n,max)=>Number.isFinite(n)&&Math.abs(n)<=max;
const bound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const rounded=n=>Math.round(n*100)/100;
export function sanitizeArt(o){
 if(!o||!Number.isSafeInteger(o.id)||!kinds.has(o.kind)||!valid(o.ms,2000)||o.ms<=0||!valid(o.t,2000)||o.t<0||o.t>=o.ms)return null;
 const tracer=o.kind==='tracer',x=tracer?o.x0:o.x,y=tracer?o.y0:o.y;
 if(!valid(x,30000)||!valid(y,10000))return null;
 const r={id:o.id,kind:o.kind,x:rounded(x),y:rounded(y),t:rounded(o.t),ms:rounded(o.ms),col:fxColor(o.col),dir:o.dir===-1?-1:1};
 const fields=o.kind==='slash'?{R:[1,480],a0:[-7,7],a1:[-7,7],w:[1,30]}:o.kind==='ring'?{R:[1,480],flat:[.1,1]}:o.kind==='thrust'?{len:[1,600]}:o.kind==='spark'?{seed:[0,7]}:tracer?{x0:[-30000,30000],y0:[-10000,10000],x1:[-30000,30000],y1:[-10000,10000]}:{};
 for(const [key,[lo,hi]] of Object.entries(fields)){if(!valid(o[key],Math.max(Math.abs(lo),Math.abs(hi))*2))return null;r[key]=rounded(bound(o[key],lo,hi));}
 return r;
}
// Impact sparks are garnish: they only use slots the skill's own shapes leave free.
export const pickArts=rows=>[...rows.filter(o=>o.kind!=='spark'),...rows.filter(o=>o.kind==='spark')].slice(0,ART_LIMIT);
export function sanitizeArtList(rows){if(!Array.isArray(rows))return [];const seen=new Set(),out=[];for(const raw of rows.slice(0,ART_LIMIT)){const o=sanitizeArt(raw);if(o&&!seen.has(o.id)){seen.add(o.id);out.push(o);}}return out;}

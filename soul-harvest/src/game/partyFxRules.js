// Compact cosmetic-only protocol. No damage, callbacks, or live combat objects.
const kinds=new Set(['bullet','rocket','arrow','bolt','orb','missile','beam','burst','cast']);
const finite=(v,lo,hi,f=0)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):f;
export const fxColor=(v,f='#d8e9ff')=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:f;
const round=v=>Math.round(v*10)/10;
export const FX_LIMIT=24, EVENT_LIMIT=12;
export function sanitizeFx(row){
 if(!Array.isArray(row)||!Number.isSafeInteger(row[0])||!kinds.has(row[1])||!Number.isFinite(row[2])||!Number.isFinite(row[3])||Math.abs(row[2])>100000||Math.abs(row[3])>20000)return null;
 return [row[0],row[1],round(row[2]),round(row[3]),round(finite(row[4],-100,100)),round(finite(row[5],-100,100)),round(finite(row[6],1,480,5)),fxColor(row[7]),round(finite(row[8],0,2000)),round(finite(row[9],-100000,100000)),round(finite(row[10],-20000,20000)),...(Number.isSafeInteger(row[11])&&row[11]>0?[row[11]]:[])];
}
export function sanitizeFxList(rows,limit=FX_LIMIT){
 if(!Array.isArray(rows))return [];
 const result=[],seen=new Set();
 for(const raw of rows.slice(0,limit)){const row=sanitizeFx(raw);if(row&&!seen.has(row[0])){seen.add(row[0]);result.push(row);}}
 return result;
}
export function interpolateFx(before,after,k){
 const a=sanitizeFxList(before),b=sanitizeFxList(after),old=new Map(a.map(r=>[r[0],r])),next=new Map(b.map(r=>[r[0],r]));
 const alpha=finite(k,0,1);
 return (alpha<.5?a:b).map(r=>{const p=old.get(r[0]),q=next.get(r[0]);if(!p||!q||p[1]!==q[1])return r;
  return [r[0],r[1],p[2]+(q[2]-p[2])*alpha,p[3]+(q[3]-p[3])*alpha,...r.slice(4)];});
}
export function eventRemaining(row,elapsed){return Math.max(0,row[8]-Math.max(0,elapsed));}

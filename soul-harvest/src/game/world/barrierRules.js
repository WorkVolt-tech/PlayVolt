// Original barrier geometry and hit rules, shared by browser and trusted simulation.
export function createBreakables(definitions,platforms,broken=new Set()){
 return (definitions||[]).filter(b=>!broken.has(b.id)).map(b=>{
  const piece={wx:b.x,y:b.y,w:b.w,h:b.h,kind:'solid',cracked:true};platforms.push(piece);return {...b,piece,left:b.hp||1};
 });
}
export function questCageDefinitions(npcs,quests){
 const out=[];
 for(const n of npcs||[]){
  const q=n.kind==='quest'&&quests[n.quest];if(!q||q.kind!=='free')continue;
  out.push({id:'cage_'+n.quest,x:n.x-24,y:n.y-58,w:48,h:58,hp:q.cage==='ice'?5:4,style:q.cage});
 }
 return out;
}
export function addSeals(definitions,platforms,flags){
 for(const [x,y,w,h,need] of definitions||[])if(!flags[need])platforms.push({wx:x,y,w,h,kind:'solid',seal:need});
}
export function addSpiritBarriers(definitions,platforms){
 for(const sp of definitions||[])platforms.push({wx:sp.x,y:sp.y,w:sp.w,h:sp.h,kind:'solid',spirit:true});
}
export function removeOpenedSeals(platforms,flags,onOpen=()=>{}){
 for(let i=platforms.length-1;i>=0;i--)if(platforms[i].seal&&flags[platforms[i].seal]){onOpen(platforms[i]);platforms.splice(i,1);}
}
export function removeBreakablePiece(platforms,b){
 const i=platforms.indexOf(b.piece);if(i>=0)platforms.splice(i,1);
}
export function barrierOverlap(ax,ay,aw,ah,bx,by,bw,bh){
 return ax-aw/2<bx+bw/2&&ax+aw/2>bx-bw/2&&ay-ah/2<by+bh/2&&ay+ah/2>by-bh/2;
}
export function strikeBreakables(breakables,ab,{onResist=()=>{},onHit=()=>{},onBreak=()=>{}}={}){
 if(!ab)return;
 for(const b of breakables){
  if(b.left<=0||ab.hit.has(b)||!barrierOverlap(ab.wx,ab.y,ab.w,ab.h,b.x+b.w/2,b.y+b.h/2,b.w+6,b.h))continue;
  ab.hit.add(b);b.shakeT=140;
  if(b.dash){onResist(b);continue;}
  b.left--;onHit(b);if(b.left<=0)onBreak(b);
 }
}
export function advanceBarrierShake(breakables,dt){for(const b of breakables)if(b.shakeT>0)b.shakeT-=dt;}
export function dashBreakables(breakables,p,hasBreaker,onBreak=()=>{}){
 if(!(p.dashing||p.bonk>0)||!hasBreaker)return;
 for(const b of breakables){
  if(b.left<=0||!b.dash)continue;
  const front=p.x+p.dashDir*(p.w/2+6);
  if(front>b.x-2&&front<b.x+b.w+2&&p.y+p.h/2>b.y&&p.y-p.h/2<b.y+b.h){
   b.left=0;onBreak(b);p.dashing=true;p.dashT=Math.max(p.dashT,60);p.bonk=0;
  }
 }
}

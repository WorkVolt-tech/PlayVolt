// Adaptive cosmetic budgets. Combat, physics and network cadence are unchanged.
export function createVisualBudget(){
 let tier=0,slow=0,fast=0,avg=16.7;
 return {sample(ms){
  if(!Number.isFinite(ms)||ms<=0||ms>250)return tier;
  avg=avg*.95+ms*.05;
  if(avg>23){slow++;fast=0;}else if(avg<19){fast++;slow=0;}else{slow=0;fast=0;}
  if(slow>=90&&tier<2){tier++;slow=fast=0;}
  if(fast>=300&&tier>0){tier--;slow=fast=0;}
  return tier;
 },reset(){tier=slow=fast=0;avg=16.7;},tier:()=>tier};
}
export function visualLimits(tier){return [{particles:720,text:120,density:1,ghosts:12},{particles:420,text:90,density:.65,ghosts:8},{particles:240,text:60,density:.4,ghosts:5}][tier]||{particles:720,text:120,density:1,ghosts:12};}
export function compactAlive(rows,advance){let w=0;for(let i=0;i<rows.length;i++){const row=rows[i];if(advance(row))rows[w++]=row;}rows.length=w;}
export function inView(x,y,cam,w,h,pad=0){return x>=cam.x-pad&&x<=cam.x+w+pad&&y>=cam.y-pad&&y<=cam.y+h+pad;}
export function createPixelCache(maxPixels=3000000,maxEntries=96){
 const cache=new Map();let pixels=0;
 return {get(key){const row=cache.get(key);if(row){cache.delete(key);cache.set(key,row);return row.value;}},set(key,value,cost){
  if(!Number.isFinite(cost)||cost<=0||cost>maxPixels)return value;
  if(cache.has(key)){pixels-=cache.get(key).cost;cache.delete(key);}
  while(cache.size&&(pixels+cost>maxPixels||cache.size>=maxEntries)){const k=cache.keys().next().value;pixels-=cache.get(k).cost;cache.delete(k);}
  cache.set(key,{value,cost});pixels+=cost;return value;
 },clear(){cache.clear();pixels=0;},get size(){return cache.size;},get pixels(){return pixels;}};
}
